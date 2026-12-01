'use strict';

/**
 * In-memory stand-in for the Fabric chaincode stub.
 *
 * It implements only the subset of the ChaincodeStub / ClientIdentity API
 * that LicenseContract uses, so the real contract code can run without a
 * Fabric network (unit tests + API mock mode).
 */

class MockLedger {
    constructor() {
        this.state = new Map();          // key -> Buffer
        this.history = new Map();        // key -> [{ txId, timestamp, isDelete, value }]
        this.privateData = new Map();    // collection -> Map(key -> Buffer)
        this.events = [];                // every setEvent() call, in order
        this.txCounter = 0;
    }
}

class MockIterator {
    constructor(items) {
        this.items = items;
        this.index = 0;
    }

    async next() {
        if (this.index >= this.items.length) {
            return { done: true, value: undefined };
        }
        return { done: false, value: this.items[this.index++] };
    }

    async close() { /* nothing to release */ }
}

class MockStub {
    constructor(ledger, { mspId, now, transient }) {
        this.ledger = ledger;
        this.mspId = mspId;
        this.now = now;
        this.transientMap = new Map(Object.entries(transient || {}).map(([k, v]) => [k, Buffer.from(v)]));
        ledger.txCounter += 1;
        this.txId = `mocktx-${String(ledger.txCounter).padStart(4, '0')}`;
        this.txEvents = [];
    }

    createCompositeKey(objectType, attributes) {
        return `\u0000${objectType}\u0000${attributes.join('\u0000')}\u0000`;
    }

    async getState(key) {
        return this.ledger.state.get(key) || Buffer.alloc(0);
    }

    async putState(key, value) {
        const copy = Buffer.from(value);
        this.ledger.state.set(key, copy);
        if (!this.ledger.history.has(key)) {
            this.ledger.history.set(key, []);
        }
        this.ledger.history.get(key).push({
            txId: this.txId,
            timestamp: { seconds: Math.floor(this.now.getTime() / 1000), nanos: 0 },
            isDelete: false,
            value: copy,
        });
    }

    async getStateByPartialCompositeKey(objectType, attributes) {
        const prefix = `\u0000${objectType}\u0000${attributes.length ? attributes.join('\u0000') + '\u0000' : ''}`;
        const items = [...this.ledger.state.entries()]
            .filter(([key]) => key.startsWith(prefix))
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, value]) => ({ key, value }));
        return new MockIterator(items);
    }

    async getHistoryForKey(key) {
        return new MockIterator([...(this.ledger.history.get(key) || [])]);
    }

    getTransient() {
        return this.transientMap;
    }

    async putPrivateData(collection, key, value) {
        if (!this.ledger.privateData.has(collection)) {
            this.ledger.privateData.set(collection, new Map());
        }
        this.ledger.privateData.get(collection).set(key, Buffer.from(value));
    }

    async getPrivateData(collection, key) {
        return this.ledger.privateData.get(collection)?.get(key) || Buffer.alloc(0);
    }

    getTxID() {
        return this.txId;
    }

    getTxTimestamp() {
        return { seconds: Math.floor(this.now.getTime() / 1000), nanos: 0 };
    }

    getDateTimestamp() {
        return new Date(this.now.getTime());
    }

    setEvent(name, payload) {
        const event = { name, payload: JSON.parse(Buffer.from(payload).toString()), txId: this.txId, mspId: this.mspId };
        this.txEvents.push(event);
        this.ledger.events.push(event);
    }
}

class MockClientIdentity {
    constructor(mspId) {
        this.mspId = mspId;
    }

    getMSPID() {
        return this.mspId;
    }

    getID() {
        return `x509::/CN=User1@${this.mspId.toLowerCase()}`;
    }
}

/**
 * Build a transaction context the contract can run against.
 * @param {MockLedger} ledger shared ledger (persists across contexts)
 * @param {object} opts { mspId = 'SCFHSMSP', now = Date, transient = {} }
 */
function makeContext(ledger, opts = {}) {
    const mspId = opts.mspId || 'SCFHSMSP';
    const now = opts.now instanceof Date ? opts.now : new Date(opts.now || Date.now());
    return {
        stub: new MockStub(ledger, { mspId, now, transient: opts.transient }),
        clientIdentity: new MockClientIdentity(mspId),
    };
}

module.exports = { MockLedger, makeContext };
