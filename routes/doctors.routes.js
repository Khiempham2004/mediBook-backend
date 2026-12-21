const express = require('express');
const { verifyToken, authorize } = require('../middleware/authorize.middleware');
const {
  getManagedDoctors,
  createDoctor,
  updateDoctorStatus,
} = require('../controllers/doctors/doctor-management.controller');
const { getDoctors } = require('../controllers/doctors/doctor-list.controller');

const router = express.Router();

router.get('/manage', verifyToken, authorize('admin'), getManagedDoctors);
router.post('/manage', verifyToken, authorize('admin'), createDoctor);
router.patch('/manage/:id/status', verifyToken, authorize('admin'), updateDoctorStatus);
router.get('/', getDoctors);

module.exports = router;
