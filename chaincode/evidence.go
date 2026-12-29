package main

import (
	"encoding/json"
	"fmt"

	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
)

type Location struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

// Evidence is one custody record, keyed by the file's IPFS CID
type Evidence struct {
	CID                 string   `json:"cid"`
	Name                string   `json:"name"`
	Description         string   `json:"description" metadata:",optional"`
	CaseID              string   `json:"caseId"`
	CollectedBy         string   `json:"collectedBy"`
	CollectionTimestamp int64    `json:"collectionTimestamp"`
	Location            Location `json:"location"`
	FileSize            int64    `json:"fileSize"`
	FileType            string   `json:"fileType"`
	Checksum            string   `json:"checksum"` // SHA-256 of the original file
	PasswordProtected   bool     `json:"passwordProtected"`

	// Set by the contract, ignored on input
	PreviousCID string `json:"previousCid,omitempty" metadata:",optional"`
	RecordedAt  int64  `json:"recordedAt,omitempty" metadata:",optional"`
	TxID        string `json:"txId,omitempty" metadata:",optional"`
}

type SmartContract struct {
	contractapi.Contract
}

// AddEvidence writes a new record and returns the transaction ID. Records are never overwritten.
func (s *SmartContract) AddEvidence(ctx contractapi.TransactionContextInterface, evidence Evidence) (string, error) {
	if evidence.CID == "" || evidence.Name == "" || evidence.CaseID == "" || evidence.Checksum == "" {
		return "", fmt.Errorf("cid, name, caseId and checksum are required")
	}

	stub := ctx.GetStub()
	existing, err := stub.GetState(evidence.CID)
	if err != nil {
		return "", err
	}
	if existing != nil {
		return "", fmt.Errorf("evidence %s already recorded", evidence.CID)
	}

	evidence.PreviousCID, err = latestVersion(ctx, evidence.CaseID, evidence.Name)
	if err != nil {
		return "", err
	}

	// Ledger time, unlike CollectionTimestamp, is not chosen by the uploader
	now, err := stub.GetTxTimestamp()
	if err != nil {
		return "", err
	}
	evidence.RecordedAt = now.GetSeconds()
	evidence.TxID = stub.GetTxID()

	data, err := json.Marshal(evidence)
	if err != nil {
		return "", err
	}
	return evidence.TxID, stub.PutState(evidence.CID, data)
}

// latestVersion finds the newest record with this file name in the case
func latestVersion(ctx contractapi.TransactionContextInterface, caseID, name string) (string, error) {
	results, err := ctx.GetStub().GetStateByRange("", "")
	if err != nil {
		return "", err
	}
	defer results.Close()

	var latest Evidence
	for results.HasNext() {
		item, err := results.Next()
		if err != nil {
			return "", err
		}
		var e Evidence
		if json.Unmarshal(item.Value, &e) != nil || e.CaseID != caseID || e.Name != name {
			continue
		}
		if latest.CID == "" || e.RecordedAt > latest.RecordedAt ||
			(e.RecordedAt == latest.RecordedAt && e.CollectionTimestamp > latest.CollectionTimestamp) {
			latest = e
		}
	}
	return latest.CID, nil
}

func (s *SmartContract) GetEvidence(ctx contractapi.TransactionContextInterface, cid string) (*Evidence, error) {
	data, err := ctx.GetStub().GetState(cid)
	if err != nil {
		return nil, err
	}
	if data == nil {
		return nil, fmt.Errorf("evidence %s not found", cid)
	}

	var evidence Evidence
	if err := json.Unmarshal(data, &evidence); err != nil {
		return nil, err
	}
	return &evidence, nil
}
