const express = require('express');
const { verifyToken, authorize } = require('../middleware/authorize.middleware');
const controller = require('../controllers/prescriptions/prescription.controller');

const router = express.Router();
router.use(verifyToken);
router.get('/', authorize('admin', 'doctor', 'patient', 'nurse'), controller.listPrescriptions);
router.get('/:id', authorize('admin', 'doctor', 'patient', 'nurse'), controller.getPrescription);
router.post('/', authorize('doctor'), controller.createPrescription);
router.post('/nurse', authorize('nurse'), controller.createNursePrescription);
router.patch('/:id', authorize('doctor'), controller.updatePrescription);
router.delete('/:id', authorize('doctor'), controller.deletePrescription);
module.exports = router;
