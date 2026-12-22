const express = require('express');
const { verifyToken, authorize } = require('../middleware/authorize.middleware');
const controller = require('../controllers/patients/patient.controller');
const router = express.Router();
router.get('/', verifyToken, authorize('admin', 'receptionist'), controller.listPatients);
module.exports = router;
