'use strict';

const express = require('express');
const controller = require('../controllers/licenseController');

const router = express.Router();

router.post('/', controller.issueLicense);
router.post('/:id/renew', controller.renewLicense);
router.post('/:id/suspend', controller.suspendLicense);
router.post('/:id/reinstate', controller.reinstateLicense);
router.post('/:id/revoke', controller.revokeLicense);
module.exports = router;