'use strict';

const { Contract } = require('fabric-contract-api');

class LicenseContract extends Contract {
    _requireSCFHS(ctx) {
        const mspId = ctx.clientIdentity.getMSPID();
        if (mspId !== 'SCFHSMSP') {
            throw new Error('Access denied: only SCFHSMSP can modify licenses');
        }
    }

    // Records which organization executed the write and when (transaction
    // timestamp, identical on every endorsing peer). Lets the audit trail show
    // the executing org from the ledger itself instead of inferring it.
    _stamp(ctx, license) {
        license.updatedBy = ctx.clientIdentity.getMSPID();
        license.updatedAt = ctx.stub.getDateTimestamp().toISOString();
        return license;
    }

    _computeStatus(ctx, license) {
        const today = ctx.stub.getDateTimestamp().toISOString().slice(0, 10);
        return (license.status === 'ACTIVE' && license.expiryDate < today) ? 'EXPIRED' : license.status;
    }

    // practitionerHash = SHA-256 of the practitioner's national ID, computed by
    // the API. The clear name / national ID never appear in transaction
    // arguments (which every channel member can read in the blocks); they go to
    // the private data collection through SavePrivateLicenseData.
    async IssueLicense(ctx, licenseId, practitionerHash, specialty, issueDate, expiryDate) {
        this._requireSCFHS(ctx);

        if ([licenseId, practitionerHash, specialty, issueDate, expiryDate]
            .some(value => !value || !value.trim())) {
            throw new Error('All license fields are required');
        }

        if (!/^[a-f0-9]{64}$/i.test(practitionerHash)) {
            throw new Error('practitionerHash must be a 64-character hexadecimal SHA-256 digest');
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(issueDate) ||
            !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate) ||
            !Number.isFinite(Date.parse(issueDate)) ||
            !Number.isFinite(Date.parse(expiryDate)) ||
            expiryDate <= issueDate) {
            throw new Error('Invalid license dates');
        }

        const key = ctx.stub.createCompositeKey('license', [licenseId]);
        const existing = await ctx.stub.getState(key);

        if (existing && existing.length > 0) {
            throw new Error(`License ${licenseId} already exists`);
        }

        const license = this._stamp(ctx, {
            licenseId,
            practitionerHash: practitionerHash.toLowerCase(),
            specialty,
            issueDate,
            expiryDate,
            status: 'ACTIVE'
        });

        await ctx.stub.putState(
            key,
            Buffer.from(JSON.stringify(license))
        );

