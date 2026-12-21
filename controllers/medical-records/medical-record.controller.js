const mongoose = require("mongoose");
const MedicalRecord = require("../../models/medical-record.model");
const Appointment = require("../../models/appointment.model");
const User = require("../../models/auth.model");

async function getPatientProfile(req, res) {
  const patient = await User.findById(req.user._id).select("name email phone dateOfBirth gender address role").lean();
  return res.json({ success: true, data: patient });
}

async function updatePatientProfile(req, res) {
  const allowed = ["name", "phone", "dateOfBirth", "gender", "address"];
  const updates = {};
  for (const key of allowed) if (req.body[key] !== undefined) {
    if (typeof req.body[key] !== "string") return res.status(400).json({ success: false, message: "Thông tin cập nhật không hợp lệ." });
    updates[key] = req.body[key].trim();
  }
  const name = updates.name ?? req.user.name;
  if (!name || name.length < 2 || name.length > 80) return res.status(400).json({ success: false, message: "Họ tên cần từ 2 đến 80 ký tự." });
  if (updates.gender && !["male", "female", "other"].includes(updates.gender)) return res.status(400).json({ success: false, message: "Giới tính không hợp lệ." });
  if (updates.dateOfBirth && !/^\d{4}-\d{2}-\d{2}$/.test(updates.dateOfBirth)) return res.status(400).json({ success: false, message: "Ngày sinh không hợp lệ." });
  if ((updates.phone || "").length > 30 || (updates.address || "").length > 300) return res.status(400).json({ success: false, message: "Số điện thoại hoặc địa chỉ quá dài." });
  const patient = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true }).select("name email phone dateOfBirth gender address role");
  return res.json({ success: true, data: patient });
}

async function getPatientVisits(req, res) {
  const visits = await Appointment.find({ patient: req.user._id }).sort({ date: -1, time: -1 }).populate("doctor", "name specialty").lean();
  const records = await MedicalRecord.find({ patient: req.user._id, clinicalStatus: "signed", adminStatus: "active" }).select("appointment recordCode diagnosis clinicalStatus adminStatus").lean();
  const byAppointment = new Map(records.map((record) => [String(record.appointment), record]));
  return res.json({ success: true, data: visits.map((visit) => ({ ...visit, medicalRecord: byAppointment.get(String(visit._id)) || null })) });
}

async function getPatientRecord(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Mã hồ sơ không hợp lệ." });
  const record = await MedicalRecord.findOne({ _id: req.params.id, patient: req.user._id, adminStatus: "active", clinicalStatus: "signed" })
    .populate("doctor", "name specialty").populate("appointment", "date time status specialty reason").lean();
  if (!record) return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ y tế." });
  return res.json({ success: true, data: record });
}

async function getPatientPrescriptions(req, res) {
  const records = await MedicalRecord.find({ patient: req.user._id, adminStatus: "active", clinicalStatus: "signed", prescriptions: { $ne: [] } })
    .select("recordCode visitDate prescriptions doctor").populate("doctor", "name specialty").sort({ visitDate: -1 }).lean();
  return res.json({ success: true, data: records });
}

