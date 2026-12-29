package main

import (
	"testing"

	"github.com/hyperledger/fabric-chaincode-go/v2/shim"
	"github.com/hyperledger/fabric-contract-api-go/v2/contractapi"
	"github.com/hyperledger/fabric-protos-go-apiv2/ledger/queryresult"
	"google.golang.org/protobuf/types/known/timestamppb"
)

// In-memory stand-in for the ledger; only what the contract calls
type stub struct {
	shim.ChaincodeStubInterface
	state map[string][]byte
}

func (s *stub) GetState(k string) ([]byte, error) { return s.state[k], nil }
func (s *stub) PutState(k string, v []byte) error { s.state[k] = v; return nil }
func (s *stub) GetTxID() string                   { return "tx1" }
func (s *stub) GetTxTimestamp() (*timestamppb.Timestamp, error) {
	return &timestamppb.Timestamp{Seconds: 1000}, nil
}
func (s *stub) GetStateByRange(string, string) (shim.StateQueryIteratorInterface, error) {
	it := &iterator{}
	for k, v := range s.state {
		it.items = append(it.items, &queryresult.KV{Key: k, Value: v})
	}
	return it, nil
}

type iterator struct{ items []*queryresult.KV }

func (i *iterator) HasNext() bool { return len(i.items) > 0 }
func (i *iterator) Close() error  { return nil }
func (i *iterator) Next() (*queryresult.KV, error) {
	next := i.items[0]
	i.items = i.items[1:]
	return next, nil
}

func newContext() *contractapi.TransactionContext {
	ctx := &contractapi.TransactionContext{}
	ctx.SetStub(&stub{state: map[string][]byte{}})
	return ctx
}

func add(t *testing.T, ctx contractapi.TransactionContextInterface, cid, name, caseID string, collected int64) error {
	t.Helper()
	_, err := new(SmartContract).AddEvidence(ctx, Evidence{
		CID: cid, Name: name, CaseID: caseID, CollectedBy: "a@b.c",
		CollectionTimestamp: collected, Checksum: "abc",
	})
	return err
}

func TestAddEvidenceStampsLedgerTime(t *testing.T) {
	ctx := newContext()
	if err := add(t, ctx, "c1", "photo.png", "CASE-1", 5); err != nil {
		t.Fatal(err)
	}
	got, err := new(SmartContract).GetEvidence(ctx, "c1")
	if err != nil {
		t.Fatal(err)
	}
	if got.RecordedAt != 1000 || got.TxID != "tx1" {
		t.Fatalf("recordedAt=%d txId=%q", got.RecordedAt, got.TxID)
	}
}

func TestRecordCannotBeOverwritten(t *testing.T) {
	ctx := newContext()
	_ = add(t, ctx, "c1", "photo.png", "CASE-1", 5)
	if add(t, ctx, "c1", "other.png", "CASE-2", 6) == nil {
		t.Fatal("expected duplicate CID to be rejected")
	}
}

func TestNewVersionLinksToLatestInSameCase(t *testing.T) {
	ctx := newContext()
	_ = add(t, ctx, "c1", "report.pdf", "CASE-1", 1)
	_ = add(t, ctx, "c2", "report.pdf", "CASE-1", 2)
	_ = add(t, ctx, "x1", "report.pdf", "CASE-2", 3)
	_ = add(t, ctx, "c3", "report.pdf", "CASE-1", 4)

	got, err := new(SmartContract).GetEvidence(ctx, "c3")
	if err != nil {
		t.Fatal(err)
	}
	if got.PreviousCID != "c2" {
		t.Fatalf("previous = %q, want c2", got.PreviousCID)
	}
}

func TestRequiredFields(t *testing.T) {
	if add(t, newContext(), "", "a", "CASE-1", 1) == nil {
		t.Fatal("expected missing CID to be rejected")
	}
}

func TestContractRegisters(t *testing.T) {
	if _, err := contractapi.NewChaincode(new(SmartContract)); err != nil {
		t.Fatal(err)
	}
}