        ctx.stub.setEvent('LicenseIssued', Buffer.from(JSON.stringify({ licenseId, status: license.status })));
        return JSON.stringify(license);
    }

    async RenewLicense(ctx, licenseId, newExpiryDate) {
        this._requireSCFHS(ctx);

        if (!licenseId || !newExpiryDate) {
            throw new Error('License ID and new expiry date are required');
        }

        const key = ctx.stub.createCompositeKey('license', [licenseId]);
        const data = await ctx.stub.getState(key);

        if (!data || data.length === 0) {
            throw new Error(`License ${licenseId} does not exist`);
        }

        const license = JSON.parse(data.toString());

        if (license.status !== 'ACTIVE') {
            throw new Error('Only active licenses can be renewed');
        }

        if (!/^\d{4}-\d{2}-\d{2}$/.test(newExpiryDate) ||
            !Number.isFinite(Date.parse(newExpiryDate)) ||
            newExpiryDate <= license.expiryDate) {
            throw new Error('New expiry date must be later than current expiry date');
        }

        license.expiryDate = newExpiryDate;
        this._stamp(ctx, license);

        await ctx.stub.putState(key, Buffer.from(JSON.stringify(license)));

        ctx.stub.setEvent('LicenseRenewed', Buffer.from(JSON.stringify({ licenseId, expiryDate: license.expiryDate })));
        return JSON.stringify(license);
    }

    async SuspendLicense(ctx, licenseId) {
        this._requireSCFHS(ctx);
        
        if (!licenseId) {
            throw new Error('License ID is required');
        }
         
        const key = ctx.stub.createCompositeKey('license', [licenseId]);
        const data = await ctx.stub.getState(key);

        if (!data || data.length === 0) {
            throw new Error(`License ${licenseId} does not exist`);
        }

        const license = JSON.parse(data.toString());
        
        if (license.status !== 'ACTIVE') {
            throw new Error('Only active licenses can be suspended');
        }
        license.status = 'SUSPENDED';
        this._stamp(ctx, license);
        await ctx.stub.putState(key, Buffer.from(JSON.stringify(license)));

        ctx.stub.setEvent('LicenseSuspended', Buffer.from(JSON.stringify({ licenseId, status: license.status})));
        return JSON.stringify(license);
    }

    async ReinstateLicense(ctx, licenseId) {
        this._requireSCFHS(ctx);

        if (!licenseId) {
            throw new Error('License ID is required');
        }

        const key = ctx.stub.createCompositeKey('license', [licenseId]);
        const data = await ctx.stub.getState(key);

        if (!data || data.length === 0) {
            throw new Error(`License ${licenseId} does not exist`);
        }

        const license = JSON.parse(data.toString());

        if (license.status !== 'SUSPENDED') {
            throw new Error('Only suspended licenses can be reinstated');
        }

        license.status = 'ACTIVE';
        this._stamp(ctx, license);
        await ctx.stub.putState(key, Buffer.from(JSON.stringify(license)));

        ctx.stub.setEvent('LicenseReinstated', Buffer.from(JSON.stringify({ licenseId, status: license.status})));
        return JSON.stringify(license);
    }

    async RevokeLicense(ctx, licenseId) {
        this._requireSCFHS(ctx);

        if (!licenseId) {
            throw new Error('License ID is required');
        }

        const key = ctx.stub.createCompositeKey('license', [licenseId]);
        const data = await ctx.stub.getState(key);

        if (!data || data.length === 0) {
            throw new Error(`License ${licenseId} does not exist`);
        }

        const license = JSON.parse(data.toString());

        if (license.status === 'REVOKED') {
            throw new Error('License is already revoked');
        }

        license.status = 'REVOKED';
        this._stamp(ctx, license);
        await ctx.stub.putState(key, Buffer.from(JSON.stringify(license)));

        ctx.stub.setEvent('LicenseRevoked', Buffer.from(JSON.stringify({ licenseId, status: license.status})));
        return JSON.stringify(license);
    }

    async ReadLicense(ctx, licenseId) {
        if (!licenseId) {
            throw new Error('License ID is required');
        }

        const key = ctx.stub.createCompositeKey('license', [licenseId]);
        const data = await ctx.stub.getState(key);

        if (!data || data.length === 0) {
            throw new Error(`License ${licenseId} does not exist`);
        }

        const license = JSON.parse(data.toString());

        license.status = this._computeStatus(ctx, license);
        return JSON.stringify(license);
    }

    async ListLicenses(ctx) {
        // Read-only query over every license (partial composite key scan).
        // EXPIRED is derived from the transaction timestamp, like ReadLicense.
        const iterator = await ctx.stub.getStateByPartialCompositeKey('license', []);
        const licenses = [];

        let result = await iterator.next();
        while (!result.done) {
            const license = JSON.parse(result.value.value.toString('utf8'));
            license.status = this._computeStatus(ctx, license);
            licenses.push(license);
            result = await iterator.next();
        }
        await iterator.close();

        licenses.sort((a, b) => a.licenseId.localeCompare(b.licenseId));
        return JSON.stringify(licenses);
    }

    async GetHistory(ctx, licenseId) {
        if (!licenseId) {
            throw new Error('License ID is required');
        }

        const key = ctx.stub.createCompositeKey('license', [licenseId]);
        const iterator = await ctx.stub.getHistoryForKey(key);
        const history = [];

        let result = await iterator.next();
        while (!result.done) {
            const record = result.value;
            history.push({
                txId: record.txId,
                timestamp: new Date(record.timestamp.seconds * 1000).toISOString(),
                isDelete: record.isDelete,
                value: record.isDelete ? null : JSON.parse(record.value.toString('utf8')),
            });
            result = await iterator.next();
        }
        await iterator.close();

        if (history.length === 0) {
            throw new Error(`License ${licenseId} does not exist`);
        }

        return JSON.stringify(history);
    }


    // ---------------------------------------------------------------
    // Document verification (Member 3)
    // The full PDF lives off-chain (IPFS). Only its SHA-256 hash (docHash)
    // and content identifier (docCID) are stored on the ledger.
    // ---------------------------------------------------------------

    async AttachDocument(ctx, licenseId, docHash, docCID) {
        this._requireSCFHS(ctx);

        if (!licenseId || !licenseId.trim()) {
            throw new Error('License ID is required');
        }

        if (!docHash || !/^[a-f0-9]{64}$/i.test(docHash)) {
            throw new Error('docHash must be a 64-character hexadecimal SHA-256 digest');
        }

        const key = ctx.stub.createCompositeKey('license', [licenseId]);
        const data = await ctx.stub.getState(key);

        if (!data || data.length === 0) {
            throw new Error(`License ${licenseId} does not exist`);
        }

        const license = JSON.parse(data.toString());

        if (license.status === 'REVOKED') {
            throw new Error('Cannot attach a document to a revoked license');
        }

        license.docHash = docHash.toLowerCase();
        license.docCID = docCID && docCID.trim() ? docCID.trim() : '';
        this._stamp(ctx, license);

        await ctx.stub.putState(key, Buffer.from(JSON.stringify(license)));

        ctx.stub.setEvent('DocumentAttached', Buffer.from(JSON.stringify({
            licenseId,
            docHash: license.docHash,
            docCID: license.docCID
        })));
        return JSON.stringify(license);
    }

    async VerifyDocument(ctx, licenseId, docHash) {
        if (!licenseId || !licenseId.trim()) {
            throw new Error('License ID is required');
        }

        if (!docHash || !/^[a-f0-9]{64}$/i.test(docHash)) {
            throw new Error('docHash must be a 64-character hexadecimal SHA-256 digest');
        }

        const key = ctx.stub.createCompositeKey('license', [licenseId]);
        const data = await ctx.stub.getState(key);

        if (!data || data.length === 0) {
            throw new Error(`License ${licenseId} does not exist`);
        }

        const license = JSON.parse(data.toString());

        // Expired is never stored; it is derived from the transaction
        // timestamp so that every endorsing peer computes the same answer.
        const status = this._computeStatus(ctx, license);

        const storedHash = license.docHash || null;
        const providedHash = docHash.toLowerCase();

        return JSON.stringify({
            licenseId,
            status,
            expiryDate: license.expiryDate,
            hasDocument: storedHash !== null,
            storedHash,
            providedHash,
            docCID: license.docCID || '',
            match: storedHash !== null && storedHash === providedHash,
            checkedAt: ctx.stub.getDateTimestamp().toISOString()
        });
    }

    async SavePrivateLicenseData(ctx, licenseId) {
        this._requireSCFHS(ctx);

        if (!licenseId || !licenseId.trim()) {
            throw new Error('License ID is required');
        }

        const transient = ctx.stub.getTransient();
        const data = transient.get('privateData');

        if (!data || data.length === 0) {
            throw new Error('Private data must be provided through transient input');
        }

        const publicKey = ctx.stub.createCompositeKey('license', [licenseId]);
        const existing = await ctx.stub.getState(publicKey);
        if (!existing || existing.length === 0) {
            throw new Error(`License ${licenseId} does not exist`);
        }

        let parsed;
        try {
            parsed = JSON.parse(Buffer.from(data).toString('utf8'));
        } catch (err) {
            throw new Error('Private data must be a JSON object');
        }
        if (!parsed || typeof parsed !== 'object' || !parsed.practitionerName || !parsed.practitionerId) {
            throw new Error('Private data must contain practitionerName and practitionerId');
        }

        const key = ctx.stub.createCompositeKey('licensePrivate', [licenseId]);

        await ctx.stub.putPrivateData(
            'licensePrivateCollection',
            key,
            Buffer.from(JSON.stringify({
                licenseId,
                practitionerName: String(parsed.practitionerName),
                practitionerId: String(parsed.practitionerId),
                phone: parsed.phone ? String(parsed.phone) : '',
                updatedBy: ctx.clientIdentity.getMSPID(),
                updatedAt: ctx.stub.getDateTimestamp().toISOString()
            }))
        );

        return JSON.stringify({ licenseId, saved: true });
    }

    // Only collection members (SCFHSMSP) hold this data; a non-member peer has
    // nothing to return. The explicit MSP check gives a clear error instead of
    // a collection-level failure.
    async ReadPrivateLicenseData(ctx, licenseId) {
        this._requireSCFHS(ctx);

        if (!licenseId || !licenseId.trim()) {
            throw new Error('License ID is required');
        }

        const key = ctx.stub.createCompositeKey('licensePrivate', [licenseId]);
        const data = await ctx.stub.getPrivateData('licensePrivateCollection', key);

        if (!data || data.length === 0) {
            throw new Error(`No private data for license ${licenseId}`);
        }

        return data.toString('utf8');
    }

}

module.exports = LicenseContract;
