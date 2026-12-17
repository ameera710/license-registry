# Professional License Registry

A permissioned blockchain prototype for professional license management using **Hyperledger Fabric**, a Node.js REST API, a bilingual HTML/CSS/JavaScript web interface, and IPFS for PDF document storage.

## Project structure

| Directory | Description |
|---|---|
| `network/` | Fabric network, organizations, IPFS, and startup scripts |
| `chaincode/` | License smart contract, collection policy, and tests |
| `api/` | REST API, organization authentication, Fabric gateway, and services |
| `web/` | Web interface |
| `benchmarks/caliper/` | Performance benchmark configurations and workloads |
| `docs/performance/` | Saved Caliper performance reports |
| `docs/screenshots/` | Website screenshots |
| `tests/api/` | Postman collection |

## Installation and operation

**Real Fabric network prerequisites:** Docker, the Fabric tools `peer`, `cryptogen`, `configtxgen`, `configtxlator`, and `jq`. Node.js and npm are needed for the API.

```bash
./network/scripts/start.sh --fresh
./network/scripts/start.sh
./network/scripts/stop.sh
./network/fabric/organizations/ccp-generate.sh
```

The `--fresh` startup is for fresh network initialization and must not be used on a network with ledger data to preserve. The normal startup reuses an existing network, and the stop script preserves the ledger. Connection profiles are generated for Caliper and SDK clients.

**API and web interface:**

```bash
cd api
cp .env.example .env
npm install
npm start
```

Configure `SCFHS_PASSWORD`, `HOSPITAL_PASSWORD`, and `MOH_PASSWORD` in the private `api/.env` file. `PORT` defaults to 3000, `FABRIC_MODE=fabric` uses the real network, and `IPFS_API_URL` configures IPFS. The interface is served at http://localhost:3000.

**Mock demonstration without Docker:** from `api/` run `npm run start:mock`. This runs the actual chaincode logic against an in-memory ledger with sample data, not a real Fabric network. Mock data is not persistent. Never commit passwords, private keys, or the real `.env` file.

## Web interface

| Page | Access | Main functions |
|---|---|---|
| Dashboard (`index.html`) | Authorized organizations | Search, statistics, and license list |
| `admin.html` | SCFHS | Issue, renew, suspend, reinstate, revoke, and upload PDF |
| `verify.html` | All organizations | Check license status, uploaded PDF hash, and transaction reference |
| `history.html` | All organizations | Read a chronological license timeline |

The UI supports English and Arabic with RTL display. The API, not the browser, communicates with Fabric using the selected organization's identity. The mock mode shows a demo banner.

## REST API

All endpoints under `/api` require `x-org` (one of `SCFHS`, `HOSPITAL`, `MOH`) and `x-password`.

| Method | Endpoint | Access | Chaincode operation |
|---|---|---|---|
| GET | `/api/me` | All | Authenticate |
| POST | `/api/licenses` | SCFHS | `IssueLicense` and `SavePrivateLicenseData` |
| POST | `/api/licenses/:id/renew` | SCFHS | `RenewLicense` |
| POST | `/api/licenses/:id/suspend` | SCFHS | `SuspendLicense` |
| POST | `/api/licenses/:id/reinstate` | SCFHS | `ReinstateLicense` |
| POST | `/api/licenses/:id/revoke` | SCFHS | `RevokeLicense` |
| POST | `/api/licenses/:id/document` | SCFHS | `AttachDocument` |
| GET | `/api/licenses` | All | `ListLicenses` |
| GET | `/api/licenses/:id` | All | `ReadLicense` and SCFHS-only private details |
| GET | `/api/licenses/:id/history` | All | `GetHistory`; raw records are restricted at API level |
| POST | `/api/licenses/:id/verify` | All | `VerifyDocument`, `ReadLicense`, `GetHistory` |

Manual API testing: `tests/api/license-registry.postman_collection.json`. Configure `baseUrl`, `org` and `password`.

---

# Network architecture

```
Web UI (web/: HTML/CSS/JS)  ──HTTP──▶  REST API (api/: Node.js + Fabric Gateway)
                                            │ signs with the Fabric identity of the selected org
                                            ▼
                     Hyperledger Fabric 2.5 · channel "licensechannel"
                     peer0.org1 = SCFHSMSP · peer0.org2 = HospitalMSP · peer0.org3 = MOHMSP
                     Raft orderer · endorsement policy: MAJORITY (2 of 3 orgs)
                     chaincode "license-registry" (chaincode/, Node.js)
                                            │
                                            ▼
                     IPFS (off-chain): full PDF; only docHash + docCID on the ledger
```

