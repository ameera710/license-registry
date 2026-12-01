# Experiments

## Functional testing (Member 3)

| Suite | Command | Count | What it proves |
|---|---|---|---|
| Chaincode unit tests | `cd chaincode && npm test` | 23 | MSP access control, state-machine transitions, computed EXPIRED, GetHistory audit trail, AttachDocument / VerifyDocument, private data via transient input |
| API integration tests | `cd api && npm test` | 13 | authentication, every REST endpoint, verification report (valid / tampered / revoked), tx-id-on-ledger check, timeline order |
| Postman collection | `tests/api/license-registry.postman_collection.json` | 17 requests | manual / CI run against the real network |

Both automated suites run the real chaincode class on an in-memory ledger (`FABRIC_MODE=mock`), so they need no Docker. On the real network the same Postman collection is used with the SCFHS / Hospital / MOH passwords.

## Performance (Member 1)

Hyperledger Caliper on `IssueLicense` and `ReadLicense` with 3 load levels — see `benchmarks/caliper/`. Results table / chart: _to be filled by Member 1_.
