'use strict';

/**
 * Mock gateway: runs the REAL chaincode (chaincode/lib/license-contract.js)
 * against an in-memory ledger, so the API and the web UI can be developed and
 * demonstrated without a running Fabric network.
 *
 * Enabled with FABRIC_MODE=mock. Never use it for the real deployment.
 */

const path = require('node:path');
const { ORGS } = require('../../config/orgs');

const CHAINCODE_DIR = path.resolve(__dirname, '..', '..', '..', 'chaincode');
const LicenseContract = require(path.join(CHAINCODE_DIR, 'lib', 'license-contract'));
const { MockLedger, makeContext } = require(path.join(CHAINCODE_DIR, 'test', 'helpers', 'mock-context'));

const ledger = new MockLedger();
const contract = new LicenseContract();

async function invoke(mspId, fn, args, opts = {}) {
    if (typeof contract[fn] !== 'function' || fn.startsWith('_')) {
        throw new Error(`Unknown chaincode function: ${fn}`);
    }
    const ctx = makeContext(ledger, { mspId, transient: opts.transient });
    const result = await contract[fn](ctx, ...args.map(a => (a === undefined || a === null ? '' : String(a))));
    return Buffer.from(result == null ? '' : String(result));
}

function mockContract(org) {
    return {
        submitTransaction: (fn, ...args) => invoke(org.mspId, fn, args),
        evaluateTransaction: (fn, ...args) => invoke(org.mspId, fn, args),
        // minimal version of Contract.submit({ arguments, transient }) used for private data
        submit: (fn, { arguments: args = [], transient } = {}) => invoke(org.mspId, fn, args, { transient }),
    };
}

async function seedDemoData() {
    if (ledger.state.size > 0) return;
    const scfhs = ORGS.SCFHS.mspId;
    const run = (fn, ...args) => invoke(scfhs, fn, args);

    await run('IssueLicense', 'LIC-2024-001', '1012345678', 'Sara Al-Qahtani', 'Nursing', '2024-01-15', '2027-01-15');
    await run('AttachDocument', 'LIC-2024-001',
        '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08', 'QmDemoCidLic2024001');

    await run('IssueLicense', 'LIC-2023-007', '1098765432', 'Khalid Al-Harbi', 'Pharmacy', '2023-03-01', '2024-03-01');

    await run('IssueLicense', 'LIC-2022-003', '1055555555', 'Noura Al-Otaibi', 'Radiology', '2022-06-10', '2026-06-10');
    await run('RenewLicense', 'LIC-2022-003', '2028-06-10');
    await run('SuspendLicense', 'LIC-2022-003');

    await run('IssueLicense', 'LIC-2021-009', '1077777777', 'Fahad Al-Dossari', 'Dentistry', '2021-09-01', '2026-09-01');
    await run('SuspendLicense', 'LIC-2021-009');
    await run('ReinstateLicense', 'LIC-2021-009');
    await run('RevokeLicense', 'LIC-2021-009');
}

async function getContract(orgKey) {
    const org = ORGS[orgKey];
    if (!org) {
        throw new Error(`Unknown organization: ${orgKey}`);
    }
    if (process.env.MOCK_SEED !== 'false') {
        await seedDemoData();
    }
    return mockContract(org);
}

module.exports = { getContract, ledger };
