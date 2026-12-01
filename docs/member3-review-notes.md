# Member 3 — review notes and changes to other members' parts

Reviewer: Member 3 (Frontend & Testing). Date: 2026-12-01. Scope: everything on `main` + Lujain's `api-backend` branch
at the time of the review. Each point: what was found, why it matters, what was changed, how it was verified.

| # | Area (owner) | Finding | Change | Verified by |
|---|---|---|---|---|
| 1 | `network/scripts/stop.sh` (Network) | Default network path was `$HOME/IT670/license-network`, so the script exited with "directory not found" on every machine except the author's. | Resolve the repo root like `start.sh` does (`$ROOT/network/fabric`). | `bash -n`; path logic identical to `start.sh`. |
| 2 | `start.sh` / `stop.sh` (Network) | `DOCKER_SOCK` defaulted to the macOS Docker Desktop path `~/.docker/run/docker.sock`; on Linux the compose files then mount a non-existent socket. | Derive it from `DOCKER_HOST` with `/var/run/docker.sock` as default, the same way `network.sh` does. | Reviewed against `network.sh` lines 495–496. |
| 3 | `network.sh:268`, `addOrg3.sh:108` (Network) | Both call `ccp-generate.sh`, which did not exist in the repo (dropped when copying test-network). Printed "No such file" on every start and left SDK clients / Caliper without connection profiles. | Added `organizations/ccp-generate.sh` + `ccp-template.json` (3 orgs, correct MSP IDs and ports 7051/9051/11051) and `addOrg3/ccp-generate.sh`. | `bash -n`; generated JSON reviewed; used by the Caliper config. |
| 4 | `IssueLicense` + API issue endpoint (Chaincode: Member 1; API: Lujain) | Practitioner **name and national ID were stored in clear in the public world state and passed as transaction arguments**, which every channel member can read in the blocks. The private data collection existed but was never used by the API. The plan requires only `practitionerHash` on-chain and name/ID in private data. | `IssueLicense(licenseId, practitionerHash, specialty, issueDate, expiryDate)`; the API computes `practitionerHash = SHA-256(nationalId)` and sends name/ID as **transient** input to `SavePrivateLicenseData` in a second transaction. New `ReadPrivateLicenseData` (SCFHS only). GET endpoints merge the private record for SCFHS callers only; the UI shows the hash to other orgs. **Two-line adaptation in Lujain's `issueLicense` controller was unavoidable**, otherwise issuing breaks. | Chaincode tests: identity never on-chain, Hospital/MOH `Access denied` on private read. API tests: SCFHS sees `private`, Hospital does not. |
| 5 | `collections_config.json` (Chaincode) | Collection policy allowed `HospitalMSP` to read the private data and required `AND(SCFHS.peer, Hospital.peer)` endorsement, contradicting the plan ("الهيئة فقط"). | `policy: OR('SCFHSMSP.member')`, `endorsementPolicy: OR('SCFHSMSP.peer')`, `maxPeerCount: 0`. A private-data-only transaction is endorsed by SCFHS alone, so it no longer needs a Hospital peer. | Documented in `docs/access-control.md`; collection behaviour mirrored in the mock. |
| 6 | IPFS (Lujain, week 3) | Not implemented. | **Left to Lujain** by agreement. Infrastructure prepared: `network/ipfs/compose-ipfs.yaml` (pinned `ipfs/kubo:v0.32.1`, started/stopped by `start.sh`/`stop.sh`); the document endpoint already accepts `docCID`. | — |
| 7 | All write functions (Chaincode) | The ledger history did not record **which organization executed a write**; the History page could only state "SCFHSMSP by policy". | `_stamp()` adds `updatedBy` (MSP ID) and `updatedAt` (tx timestamp) on every write. The audit trail and the verifier's "last tx by SCFHSMSP" check now come from the ledger. | Chaincode + API tests (`orgByPolicy === false`). |
| 8 | Caliper (Member 1, week 4) | Only `package.json` existed. | Ready-to-run Caliper 0.6 setup: network config (gateway mode, org1 identity), benchmark with 3 loads × 2 functions, two workload modules, README. **Not executed** (no Docker here); run on the real network. | Config reviewed against Caliper 0.6 schema. |
| 9 | Lujain's API files | Integration needed small edits. | `licenseController.js`: import from `services/fabric` (real/mock switch) + point 4 glue; `server.js`: mount read routes, `/api/me`, serve `web/`, JSON 404/500; `.env.example`, `package.json` scripts. Everything else (her endpoints, auth, gateway) untouched. | API tests. |

Also found, not changed (Lujain's area, for her to decide): `licenseController` maps every chaincode error to HTTP 400
(the read endpoints use 403 for `Access denied` and 404 for `does not exist`).

## Why these matter for the report (security analysis)

- **Confidentiality**: transaction arguments and world state are replicated to every organization. Anything personal must go
  through transient data + a private data collection; only a hash goes on-chain (points 4, 5).
- **Determinism**: `EXPIRED` and `updatedAt` use `getDateTimestamp()` (client timestamp in the proposal), identical on all endorsers.
- **Non-repudiation / audit**: `updatedBy` is set by the chaincode from the verified client identity, not from a user-supplied value (point 7).
- **Reproducibility**: fixed image tags (`network.config`, `compose-ipfs.yaml`), scripts that work on Linux and macOS (points 1–3).
