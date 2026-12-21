const User = require('../../models/auth.model');

async function getDoctors(req, res) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
    const filter = { role: 'doctor', isActive: { $ne: false } };
    const [doctors, total] = await Promise.all([
      User.find(filter)
        .select('name specialty avatarUrl consultationFee')
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);
    return res.json({ success: true, data: doctors.map((doctor) => ({
      id: doctor._id,
      name: doctor.name,
      specialty: doctor.specialty || 'Chưa cập nhật chuyên khoa',
      avatarUrl: doctor.avatarUrl || '',
      consultationFee: doctor.consultationFee || 0,
    })), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) {
    console.error('Load doctors failed:', error.message);
    return res.status(500).json({ success: false, message: 'Không thể tải danh sách bác sĩ.' });
  }
}

module.exports = { getDoctors };
