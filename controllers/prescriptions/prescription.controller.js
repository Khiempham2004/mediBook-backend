const mongoose = require('mongoose');
const Prescription = require('../../models/prescription.model');
const MedicalRecord = require('../../models/medical-record.model');

const fields = ['name', 'strength', 'dosage', 'frequency', 'duration', 'instructions'];
function normalizeItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) return null;
  const normalized = [];
  for (const item of items) {
    if (
      !item ||
      typeof item !== 'object' ||
      fields.some((key) => item[key] !== undefined && typeof item[key] !== 'string')
    )
      return null;
    const value = Object.fromEntries(fields.map((key) => [key, (item[key] || '').trim()]));
    if (
      fields.slice(0, 5).some((key) => !value[key]) ||
      fields.some(
        (key) =>
          value[key].length >
          {
            name: 200,
            strength: 100,
            dosage: 200,
            frequency: 200,
            duration: 200,
            instructions: 1000,
          }[key],
      )
    )
      return null;
    normalized.push(value);
  }
  return normalized;
}
const populated = (query) =>
  query
    .populate('medicalRecord', 'recordCode visitDate diagnosis')
    .populate('patient', 'name email phone')
    .populate('doctor', 'name email specialty');
const respond = (res, data, status = 200) => res.status(status).json({ success: true, data });

async function createPrescription(req, res) {
  const { medicalRecordId, patientNotes = '' } = req.body || {};
  if (!mongoose.isValidObjectId(medicalRecordId))
    return res.status(400).json({ success: false, message: 'Mã hồ sơ y tế không hợp lệ.' });
  const items = normalizeItems(req.body.items);
  if (!items || typeof patientNotes !== 'string' || patientNotes.trim().length > 2000)
    return res.status(400).json({ success: false, message: 'Thông tin đơn thuốc không hợp lệ.' });
  const record = await MedicalRecord.findOne({
    _id: medicalRecordId,
    doctor: req.user._id,
    clinicalStatus: 'signed',
    adminStatus: 'active',
  });
  if (!record)
    return res
      .status(404)
      .json({ success: false, message: 'Không tìm thấy hồ sơ đã ký do bạn phụ trách.' });
  const prescription = await Prescription.create({
    medicalRecord: record._id,
    patient: record.patient,
    doctor: req.user._id,
    items,
    patientNotes: patientNotes.trim(),
  });
  return respond(res, await populated(Prescription.findById(prescription._id)).lean(), 201);
}

async function listPrescriptions(req, res) {
  const filter =
    req.user.role === 'patient'
      ? { patient: req.user._id }
      : req.user.role === 'doctor'
        ? { doctor: req.user._id }
        : {};
  if (req.query.medicalRecordId) {
    if (!mongoose.isValidObjectId(req.query.medicalRecordId))
      return res.status(400).json({ success: false, message: 'Mã hồ sơ y tế không hợp lệ.' });
    filter.medicalRecord = req.query.medicalRecordId;
  }
  return respond(res, await populated(Prescription.find(filter)).sort({ createdAt: -1 }).lean());
}

async function getPrescription(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Mã đơn thuốc không hợp lệ.' });
  const filter = { _id: req.params.id };
  if (req.user.role === 'patient') filter.patient = req.user._id;
  if (req.user.role === 'doctor') filter.doctor = req.user._id;
  const item = await populated(Prescription.findOne(filter)).lean();
  if (!item) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn thuốc.' });
  return respond(res, item);
}

async function updatePrescription(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Mã đơn thuốc không hợp lệ.' });
  const items = normalizeItems(req.body.items);
  const patientNotes = req.body.patientNotes ?? '';
  if (!items || typeof patientNotes !== 'string' || patientNotes.trim().length > 2000)
    return res.status(400).json({ success: false, message: 'Thông tin đơn thuốc không hợp lệ.' });
  const prescription = await Prescription.findOne({ _id: req.params.id, doctor: req.user._id });
  if (!prescription)
    return res.status(404).json({ success: false, message: 'Không tìm thấy đơn thuốc do bạn kê.' });
  prescription.items = items;
  prescription.patientNotes = patientNotes.trim();
  await prescription.save();
  return respond(res, await populated(Prescription.findById(prescription._id)).lean());
}

async function deletePrescription(req, res) {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ success: false, message: 'Mã đơn thuốc không hợp lệ.' });
  const removed = await Prescription.findOneAndDelete({ _id: req.params.id, doctor: req.user._id });
  if (!removed)
    return res.status(404).json({ success: false, message: 'Không tìm thấy đơn thuốc do bạn kê.' });
  return res.json({ success: true, message: 'Đã xóa đơn thuốc.' });
}

module.exports = {
  createPrescription,
  listPrescriptions,
  getPrescription,
  updatePrescription,
  deletePrescription,
};
