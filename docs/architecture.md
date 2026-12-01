# Architecture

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
