const User = require('../../models/auth.model');
const { verifyPassword, toPublicUser, createAccessToken, createRefreshToken } = require('./auth.utils');

const login = async (req, res) => {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Vui lòng nhập email và mật khẩu.' });
    }

    const user = await User.findOne({ email })
      .select('+password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không chính xác.' });
    }
    // Older user records may not have this field; only an explicit false means locked.
    if (user.isActive === false) {
      return res.status(403).json({
        success : false,
        message : "Tài khoản của bạn đã bị khóa.",
      })
    }

    const passwordMatches = await verifyPassword(password, user.password);
    if (!passwordMatches) {
      return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không chính xác.' });
    }

    // Use the role stored on this account consistently in the JWT and response.
    const role = user.role;
    const token = createAccessToken({ ...user.toObject(), role });
    const refreshToken = createRefreshToken(user);

    return res.status(200).json({
      success: true,
      message: "Đăng nhập thành công",
      token,
      refreshToken,
      role,
      user: toPublicUser(user),
    });
  } catch (error) {
    console.error('Login failed:', error.message);
    return res.status(500).json({ success: false, message: 'Không thể đăng nhập lúc này.' });
  }
}

module.exports = { login };
