'use strict';

const path = require('node:path');


const ORGS_ROOT = path.resolve(__dirname, '..', '..', 'network', 'fabric', 'organizations', 'peerOrganizations');

const ORGS = {
    SCFHS: {
        mspId: 'SCFHSMSP',
        peerEndpoint: 'localhost:7051',
        peerHostAlias: 'peer0.org1.example.com',
        cryptoPath: path.join(ORGS_ROOT, 'org1.example.com'),
        user: 'User1@org1.example.com',
    },
    HOSPITAL: {
        mspId: 'HospitalMSP',
        peerEndpoint: 'localhost:9051',
        peerHostAlias: 'peer0.org2.example.com',
        cryptoPath: path.join(ORGS_ROOT, 'org2.example.com'),
        user: 'User1@org2.example.com',
    },
    MOH: {
        mspId: 'MOHMSP',
        peerEndpoint: 'localhost:11051',
        peerHostAlias: 'peer0.org3.example.com',
        cryptoPath: path.join(ORGS_ROOT, 'org3.example.com'),
        user: 'User1@org3.example.com',
    },
};

module.exports = { ORGS };