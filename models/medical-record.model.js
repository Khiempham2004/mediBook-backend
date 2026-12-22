const mongoose = require("mongoose");

const adminStatusChangeSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    from: { type: String, enum: ["active", "archived"], required: true },
    to: { type: String, enum: ["active", "archived"], required: true },
    reason: { type: String, trim: true, maxlength: 500, required: true },
    changedAt: { type: Date, default: Date.now, required: true },
  },
  { _id: true },
);

const prescriptionItemSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, required: true },
    strength: { type: String, trim: true, default: '' },
    dosage: { type: String, trim: true, default: "" },
    frequency: { type: String, trim: true, default: "" },
    duration: { type: String, trim: true, default: "" },
    instructions: { type: String, trim: true, default: "" },
  },
  { _id: false },
);

const vitalSignsSchema = new mongoose.Schema({
  bloodPressure: { type: String, trim: true, maxlength: 30, default: "" },
  heartRate: { type: Number, min: 0, max: 300 },
  temperature: { type: Number, min: 20, max: 50 },
  weight: { type: Number, min: 0, max: 500 },
}, { _id: false });

const amendmentSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  reason: { type: String, trim: true, minlength: 5, maxlength: 1000, required: true },
  changes: { type: mongoose.Schema.Types.Mixed, required: true },
  changedAt: { type: Date, default: Date.now, required: true },
}, { _id: true });

const medicalRecordSchema = new mongoose.Schema(
  {
    recordCode: { type: String, required: true, unique: true, index: true, trim: true },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      unique: true,
      index: true,
    },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    visitDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    diagnosis: { type: String, trim: true, maxlength: 5000, default: "" },
    visitReason: { type: String, trim: true, maxlength: 1000, default: "" },
    symptoms: { type: String, trim: true, maxlength: 5000, default: "" },
    medicalHistory: { type: String, trim: true, maxlength: 5000, default: "" },
    vitalSigns: { type: vitalSignsSchema, default: () => ({}) },
    clinicalFindings: { type: String, trim: true, maxlength: 10000, default: "" },
    conclusion: { type: String, trim: true, maxlength: 10000, default: "" },
    treatmentPlan: { type: String, trim: true, maxlength: 10000, default: "" },
    followUpDate: { type: String, trim: true, default: "" },
    labResults: { type: [{ name: { type: String, trim: true }, result: { type: String, trim: true }, date: { type: String, trim: true }, attachmentUrl: { type: String, trim: true } }], default: [] },
    prescriptions: { type: [prescriptionItemSchema], default: [] },
    clinicalStatus: { type: String, enum: ["draft", "signed"], default: "draft", index: true },
    amendments: { type: [amendmentSchema], default: [] },
    adminStatus: { type: String, enum: ["active", "archived"], default: "active", index: true },
    adminStatusHistory: { type: [adminStatusChangeSchema], default: [] },
  },
  { timestamps: true },
);

medicalRecordSchema.index({ visitDate: -1, createdAt: -1 });
medicalRecordSchema.index({ doctor: 1, visitDate: -1 });

module.exports = mongoose.models.MedicalRecord || mongoose.model("MedicalRecord", medicalRecordSchema);
