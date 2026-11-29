'use strict';

require('dotenv').config();
const express = require('express');
const licenseRoutes = require('./routes/licenses');
const {authenticate} = require('./middleware/auth');

const app = express();
app.use(express.json());

app.use('/api', authenticate)
app.use('/api/licenses', licenseRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));