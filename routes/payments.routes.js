const express = require('express');
const { verifyToken, authorize } = require('../middleware/authorize.middleware');
const controller = require('../controllers/payments/payment.controller');
const router = express.Router();
router.post('/momo/ipn', controller.momoIpn);
router.get('/momo/status', controller.momoConfigStatus);
router.use(verifyToken);
router.get('/', authorize('admin', 'doctor', 'nurse', 'patient'), controller.listPayments);
router.get(
    '/bank-transfer/info',
    authorize('admin', 'doctor', 'nurse', 'patient'),
    controller.bankTransferInfo,
);
router.get('/:id', authorize('admin', 'doctor', 'nurse', 'patient'), controller.getPayment);
router.post('/appointments', authorize('doctor', 'nurse'), controller.createAppointmentPayment);
router.patch('/:id/approve', authorize('admin'), controller.approvePayment);
router.post('/:id/momo', authorize('patient'), controller.startMomoPayment);
router.patch('/:id/status', authorize('admin'), controller.updatePaymentStatus);
router.post('/:id/bank-transfer' , verifyToken , authorize('patient'),controller.startBankTransferPayment)
module.exports = router;
