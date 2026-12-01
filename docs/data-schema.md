# Data Schema

## On-chain (world state, key = composite key `license` + licenseId)

| Field | Type | Notes |
|---|---|---|
| licenseId | string | primary key, e.g. `LIC-2025-001` |
| practitionerId | string | national ID (see note below) |
| practitionerName | string | (see note below) |
| specialty | string | |
| issueDate / expiryDate | `YYYY-MM-DD` | validated by the chaincode; expiry must be after issue |
| status | `ACTIVE` \| `SUSPENDED` \| `REVOKED` | stored states only; `EXPIRED` is computed at read time |
| docHash | 64-hex SHA-256 | hash of the off-chain PDF (set by `AttachDocument`) |
| docCID | string | IPFS content identifier (optional) |

> Note: the project plan stores only `practitionerHash` on-chain and keeps name / national ID in the private data collection. The current chaincode stores them in clear in the world state; see the "pending decisions" list in the project report.

## Private data collection `licensePrivateCollection`

Written by `SavePrivateLicenseData` from transient input (`privateData`). Policy: `OR('SCFHSMSP.member','HospitalMSP.member')`, `memberOnlyRead` / `memberOnlyWrite` = true. Key = composite key `licensePrivate` + licenseId.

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
