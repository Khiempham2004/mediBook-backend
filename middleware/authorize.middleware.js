const authModel = require("../models/auth.model");
const jwt = require('jsonwebtoken');

const verifyToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        // Kiểm tra có token hay không
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Bạn chưa đăng nhập",
            });
        }
        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await authModel.findById(decoded.id).select("-password");

        if (!user) {
            return res.status(401).json({
                message: "Tài khoản không tồn tại",
            });
        }

        if (user.isActive === false) {
            return res.status(403).json({
                message: "Tài khoản đã bị khóa",
            });
        }
        req.user = user;
        return next();
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                code: "TOKEN_EXPIRED",
                message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
            });
        }
        console.error("Lỗi verifyToken:", error.message);
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "NotBeforeError"
        ) {
            return res.status(401).json({
                success: false,
                code: "INVALID_TOKEN",
                message: "Token không hợp lệ hoặc đã hết hạn",
            });
        }
        return res.status(500).json({
            success : false,
            message: "Lỗi máy chủ khi xác thực tài khoản",
        });
    }
};


const authorize = (...roles) => {
    return (req ,res ,next) => {
        if (!req.user)  {
            return res.status(401).json({
                success : false,
                message : 'Vui lòng đăng nhập.',
            });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success : false,
                message : "Bạn không có quyền truy cập chức năng này.",
            })
        };
        next();
    }
};

module.exports = {authorize , verifyToken};