- The browser never talks to Fabric directly. Every request carries `x-org` + `x-password`; the API maps the org to its Fabric identity (`api/config/orgs.js`).
- Writes use `submitTransaction` (endorse → order → commit). Reads use `evaluateTransaction` (query on one peer, nothing written).
- `EXPIRED` is never stored: `ReadLicense` / `VerifyDocument` derive it from `ctx.stub.getDateTimestamp()` (the transaction timestamp), so every peer computes the same result (deterministic).
- Every write function emits a chaincode event (`LicenseIssued`, `LicenseRenewed`, `LicenseSuspended`, `LicenseReinstated`, `LicenseRevoked`, `DocumentAttached`).
- `GetHistory` uses `getHistoryForKey`, which is the ledger's own version history of the key: the audit trail cannot be altered by any single organization.
- `FABRIC_MODE=mock` runs the same chaincode class on an in-memory stub (`chaincode/test/helpers/mock-context.js`) for development and demos without Docker.

# Access Control

| Function | SCFHSMSP | HospitalMSP | MOHMSP | Enforced by |
|---|---|---|---|---|
| IssueLicense, RenewLicense | ✅ | ❌ | ❌ | `_requireSCFHS(ctx)` → `ctx.clientIdentity.getMSPID()` |
| SuspendLicense, ReinstateLicense, RevokeLicense | ✅ | ❌ | ❌ | same |
| AttachDocument | ✅ | ❌ | ❌ | same |
| SavePrivateLicenseData, ReadPrivateLicenseData | ✅ | ❌ | ❌ | same + collection `memberOnlyWrite` / `memberOnlyRead` |
| ReadLicense, ListLicenses, GetHistory, VerifyDocument | ✅ | ✅ | ✅ | – |
| read private data (name, national ID) | ✅ | ❌ | ❌ | collection policy `OR('SCFHSMSP.member')` + `memberOnlyRead` |

Layers:

1. **Chaincode** – the MSP ID of the submitting identity is checked inside every write function. A hospital or MOH identity gets `Access denied: only SCFHSMSP can modify licenses` on every endorsing peer, so the transaction can never be committed.
2. **Endorsement policy (MAJORITY)** – even a valid SCFHS write must be endorsed by 2 of the 3 organizations; one organization cannot write to the ledger alone.
3. **API** – each organization has a password (`<ORG>_PASSWORD`); the API signs with that organization's Fabric identity only. This is a prototype shortcut: a production system needs real authentication (e.g. Fabric CA enrolment per user).
4. **UI** – write buttons are disabled for non-SCFHS organizations, purely for usability; the real control is layer 1.

# Data Schema

## On-chain (world state, key = composite key `license` + licenseId)

| Field | Type | Notes |
|---|---|---|
| licenseId | string | primary key, e.g. `LIC-2025-001` |
| practitionerHash | 64-hex SHA-256 | hash of the national ID, computed by the API; the clear ID never enters a transaction argument |
| specialty | string | |
| issueDate / expiryDate | `YYYY-MM-DD` | validated by the chaincode; expiry must be after issue |
| status | `ACTIVE` \| `SUSPENDED` \| `REVOKED` | stored states only; `EXPIRED` is computed at read time |
| docHash | 64-hex SHA-256 | hash of the off-chain PDF (set by `AttachDocument`) |
| docCID | string | IPFS content identifier (optional) |
| updatedBy / updatedAt | MSP ID / ISO time | which organization executed the last write, from the transaction (audit trail) |

## Private data collection `licensePrivateCollection` (SCFHSMSP only)

`{ licenseId, practitionerName, practitionerId, phone, updatedBy, updatedAt }`, written by `SavePrivateLicenseData`
from **transient** input (so the values are not in the block that every org stores) and read by `ReadPrivateLicenseData`.
Policy: `OR('SCFHSMSP.member')`, `memberOnlyRead` / `memberOnlyWrite` = true, collection endorsement `OR('SCFHSMSP.peer')`
(a private-data-only transaction therefore needs SCFHS endorsement only, while public writes still need the channel MAJORITY).
Key = composite key `licensePrivate` + licenseId.

## Off-chain (IPFS)

