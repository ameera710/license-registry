'use strict';



const EVENT_BY_STATUS = {
    SUSPENDED: 'LicenseSuspended',
    ACTIVE: 'LicenseReinstated',
    REVOKED: 'LicenseRevoked',
};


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
