const mongoose = require('mongoose');
const LabOrder = require('../../models/lab-order.model');
const Appointment = require('../../models/appointment.model');
const MedicalRecord = require('../../models/medical-record.model');

const populate = (query) => query
  .populate('patient', 'name email phone')
  .populate('doctor', 'name specialty')
  .populate('appointment', 'date time status specialty')
  .populate('medicalRecord', 'recordCode visitDate diagnosis')
  .populate('orderedBy', 'name role')
  .populate('resultEnteredBy', 'name role');
const validId = mongoose.isValidObjectId;
const text = (value, max) => typeof value === 'string' && value.trim().length <= max;

async function listLabOrders(req, res) {
  const filter = req.user.role === 'patient' ? { patient: req.user._id }
    : req.user.role === 'doctor' ? { doctor: req.user._id } : {};
  if (req.query.status) {
    if (!['Pending', 'InProgress', 'Completed', 'Cancelled'].includes(req.query.status))
      return res.status(400).json({ success: false, message: 'Trạng thái xét nghiệm không hợp lệ.' });
    filter.status = req.query.status;
  }
  if (req.query.patientId && req.user.role === 'admin') {
    if (!validId(req.query.patientId)) return res.status(400).json({ success: false, message: 'Mã bệnh nhân không hợp lệ.' });
    filter.patient = req.query.patientId;
  }
  const orders = await populate(LabOrder.find(filter)).sort({ createdAt: -1 }).lean();
  return res.json({ success: true, data: orders });
}

async function getLabOrder(req, res) {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'Mã xét nghiệm không hợp lệ.' });
  const filter = { _id: req.params.id };
  if (req.user.role === 'patient') filter.patient = req.user._id;
  if (req.user.role === 'doctor') filter.doctor = req.user._id;
  const order = await populate(LabOrder.findOne(filter)).lean();
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy xét nghiệm.' });
  return res.json({ success: true, data: order });
}

async function createLabOrder(req, res) {
  const { appointmentId, medicalRecordId, testType, requestNotes = '' } = req.body || {};
  if (!validId(appointmentId) || (medicalRecordId && !validId(medicalRecordId)) || !text(testType, 160) || !testType.trim() || !text(requestNotes, 3000))
    return res.status(400).json({ success: false, message: 'Vui lòng nhập lịch hẹn, loại xét nghiệm và ghi chú hợp lệ.' });
  const appointment = await Appointment.findOne({ _id: appointmentId, doctor: req.user._id, status: { $in: ['checked_in', 'completed'] } });
  if (!appointment) return res.status(404).json({ success: false, message: 'Không tìm thấy lịch khám được phân công hoặc buổi khám chưa bắt đầu.' });
  let record = null;
  if (medicalRecordId) {
    record = await MedicalRecord.findOne({ _id: medicalRecordId, appointment: appointment._id, doctor: req.user._id, patient: appointment.patient });
    if (!record) return res.status(400).json({ success: false, message: 'Hồ sơ y tế không khớp với lịch khám.' });
  } else if (appointment.medicalRecord) record = await MedicalRecord.findById(appointment.medicalRecord);
  const order = await LabOrder.create({ patient: appointment.patient, doctor: req.user._id, appointment: appointment._id, medicalRecord: record?._id || null, testType: testType.trim(), requestNotes: requestNotes.trim(), orderedBy: req.user._id });
  return res.status(201).json({ success: true, data: await populate(LabOrder.findById(order._id)).lean() });
}

async function updateLabResult(req, res) {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'Mã xét nghiệm không hợp lệ.' });
  const { result = '', attachmentUrl = '', performedAt = '', status } = req.body || {};
  if (!text(result, 10000) || !text(attachmentUrl, 2000) || (performedAt && Number.isNaN(Date.parse(performedAt))))
    return res.status(400).json({ success: false, message: 'Thông tin kết quả không hợp lệ.' });
  const order = await LabOrder.findOne({ _id: req.params.id, doctor: req.user._id });
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy xét nghiệm do bạn phụ trách.' });
  if (order.status === 'Cancelled') return res.status(409).json({ success: false, message: 'Xét nghiệm đã hủy không thể cập nhật.' });
  if (status && !['InProgress', 'Completed'].includes(status)) return res.status(400).json({ success: false, message: 'Bác sĩ chỉ có thể chuyển sang đang thực hiện hoặc hoàn tất.' });
  order.result = result.trim();
  order.attachmentUrl = attachmentUrl.trim();
  order.performedAt = performedAt ? new Date(performedAt) : order.performedAt;
  if (status) order.status = status;
  if (status === 'Completed' || order.result || order.attachmentUrl) order.resultEnteredBy = req.user._id;
  await order.save();
  return res.json({ success: true, data: await populate(LabOrder.findById(order._id)).lean() });
}

async function updateLabStatus(req, res) {
  const { status } = req.body || {};
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: 'Mã xét nghiệm không hợp lệ.' });
  if (!['Pending', 'InProgress', 'Completed', 'Cancelled'].includes(status)) return res.status(400).json({ success: false, message: 'Trạng thái xét nghiệm không hợp lệ.' });
  const order = await LabOrder.findById(req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy xét nghiệm.' });
  order.status = status;
  await order.save();
  return res.json({ success: true, data: await populate(LabOrder.findById(order._id)).lean() });
}

module.exports = { listLabOrders, getLabOrder, createLabOrder, updateLabResult, updateLabStatus };
