const express = require('express');
const { verifyToken, authorize } = require('../middleware/authorize.middleware');
const controller = require('../controllers/staff/staff.controller');
const router = express.Router();


router.use(verifyToken, authorize('admin'));
router.get('/', controller.listStaff);
router.post('/', controller.createStaff);
module.exports = router;
