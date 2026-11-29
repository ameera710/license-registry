'use strict';

const grpc = require('@grpc/grpc-js');
const { connect, hash, signers } = require('@hyperledger/fabric-gateway');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { ORGS } = require('../../config/orgs');

const CHANNEL_NAME = 'licensechannel';
const CHAINCODE_NAME = 'license-registry';

// One open connection per organization, reused across requests
const contracts = {};

async function getFirstDirFileName(dirPath) {
    const files = await fs.readdir(dirPath);
    const file = files[0];
    if (!file) {
        throw new Error(`No files in directory: ${dirPath}`);
    }
    return path.join(dirPath, file);
}

async function newGrpcConnection(org) {
    const tlsRootCert = await fs.readFile(path.join(org.cryptoPath, 'peers', org.peerHostAlias, 'tls', 'ca.crt'));
    const tlsCredentials = grpc.credentials.createSsl(tlsRootCert);
    return new grpc.Client(org.peerEndpoint, tlsCredentials, {
        'grpc.ssl_target_name_override': org.peerHostAlias,
    });
}

async function newIdentity(org) {
    const certPath = await getFirstDirFileName(path.join(org.cryptoPath, 'users', org.user, 'msp', 'signcerts'));
    const credentials = await fs.readFile(certPath);
    return { mspId: org.mspId, credentials }; 
}

async function newSigner(org) {
    const keyPath = await getFirstDirFileName(path.join(org.cryptoPath, 'users', org.user, 'msp', 'keystore'));
    const privateKeyPem = await fs.readFile(keyPath);
    const privateKey = crypto.createPrivateKey(privateKeyPem);
    return signers.newPrivateKeySigner(privateKey);
}

async function getContract(orgKey) {
    const org = ORGS[orgKey];
    if (!org) {
        throw new Error(`Unknown organization: ${orgKey}`);
    }

    if (!contracts[orgKey]) {
        const client = await newGrpcConnection(org);
        const gateway = connect({
            client,
            identity: await newIdentity(org),
            signer: await newSigner(org),
            hash: hash.sha256,
        });
        contracts[orgKey] = gateway.getNetwork(CHANNEL_NAME).getContract(CHAINCODE_NAME);
    }

    return contracts[orgKey];
}

module.exports = { getContract };