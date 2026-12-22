const express = require('express');
const { verifyToken, authorize } = require('../middleware/authorize.middleware');
const controller = require('../controllers/lab-orders/lab-order.controller');

const router = express.Router();
router.use(verifyToken, authorize('doctor', 'admin', 'patient'));
router.get('/', controller.listLabOrders);
router.get('/:id', controller.getLabOrder);
router.post('/', authorize('doctor'), controller.createLabOrder);
router.patch('/:id/result', authorize('doctor'), controller.updateLabResult);
router.patch('/:id/status', authorize('admin'), controller.updateLabStatus);

module.exports = router;
