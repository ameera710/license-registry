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
