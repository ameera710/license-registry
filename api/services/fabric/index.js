'use strict';

// Single entry point for controllers: real Fabric Gateway by default,
// in-memory mock when FABRIC_MODE=mock (development / UI demo only).
const MODE = (process.env.FABRIC_MODE || 'fabric').toLowerCase();

if (MODE === 'mock') {
    console.warn('[fabric] FABRIC_MODE=mock -> using in-memory ledger (no real network)');
    module.exports = require('./mock-gateway');
} else {
    module.exports = require('./gateway');
}

module.exports.MODE = MODE;
