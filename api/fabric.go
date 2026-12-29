package main

import (
	"cmp"
	"crypto/x509"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/hyperledger/fabric-gateway/pkg/client"
	"github.com/hyperledger/fabric-gateway/pkg/identity"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials"
)

// connect signs in to Org1's peer as User1 using the generated identities
func connect() (*client.Contract, error) {
	org := cmp.Or(os.Getenv("ORG_DIR"), "/crypto/organizations/peerOrganizations/org1.example.com")
	peer := cmp.Or(os.Getenv("PEER_HOST"), "peer0.org1.example.com")
	msp := filepath.Join(org, "users", "User1@org1.example.com", "msp")

	certPEM, err := readOnly(filepath.Join(msp, "signcerts"))
	if err != nil {
		return nil, err
	}
	cert, err := identity.CertificateFromPEM(certPEM)
	if err != nil {
		return nil, err
	}
	id, err := identity.NewX509Identity(cmp.Or(os.Getenv("MSP_ID"), "Org1MSP"), cert)
	if err != nil {
		return nil, err
	}

	keyPEM, err := readOnly(filepath.Join(msp, "keystore"))
	if err != nil {
		return nil, err
	}
	key, err := identity.PrivateKeyFromPEM(keyPEM)
	if err != nil {
		return nil, err
	}
	sign, err := identity.NewPrivateKeySign(key)
	if err != nil {
		return nil, err
	}

	ca, err := os.ReadFile(filepath.Join(org, "peers", peer, "tls", "ca.crt"))
	if err != nil {
		return nil, err
	}
	roots := x509.NewCertPool()
	if !roots.AppendCertsFromPEM(ca) {
		return nil, fmt.Errorf("invalid peer TLS certificate")
	}

	conn, err := grpc.NewClient("dns:///"+cmp.Or(os.Getenv("PEER_ENDPOINT"), peer+":7051"),
		grpc.WithTransportCredentials(credentials.NewClientTLSFromCert(roots, peer)))
	if err != nil {
		return nil, err
	}

	gw, err := client.Connect(id,
		client.WithSign(sign),
		client.WithClientConnection(conn),
		client.WithEvaluateTimeout(10*time.Second),
		client.WithEndorseTimeout(20*time.Second),
		client.WithSubmitTimeout(10*time.Second),
		client.WithCommitStatusTimeout(time.Minute),
	)
	if err != nil {
		return nil, err
	}

	network := gw.GetNetwork(cmp.Or(os.Getenv("CHANNEL_NAME"), "evidence"))
	return network.GetContract(cmp.Or(os.Getenv("CHAINCODE_NAME"), "evidence")), nil
}

// readOnly reads the single file Fabric puts in a key or certificate folder
func readOnly(dir string) ([]byte, error) {
	files, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	if len(files) == 0 {
		return nil, fmt.Errorf("%s is empty", dir)
	}
	return os.ReadFile(filepath.Join(dir, files[0].Name()))
}
