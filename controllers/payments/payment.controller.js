const mongoose = require('mongoose');
const Payment = require('../../models/payment.model');
const Appointment = require('../../models/appointment.model');
const momo = require('../../services/momo.service');
const vietQr = require('../../services/vietqr.service')

const populated = (query) =>
  query
    .populate('appointment', 'date time status specialty')
    .populate('patient', 'name email phone')
    .populate('doctor', 'name specialty')
    .populate('processedBy', 'name role');
const validStates = ['pending', 'paid', 'failed', 'refunded'];

function momoConfigStatus(req, res) {
  const status = momo.configurationStatus();
  return res.json({ success: true, ready: status.ready, missing: status.missing });
}

function bankTransferInfo(req, res) {
  const info = {
    bankName: process.env.BANK_NAME || '',
    accountNumber: process.env.BANK_ACCOUNT_NUMBER || '',
    accountName: process.env.BANK_ACCOUNT_NAME || '',
    branch: process.env.BANK_BRANCH || '',
  };
  return res.json({
    success: true,
    ready: Boolean(info.bankName && info.accountNumber && info.accountName),
    data: info,
  });
}

async function listPayments(req, res) {
  const filter =
    req.user.role === 'patient'
      ? { patient: req.user._id }
      : req.user.role === 'doctor'
        ? { doctor: req.user._id }
        : req.user.role === 'nurse'
          ? {
            appointment: {
              $in: await Appointment.find({ assignedNurses: req.user._id }).distinct('_id'),
            },
          }
          : {};
  if (req.query.status) {
    if (!validStates.includes(req.query.status))
      return res
        .status(400)
        .json({ success: false, message: 'Trạng thái thanh toán không hợp lệ.' });
    filter.status = req.query.status;
  }
  const data = await populated(Payment.find(filter)).sort({ createdAt: -1 }).lean();
  return res.json({ success: true, data });
}

async function getPayment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Mã giao dịch không hợp lệ.' });
  const filter =
    req.user.role === 'patient'
      ? { patient: req.user._id }
      : req.user.role === 'doctor'
        ? { doctor: req.user._id }
        : req.user.role === 'nurse'
          ? {
            appointment: {
              $in: await Appointment.find({ assignedNurses: req.user._id }).distinct('_id'),
            },
          }
          : {};
  const payment = await populated(Payment.findOne({ _id: req.params.id, ...filter })).lean();
  if (!payment)
    return res.status(404).json({ success: false, message: 'Không tìm thấy giao dịch.' });
  return res.json({ success: true, data: payment });
}

