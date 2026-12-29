// REST API in front of the evidence chaincode
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/hyperledger/fabric-protos-go-apiv2/gateway"
	"google.golang.org/grpc/status"
)

type Location struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

type Evidence struct {
	CID                 string   `json:"cid"`
	Name                string   `json:"name"`
	Description         string   `json:"description"`
	CaseID              string   `json:"caseId"`
	CollectedBy         string   `json:"collectedBy"`
	CollectionTimestamp int64    `json:"collectionTimestamp"`
	Location            Location `json:"location"`
	FileSize            int64    `json:"fileSize"`
	FileType            string   `json:"fileType"`
	Checksum            string   `json:"checksum"`
	PasswordProtected   bool     `json:"passwordProtected"`
}

// Ledger is the part of a Fabric contract the API uses
type Ledger interface {
	SubmitTransaction(name string, args ...string) ([]byte, error)
	EvaluateTransaction(name string, args ...string) ([]byte, error)
}

func routes(ledger Ledger) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		reply(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	mux.HandleFunc("POST /evidence", func(w http.ResponseWriter, r *http.Request) {
		var e Evidence
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&e); err != nil {
			fail(w, http.StatusBadRequest, "invalid request body")
			return
		}
		if e.CID == "" || e.Name == "" || e.CaseID == "" || e.Checksum == "" {
			fail(w, http.StatusBadRequest, "cid, name, caseId and checksum are required")
			return
		}

		arg, err := json.Marshal(e)
		if err != nil {
			fail(w, http.StatusBadRequest, err.Error())
			return
		}
		txID, err := ledger.SubmitTransaction("AddEvidence", string(arg))
		if err != nil {
			ledgerFail(w, err)
			return
		}
		reply(w, http.StatusCreated, map[string]string{"cid": e.CID, "txId": strings.Trim(string(txID), `"`)})
	})

	mux.HandleFunc("GET /evidence/{cid}", func(w http.ResponseWriter, r *http.Request) {
		record, err := ledger.EvaluateTransaction("GetEvidence", r.PathValue("cid"))
		if err != nil {
			ledgerFail(w, err)
			return
		}
		reply(w, http.StatusOK, json.RawMessage(record))
	})

	return mux
}

func reply(w http.ResponseWriter, code int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		log.Println("write response:", err)
	}
}

func fail(w http.ResponseWriter, code int, message string) {
	reply(w, code, map[string]string{"error": message})
}

// ledgerFail surfaces the contract's own message instead of the gRPC wrapper
func ledgerFail(w http.ResponseWriter, err error) {
	message := err.Error()
	for _, detail := range status.Convert(err).Details() {
		if d, ok := detail.(*gateway.ErrorDetail); ok {
			message = d.Message
		}
	}

	message = strings.TrimPrefix(message, "chaincode response 500, ")

	code := http.StatusBadGateway
	switch {
	case strings.Contains(message, "already recorded"):
		code = http.StatusConflict
	case strings.Contains(message, "not found"):
		code = http.StatusNotFound
	}
	fail(w, code, message)
}

func main() {
	contract, err := connect()
	if err != nil {
		log.Fatalf("connect to Fabric: %v", err)
	}

	server := &http.Server{
		Addr:              ":4000",
		Handler:           routes(contract),
		ReadHeaderTimeout: 5 * time.Second,
	}
	log.Println("API listening on", server.Addr)
	log.Fatal(server.ListenAndServe())
}
