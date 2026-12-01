'use strict';

const IPFS_API_URL = process.env.IPFS_API_URL || 'http://127.0.0.1:5001';

async function addFile(buffer, fileName) {
    const form = new FormData();
    form.append('file', new Blob([buffer]), fileName || 'document');

    const res = await fetch(`${IPFS_API_URL}/api/v0/add?pin=true&cid-version=1`, {
        method: 'POST',
        body: form,
    });

    if (!res.ok) {
        throw new Error(`IPFS upload failed: HTTP ${res.status}`);
    }

    const data = await res.json();
    return data.Hash;
}

module.exports = { addFile };