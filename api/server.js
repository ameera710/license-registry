'use strict';

require('dotenv').config();
const path = require('node:path');
const express = require('express');
const licenseRoutes = require('./routes/licenses');
const registryRoutes = require('./routes/registry');
const { authenticate } = require('./middleware/auth');
const { whoAmI } = require('./controllers/registryController');
const { MODE } = require('./services/fabric');

const app = express();
app.use(express.json());

// Web UI (static HTML/CSS/JS) served from ../web
app.use(express.static(path.join(__dirname, '..', 'web')));

app.get('/health', (req, res) => res.json({ ok: true, fabricMode: MODE }));

app.use('/api', authenticate);
app.get('/api/me', whoAmI);
app.use('/api/licenses', licenseRoutes);   // write endpoints (issue / renew / suspend / reinstate / revoke)
app.use('/api/licenses', registryRoutes);  // read, history, document, verify

app.use('/api', (req, res) => res.status(404).json({ error: `Not found: ${req.method} ${req.originalUrl}` }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
    res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
    app.listen(PORT, () => console.log(`API running on http://localhost:${PORT} (fabric mode: ${MODE})`));
}

module.exports = app;
