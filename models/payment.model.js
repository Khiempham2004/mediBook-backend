const mongoose = require('mongoose');
const paymentSchema = new mongoose.Schema(
  {
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
      unique: true,
      index: true,
    },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    consultationAmount: { type: Number, default: 0, min: 0 },
    medicationAmount: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'VND', enum: ['VND'] },
    method: { type: String, enum: ['cash', 'bank_transfer', 'card', 'momo'], default: 'cash' },
    status: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ['awaiting_approval', 'approved'],
      default: 'awaiting_approval',
      index: true,
    },
    transactionCode: { type: String, required: true, unique: true },
    provider: { type: String, enum: ['manual', 'momo'], default: 'manual' },
    providerRequestId: { type: String, default: null },
    providerTransactionId: { type: String, default: null },
    checkoutUrl: { type: String, default: null },
    qrCodeUrl: { type: String, default: null },
    providerResultCode: { type: Number, default: null },
    providerMessage: { type: String, default: '' },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    paidAt: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true },
);
module.exports = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);
