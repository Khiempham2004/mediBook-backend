const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    assignedNurses: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", index: true }],
    checkedInBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    bookedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    medicalRecord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MedicalRecord",
      default: null,
      index: true,
    },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    time: { type: String, required: true, match: /^(0[8-9]|1[0-6]):(00|30)$/ },
    specialty: { type: String, trim: true, default: "" },
    reason: { type: String, trim: true, maxlength: 1000, default: "" },
    status: {
      type: String,
      enum: ["pending", "confirmed", "checked_in", "cancelled", "completed", "no_show"],
      default: "pending",
      index: true,
    },
    activeSlot: { type: String, select: false },
  },
  { timestamps: true },
);

// A unique activeSlot prevents two simultaneous requests from booking one slot.
// Cancellation removes this key so the slot can be booked again.
appointmentSchema.index({ activeSlot: 1 }, { unique: true, sparse: true });
appointmentSchema.index({ date: 1, time: 1 });

module.exports =
  mongoose.models.Appointment ||
  mongoose.model("Appointment", appointmentSchema);
