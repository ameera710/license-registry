'use strict';

// Needs the Fabric network, IPFS and the API (FABRIC_MODE=fabric) to be running.
// Run from the repo root:
//   set -a; . api/.env; set +a
//   node --test "tests/integration/*.test.js"

const { test, describe, before } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const IPFS_API = process.env.IPFS_API_URL || 'http://127.0.0.1:5001';
const IPFS_GATEWAY = process.env.IPFS_GATEWAY_URL || 'http://127.0.0.1:8080';

const AUTH = {
    SCFHS: { 'x-org': 'SCFHS', 'x-password': process.env.SCFHS_PASSWORD || '' },
    HOSPITAL: { 'x-org': 'HOSPITAL', 'x-password': process.env.HOSPITAL_PASSWORD || '' },
    MOH: { 'x-org': 'MOH', 'x-password': process.env.MOH_PASSWORD || '' },
};

const RUN = Date.now().toString(36).toUpperCase();
const ID = `LIC-IT-${RUN}`;
const EXPIRED_ID = `LIC-IT-${RUN}-EXP`;
const PRACTITIONER_ID = '1000000001';
const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

const pdf = Buffer.from(`%PDF-1.4\n% integration test license document ${RUN}\n`);
const tamperedPdf = Buffer.concat([pdf, Buffer.from('tampered')]);

async function api(org, method, path, body, file) {
    const headers = { ...AUTH[org] };
    let payload;
    if (file) {
        payload = new FormData();
        payload.append('file', new Blob([file.content]), file.name);
        for (const [k, v] of Object.entries(body || {})) payload.append(k, v);
    } else if (body) {
        headers['Content-Type'] = 'application/json';
        payload = JSON.stringify(body);
    }
    const started = performance.now();
    const res = await fetch(BASE + path, { method, headers, body: payload });
    const ms = Math.round(performance.now() - started);
    return { status: res.status, body: await res.json(), ms };
}

async function pinnedCids() {
    const res = await fetch(`${IPFS_API}/api/v0/pin/ls?type=recursive`, { method: 'POST' });
    return Object.keys((await res.json()).Keys || {});
}

before(async () => {
    const health = await (await fetch(`${BASE}/health`)).json();
    assert.equal(health.fabricMode, 'fabric', 'these tests must run against the real network, not the mock');
    for (const org of Object.keys(AUTH)) {
        assert.ok(AUTH[org]['x-password'], `${org}_PASSWORD must be set in the environment`);
    }
});

describe('authentication', () => {
    test('wrong organization password is rejected with 401', async () => {
        const res = await fetch(`${BASE}/api/me`, { headers: { 'x-org': 'SCFHS', 'x-password': 'wrong-password' } });
        assert.equal(res.status, 401);
    });

    test('unknown organization is rejected with 401', async () => {
        const res = await fetch(`${BASE}/api/me`, { headers: { 'x-org': 'UNKNOWN', 'x-password': AUTH.SCFHS['x-password'] } });
        assert.equal(res.status, 401);
    });

    test('each organization is mapped to its own MSP identity', async () => {
        const expected = { SCFHS: ['SCFHSMSP', true], HOSPITAL: ['HospitalMSP', false], MOH: ['MOHMSP', false] };
        for (const [org, [mspId, canWrite]] of Object.entries(expected)) {
            const r = await api(org, 'GET', '/api/me');
            assert.equal(r.status, 200);
            assert.equal(r.body.mspId, mspId);
            assert.equal(r.body.canWrite, canWrite);
        }
    });
});

