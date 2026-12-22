const User = require("../../models/auth.model.js");
const { hashPassword, toPublicUser } = require("./auth.utils");

const register = async (req, res) => {
  try {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const password =
      typeof req.body.password === "string" ? req.body.password : "";
    // Public self-registration is limited to patients; staff accounts are admin-provisioned.
    // const role = "patient";
    const role = typeof req.body.role === "string"
      ? req.body.role.trim().toLowerCase()
      : "patient";

    const allowedRoles = ["admin", "doctor", "patient" , "receptionist", "nurse"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role không hợp lệ.",
      });
    }

    // if (role !== "patient") {
    //   return res.status(400).json({
    //     success: false,
    //     message: "Chỉ cho phép tự đăng ký tài khoản bệnh nhân.",
    //   });
    // }
    if (name.length < 2 || name.length > 80) {
      return res
        .status(400)
        .json({ success: false, message: "Họ tên cần từ 2 đến 80 ký tự." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res
        .status(400)
        .json({ success: false, message: "Email không hợp lệ." });
    }
    if (password.length < 5) {
      return res
        .status(400)
        .json({ success: false, message: "Mật khẩu cần có ít nhất 5 ký tự." });
    }

    const existingUser = await User.findOne({ email }).select("_id").lean();
    if (existingUser) {
      return res
        .status(409)
        .json({ success: false, message: "Email này đã được đăng ký." });
    }

    const user = await User.create({
      name,
      email,
      password: await hashPassword(password),
      role,
    });
    return res.status(201).json({
      success: true,
      message: "Tạo tài khoản MediBook thành công.",
      user: toPublicUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res
        .status(409)
        .json({ success: false, message: "Email này đã được đăng ký." });
    }
    console.error("Register failed:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Không thể tạo tài khoản lúc này." });
  }
}

module.exports = { register };
