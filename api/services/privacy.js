'use strict';

/**
 * Privacy helpers (Member 3 / review point 4).
 *  - hashPractitionerId: the only practitioner identifier stored on-chain.
 *  - savePrivateData / readPrivateData: SCFHS-only private data collection,
 *    sent as TRANSIENT input so it never appears in the transaction arguments
 *    that every channel member can read in the blocks.
 */
const crypto = require('node:crypto');

const decoder = new TextDecoder();

function hashPractitionerId(practitionerId) {
    if (!practitionerId || !String(practitionerId).trim()) {
        throw new Error('practitionerId is required');
    }
    return crypto.createHash('sha256').update(String(practitionerId).trim()).digest('hex');
}

async function savePrivateData(contract, licenseId, { practitionerName, practitionerId, phone }) {
    if (!practitionerName || !String(practitionerName).trim()) {
        throw new Error('practitionerName is required');
    }
    const payload = Buffer.from(JSON.stringify({ practitionerName, practitionerId, phone: phone || '' }));
    // @hyperledger/fabric-gateway option names: arguments, transientData, endorsingOrganizations.
    return contract.submit('SavePrivateLicenseData', {
        arguments: [licenseId],
        transientData: { privateData: payload },
        endorsingOrganizations: ['SCFHSMSP'],
    });
}

/** Returns the private record for SCFHS callers, or null when not available. */
async function readPrivateData(contract, licenseId) {
    try {
        const bytes = await contract.evaluateTransaction('ReadPrivateLicenseData', licenseId);
        return JSON.parse(decoder.decode(bytes));
    } catch (err) {
        return null;
    }
}

module.exports = { hashPractitionerId, savePrivateData, readPrivateData };
