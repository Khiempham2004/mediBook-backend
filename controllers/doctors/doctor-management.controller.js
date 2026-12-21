const User = require('../../models/auth.model');
const { hashPassword } = require('../auth/auth.utils');

function toDoctorDto(doctor) {
  return {
    _id: doctor._id,
    name: doctor.name,
    email: doctor.email,
    phone: doctor.phone || '',
    specialty: doctor.specialty || '',
    avatarUrl: doctor.avatarUrl || '',
    consultationFee: doctor.consultationFee || 0,
    bio: doctor.bio || '',
    isActive: doctor.isActive !== false,
    createdAt: doctor.createdAt,
  };
}

async function getManagedDoctors(req, res) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;
    const [doctors, total] = await Promise.all([
      User.find({ role: 'doctor' })
        .select('name email phone specialty avatarUrl consultationFee bio isActive createdAt')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments({ role: 'doctor' }),
    ]);
    return res.json({
      success: true,
      data: doctors.map(toDoctorDto),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('Load doctor management list failed:', error.message);
    return res.status(500).json({ success: false, message: 'Không thể tải danh sách bác sĩ.' });
  }
}

async function createDoctor(req, res) {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const specialty = typeof req.body.specialty === 'string' ? req.body.specialty.trim() : '';
  const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : '';
  const bio = typeof req.body.bio === 'string' ? req.body.bio.trim() : '';
  const consultationFee = req.body.consultationFee === '' || req.body.consultationFee == null
    ? 0 : Number(req.body.consultationFee);

  if (name.length < 2 || name.length > 80) {
    return res.status(400).json({ success: false, message: 'Họ tên bác sĩ cần từ 2 đến 80 ký tự.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ success: false, message: 'Email không hợp lệ.' });
  }
  if (password.length < 8 || password.length > 128) {
    return res.status(400).json({ success: false, message: 'Mật khẩu cần từ 8 đến 128 ký tự.' });
  }
  if (!specialty || specialty.length > 120 || phone.length > 30 || bio.length > 2000) {
    return res.status(400).json({ success: false, message: 'Vui lòng kiểm tra chuyên khoa, số điện thoại và mô tả.' });
  }
  if (!Number.isFinite(consultationFee) || consultationFee < 0) {
    return res.status(400).json({ success: false, message: 'Phí khám phải là số không âm.' });
  }

  try {
    const doctor = await User.create({
      name, email, password: await hashPassword(password), role: 'doctor',
      specialty, phone, bio, consultationFee, isActive: true,
    });
    return res.status(201).json({
      success: true,
      message: 'Đã tạo tài khoản bác sĩ.',
      data: toDoctorDto(doctor),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'Email này đã được sử dụng.' });
    }
    console.error('Create doctor failed:', error.message);
    return res.status(500).json({ success: false, message: 'Không thể tạo tài khoản bác sĩ.' });
  }
}

async function updateDoctorStatus(req, res) {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Mã bác sĩ không hợp lệ.' });
  }
  if (typeof req.body.isActive !== 'boolean') {
    return res.status(400).json({ success: false, message: 'Trạng thái bác sĩ không hợp lệ.' });
  }
  try {
    const doctor = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'doctor' },
      { $set: { isActive: req.body.isActive } },
      { new: true, runValidators: true },
    ).select('name email phone specialty avatarUrl consultationFee bio isActive createdAt');
    if (!doctor) return res.status(404).json({ success: false, message: 'Không tìm thấy bác sĩ.' });
    return res.json({
      success: true,
      message: req.body.isActive ? 'Đã kích hoạt bác sĩ.' : 'Đã tạm ngưng bác sĩ.',
      data: toDoctorDto(doctor),
    });
  } catch (error) {
    console.error('Update doctor status failed:', error.message);
    return res.status(500).json({ success: false, message: 'Không thể cập nhật trạng thái bác sĩ.' });
  }
}

module.exports = { getManagedDoctors, createDoctor, updateDoctorStatus };
