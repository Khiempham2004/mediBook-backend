const User = require('../../models/auth.model');
async function listPatients(req, res) {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
  const filter = { role: 'patient', isActive: { $ne: false } };
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: escaped, $options: 'i' } }, { email: { $regex: escaped, $options: 'i' } }, { phone: { $regex: escaped, $options: 'i' } }];
  }
  const data = await User.find(filter).select('name email phone').sort({ name: 1 }).limit(100).lean();
  return res.json({ success: true, data });
}
module.exports = { listPatients };
