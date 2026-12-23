const jwt = require('jsonwebtoken');
const User = require('../../models/auth.model');
const { createAccessToken, createRefreshToken, toPublicUser } = require('./auth.utils');

const refresh = async (req, res) => {
  try {
    const token = req.body?.refreshToken;
    if (!token) {
      return res
        .status(401)
        .json({
          success: false,
          code: 'REFRESH_TOKEN_INVALID',
          message: 'Refresh token không tồn tại.',
        });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type !== 'refresh' || !decoded.id) throw new Error('Invalid refresh token');

    const user = await User.findById(decoded.id);
    if (!user || user.isActive === false) {
      return res
        .status(401)
        .json({
          success: false,
          code: 'REFRESH_TOKEN_INVALID',
          message: 'Phiên đăng nhập không còn hợp lệ.',
        });
    }

    return res.json({
      success: true,
      token: createAccessToken(user),
      refreshToken: createRefreshToken(user),
      role: user.role,
      user: toPublicUser(user),
    });
  } catch (error) {
    return res
      .status(401)
      .json({
        success: false,
        code: 'REFRESH_TOKEN_INVALID',
        message: 'Refresh token không hợp lệ hoặc đã hết hạn.',
      });
  }
};

module.exports = { refresh };
