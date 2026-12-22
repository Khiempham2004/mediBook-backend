const User = require('../../models/auth.model');
const { hashPassword } = require('../auth/auth.utils');

async function listStaff(req, res) {
  const staff = await User.find({ role: { $in: ['receptionist', 'nurse'] } }).select('name email phone role isActive createdAt').sort({ role: 1, name: 1 }).lean();
  return res.json({ success: true, data: staff });
}

async function createStaff(req, res) {
  const { name, email, password, phone = '', role } = req.body || {};
  if (!['receptionist', 'nurse'].includes(role)) return res.status(400).json({ success: false, message: 'Chỉ có thể tạo tài khoản Lễ tân hoặc Điều dưỡng.' });
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80 || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || typeof password !== 'string' || password.length < 8 || password.length > 128 || typeof phone !== 'string' || phone.length > 30)
    return res.status(400).json({ success: false, message: 'Thông tin tài khoản không hợp lệ.' });
  try {
    const user = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), password: await hashPassword(password), phone: phone.trim(), role });
    return res.status(201).json({ success: true, data: { _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role, isActive: user.isActive } });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'Email này đã được sử dụng.' });
    throw error;
  }
}

module.exports = { listStaff, createStaff };
