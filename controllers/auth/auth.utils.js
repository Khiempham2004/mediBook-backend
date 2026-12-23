
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { promisify } = require("util");

const scrypt = promisify(crypto.scrypt);

// Hash mật khẩu khi đăng ký
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scrypt(password, salt, 64);

  return `${salt}:${derivedKey.toString("hex")}`;
}

// Kiểm tra mật khẩu khi đăng nhập
async function verifyPassword(password, storedHash) {
  const [salt, savedKey] = (storedHash || "").split(":");

  if (!salt || !savedKey) return false;

  const derivedKey = await scrypt(password, salt, 64);
  const savedBuffer = Buffer.from(savedKey, "hex");

  return (
    savedBuffer.length === derivedKey.length &&
    crypto.timingSafeEqual(savedBuffer, derivedKey)
  );
}

// Tạo access token sau khi đăng nhập thành công
function createAccessToken(user) {
  return jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "15m",
    }
  );
}

function createRefreshToken(user) {
  return jwt.sign(
    { id: user._id.toString(), type: "refresh" },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

// Chỉ trả thông tin công khai, không trả mật khẩu
function toPublicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  createAccessToken,
  createRefreshToken,
  toPublicUser,
};
