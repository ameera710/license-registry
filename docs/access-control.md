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