async function getPatientLabResults(req, res) {
  const records = await MedicalRecord.find({ patient: req.user._id, adminStatus: "active", clinicalStatus: "signed", labResults: { $ne: [] } })
    .select("recordCode visitDate labResults doctor").populate("doctor", "name specialty").sort({ visitDate: -1 }).lean();
  return res.json({ success: true, data: records });
}

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function getMedicalRecords(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 120) : "";
  const doctorId = typeof req.query.doctorId === "string" ? req.query.doctorId : "";
  const date = typeof req.query.date === "string" ? req.query.date : "";
  const status = typeof req.query.status === "string" ? req.query.status : "";

  if (doctorId && !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({ success: false, message: "Mã bác sĩ không hợp lệ." });
  }
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ success: false, message: "Ngày khám không hợp lệ." });
  }
  if (status && !["draft", "signed", "archived"].includes(status)) {
    return res.status(400).json({ success: false, message: "Trạng thái hồ sơ không hợp lệ." });
  }

  try {
    const match = {};
    if (doctorId) match.doctor = new mongoose.Types.ObjectId(doctorId);
    if (date) match.visitDate = date;
    if (status === "archived") match.adminStatus = "archived";
    if (status === "draft" || status === "signed") {
      match.adminStatus = "active";
      match.clinicalStatus = status;
    }
    if (search) {
      const pattern = new RegExp(escapeRegex(search), "i");
      match.$or = [
        { recordCode: pattern },
        { "patientInfo.name": pattern },
        { "patientInfo.phone": pattern },
      ];
      if (mongoose.isValidObjectId(search)) {
        match.$or.push({ "patientInfo._id": new mongoose.Types.ObjectId(search) });
      }
    }

    const pipeline = [
      { $lookup: { from: "users", localField: "patient", foreignField: "_id", as: "patientInfo" } },
      { $unwind: { path: "$patientInfo", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "users", localField: "doctor", foreignField: "_id", as: "doctorInfo" } },
      { $unwind: { path: "$doctorInfo", preserveNullAndEmptyArrays: true } },
      { $match: match },
      {
        $facet: {
          data: [
            { $sort: { visitDate: -1, createdAt: -1 } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $project: {
                recordCode: 1,
                patient: { _id: "$patientInfo._id", name: "$patientInfo.name", phone: "$patientInfo.phone" },
                doctor: { _id: "$doctorInfo._id", name: "$doctorInfo.name", specialty: "$doctorInfo.specialty" },
                visitDate: 1,
                diagnosis: 1,
                clinicalStatus: 1,
                adminStatus: 1,
                createdAt: 1,
                updatedAt: 1,
              },
            },
          ],
          metadata: [{ $count: "total" }],
        },
      },
    ];

    const [result, summaryRows] = await Promise.all([
      MedicalRecord.aggregate(pipeline),
      MedicalRecord.aggregate([
        { $group: { _id: null, total: { $sum: 1 }, draft: { $sum: { $cond: [{ $and: [{ $eq: ["$adminStatus", "active"] }, { $eq: ["$clinicalStatus", "draft"] }] }, 1, 0] } }, signed: { $sum: { $cond: [{ $and: [{ $eq: ["$adminStatus", "active"] }, { $eq: ["$clinicalStatus", "signed"] }] }, 1, 0] } }, archived: { $sum: { $cond: [{ $eq: ["$adminStatus", "archived"] }, 1, 0] } } } },
        { $project: { _id: 0, total: 1, draft: 1, signed: 1, archived: 1 } },
      ]),
    ]);
    const data = result[0]?.data || [];
    const total = result[0]?.metadata?.[0]?.total || 0;
    const summary = summaryRows[0] || { total: 0, draft: 0, signed: 0, archived: 0 };
    return res.json({
      success: true,
      data,
      summary,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error("Load medical records failed:", error.message);
    return res.status(500).json({ success: false, message: "Không thể tải danh sách hồ sơ y tế." });
  }
}

async function getMedicalRecordById(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Mã hồ sơ không hợp lệ." });
  }
  try {
    const record = await MedicalRecord.findById(req.params.id)
      .populate("patient", "name email phone")
      .populate("doctor", "name email phone specialty")
      .populate("appointment", "date time status specialty")
      .populate("adminStatusHistory.actor", "name email")
      .lean();
    if (!record) return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ y tế." });
    return res.json({ success: true, data: record });
  } catch (error) {
    console.error("Load medical record failed:", error.message);
    return res.status(500).json({ success: false, message: "Không thể tải chi tiết hồ sơ y tế." });
  }
}

async function updateMedicalRecordAdminStatus(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Mã hồ sơ không hợp lệ." });
  }
  const nextStatus = req.body.status;
  const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
  if (!["active", "archived"].includes(nextStatus)) {
    return res.status(400).json({ success: false, message: "Trạng thái quản trị không hợp lệ." });
  }
  if (reason.length < 5 || reason.length > 500) {
    return res.status(400).json({ success: false, message: "Lý do cần từ 5 đến 500 ký tự." });
  }

  try {
    const record = await MedicalRecord.findById(req.params.id);
    if (!record) return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ y tế." });
    if (nextStatus === record.adminStatus) {
      return res.status(409).json({ success: false, message: "Hồ sơ đã ở trạng thái này." });
    }
    if (nextStatus === "archived" && record.clinicalStatus !== "signed") {
      return res.status(409).json({ success: false, message: "Chỉ có thể lưu trữ hồ sơ chuyên môn đã ký." });
    }

    const previousStatus = record.adminStatus;
    record.adminStatus = nextStatus;
    record.adminStatusHistory.push({
      actor: req.user._id,
      from: previousStatus,
      to: nextStatus,
      reason,
      changedAt: new Date(),
    });
    await record.save();
    await record.populate([
      { path: "patient", select: "name email phone" },
      { path: "doctor", select: "name email phone specialty" },
      { path: "appointment", select: "date time status specialty" },
      { path: "adminStatusHistory.actor", select: "name email" },
    ]);
    return res.json({
      success: true,
      message: nextStatus === "archived" ? "Đã lưu trữ hồ sơ." : "Đã khôi phục hồ sơ.",
      data: record,
    });
  } catch (error) {
    console.error("Update medical record admin status failed:", error.message);
    return res.status(500).json({ success: false, message: "Không thể cập nhật trạng thái quản trị của hồ sơ." });
  }
}

module.exports = { getMedicalRecords, getMedicalRecordById, updateMedicalRecordAdminStatus, getPatientProfile, updatePatientProfile, getPatientVisits, getPatientRecord, getPatientPrescriptions, getPatientLabResults };