The license PDF (and academic certificate). Linked to the ledger through `docCID` and integrity-checked through `docHash`.

## State machine

| From | To | Function |
|---|---|---|
| – | ACTIVE | IssueLicense |
| ACTIVE | ACTIVE (new expiryDate) | RenewLicense |
| ACTIVE | SUSPENDED | SuspendLicense |
| SUSPENDED | ACTIVE | ReinstateLicense |
| ACTIVE (expiryDate passed) | EXPIRED (computed) | ReadLicense / VerifyDocument |
| any except REVOKED | REVOKED (final) | RevokeLicense |

## History entry (`GetHistory`)

`{ txId, timestamp (ISO), isDelete, value: <license as stored at that version> }` — the API turns consecutive versions into named events (`api/services/verifier/history.js`).

## Caliper benchmark setup

The benchmark implementation is in `benchmarks/caliper/` with workloads for `IssueLicense` and `ReadLicense`, corresponding scenario YAML files, and a Fabric connection profile.

```bash
cd benchmarks/caliper
npm install
npm run bind
```

Use the benchmark scenario matching the intended read or write workload. Refer to `benchmarks/caliper/package.json` to select the relevant run command and configuration. Benchmarks should be run against an appropriately configured Fabric network, not the in-memory mock gateway.


# Tests and recorded experiments

## Functional testing

Run the chaincode and API test suites:

```bash
cd chaincode && npm install && npm test
cd api && npm test
```

Unit tests cover access control, state changes, computed expiration, document verification, private data, and history. API integration tests use the real contract logic with a mock in-memory ledger and do not require a running Docker/Fabric network. The Postman collection also supports manual testing against a configured live network. Older notes reported inconsistent test counts, so confirm the count from the latest test execution.

## Caliper ReadLicense Performance Results

**Test date:** December 1, 2026

**Environment:** Local Hyperledger Fabric network with three organizations,
Raft consensus, licensechannel, and chaincode version 1.2 (sequence 3).

**Tool:** Hyperledger Caliper 0.6.0 with Fabric Gateway.

**Method:** Read-only benchmark using ReadLicense on an existing license
(LIC001), with 2 workers and 3 load levels.

| Target TPS | Successful | Failed | Throughput (TPS) | Avg Latency (s) |
|---|---:|---:|---:|---:|
| 10 | 100 | 0 | 10.2 | 0.02 |
| 25 | 200 | 0 | 25.2 | 0.02 |
| 50 | 300 | 0 | 50.2 | 0.01 |

**Results:** All 600 read requests succeeded with zero failures.
Throughput increased with the configured request rate, while average
latency remained between 0.01 and 0.02 seconds.

**Limitation:** These results measure read-only performance in one
local environment. They do not establish maximum network capacity
or represent write transaction performance.

**Evidence:** Local Caliper report: read-performance-report.html.

## Caliper IssueLicense Performance Results

**Date:** December 2, 2026

**Environment:** Isolated Hyperledger Fabric network,
3 organizations, Raft ordering, licensechannel.

**Tool:** Hyperledger Caliper 0.6.0.
**Workload:** IssueLicense, 2 workers, 3 load levels.

| Target TPS | Success | Fail | Throughput (TPS) | Avg Latency (s) |
|---|---:|---:|---:|---:|
| 10 | 100 | 0 | 10.1 | 0.46 |
| 25 | 200 | 0 | 25.1 | 0.21 |
| 50 | 300 | 0 | 50.1 | 0.11 |

All 600 write transactions succeeded with zero failures.

**Limitations:** Results are from a local isolated benchmark.
The read and write tests used different environments and
should not be treated as a controlled head-to-head comparison.
Maximum throughput was not established.



## Performance evidence and screenshots

- [ReadLicense Caliper HTML report](docs/performance/read-performance-report.html)
- [IssueLicense Caliper HTML report](docs/performance/write-performance-report.html)
- [Web interface screenshots](docs/screenshots/)
- [Postman API collection](tests/api/license-registry.postman_collection.json)

## Public demo hosting (optional)

A cloud VM with Docker can run the actual Fabric network and API. The provided `render.yaml` and `vercel.json` support mock-mode web demonstrations; mock ledger data does not persist and serverless instances may have separate ledgers. Those deployment configurations have not been confirmed through a live deployment from this repository.

**Security note:** Organization passwords are a prototype-level authentication mechanism, not a replacement for production identity management. Do not expose any local secrets or MSP private keys.
