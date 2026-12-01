'use strict';

const crypto = require('node:crypto');
const { WorkloadModuleBase } = require('@hyperledger/caliper-core');

/** Submits IssueLicense transactions with unique ids: <prefix>-<worker>-<n>. */
class IssueLicenseWorkload extends WorkloadModuleBase {
    constructor() {
        super();
        this.txIndex = 0;
    }

    async submitTransaction() {
        this.txIndex += 1;
        const licenseId = `CAL-${this.roundArguments.prefix}-${this.workerIndex}-${this.txIndex}`;
        const practitionerHash = crypto.createHash('sha256').update(`${licenseId}-practitioner`).digest('hex');
        await this.sutAdapter.sendRequests({
            contractId: 'license-registry',
            contractFunction: 'IssueLicense',
            contractArguments: [licenseId, practitionerHash, 'Nursing', '2025-01-01', '2027-01-01'],
            invokerIdentity: 'User1',
            readOnly: false,
        });
    }
}

function createWorkloadModule() { return new IssueLicenseWorkload(); }
module.exports.createWorkloadModule = createWorkloadModule;
