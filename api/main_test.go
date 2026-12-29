package main

import (
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
)

type fakeLedger struct {
	result []byte
	err    error
}

func (f fakeLedger) SubmitTransaction(string, ...string) ([]byte, error)   { return f.result, f.err }
func (f fakeLedger) EvaluateTransaction(string, ...string) ([]byte, error) { return f.result, f.err }

const valid = `{"cid":"c1","name":"a.png","caseId":"CASE-1","checksum":"abc"}`

func TestRoutes(t *testing.T) {
	cases := []struct {
		label, method, path, body string
		ledger                    fakeLedger
		status                    int
		contains                  string
	}{
		{"records evidence", "POST", "/evidence", valid, fakeLedger{result: []byte("tx1")}, 201, `"txId":"tx1"`},
		{"rejects bad JSON", "POST", "/evidence", "{", fakeLedger{}, 400, "invalid"},
		{"rejects missing fields", "POST", "/evidence", `{"cid":"c1"}`, fakeLedger{}, 400, "required"},
		{"reports duplicates", "POST", "/evidence", valid, fakeLedger{err: errors.New("chaincode response 500, evidence c1 already recorded")}, 409, `"error":"evidence c1 already recorded"`},
		{"returns a record", "GET", "/evidence/c1", "", fakeLedger{result: []byte(`{"cid":"c1"}`)}, 200, `"cid":"c1"`},
		{"reports unknown CID", "GET", "/evidence/zz", "", fakeLedger{err: errors.New("evidence zz not found")}, 404, "not found"},
		{"reports ledger failure", "GET", "/evidence/c1", "", fakeLedger{err: errors.New("peer unreachable")}, 502, "peer unreachable"},
		{"is healthy", "GET", "/health", "", fakeLedger{}, 200, "ok"},
	}

	for _, c := range cases {
		t.Run(c.label, func(t *testing.T) {
			w := httptest.NewRecorder()
			routes(c.ledger).ServeHTTP(w, httptest.NewRequest(c.method, c.path, strings.NewReader(c.body)))
			if w.Code != c.status || !strings.Contains(w.Body.String(), c.contains) {
				t.Fatalf("got %d %s", w.Code, w.Body.String())
			}
		})
	}
}
