# TrustLedger

Tamper-evident chain of custody for digital evidence. Files on IPFS, proof on Hyperledger Fabric.

![Integrity check on an evidence record](docs/screenshot.jpg)

## Run

Needs Docker (Compose v2). Nothing else.

```sh
docker compose up -d --build
```

Open <http://localhost:3000>. Create an account; admin PIN `adminAlpha` (override: `ADMIN_PIN=... docker compose up -d --build`).

```sh
docker compose down      # stop, keep data
docker compose down -v   # stop, wipe ledger and files
```

## How it works

1. Browser hashes the file (SHA-256), optionally encrypts it (AES-256-GCM)
2. Bytes go to IPFS; CID + hash + custody details go to the ledger
3. **Verify** re-hashes the stored file and compares it with the ledger

```
browser ─ web (Next.js) ─┬─ ipfs (Kubo, offline)
                         └─ api (Go) ─ Fabric: orderer, 2 peer orgs, chaincode
```

- Records can't be overwritten; same name in a case links to the earlier version
- Both orgs must endorse every write
- Only the web port is exposed, on localhost

## Layout

| Path | What |
| --- | --- |
| `web/` | Next.js UI, proxies IPFS and API |
| `api/` | Go REST API (Fabric Gateway) |
| `chaincode/` | Go smart contract |
| `network/` | Fabric config and bootstrap |

## API

Internal; reachable through the web app at `/api/ledger`.

| Method | Path | |
| --- | --- | --- |
| `POST` | `/evidence` | record (409 if already recorded) |
| `GET` | `/evidence/{cid}` | fetch record |
| `GET` | `/health` | liveness |

## Tests

```sh
cd chaincode && go test ./...
cd api && go test ./...
cd web && npm ci && npm test && npm run build
```

## Limits

Demo, not production:

- Accounts, roles, cases and the access log live in the browser (no server-side auth)
- API and IPFS proxy are unauthenticated: keep it on localhost
- One orderer, generated dev certificates
- Lost encryption passwords can't be recovered

## License

[MIT](LICENSE)
