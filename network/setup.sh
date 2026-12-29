#!/bin/sh
# First boot only: identities, genesis block and chaincode package
set -eu

[ -f /crypto/.ready ] && exit 0
rm -rf /crypto/organizations

cryptogen generate --config=/network/crypto-config.yaml --output=/crypto/organizations
configtxgen -configPath /network -profile EvidenceChannel -channelID evidence -outputBlock /crypto/channel.block

# Chaincode-as-a-service package: just tells the peer where the contract listens
mkdir -p /tmp/pkg && cd /tmp/pkg
echo '{"address":"chaincode:9999","dial_timeout":"10s","tls_required":false}' > connection.json
echo '{"type":"ccaas","label":"evidence_1"}' > metadata.json
tar czf code.tar.gz connection.json
tar czf /crypto/evidence.tar.gz code.tar.gz metadata.json
peer lifecycle chaincode calculatepackageid /crypto/evidence.tar.gz > /crypto/ccid

chmod -R a+rX /crypto
touch /crypto/.ready
