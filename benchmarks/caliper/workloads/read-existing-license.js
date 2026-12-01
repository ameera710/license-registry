'use strict';

const { WorkloadModuleBase } = require('@hyperledger/caliper-core');

class ReadExistingLicense extends WorkloadModuleBase {
    async submitTransaction() {
        await this.sutAdapter.sendRequests({
            contractId: 'license-registry',
            contractFunction: 'ReadLicense',
            contractArguments: ['LIC001'],
            invokerIdentity: 'User1',
            readOnly: true
        });
    }
}

module.exports.createWorkloadModule = () => new ReadExistingLicense();
