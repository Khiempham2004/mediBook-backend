const mongoose = require('mongoose');

const nurseCareSchema = new mongoose.Schema({
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  nurse: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  vitalSigns: {
    bloodPressure: { type: String, trim: true, maxlength: 30, default: '' },
    temperature: { type: Number, min: 20, max: 50 },
    heartRate: { type: Number, min: 0, max: 300 },
    weight: { type: Number, min: 0, max: 500 },
  },
  careNotes: { type: String, trim: true, maxlength: 3000, default: '' },
}, { timestamps: true });

nurseCareSchema.index({ appointment: 1, createdAt: -1 });
module.exports = mongoose.models.NurseCare || mongoose.model('NurseCare', nurseCareSchema);
