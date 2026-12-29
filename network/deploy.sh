#!/bin/sh
# Creates the channel and commits the chaincode. Safe to run again.
set -eu

ORGS=/crypto/organizations
ORDERER=orderer.example.com:7050
ORDERER_CA=$ORGS/ordererOrganizations/example.com/orderers/orderer.example.com/tls/ca.crt
CHANNEL=evidence
CHAINCODE=evidence
CCID=$(cat /crypto/ccid)

retry() {
  for _ in $(seq 1 30); do
    "$@" && return 0
    sleep 2
  done
  echo "gave up: $*" >&2
  return 1
}

tls_ca() { echo "$ORGS/peerOrganizations/org$1.example.com/peers/peer0.org$1.example.com/tls/ca.crt"; }

as_org() {
  export CORE_PEER_TLS_ENABLED=true
  export CORE_PEER_LOCALMSPID="Org$1MSP"
  export CORE_PEER_ADDRESS="peer0.org$1.example.com:7051"
  export CORE_PEER_TLS_ROOTCERT_FILE="$(tls_ca "$1")"
  export CORE_PEER_MSPCONFIGPATH="$ORGS/peerOrganizations/org$1.example.com/users/Admin@org$1.example.com/msp"
}

retry osnadmin channel list -o orderer.example.com:7053
if ! osnadmin channel list -o orderer.example.com:7053 | grep -q "\"$CHANNEL\""; then
  osnadmin channel join --channelID "$CHANNEL" --config-block /crypto/channel.block -o orderer.example.com:7053
fi

for org in 1 2; do
  as_org $org
  retry peer channel list
  peer channel list | grep -qx "$CHANNEL" || retry peer channel join -b /crypto/channel.block
  peer lifecycle chaincode queryinstalled | grep -q "$CCID" || peer lifecycle chaincode install /crypto/evidence.tar.gz
done

as_org 1
if peer lifecycle chaincode querycommitted -C "$CHANNEL" -n "$CHAINCODE" >/dev/null 2>&1; then
  echo "Chaincode already committed"
  exit 0
fi

for org in 1 2; do
  as_org $org
  retry peer lifecycle chaincode approveformyorg -o "$ORDERER" --tls --cafile "$ORDERER_CA" \
    -C "$CHANNEL" -n "$CHAINCODE" --version 1.0 --sequence 1 --package-id "$CCID"
done

retry peer lifecycle chaincode commit -o "$ORDERER" --tls --cafile "$ORDERER_CA" \
  -C "$CHANNEL" -n "$CHAINCODE" --version 1.0 --sequence 1 \
  --peerAddresses peer0.org1.example.com:7051 --tlsRootCertFiles "$(tls_ca 1)" \
  --peerAddresses peer0.org2.example.com:7051 --tlsRootCertFiles "$(tls_ca 2)"

echo "Network ready"
