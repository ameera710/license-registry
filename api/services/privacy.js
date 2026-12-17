'use strict';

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
    return contract.submit('SavePrivateLicenseData', {
        arguments: [licenseId],
        transientData: { privateData: payload },
        endorsingOrganizations: ['SCFHSMSP'],
    });
}

async function readPrivateData(contract, licenseId) {
    try {
        const bytes = await contract.evaluateTransaction('ReadPrivateLicenseData', licenseId);
        return JSON.parse(decoder.decode(bytes));
    } catch (err) {
        return null;
    }
}

module.exports = { hashPractitionerId, savePrivateData, readPrivateData };