describe('issue and read', () => {
    test('SCFHS issues a license: ACTIVE, endorsed and committed', async t => {
        const r = await api('SCFHS', 'POST', '/api/licenses', {
            licenseId: ID, practitionerId: PRACTITIONER_ID, practitionerName: 'Integration Test',
            specialty: 'Nursing', issueDate: '2026-01-01', expiryDate: '2028-01-01',
        });
        t.diagnostic(`IssueLicense + SavePrivateLicenseData round trip: ${r.ms} ms`);
        assert.equal(r.status, 201);
        assert.equal(r.body.status, 'ACTIVE');
        assert.equal(r.body.updatedBy, 'SCFHSMSP');
        assert.equal(r.body.practitionerHash, sha256(PRACTITIONER_ID));
    });

    test('issuing the same license ID twice is rejected', async () => {
        const r = await api('SCFHS', 'POST', '/api/licenses', {
            licenseId: ID, practitionerId: PRACTITIONER_ID, practitionerName: 'Integration Test',
            specialty: 'Nursing', issueDate: '2026-01-01', expiryDate: '2028-01-01',
        });
        assert.equal(r.status, 400);
        assert.match(r.body.error, /already exists/);
    });

    test('Hospital and MOH cannot issue a license', async () => {
        for (const org of ['HOSPITAL', 'MOH']) {
            const r = await api(org, 'POST', '/api/licenses', {
                licenseId: `${ID}-${org}`, practitionerId: '1000000002', practitionerName: 'Not Allowed',
                specialty: 'Nursing', issueDate: '2026-01-01', expiryDate: '2028-01-01',
            });
            assert.equal(r.status, 400);
            assert.match(r.body.error, /Access denied/);
            assert.equal((await api('SCFHS', 'GET', `/api/licenses/${ID}-${org}`)).status, 404);
        }
    });

    test('all three peers return the same public record', async t => {
        const records = [];
        for (const org of ['SCFHS', 'HOSPITAL', 'MOH']) {
            const r = await api(org, 'GET', `/api/licenses/${ID}`);
            t.diagnostic(`ReadLicense via ${org}: ${r.ms} ms`);
            assert.equal(r.status, 200);
            const { private: _private, ...publicRecord } = r.body;
            records.push(JSON.stringify(publicRecord));
        }
        assert.equal(new Set(records).size, 1);
    });

    test('private data is returned to SCFHS only', async () => {
        const scfhs = await api('SCFHS', 'GET', `/api/licenses/${ID}`);
        assert.equal(scfhs.body.private.practitionerId, PRACTITIONER_ID);
        for (const org of ['HOSPITAL', 'MOH']) {
            const r = await api(org, 'GET', `/api/licenses/${ID}`);
            assert.equal(r.body.private, undefined);
            assert.ok(!JSON.stringify(r.body).includes(PRACTITIONER_ID), 'clear national ID must not leave SCFHS');
        }
    });

    test('unknown license returns 404', async () => {
        assert.equal((await api('MOH', 'GET', `/api/licenses/DOES-NOT-EXIST-${RUN}`)).status, 404);
    });

    test('a license past its expiry date is reported as EXPIRED without a transaction', async () => {
        const issued = await api('SCFHS', 'POST', '/api/licenses', {
            licenseId: EXPIRED_ID, practitionerId: '1000000003', practitionerName: 'Expired Test',
            specialty: 'Pharmacy', issueDate: '2020-01-01', expiryDate: '2021-01-01',
        });
        assert.equal(issued.status, 201);
        assert.equal(issued.body.status, 'ACTIVE', 'stored status stays ACTIVE');
        const read = await api('HOSPITAL', 'GET', `/api/licenses/${EXPIRED_ID}`);
        assert.equal(read.body.status, 'EXPIRED', 'status is computed at read time');
    });
});

