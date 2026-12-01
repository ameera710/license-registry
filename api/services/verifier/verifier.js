'use strict';

/**
 * Document / license verifier.
 *
 * Builds the verification report shown on the Verify page:
 *   1. SHA-256 of the uploaded file  vs  docHash stored on the ledger
 *   2. current status (EXPIRED is computed by the chaincode from tx time)
 *   3. the last transaction on the license and who executed it
 *   4. optionally: does a given Transaction ID exist in this license's ledger history
 */

const crypto = require('node:crypto');
const { describeHistory } = require('./history');

const decoder = new TextDecoder();

function sha256Hex(buffer) {
    return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function evaluateJson(contract, fn, ...args) {
    const bytes = await contract.evaluateTransaction(fn, ...args);
    return JSON.parse(decoder.decode(bytes));
}

/**
 * @param contract  Fabric contract (real or mock) for the calling org
 * @param licenseId license to verify
 * @param opts      { fileBuffer?: Buffer, docHash?: string, txId?: string }
 */
async function buildReport(contract, licenseId, opts = {}) {
    const providedHash = opts.fileBuffer ? sha256Hex(opts.fileBuffer) : (opts.docHash || '').toLowerCase();

    const license = await evaluateJson(contract, 'ReadLicense', licenseId);
    const rawHistory = await evaluateJson(contract, 'GetHistory', licenseId);
    const timeline = describeHistory(rawHistory);
    const last = timeline[timeline.length - 1];

    let document = null;
    if (providedHash) {
        document = await evaluateJson(contract, 'VerifyDocument', licenseId, providedHash);
    }

    let txCheck = null;
    if (opts.txId) {
        const found = timeline.find(t => t.txId === opts.txId);
        txCheck = { txId: opts.txId, onLedger: Boolean(found), event: found ? found.event : null, timestamp: found ? found.timestamp : null };
    }

    const checks = {
        hashMatch: document ? document.match : null,
        statusValid: license.status === 'ACTIVE',
        lastTxBySCFHS: last ? last.org === 'SCFHSMSP' : false,
        txIdOnLedger: txCheck ? txCheck.onLedger : null,
    };

    const required = [checks.statusValid, checks.lastTxBySCFHS];
    if (checks.hashMatch !== null) required.push(checks.hashMatch);
    if (checks.txIdOnLedger !== null) required.push(checks.txIdOnLedger);

    return {
        licenseId,
        verdict: required.every(Boolean) ? 'VALID' : 'INVALID',
        checkedAt: new Date().toISOString(),
        license: {
            status: license.status,
            specialty: license.specialty,
            practitionerHash: license.practitionerHash,
            issueDate: license.issueDate,
            expiryDate: license.expiryDate,
            docCID: license.docCID || '',
        },
        issuer: 'SCFHSMSP',
        document: document && {
            providedHash: document.providedHash,
            storedHash: document.storedHash,
            hasDocument: document.hasDocument,
            match: document.match,
        },
        lastTransaction: last ? { txId: last.txId, timestamp: last.timestamp, event: last.event, org: last.org } : null,
        txCheck,
        checks,
        historyLength: timeline.length,
    };
}

module.exports = { buildReport, sha256Hex };
