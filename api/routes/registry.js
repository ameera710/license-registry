'use strict';

const express = require('express');
const multer = require('multer');
const controller = require('../controllers/registryController');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const router = express.Router();

router.get('/', controller.listLicenses);
router.get('/:id', controller.readLicense);
router.get('/:id/history', controller.getHistory);
router.post('/:id/document', upload.single('file'), controller.attachDocument);
router.post('/:id/verify', upload.single('file'), controller.verifyLicense);

module.exports = router;