describe('off-chain document and verification', () => {
    let docCID;

    test('Hospital cannot attach a document, and nothing is pinned to IPFS', async t => {
        const before = await pinnedCids();
        const r = await api('HOSPITAL', 'POST', `/api/licenses/${ID}/document`, {},
            { name: 'forged.pdf', content: Buffer.from(`forged ${RUN}`) });
        assert.equal(r.status, 403);
        const after = await pinnedCids();
        t.diagnostic(`IPFS pins before/after rejected upload: ${before.length}/${after.length}`);
        assert.equal(after.length, before.length, 'a rejected upload must not leave a pinned file in IPFS');
    });

    test('SCFHS attaches the PDF: stored in IPFS, hash and CID written on-chain', async t => {
        const r = await api('SCFHS', 'POST', `/api/licenses/${ID}/document`, {}, { name: 'license.pdf', content: pdf });
        t.diagnostic(`AttachDocument (IPFS add + transaction): ${r.ms} ms, CID ${r.body.docCID}`);
        assert.equal(r.status, 200);
        assert.equal(r.body.docHash, sha256(pdf));
        assert.ok(r.body.docCID && r.body.docCID.length > 20);
        docCID = r.body.docCID;
    });

    test('the document fetched back from IPFS by CID has the on-chain hash', async () => {
        const res = await fetch(`${IPFS_GATEWAY}/ipfs/${docCID}`);
        assert.equal(res.status, 200);
        const bytes = Buffer.from(await res.arrayBuffer());
        const onChain = await api('MOH', 'GET', `/api/licenses/${ID}`);
        assert.equal(sha256(bytes), onChain.body.docHash);
        assert.equal(onChain.body.docCID, docCID);
    });

    test('Hospital verifies the original document: VALID', async () => {
        const r = await api('HOSPITAL', 'POST', `/api/licenses/${ID}/verify`, {}, { name: 'license.pdf', content: pdf });
        assert.equal(r.status, 200);
        assert.equal(r.body.verdict, 'VALID');
        assert.equal(r.body.checks.hashMatch, true);
    });

    test('Hospital verifies a modified document: INVALID', async () => {
        const r = await api('HOSPITAL', 'POST', `/api/licenses/${ID}/verify`, {}, { name: 'license.pdf', content: tamperedPdf });
        assert.equal(r.body.verdict, 'INVALID');
        assert.equal(r.body.checks.hashMatch, false);
        assert.equal(r.body.checks.statusValid, true);
    });
});

describe('license lifecycle and state machine', () => {
    test('Hospital and MOH cannot change a license state', async () => {
        for (const org of ['HOSPITAL', 'MOH']) {
            for (const action of ['suspend', 'revoke']) {
                const r = await api(org, 'POST', `/api/licenses/${ID}/${action}`);
                assert.equal(r.status, 400);
                assert.match(r.body.error, /Access denied/);
            }
        }
        assert.equal((await api('SCFHS', 'GET', `/api/licenses/${ID}`)).body.status, 'ACTIVE');
    });

    test('reinstating an ACTIVE license is rejected', async () => {
        const r = await api('SCFHS', 'POST', `/api/licenses/${ID}/reinstate`);
        assert.equal(r.status, 400);
        assert.match(r.body.error, /Only suspended licenses/);
    });

    test('suspend: ACTIVE -> SUSPENDED, and verification turns INVALID', async () => {
        assert.equal((await api('SCFHS', 'POST', `/api/licenses/${ID}/suspend`)).body.status, 'SUSPENDED');
        const v = await api('MOH', 'POST', `/api/licenses/${ID}/verify`, {}, { name: 'license.pdf', content: pdf });
        assert.equal(v.body.verdict, 'INVALID');
        assert.equal(v.body.checks.hashMatch, true);
        assert.equal(v.body.checks.statusValid, false);
    });

    test('a SUSPENDED license cannot be renewed or suspended again', async () => {
        const renew = await api('SCFHS', 'POST', `/api/licenses/${ID}/renew`, { newExpiryDate: '2030-01-01' });
        assert.equal(renew.status, 400);
        assert.match(renew.body.error, /Only active licenses can be renewed/);
        const again = await api('SCFHS', 'POST', `/api/licenses/${ID}/suspend`);
        assert.equal(again.status, 400);
    });

    test('reinstate: SUSPENDED -> ACTIVE', async () => {
        assert.equal((await api('SCFHS', 'POST', `/api/licenses/${ID}/reinstate`)).body.status, 'ACTIVE');
    });

    test('renew extends the expiry date; an earlier date is rejected', async () => {
        const ok = await api('SCFHS', 'POST', `/api/licenses/${ID}/renew`, { newExpiryDate: '2030-01-01' });
        assert.equal(ok.status, 200);
        assert.equal(ok.body.expiryDate, '2030-01-01');
        const bad = await api('SCFHS', 'POST', `/api/licenses/${ID}/renew`, { newExpiryDate: '2029-01-01' });
        assert.equal(bad.status, 400);
    });

    test('revoke: ACTIVE -> REVOKED', async () => {
        assert.equal((await api('SCFHS', 'POST', `/api/licenses/${ID}/revoke`)).body.status, 'REVOKED');
    });

    test('REVOKED is final: reinstate, renew, suspend, revoke and attach are all rejected', async () => {
        for (const [action, body] of [['reinstate'], ['renew', { newExpiryDate: '2031-01-01' }], ['suspend'], ['revoke']]) {
            const r = await api('SCFHS', 'POST', `/api/licenses/${ID}/${action}`, body);
            assert.equal(r.status, 400, `${action} on a revoked license`);
        }
        const pinsBefore = await pinnedCids();
        const attach = await api('SCFHS', 'POST', `/api/licenses/${ID}/document`, {},
            { name: 'late.pdf', content: Buffer.from(`late document ${RUN}`) });
        assert.equal(attach.status, 400);
        assert.equal((await pinnedCids()).length, pinsBefore.length, 'a rejected attach must not pin a file');
        assert.equal((await api('HOSPITAL', 'GET', `/api/licenses/${ID}`)).body.status, 'REVOKED');
    });

    test('a revoked license verifies as INVALID even with the original document', async () => {
        const r = await api('HOSPITAL', 'POST', `/api/licenses/${ID}/verify`, {}, { name: 'license.pdf', content: pdf });
        assert.equal(r.body.verdict, 'INVALID');
        assert.equal(r.body.checks.hashMatch, true);
        assert.equal(r.body.checks.statusValid, false);
    });
});

