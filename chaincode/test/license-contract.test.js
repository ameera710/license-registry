'use strict';

// Unit tests for LicenseContract (run with: npm test inside chaincode/).
// They cover the two things the project description asks us to prove:
//   1. access control  – only SCFHSMSP can write
//   2. state machine   – only the allowed status transitions succeed
// plus the Member-3 functions: ReadLicense (computed EXPIRED), GetHistory,
// AttachDocument and VerifyDocument.

const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const LicenseContract = require('../lib/license-contract');
const { MockLedger, makeContext } = require('./helpers/mock-context');

const SCFHS = 'SCFHSMSP';
const HOSPITAL = 'HospitalMSP';
const MOH = 'MOHMSP';
const DOC_HASH = 'a'.repeat(64);
const PRACT_HASH = 'c'.repeat(64);

const BASE_ARGS = ['LIC-001', PRACT_HASH, 'Nursing', '2025-01-01', '2026-12-31'];

let contract;
let ledger;

async function issue(now = '2025-06-01T10:00:00Z') {
    const ctx = makeContext(ledger, { mspId: SCFHS, now });
    return JSON.parse(await contract.IssueLicense(ctx, ...BASE_ARGS));
}

beforeEach(() => {
    contract = new LicenseContract();
    ledger = new MockLedger();
});

describe('Access control (MSP ID check)', () => {
    test('SCFHSMSP can issue a license and a LicenseIssued event is emitted', async () => {
        const ctx = makeContext(ledger, { mspId: SCFHS });
        const license = JSON.parse(await contract.IssueLicense(ctx, ...BASE_ARGS));
        assert.equal(license.status, 'ACTIVE');
        assert.equal(license.practitionerHash, PRACT_HASH);
        assert.equal(license.updatedBy, SCFHS);
        assert.equal(ctx.stub.txEvents[0].name, 'LicenseIssued');
        assert.ok(!('practitionerName' in license) && !('practitionerId' in license), 'no clear identity on-chain');
    });

    test('HospitalMSP cannot issue a license', async () => {
        const ctx = makeContext(ledger, { mspId: HOSPITAL });
        await assert.rejects(contract.IssueLicense(ctx, ...BASE_ARGS), /Access denied/);
    });

    test('MOHMSP cannot suspend, renew, revoke or attach a document', async () => {
        await issue();
        const ctx = makeContext(ledger, { mspId: MOH });
        await assert.rejects(contract.SuspendLicense(ctx, 'LIC-001'), /Access denied/);
        await assert.rejects(contract.RenewLicense(ctx, 'LIC-001', '2027-12-31'), /Access denied/);
        await assert.rejects(contract.RevokeLicense(ctx, 'LIC-001'), /Access denied/);
        await assert.rejects(contract.AttachDocument(ctx, 'LIC-001', DOC_HASH, ''), /Access denied/);
    });

    test('every organization can read a license and its history', async () => {
        await issue();
        for (const mspId of [SCFHS, HOSPITAL, MOH]) {
            const ctx = makeContext(ledger, { mspId });
            const license = JSON.parse(await contract.ReadLicense(ctx, 'LIC-001'));
            assert.equal(license.licenseId, 'LIC-001');
            const history = JSON.parse(await contract.GetHistory(ctx, 'LIC-001'));
            assert.equal(history.length, 1);
        }
    });
});