async function createAppointmentPayment(req, res) {
  const appointmentId = req.body?.appointmentId;
  if (!mongoose.isValidObjectId(appointmentId))
    return res.status(400).json({ success: false, message: 'Mã lịch khám không hợp lệ.' });
  const appointment = await Appointment.findOne({
    _id: appointmentId,
    ...(req.user.role === 'doctor' ? { doctor: req.user._id } : {}),
    ...(req.user.role === 'nurse' ? { assignedNurses: req.user._id } : {}),
    status: { $in: ['confirmed', 'checked_in', 'completed'] },
  }).populate('doctor', 'consultationFee');
  if (!appointment)
    return res
      .status(404)
      .json({
        success: false,
        message: 'Không tìm thấy lịch khám được phân công có thể lập hóa đơn.',
      });
  const consultationAmount = Number(req.body?.consultationAmount);
  const medicationAmount = Number(req.body?.medicationAmount || 0);
  const amount = consultationAmount + medicationAmount;
  if (
    !Number.isSafeInteger(consultationAmount) ||
    consultationAmount < 0 ||
    !Number.isSafeInteger(medicationAmount) ||
    medicationAmount < 0 ||
    amount <= 0 ||
    amount > 1000000000
  )
    return res.status(422).json({
      success: false,
      message:
        'Phí khám và tiền thuốc phải là số nguyên không âm; tổng tiền phải lớn hơn 0 và không vượt quá 1 tỷ đồng.',
    });
  try {
    const payment = await Payment.create({
      appointment: appointment._id,
      patient: appointment.patient,
      doctor: appointment.doctor._id,
      amount,
      consultationAmount,
      medicationAmount,
      method: 'momo',
      provider: 'manual',
      approvalStatus: 'awaiting_approval',
      transactionCode: `MB-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    });
    return res.status(201).json({
      success: true,
      data: await populated(Payment.findById(payment._id)).lean(),
      message: 'Đã gửi hóa đơn đề xuất cho admin duyệt.',
    });
  } catch (error) {
    if (error.code === 11000) {
      const payment = await Payment.findOne({ appointment: appointment._id });
      return res.json({
        success: true,
        data: await populated(Payment.findById(payment._id)).lean(),
      });
    }
    throw error;
  }
}

async function approvePayment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Mã hóa đơn không hợp lệ.' });
  const payment = await Payment.findById(req.params.id);
  if (!payment) return res.status(404).json({ success: false, message: 'Không tìm thấy hóa đơn.' });
  if (payment.status !== 'pending')
    return res.status(409).json({ success: false, message: 'Hóa đơn đã được xử lý.' });
  if (payment.approvalStatus === 'approved')
    return res.status(409).json({ success: false, message: 'Hóa đơn đã được admin duyệt.' });
  if (req.body?.consultationAmount !== undefined || req.body?.medicationAmount !== undefined) {
    const consultationAmount = Number(req.body.consultationAmount);
    const medicationAmount = Number(req.body.medicationAmount);
    const amount = consultationAmount + medicationAmount;
    if (
      !Number.isSafeInteger(consultationAmount) ||
      consultationAmount < 0 ||
      !Number.isSafeInteger(medicationAmount) ||
      medicationAmount < 0 ||
      amount <= 0 ||
      amount > 1000000000
    )
      return res
        .status(422)
        .json({ success: false, message: 'Phí khám và tiền thuốc không hợp lệ.' });
    payment.consultationAmount = consultationAmount;
    payment.medicationAmount = medicationAmount;
    payment.amount = amount;
  }
  payment.approvalStatus = 'approved';
  payment.processedBy = req.user._id;
  await payment.save();
  return res.json({ success: true, data: await populated(Payment.findById(payment._id)).lean() });
}

async function startMomoPayment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Mã hóa đơn không hợp lệ.' });
  const payment = await Payment.findOne({ _id: req.params.id, patient: req.user._id });
  if (!payment) return res.status(404).json({ success: false, message: 'Không tìm thấy hóa đơn.' });
  if (payment.approvalStatus !== 'approved' || payment.status !== 'pending')
    return res
      .status(409)
      .json({ success: false, message: 'Hóa đơn chưa được admin duyệt hoặc đã được xử lý.' });
  if (!payment.checkoutUrl) {
    try {
      const checkout = await momo.createCheckout(payment);
      payment.provider = 'momo';
      payment.providerRequestId = checkout.requestId;
      payment.checkoutUrl = checkout.payUrl;
      payment.qrCodeUrl = checkout.qrCodeUrl;
      await payment.save();
    } catch (error) {
      return res
        .status(error.status || 502)
        .json({ success: false, message: error.message || 'Không thể tạo phiên MoMo.' });
    }
  }
  return res.json({
    success: true,
    data: await populated(Payment.findById(payment._id)).lean(),
    checkoutUrl: payment.checkoutUrl,
    qrCodeUrl: payment.qrCodeUrl || undefined,
  });
}

async function momoIpn(req, res) {
  const body = req.body || {};
  const ack = (resultCode, message) => {
    const response = {
      partnerCode: body.partnerCode,
      requestId: body.requestId,
      orderId: body.orderId,
      resultCode,
      message,
      responseTime: Date.now(),
    };
    if (momo.isConfigured()) response.signature = momo.sign(response);
    return res.json(response);
  };
  if (!momo.isConfigured() || !momo.validSignature(body)) return ack(1, 'Invalid signature');
  if (String(body.partnerCode) !== String(momo.config().partnerCode))
    return ack(1, 'Invalid partner');
  const payment = await Payment.findOne({
    transactionCode: String(body.orderId),
    provider: 'momo',
  });
  if (!payment) return ack(1, 'Payment not found');
  if (String(body.requestId) !== String(payment.providerRequestId))
    return ack(1, 'Request mismatch');
  if (Number(body.amount) !== Math.round(payment.amount)) return ack(1, 'Amount mismatch');
  if (payment.status === 'paid') return ack(0, 'Success');
  if (payment.status !== 'pending') return ack(0, 'Payment already finalized');
  payment.providerResultCode = Number(body.resultCode);
  payment.providerTransactionId = body.transId == null ? null : String(body.transId);
  payment.providerMessage = String(body.message || '').slice(0, 500);
  if (Number(body.resultCode) === 0) {
    payment.status = 'paid';
    payment.paidAt = new Date();
  } else {
    payment.status = 'failed';
  }
  await payment.save();
  return ack(0, 'Success');
}

async function updatePaymentStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Mã giao dịch không hợp lệ.' });
  const { status, notes = '' } = req.body || {};
  if (!validStates.slice(1).includes(status) || typeof notes !== 'string' || notes.length > 1000)
    return res.status(400).json({ success: false, message: 'Trạng thái thanh toán không hợp lệ.' });
  const payment = await Payment.findOne({
    _id: req.params.id,
    ...(req.user.role === 'doctor' ? { doctor: req.user._id } : {}),
  });
  if (!payment)
    return res.status(404).json({ success: false, message: 'Không tìm thấy giao dịch.' });
  if (payment.status === 'refunded')
    return res.status(409).json({ success: false, message: 'Giao dịch đã hoàn tiền.' });
  if (status === 'refunded' && req.user.role !== 'admin')
    return res.status(403).json({ success: false, message: 'Chỉ admin được hoàn tiền.' });
  if (status === 'refunded' && payment.status !== 'paid')
    return res
      .status(409)
      .json({ success: false, message: 'Chỉ hoàn tiền giao dịch đã thanh toán.' });
  if (payment.method === 'momo')
    return res
      .status(409)
      .json({
        success: false,
        message: 'Hóa đơn MoMo chỉ được cập nhật từ IPN đã xác thực của MoMo.',
      });
  payment.status = status;
  payment.processedBy = req.user._id;
  payment.notes = notes.trim();
  payment.paidAt =
    status === 'paid'
      ? payment.paidAt || new Date()
      : status === 'refunded'
        ? payment.paidAt
        : null;
  await payment.save();
  return res.json({ success: true, data: await populated(Payment.findById(payment._id)).lean() });
}

async function startBankTransferPayment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'Mã hóa đơn không hợp lệ.',
    });
  }

  const payment = await Payment.findOne({
    _id: req.params.id,
    patient: req.user._id,
  });

  if (!payment) {
    return res.status(404).json({
      success: false,
      message: 'Không tìm thấy hóa đơn.',
    });
  }

  if (payment.approvalStatus !== 'approved' || payment.status !== 'pending') {
    return res.status(409).json({
      success: false,
      message: 'Hóa đơn chưa được duyệt hoặc đã xử lý.',
    });
  }

  try {
    const qr = await vietQr.createBankQR(payment);

    payment.method = 'bank_transfer';
    payment.provider = 'manual';
    await payment.save();

    return res.json({
      success: true,
      data: {
        paymentId: payment._id,
        amount: payment.amount,
        transactionCode: payment.transactionCode,
        qrDataURL: qr.qrDataURL,
        transferContent: qr.content,
        bankName: process.env.BANK_DISPLAY_NAME,
        accountNumber: process.env.BANK_ACCOUNT_NUMBER,
        accountName: process.env.BANK_ACCOUNT_NAME,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Không thể tạo QR chuyển khoản.',
    });
  }
}

module.exports = {
  listPayments,
  getPayment,
  createAppointmentPayment,
  approvePayment,
  startMomoPayment,
  updatePaymentStatus,
  momoIpn,
  momoConfigStatus,
  bankTransferInfo,
  startBankTransferPayment
};