describe('audit trail', () => {
    const EXPECTED = ['LicenseIssued', 'DocumentAttached', 'LicenseSuspended', 'LicenseReinstated', 'LicenseRenewed', 'LicenseRevoked'];

    test('SCFHS sees the full ordered history with transaction IDs', async () => {
        const r = await api('SCFHS', 'GET', `/api/licenses/${ID}/history`);
        assert.equal(r.status, 200);
        assert.deepEqual(r.body.timeline.map(e => e.event), EXPECTED);
        assert.ok(r.body.timeline.every(e => /^[a-f0-9]{64}$/.test(e.txId) && e.org === 'SCFHSMSP'));
        assert.equal(new Set(r.body.timeline.map(e => e.txId)).size, EXPECTED.length);
    });

    test('Hospital and MOH see the same events without transaction IDs or raw records', async () => {
        for (const org of ['HOSPITAL', 'MOH']) {
            const r = await api(org, 'GET', `/api/licenses/${ID}/history`);
            assert.equal(r.status, 200);
            assert.deepEqual(r.body.timeline.map(e => e.event), EXPECTED);
            assert.equal(r.body.raw, undefined);
            assert.ok(r.body.timeline.every(e => e.txId === undefined && e.details === undefined));
        }
    });

    test('a transaction ID from the history is confirmed on the ledger; a made-up one is not', async () => {
        const history = await api('SCFHS', 'GET', `/api/licenses/${ID}/history`);
        const txId = history.body.timeline[0].txId;
        const ok = await api('MOH', 'POST', `/api/licenses/${ID}/verify`, { txId });
        assert.equal(ok.body.txCheck.onLedger, true);
        assert.equal(ok.body.txCheck.event, 'LicenseIssued');
        const bad = await api('MOH', 'POST', `/api/licenses/${ID}/verify`, { txId: 'f'.repeat(64) });
        assert.equal(bad.body.txCheck.onLedger, false);
    });
});
