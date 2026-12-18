'use strict';

const crypto = require('node:crypto');
const { ORGS } = require('../config/orgs');

function safeEqual(a, b) {
    const bufA = Buffer.from(a || '');
    const bufB = Buffer.from(b || '');
    return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function authenticate(req, res, next) {
    const org = req.header('x-org');
    const password = req.header('x-password');

    const expected = process.env[`${org}_PASSWORD`];
    if (!ORGS[org] || !expected || !safeEqual(password, expected)) {
        return res.status(401).json({ error: 'Invalid organization or password' });
    }
    req.org = org;
    next();
}

module.exports = { authenticate };