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
    dosage: { type: String, trim: true, default: "" },
    frequency: { type: String, trim: true, default: "" },
    duration: { type: String, trim: true, default: "" },
    instructions: { type: String, trim: true, default: "" },
  },
  { _id: false },
);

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
    symptoms: { type: String, trim: true, maxlength: 5000, default: "" },
    conclusion: { type: String, trim: true, maxlength: 10000, default: "" },
    treatmentPlan: { type: String, trim: true, maxlength: 10000, default: "" },
    followUpDate: { type: String, trim: true, default: "" },
    labResults: { type: [{ name: { type: String, trim: true }, result: { type: String, trim: true }, date: { type: String, trim: true }, attachmentUrl: { type: String, trim: true } }], default: [] },
    prescriptions: { type: [prescriptionItemSchema], default: [] },
    clinicalStatus: { type: String, enum: ["draft", "signed"], default: "draft", index: true },
    adminStatus: { type: String, enum: ["active", "archived"], default: "active", index: true },
    adminStatusHistory: { type: [adminStatusChangeSchema], default: [] },
  },
  { timestamps: true },
);

medicalRecordSchema.index({ visitDate: -1, createdAt: -1 });
medicalRecordSchema.index({ doctor: 1, visitDate: -1 });

module.exports = mongoose.models.MedicalRecord || mongoose.model("MedicalRecord", medicalRecordSchema);
