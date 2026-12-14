// user.js — quản lý thành viên: CHỈ ADMIN cho mọi route.
// Vì quyền riêng tư của khách, admin KHÔNG được thêm tài khoản hay sửa họ tên/email/mật khẩu/SĐT của thành viên.
// Admin chỉ được: xem danh sách và xóa.
// Người dùng tự xem và sửa thông tin của chính mình qua /auth/me.
const express = require("express");
const router = express.Router();
const UserController = require("../apps/controllers/apis/user");
const { asyncHandler } = require("../libs/async-handler");
const { requireAdmin } = require("../apps/middlewares/auth");

router.use(requireAdmin);
router.delete("/delete/:id", asyncHandler(UserController.delete));
router.get("/", asyncHandler(UserController.index));
router.get("/:id", asyncHandler(UserController.getById));

module.exports = router;
