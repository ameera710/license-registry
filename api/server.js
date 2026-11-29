'use strict';

require('dotenv').config();
const express = require('express');
const licenseRoutes = require('./routes/licenses');

const app = express();
app.use(express.json());

app.use((req, res, next) => {
    req.org = req.header('x-org');
    next();
});

app.use('/api/licenses', licenseRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));