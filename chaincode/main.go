package main

import (
	"log"
	"os"
	"strings"

	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

// Runs as a service: the peer dials in, so no Docker-in-Docker is needed
func main() {
	contract, err := contractapi.NewChaincode(new(SmartContract))
	if err != nil {
		log.Fatal(err)
	}

	id, err := os.ReadFile("/crypto/ccid")
	if err != nil {
		log.Fatal(err)
	}

	server := &shim.ChaincodeServer{
		CCID:     strings.TrimSpace(string(id)),
		Address:  "0.0.0.0:9999",
		CC:       contract,
		TLSProps: shim.TLSProperties{Disabled: true},
	}
	log.Fatal(server.Start())
}
