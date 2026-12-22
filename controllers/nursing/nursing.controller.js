const Appointment = require('../../models/appointment.model');
const NurseCare = require('../../models/nurse-care.model');
const mongoose = require('mongoose');

async function getTasks(req, res) {
  const appointments = await Appointment.find({ assignedNurses: req.user._id })
    .populate('medicalRecord', 'recordCode diagnosis clinicalStatus adminStatus')
    .populate('patient', 'name email phone dateOfBirth gender')
    .populate('doctor', 'name specialty')
    .populate('assignedNurses', 'name')
    .sort({ date: 1, time: 1 })
    .lean();
  const ids = appointments.map((item) => item._id);
  const care = await NurseCare.find({ appointment: { $in: ids } })
    .populate('nurse', 'name')
    .sort({ createdAt: -1 })
    .lean();
  const careByAppointment = new Map();
  for (const item of care) {
    const key = String(item.appointment);
    if (!careByAppointment.has(key)) careByAppointment.set(key, []);
    careByAppointment.get(key).push(item);
  }
  return res.json({
    success: true,
    data: appointments.map((item) => ({
      ...item,
      careNotes: careByAppointment.get(String(item._id)) || [],
    })),
  });
}

async function addCareNote(req, res) {
  if (!mongoose.isValidObjectId(req.params.appointmentId))
    return res.status(400).json({ success: false, message: 'Mã lịch khám không hợp lệ.' });
  const appointment = await Appointment.findOne({
    _id: req.params.appointmentId,
    assignedNurses: req.user._id,
    status: { $in: ['confirmed', 'checked_in'] },
  });
  if (!appointment)
    return res
      .status(404)
      .json({
        success: false,
        message: 'Lịch khám không được phân công cho bạn hoặc không còn tiếp nhận chăm sóc.',
      });
  const body = req.body || {};
  const vitals = body.vitalSigns || {};
  const bp = vitals.bloodPressure ?? '';
  const notes = body.careNotes ?? '';
  if (typeof bp !== 'string' || bp.length > 30 || typeof notes !== 'string' || notes.length > 3000)
    return res.status(400).json({ success: false, message: 'Thông tin chăm sóc không hợp lệ.' });
  const numeric = {};
  for (const [key, min, max] of [
    ['temperature', 20, 50],
    ['heartRate', 0, 300],
    ['weight', 0, 500],
  ]) {
    const value = vitals[key];
    if (value === '' || value == null) continue;
    if (!Number.isFinite(Number(value)) || Number(value) < min || Number(value) > max)
      return res
        .status(400)
        .json({ success: false, message: 'Chỉ số sinh tồn ngoài phạm vi cho phép.' });
    numeric[key] = Number(value);
  }
  const care = await NurseCare.create({
    appointment: appointment._id,
    patient: appointment.patient,
    nurse: req.user._id,
    vitalSigns: { bloodPressure: bp.trim(), ...numeric },
    careNotes: notes.trim(),
  });
  await care.populate([
    { path: 'patient', select: 'name' },
    { path: 'nurse', select: 'name' },
  ]);
  return res.status(201).json({ success: true, data: care });
}

module.exports = { getTasks, addCareNote };
