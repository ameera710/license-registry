'use strict';

const { WorkloadModuleBase } = require('@hyperledger/caliper-core');

/** Evaluates ReadLicense on ids created by the matching issue round. */
class ReadLicenseWorkload extends WorkloadModuleBase {
    async submitTransaction() {
        const n = 1 + Math.floor(Math.random() * this.roundArguments.count);
        const worker = Math.floor(Math.random() * this.totalWorkers);
        await this.sutAdapter.sendRequests({
            contractId: 'license-registry',
            contractFunction: 'ReadLicense',
            contractArguments: [`CAL-${this.roundArguments.prefix}-${worker}-${n}`],
            invokerIdentity: 'User1',
            readOnly: true,
        });
    }
}

function createWorkloadModule() { return new ReadLicenseWorkload(); }
module.exports.createWorkloadModule = createWorkloadModule;
