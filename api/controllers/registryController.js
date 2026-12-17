'use strict';

const { getContract } = require('../services/fabric');
const { describeHistory } = require('../services/verifier/history');
const { buildReport, sha256Hex } = require('../services/verifier/verifier');
const { readPrivateData } = require('../services/privacy');
const { ORGS } = require('../config/orgs');
const { addFile } = require('../services/ipfs/ipfs');

const canReadPrivate = org => ORGS[org] && ORGS[org].mspId === 'SCFHSMSP';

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
        const license = JSON.parse(decoder.decode(result));
        if (canReadPrivate(req.org)) {
            license.private = await readPrivateData(contract, req.params.id);
        }
        res.json(license);
    } catch (err) {
        res.status(statusFor(err)).json({ error: errorMessage(err) });
    }
}

async function listLicenses(req, res) {
    try {
        const contract = await getContract(req.org);
        const result = await contract.evaluateTransaction('ListLicenses');
        const licenses = JSON.parse(decoder.decode(result));
        if (canReadPrivate(req.org)) {
            await Promise.all(licenses.map(async l => { l.private = await readPrivateData(contract, l.licenseId); }));
        }
        res.json(licenses);
    } catch (err) {
        res.status(statusFor(err)).json({ error: errorMessage(err) });
    }
}

async function getHistory(req, res) {
    try {
        const contract = await getContract(req.org);
        const result = await contract.evaluateTransaction('GetHistory', req.params.id);
        const raw = JSON.parse(decoder.decode(result));
        const timeline = describeHistory(raw);
        if (!canReadPrivate(req.org)) {
          
            res.json({
                licenseId: req.params.id,
                timeline: timeline.map(({ timestamp, event, status, org, orgByPolicy }) => ({
                    timestamp, event, status, org, orgByPolicy,
                })),
            });
        } else {
            res.json({ licenseId: req.params.id, timeline, raw });
        }
    } catch (err) {
        res.status(statusFor(err)).json({ error: errorMessage(err) });
    }
}

async function attachDocument(req, res) {
    try {
        if (!canReadPrivate(req.org)) {
            return res.status(403).json({ error: 'Access denied: only SCFHSMSP can modify licenses' });
        }
        const contract = await getContract(req.org);
        const current = JSON.parse(decoder.decode(await contract.evaluateTransaction('ReadLicense', req.params.id)));
        if (current.status === 'REVOKED') {
            return res.status(400).json({ error: 'Cannot attach a document to a revoked license' });
        }

        const docHash = req.file ? sha256Hex(req.file.buffer) : (req.body.docHash || '');

        let docCID = req.body.docCID || '';
        if (!docCID && req.file) {
            docCID = await addFile(req.file.buffer, req.file.originalname);
        }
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
    res.json({ org: req.org, mspId: ORGS[req.org].mspId, canWrite: ORGS[req.org].mspId === 'SCFHSMSP' });
}

module.exports = { readLicense, listLicenses, getHistory, attachDocument, verifyLicense, whoAmI };
