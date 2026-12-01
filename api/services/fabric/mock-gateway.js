'use strict';

/**
 * Mock gateway: runs the REAL chaincode (chaincode/lib/license-contract.js)
 * against an in-memory ledger, so the API and the web UI can be developed and
 * demonstrated without a running Fabric network.
 *
 * Enabled with FABRIC_MODE=mock. Never use it for the real deployment.
 */

const { ORGS } = require('../../config/orgs');
const LicenseContract = require('../../../chaincode/lib/license-contract');
const { MockLedger, makeContext } = require('../../../chaincode/test/helpers/mock-context');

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
        // Mirrors Contract.submit(name, { arguments, transientData, endorsingOrganizations })
        // of @hyperledger/fabric-gateway. Only transientData is honoured, exactly like the real SDK.
        submit: (fn, { arguments: args = [], transientData } = {}) => invoke(org.mspId, fn, args, { transient: transientData }),
    };
}

async function seedDemoData() {
    if (ledger.state.size > 0) return;
    const crypto = require('node:crypto');
    const scfhs = ORGS.SCFHS.mspId;
    const run = (fn, ...args) => invoke(scfhs, fn, args);
    const h = id => crypto.createHash('sha256').update(id).digest('hex');
    const priv = (id, practitionerName, practitionerId) => invoke(scfhs, 'SavePrivateLicenseData', [id],
        { transient: { privateData: JSON.stringify({ practitionerName, practitionerId }) } });

    await run('IssueLicense', 'LIC-2024-001', h('1012345678'), 'Nursing', '2024-01-15', '2027-01-15');
    await priv('LIC-2024-001', 'سارة أحمد القحطاني', '1012345678');
    await run('AttachDocument', 'LIC-2024-001',
        '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08', 'QmDemoCidLic2024001');

    await run('IssueLicense', 'LIC-2024-015', h('1023456789'), 'Cardiology', '2024-05-20', '2027-05-20');
    await priv('LIC-2024-015', 'محمد خالد الشمري', '1023456789');
    await run('AttachDocument', 'LIC-2024-015',
        '2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae', 'QmDemoCidLic2024015');

    await run('IssueLicense', 'LIC-2023-007', h('1098765432'), 'Pharmacy', '2023-03-01', '2024-03-01');
    await priv('LIC-2023-007', 'خالد محمد الحربي', '1098765432');

    await run('IssueLicense', 'LIC-2022-003', h('1055555555'), 'Radiology', '2022-06-10', '2026-06-10');
    await priv('LIC-2022-003', 'نورة سعد العتيبي', '1055555555');
    await run('RenewLicense', 'LIC-2022-003', '2028-06-10');
    await run('SuspendLicense', 'LIC-2022-003');

    await run('IssueLicense', 'LIC-2025-002', h('1066666666'), 'Physiotherapy', '2025-02-01', '2028-02-01');
    await priv('LIC-2025-002', 'ريم فيصل الزهراني', '1066666666');

    await run('IssueLicense', 'LIC-2021-009', h('1077777777'), 'Dentistry', '2021-09-01', '2026-09-01');
    await priv('LIC-2021-009', 'فهد عبدالله الدوسري', '1077777777');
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