describe('State machine (status transitions)', () => {
    test('ACTIVE -> SUSPENDED -> ACTIVE (suspend then reinstate)', async () => {
        await issue();
        let ctx = makeContext(ledger, { mspId: SCFHS });
        let license = JSON.parse(await contract.SuspendLicense(ctx, 'LIC-001'));
        assert.equal(license.status, 'SUSPENDED');

        ctx = makeContext(ledger, { mspId: SCFHS });
        license = JSON.parse(await contract.ReinstateLicense(ctx, 'LIC-001'));
        assert.equal(license.status, 'ACTIVE');
    });

    test('a suspended license cannot be renewed or suspended again', async () => {
        await issue();
        await contract.SuspendLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001');
        await assert.rejects(
            contract.RenewLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001', '2027-12-31'),
            /Only active licenses can be renewed/);
        await assert.rejects(
            contract.SuspendLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001'),
            /Only active licenses can be suspended/);
    });

    test('an active license cannot be reinstated', async () => {
        await issue();
        await assert.rejects(
            contract.ReinstateLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001'),
            /Only suspended licenses can be reinstated/);
    });

    test('REVOKED is final: no reinstate, renew, suspend or second revoke', async () => {
        await issue();
        const license = JSON.parse(await contract.RevokeLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001'));
        assert.equal(license.status, 'REVOKED');

        await assert.rejects(contract.ReinstateLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001'));
        await assert.rejects(contract.RenewLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001', '2030-01-01'));
        await assert.rejects(contract.SuspendLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001'));
        await assert.rejects(contract.RevokeLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001'), /already revoked/);
    });

    test('renew extends expiryDate and emits LicenseRenewed', async () => {
        await issue();
        const ctx = makeContext(ledger, { mspId: SCFHS });
        const license = JSON.parse(await contract.RenewLicense(ctx, 'LIC-001', '2028-12-31'));
        assert.equal(license.expiryDate, '2028-12-31');
        assert.equal(ctx.stub.txEvents[0].name, 'LicenseRenewed');
    });

    test('duplicate licenseId is rejected', async () => {
        await issue();
        await assert.rejects(issue(), /already exists/);
    });

    test('practitionerHash must be a SHA-256 digest (no clear national ID accepted)', async () => {
        const ctx = makeContext(ledger, { mspId: SCFHS });
        await assert.rejects(contract.IssueLicense(ctx, 'LIC-X', '1010101010', 'Nursing', '2025-01-01', '2026-12-31'), /SHA-256/);
    });

    test('every write stamps updatedBy with the executing MSP', async () => {
        await issue();
        const lic = JSON.parse(await contract.SuspendLicense(makeContext(ledger, { mspId: SCFHS, now: '2025-07-01T10:00:00Z' }), 'LIC-001'));
        assert.equal(lic.updatedBy, SCFHS);
        assert.equal(lic.updatedAt, '2025-07-01T10:00:00.000Z');
    });
});

describe('ReadLicense computes EXPIRED from the transaction timestamp', () => {
    test('before expiryDate the license is ACTIVE', async () => {
        await issue();
        const ctx = makeContext(ledger, { mspId: HOSPITAL, now: '2026-06-01T00:00:00Z' });
        const license = JSON.parse(await contract.ReadLicense(ctx, 'LIC-001'));
        assert.equal(license.status, 'ACTIVE');
    });

    test('after expiryDate the license reads as EXPIRED without changing the ledger', async () => {
        await issue();
        const ctx = makeContext(ledger, { mspId: HOSPITAL, now: '2027-01-01T00:00:00Z' });
        const license = JSON.parse(await contract.ReadLicense(ctx, 'LIC-001'));
        assert.equal(license.status, 'EXPIRED');

        // stored state is untouched (EXPIRED is derived, never written)
        const stored = JSON.parse((await ctx.stub.getState(ctx.stub.createCompositeKey('license', ['LIC-001']))).toString());
        assert.equal(stored.status, 'ACTIVE');
    });

    test('a suspended license is reported SUSPENDED even after expiryDate', async () => {
        await issue();
        await contract.SuspendLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001');
        const ctx = makeContext(ledger, { mspId: MOH, now: '2027-01-01T00:00:00Z' });
        const license = JSON.parse(await contract.ReadLicense(ctx, 'LIC-001'));
        assert.equal(license.status, 'SUSPENDED');
    });

    test('unknown license id throws', async () => {
        await assert.rejects(contract.ReadLicense(makeContext(ledger), 'NOPE'), /does not exist/);
    });
});

describe('ListLicenses', () => {
    test('returns every license with computed status, sorted by id', async () => {
        await issue();
        await contract.IssueLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-000', 'd'.repeat(64), 'Pharmacy', '2020-01-01', '2021-01-01');
        const list = JSON.parse(await contract.ListLicenses(makeContext(ledger, { mspId: HOSPITAL, now: '2026-06-01T00:00:00Z' })));
        assert.deepEqual(list.map(l => [l.licenseId, l.status]), [['LIC-000', 'EXPIRED'], ['LIC-001', 'ACTIVE']]);
    });

    test('empty ledger returns an empty list', async () => {
        assert.deepEqual(JSON.parse(await contract.ListLicenses(makeContext(ledger))), []);
    });
});

describe('GetHistory returns the full audit trail', () => {
    test('one entry per write, in order, with txId and timestamp', async () => {
        await issue('2025-06-01T10:00:00Z');
        await contract.SuspendLicense(makeContext(ledger, { mspId: SCFHS, now: '2025-07-01T10:00:00Z' }), 'LIC-001');
        await contract.ReinstateLicense(makeContext(ledger, { mspId: SCFHS, now: '2025-08-01T10:00:00Z' }), 'LIC-001');

        const history = JSON.parse(await contract.GetHistory(makeContext(ledger, { mspId: MOH }), 'LIC-001'));
        assert.equal(history.length, 3);
        assert.deepEqual(history.map(h => h.value.status), ['ACTIVE', 'SUSPENDED', 'ACTIVE']);
        assert.ok(history.every(h => typeof h.txId === 'string' && h.txId.length > 0));
        assert.equal(history[1].timestamp, '2025-07-01T10:00:00.000Z');
    });

    test('history of an unknown license throws', async () => {
        await assert.rejects(contract.GetHistory(makeContext(ledger), 'NOPE'), /does not exist/);
    });
});

describe('AttachDocument / VerifyDocument', () => {
    test('SCFHSMSP attaches a document hash and VerifyDocument reports a match', async () => {
        await issue();
        const ctx = makeContext(ledger, { mspId: SCFHS });
        const license = JSON.parse(await contract.AttachDocument(ctx, 'LIC-001', DOC_HASH.toUpperCase(), 'QmFakeCid'));
        assert.equal(license.docHash, DOC_HASH);
        assert.equal(license.docCID, 'QmFakeCid');
        assert.equal(ctx.stub.txEvents[0].name, 'DocumentAttached');

        const report = JSON.parse(await contract.VerifyDocument(makeContext(ledger, { mspId: HOSPITAL }), 'LIC-001', DOC_HASH));
        assert.equal(report.match, true);
        assert.equal(report.hasDocument, true);
        assert.equal(report.status, 'ACTIVE');
    });

    test('a tampered document (different hash) does not match', async () => {
        await issue();
        await contract.AttachDocument(makeContext(ledger, { mspId: SCFHS }), 'LIC-001', DOC_HASH, '');
        const report = JSON.parse(await contract.VerifyDocument(makeContext(ledger, { mspId: HOSPITAL }), 'LIC-001', 'b'.repeat(64)));
        assert.equal(report.match, false);
        assert.equal(report.storedHash, DOC_HASH);
    });

    test('verifying a license with no attached document reports hasDocument=false', async () => {
        await issue();
        const report = JSON.parse(await contract.VerifyDocument(makeContext(ledger, { mspId: HOSPITAL }), 'LIC-001', DOC_HASH));
        assert.equal(report.hasDocument, false);
        assert.equal(report.match, false);
    });

    test('invalid hash format and revoked licenses are rejected', async () => {
        await issue();
        await assert.rejects(contract.AttachDocument(makeContext(ledger, { mspId: SCFHS }), 'LIC-001', 'not-a-hash', ''), /SHA-256/);
        await assert.rejects(contract.VerifyDocument(makeContext(ledger), 'LIC-001', 'xyz'), /SHA-256/);

        await contract.RevokeLicense(makeContext(ledger, { mspId: SCFHS }), 'LIC-001');
        await assert.rejects(contract.AttachDocument(makeContext(ledger, { mspId: SCFHS }), 'LIC-001', DOC_HASH, ''), /revoked/);
    });
});

describe('Private data collection', () => {
    const PRIVATE = { privateData: JSON.stringify({ practitionerName: 'Sara Ahmed', practitionerId: '1010101010' }) };

    test('private data is written through transient input and readable by SCFHS only', async () => {
        await issue();
        const ctx = makeContext(ledger, { mspId: SCFHS, transient: PRIVATE });
        const result = JSON.parse(await contract.SavePrivateLicenseData(ctx, 'LIC-001'));
        assert.equal(result.saved, true);
        assert.equal(ledger.privateData.get('licensePrivateCollection').size, 1);

        const read = JSON.parse(await contract.ReadPrivateLicenseData(makeContext(ledger, { mspId: SCFHS }), 'LIC-001'));
        assert.equal(read.practitionerName, 'Sara Ahmed');
        assert.equal(read.practitionerId, '1010101010');

        await assert.rejects(contract.ReadPrivateLicenseData(makeContext(ledger, { mspId: HOSPITAL }), 'LIC-001'), /Access denied/);
        await assert.rejects(contract.ReadPrivateLicenseData(makeContext(ledger, { mspId: MOH }), 'LIC-001'), /Access denied/);
    });

    test('the public license never contains the private fields', async () => {
        await issue();
        await contract.SavePrivateLicenseData(makeContext(ledger, { mspId: SCFHS, transient: PRIVATE }), 'LIC-001');
        const pub = JSON.parse(await contract.ReadLicense(makeContext(ledger, { mspId: HOSPITAL }), 'LIC-001'));
        assert.ok(!('practitionerName' in pub) && !('practitionerId' in pub));
    });

    test('missing / malformed transient data and unknown license are rejected', async () => {
        await issue();
        await assert.rejects(contract.SavePrivateLicenseData(makeContext(ledger, { mspId: SCFHS }), 'LIC-001'), /transient/);
        await assert.rejects(contract.SavePrivateLicenseData(makeContext(ledger, { mspId: SCFHS, transient: { privateData: '{"x":1}' } }), 'LIC-001'), /practitionerName/);
        await assert.rejects(contract.SavePrivateLicenseData(makeContext(ledger, { mspId: SCFHS, transient: PRIVATE }), 'NOPE'), /does not exist/);
        await assert.rejects(contract.SavePrivateLicenseData(makeContext(ledger, { mspId: HOSPITAL, transient: PRIVATE }), 'LIC-001'), /Access denied/);
    });
});
