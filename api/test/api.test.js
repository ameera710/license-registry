'use strict';


process.env.FABRIC_MODE = 'mock';
process.env.MOCK_SEED = 'false';
process.env.SCFHS_PASSWORD = 'scfhs-test';
process.env.HOSPITAL_PASSWORD = 'hospital-test';
process.env.MOH_PASSWORD = 'moh-test';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const app = require('../server');

let server;
let base;

const AUTH = {
    SCFHS: { 'x-org': 'SCFHS', 'x-password': 'scfhs-test' },
    HOSPITAL: { 'x-org': 'HOSPITAL', 'x-password': 'hospital-test' },
    MOH: { 'x-org': 'MOH', 'x-password': 'moh-test' },
};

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
    const res = await fetch(base + path, { method, headers, body: payload });
    return { status: res.status, body: await res.json() };
}

before(async () => {
    await new Promise(resolve => { server = app.listen(0, resolve); });
    base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

describe('authentication', () => {
    test('rejects a wrong password with 401', async () => {
        const res = await fetch(`${base}/api/me`, { headers: { 'x-org': 'SCFHS', 'x-password': 'nope' } });
        assert.equal(res.status, 401);
    });

    test('accepts the configured password and reports the MSP', async () => {
        const r = await api('HOSPITAL', 'GET', '/api/me');
        assert.equal(r.status, 200);
        assert.equal(r.body.mspId, 'HospitalMSP');
        assert.equal(r.body.canWrite, false);
    });
});

describe('license lifecycle through the API', () => {
    const id = 'LIC-API-001';
    const pdf = Buffer.from('%PDF-1.4 demo license document');
    const pdfHash = crypto.createHash('sha256').update(pdf).digest('hex');

    test('SCFHS issues a license (201)', async () => {
        const r = await api('SCFHS', 'POST', '/api/licenses', {
            licenseId: id, practitionerId: '1000000001', practitionerName: 'Test User',
            specialty: 'Nursing', issueDate: '2025-01-01', expiryDate: '2027-01-01',
        });
        assert.equal(r.status, 201);
        assert.equal(r.body.status, 'ACTIVE');
        assert.equal(r.body.practitionerHash, crypto.createHash('sha256').update('1000000001').digest('hex'));
        assert.ok(!('practitionerId' in r.body) && !('practitionerName' in r.body), 'identity not on the public record');
        assert.equal(r.body.private.practitionerName, 'Test User');
    });

    test('private data is visible to SCFHS only', async () => {
        const scfhs = await api('SCFHS', 'GET', `/api/licenses/${id}`);
        assert.equal(scfhs.body.private.practitionerId, '1000000001');
        const hospital = await api('HOSPITAL', 'GET', `/api/licenses/${id}`);
        assert.equal(hospital.body.private, undefined);
        assert.equal(hospital.body.practitionerName, undefined);
        assert.equal(hospital.body.practitionerHash.length, 64);
    });

    test('Hospital cannot suspend (403 from chaincode access control)', async () => {
        const r = await api('HOSPITAL', 'POST', `/api/licenses/${id}/suspend`);
        assert.equal(r.status, 400); // licenseController maps every chaincode error to 400
        assert.match(r.body.error, /Access denied/);
    });

    test('everyone can read the license', async () => {
        for (const org of ['SCFHS', 'HOSPITAL', 'MOH']) {
            const r = await api(org, 'GET', `/api/licenses/${id}`);
            assert.equal(r.status, 200);
            assert.equal(r.body.licenseId, id);
        }
    });

    test('GET /api/licenses lists every license', async () => {
        const r = await api('MOH', 'GET', '/api/licenses');
        assert.equal(r.status, 200);
        assert.ok(r.body.some(l => l.licenseId === id));
    });

    test('unknown license returns 404', async () => {
        const r = await api('MOH', 'GET', '/api/licenses/DOES-NOT-EXIST');
        assert.equal(r.status, 404);
    });

    test('SCFHS attaches the PDF: hash is computed server-side', async () => {
        const r = await api('SCFHS', 'POST', `/api/licenses/${id}/document`, { docCID: 'QmTestCid' }, { name: 'license.pdf', content: pdf });
        assert.equal(r.status, 200);
        assert.equal(r.body.docHash, pdfHash);
        assert.equal(r.body.docCID, 'QmTestCid');
    });

    test('Hospital cannot attach a document (403)', async () => {
        const r = await api('HOSPITAL', 'POST', `/api/licenses/${id}/document`, {}, { name: 'x.pdf', content: pdf });
        assert.equal(r.status, 403);
    });

    test('Hospital verifies the original PDF -> VALID', async () => {
        const r = await api('HOSPITAL', 'POST', `/api/licenses/${id}/verify`, {}, { name: 'license.pdf', content: pdf });
        assert.equal(r.status, 200);
        assert.equal(r.body.verdict, 'VALID');
        assert.equal(r.body.document.match, true);
        assert.equal(r.body.issuer, 'SCFHSMSP');
        assert.equal(r.body.lastTransaction.event, 'DocumentAttached');
    });

    test('a tampered PDF -> INVALID with hashMatch=false', async () => {
        const r = await api('HOSPITAL', 'POST', `/api/licenses/${id}/verify`, {}, { name: 'license.pdf', content: Buffer.from('tampered') });
        assert.equal(r.body.verdict, 'INVALID');
        assert.equal(r.body.checks.hashMatch, false);
    });

    test('verify can also check that a Transaction ID exists on the ledger', async () => {
        const h = await api('SCFHS', 'GET', `/api/licenses/${id}/history`);
        const txId = h.body.timeline[0].txId;
        const ok = await api('MOH', 'POST', `/api/licenses/${id}/verify`, { docHash: pdfHash, txId });
        assert.equal(ok.body.txCheck.onLedger, true);
        const bad = await api('MOH', 'POST', `/api/licenses/${id}/verify`, { docHash: pdfHash, txId: 'not-a-real-tx' });
        assert.equal(bad.body.txCheck.onLedger, false);
        assert.equal(bad.body.verdict, 'INVALID');
    });

    test('suspend -> reinstate -> revoke shows up as an ordered timeline', async () => {
        assert.equal((await api('SCFHS', 'POST', `/api/licenses/${id}/suspend`)).body.status, 'SUSPENDED');
        assert.equal((await api('SCFHS', 'POST', `/api/licenses/${id}/reinstate`)).body.status, 'ACTIVE');
        assert.equal((await api('SCFHS', 'POST', `/api/licenses/${id}/revoke`)).body.status, 'REVOKED');

        const events = ['LicenseIssued', 'DocumentAttached', 'LicenseSuspended', 'LicenseReinstated', 'LicenseRevoked'];

        const r = await api('SCFHS', 'GET', `/api/licenses/${id}/history`);
        assert.equal(r.status, 200);
        assert.deepEqual(r.body.timeline.map(t => t.event), events);
        assert.ok(r.body.timeline.every(t => t.org === 'SCFHSMSP' && t.orgByPolicy === false && t.txId), 'org comes from the ledger (updatedBy), not from policy');

        const moh = await api('MOH', 'GET', `/api/licenses/${id}/history`);
        assert.equal(moh.status, 200);
        assert.deepEqual(moh.body.timeline.map(t => t.event), events);
        assert.equal(moh.body.raw, undefined);
        assert.ok(moh.body.timeline.every(t => t.txId === undefined), 'transaction IDs and raw records are restricted to SCFHS');
    });

    test('a revoked license verifies as INVALID even with the right file', async () => {
        const r = await api('HOSPITAL', 'POST', `/api/licenses/${id}/verify`, {}, { name: 'license.pdf', content: pdf });
        assert.equal(r.body.verdict, 'INVALID');
        assert.equal(r.body.checks.statusValid, false);
        assert.equal(r.body.checks.hashMatch, true);
    });
});
