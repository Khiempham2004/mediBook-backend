const mongoose = require('mongoose');

const prescriptionItemSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true, maxlength: 200 },
    strength: { type: String, trim: true, default: '', maxlength: 100 },
    dosage: { type: String, trim: true, required: true, maxlength: 200 },
    frequency: { type: String, trim: true, required: true, maxlength: 200 },
    duration: { type: String, trim: true, required: true, maxlength: 200 },
    instructions: { type: String, trim: true, default: '', maxlength: 1000 },
  },
  { _id: true },
);

const prescriptionSchema = new mongoose.Schema(
  {
    medicalRecord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicalRecord',
      required: true,
      index: true,
    },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', default: null, index: true },
    prescribedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    prescriberRole: { type: String, enum: ['doctor', 'nurse'], required: true },
    items: {
      type: [prescriptionItemSchema],
      required: true,
      validate: (v) => v.length > 0 && v.length <= 50,
    },
    patientNotes: { type: String, trim: true, default: '', maxlength: 2000 },
  },
  { timestamps: true },
);

prescriptionSchema.index({ patient: 1, createdAt: -1 });
module.exports = mongoose.models.Prescription || mongoose.model('Prescription', prescriptionSchema);
