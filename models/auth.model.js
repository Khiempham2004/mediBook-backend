const mongoose = require('mongoose');

const authSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['patient', 'doctor', 'admin', 'receptionist', 'nurse'],
      default: 'patient',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    dateOfBirth: {
      type: String,
      trim: true,
      default: ''
    },
    gender: {
      type: String,
      enum: ['', 'male', 'female', 'other'],
      default: ''
    },
    address: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },
    specialty: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ''
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: ''
    },
    consultationFee: {
      type: Number,
      min: 0,
      default: 0
    },
    bio: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: ''
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model('User', authSchema);
