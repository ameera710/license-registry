'use strict';

// Member 3 endpoints: read, history, document attach and verification.
// Writes go through submitTransaction (ordered + committed), reads through
// evaluateTransaction (query on one peer, nothing written to the ledger).

const { getContract } = require('../services/fabric');
const { describeHistory } = require('../services/verifier/history');
const { buildReport, sha256Hex } = require('../services/verifier/verifier');

const decoder = new TextDecoder();

function errorMessage(err) {
    return err.details?.[0]?.message || err.message;
}

function statusFor(err) {
    const msg = errorMessage(err) || '';
    if (/does not exist/i.test(msg)) return 404;
    if (/Access denied/i.test(msg)) return 403;
    return 400;
}

async function readLicense(req, res) {
    try {
        const contract = await getContract(req.org);
        const result = await contract.evaluateTransaction('ReadLicense', req.params.id);
        res.json(JSON.parse(decoder.decode(result)));
    } catch (err) {
        res.status(statusFor(err)).json({ error: errorMessage(err) });
    }
}

async function listLicenses(req, res) {
    try {
        const contract = await getContract(req.org);
        const result = await contract.evaluateTransaction('ListLicenses');
        res.json(JSON.parse(decoder.decode(result)));
    } catch (err) {
        res.status(statusFor(err)).json({ error: errorMessage(err) });
    }
}

async function getHistory(req, res) {
    try {
        const contract = await getContract(req.org);
        const result = await contract.evaluateTransaction('GetHistory', req.params.id);
        const raw = JSON.parse(decoder.decode(result));
        res.json({ licenseId: req.params.id, timeline: describeHistory(raw), raw });
    } catch (err) {
        res.status(statusFor(err)).json({ error: errorMessage(err) });
    }
}

async function attachDocument(req, res) {
    try {
        const docHash = req.file ? sha256Hex(req.file.buffer) : (req.body.docHash || '');
        // docCID is filled by the IPFS service once the file is pinned; until
        // then the caller may pass it explicitly (or leave it empty).
        const docCID = req.body.docCID || '';
        const contract = await getContract(req.org);
        const result = await contract.submitTransaction('AttachDocument', req.params.id, docHash, docCID);
        res.status(200).json({ ...JSON.parse(decoder.decode(result)), fileName: req.file?.originalname || null });
    } catch (err) {
        res.status(statusFor(err)).json({ error: errorMessage(err) });
    }
}

async function verifyLicense(req, res) {
    try {
        const contract = await getContract(req.org);
        const report = await buildReport(contract, req.params.id, {
            fileBuffer: req.file?.buffer,
            docHash: req.body?.docHash,
            txId: req.body?.txId,
        });
        res.json({ ...report, verifiedBy: req.org, fileName: req.file?.originalname || null });
    } catch (err) {
        res.status(statusFor(err)).json({ error: errorMessage(err) });
    }
}

function whoAmI(req, res) {
    const { ORGS } = require('../config/orgs');
    res.json({ org: req.org, mspId: ORGS[req.org].mspId, canWrite: ORGS[req.org].mspId === 'SCFHSMSP' });
}

module.exports = { readLicense, listLicenses, getHistory, attachDocument, verifyLicense, whoAmI };
