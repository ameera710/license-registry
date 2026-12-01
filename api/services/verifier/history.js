'use strict';

/**
 * Turns the raw GetHistory output (one ledger version per write) into a
 * human-readable audit trail: which event happened, when, by which org.
 *
 * The event name is inferred by diffing consecutive versions, which keeps
 * the on-chain record minimal (no extra "eventType" field is stored).
 */

const EVENT_BY_STATUS = {
    SUSPENDED: 'LicenseSuspended',
    ACTIVE: 'LicenseReinstated',
    REVOKED: 'LicenseRevoked',
};

// Only SCFHSMSP can execute write functions (enforced inside the chaincode by
// _requireSCFHS). If a version carries an explicit updatedBy field we show it,
// otherwise the writer is SCFHSMSP by policy.
const WRITER_BY_POLICY = 'SCFHSMSP';

function describeChange(prev, curr) {
    if (!prev) {
        return { event: 'LicenseIssued', details: `${curr.specialty} license, valid ${curr.issueDate} → ${curr.expiryDate}, practitioner ${String(curr.practitionerHash || '').slice(0, 12)}…` };
    }
    if (prev.status !== curr.status) {
        return { event: EVENT_BY_STATUS[curr.status] || 'StatusChanged', details: `${prev.status} -> ${curr.status}` };
    }
    if (prev.expiryDate !== curr.expiryDate) {
        return { event: 'LicenseRenewed', details: `Expiry ${prev.expiryDate} -> ${curr.expiryDate}` };
    }
    if (prev.docHash !== curr.docHash || prev.docCID !== curr.docCID) {
        return { event: 'DocumentAttached', details: `docHash ${String(curr.docHash).slice(0, 12)}…${curr.docCID ? `, CID ${curr.docCID}` : ''}` };
    }
    return { event: 'LicenseUpdated', details: '' };
}

function describeHistory(rawHistory) {
    // Fabric does not guarantee a display order for history results, so sort
    // oldest -> newest by the transaction timestamp (stable for equal values).
    const ordered = rawHistory
        .map((entry, index) => ({ entry, index }))
        .sort((a, b) => (String(a.entry.timestamp).localeCompare(String(b.entry.timestamp))) || (a.index - b.index))
        .map(x => x.entry);

    const timeline = [];
    let prev = null;
    for (const entry of ordered) {
        if (entry.isDelete || !entry.value) {
            timeline.push({ txId: entry.txId, timestamp: entry.timestamp, event: 'LicenseDeleted', status: null, org: WRITER_BY_POLICY, details: '' });
            prev = null;
            continue;
        }
        const { event, details } = describeChange(prev, entry.value);
        timeline.push({
            txId: entry.txId,
            timestamp: entry.timestamp,
            event,
            status: entry.value.status,
            org: entry.value.updatedBy || WRITER_BY_POLICY,
            orgByPolicy: !entry.value.updatedBy,
            details,
        });
        prev = entry.value;
    }
    return timeline;
}

module.exports = { describeHistory };
