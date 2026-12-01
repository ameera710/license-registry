# Performance benchmarks (Hyperledger Caliper 0.6)

Measures throughput (TPS) and latency of `IssueLicense` (write) and `ReadLicense` (query)
at three load levels each, on the 3-organization Raft network.

```bash
# 1. network up + connection profiles
../../network/scripts/start.sh --fresh
../../network/fabric/organizations/ccp-generate.sh

# 2. Caliper
npm install
npm run bind        # once: binds Caliper to the fabric-gateway SDK
npm run benchmark   # writes report.html
```

| Round | Function | Load | Tx |
|---|---|---|---|
| 1–3 | IssueLicense | 10 / 25 / 50 TPS | 100 / 200 / 300 |
| 4–6 | ReadLicense  | 50 / 100 / 200 TPS | 300 / 500 / 800 |

Results (throughput, avg/min/max latency, container CPU/RAM) are in `report.html`; copy the
summary table into `docs/experiments.md` and the report. The private-key file name under
`msp/keystore/` is `priv_sk` with cryptogen; adjust `networks/fabric-network.yaml` if it differs.
