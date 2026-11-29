'use strict';

const { getContract } = require('../services/fabric/gateway');

const decoder = new TextDecoder();

function errorMessage(err) {
    return err.details?.[0]?.message || err.message;
}

async function issueLicense(req, res) {
    try {
        const { licenseId, practitionerId, practitionerName, specialty, issueDate, expiryDate } = req.body;
        const contract = await getContract(req.org);
        const result = await contract.submitTransaction(
            'IssueLicense', licenseId, practitionerId, practitionerName, specialty, issueDate, expiryDate
        );
        res.status(201).json(JSON.parse(decoder.decode(result)));
    } catch (err) {
        res.status(400).json({ error: errorMessage(err) });
    }
}

async function renewLicense(req, res) {
    try {
        const contract = await getContract(req.org);
        const result = await contract.submitTransaction(
            'RenewLicense', req.params.id, req.body.newExpiryDate
        );
        res.status(200).json(JSON.parse(decoder.decode(result)));
    } catch (err) {
        res.status(400).json({ error: errorMessage(err) });
    }
}

async function suspendLicense(req, res) {
    try {
        const contract = await getContract(req.org);
        const result = await contract.submitTransaction(
            'SuspendLicense', req.params.id
        );
        res.status(200).json(JSON.parse(decoder.decode(result)));
    } catch (err) {
        res.status(400).json({ error: errorMessage(err) });
    }
}

async function reinstateLicense(req, res) {
    try {
        const contract = await getContract(req.org);
        const result = await contract.submitTransaction(
            'ReinstateLicense', req.params.id
        );
        res.status(200).json(JSON.parse(decoder.decode(result)));
    } catch (err) {
        res.status(400).json({ error: errorMessage(err) });
    }
}

async function revokeLicense(req, res) {
    try {
        const contract = await getContract(req.org);
        const result = await contract.submitTransaction(
            'RevokeLicense', req.params.id
        );
        res.status(200).json(JSON.parse(decoder.decode(result)));
    } catch (err) {
        res.status(400).json({ error: errorMessage(err) });
    }
}

module.exports = { issueLicense, renewLicense, suspendLicense, reinstateLicense, revokeLicense };