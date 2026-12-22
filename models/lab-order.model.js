const mongoose = require('mongoose');

const labOrderSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, index: true },
  medicalRecord: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicalRecord', default: null, index: true },
  testType: { type: String, required: true, trim: true, maxlength: 160 },
  requestNotes: { type: String, trim: true, maxlength: 3000, default: '' },
  status: { type: String, enum: ['Pending', 'InProgress', 'Completed', 'Cancelled'], default: 'Pending', index: true },
  result: { type: String, trim: true, maxlength: 10000, default: '' },
  performedAt: { type: Date, default: null },
  attachmentUrl: { type: String, trim: true, maxlength: 2000, default: '' },
  orderedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  resultEnteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  externalLab: { type: String, trim: true, maxlength: 200, default: '' },
  externalReference: { type: String, trim: true, maxlength: 200, default: '' },
}, { timestamps: true });

labOrderSchema.index({ patient: 1, createdAt: -1 });
labOrderSchema.index({ doctor: 1, createdAt: -1 });

module.exports = mongoose.models.LabOrder || mongoose.model('LabOrder', labOrderSchema);
