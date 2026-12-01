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
