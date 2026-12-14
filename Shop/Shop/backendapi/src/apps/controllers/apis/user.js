// Quản lý thành viên — CHỈ ADMIN (router đặt requireAdmin cho mọi route).
//  - Vì quyền riêng tư của khách, admin KHÔNG thêm tài khoản và KHÔNG sửa họ tên/email/mật khẩu/SĐT/địa chỉ.
//    Admin chỉ được xem danh sách, chặn / bỏ chặn và xóa thành viên.
//  - Không response nào chứa password/hash (truy vấn loại trường password, kết quả qua publicUser).
//  - Admin đầu tiên tạo bằng scripts/create-admin.js; không tạo hay nâng quyền admin qua API.
//  - Không tự chặn / tự xóa chính mình; không chặn hay xóa tài khoản quản trị viên qua API.
const UserModel = require("../../models/user");
const pagination = require("../../../libs/pagination");
const { publicUser } = require("../../middlewares/auth");
const { badRequest, forbidden, notFound } = require("../../../libs/http-error");
const { assertObjectId, escapeRegex, ROLES } = require("../../../libs/validate");
const { keywordRegexes } = require("../../../libs/product-query");

function pageParams(query) {
    const page = Math.max(1, parseInt(query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
    return { page, limit, skip: (page - 1) * limit };
}

/**
 * Bộ lọc danh sách: q (tìm trong họ tên không phân biệt dấu, email, số điện thoại), role (member|admin).
 * Tham số dạng mảng/đối tượng (vd. ?q[$ne]=) -> 400.
 */
function listFilter(query = {}) {
    for (const k of ["q", "role"]) if (query[k] !== undefined && typeof query[k] !== "string") throw badRequest(`Tham số ${k} không hợp lệ.`);
    const q = (query.q || "").trim();
    if (q.length > 100) throw badRequest("Từ khóa tối đa 100 ký tự.");
    const role = (query.role || "").trim();
    if (role && !ROLES.includes(role)) throw badRequest("Vai trò không hợp lệ.");
    const filter = {};
    if (role) filter.role = role;
    if (q) {
        const or = [{ email: new RegExp(escapeRegex(q.toLowerCase()), "i") }];
        const regexes = keywordRegexes(q);
        if (regexes.length) or.push({ $and: regexes.map((r) => ({ full_name: r })) });
        const digits = q.replace(/[\s.-]/g, "");
        if (/^\+?\d{3,}$/.test(digits)) or.push({ phone: new RegExp(escapeRegex(digits)) });
        filter.$or = or;
    }
    return { q, role, filter };
}

// Danh sách tài khoản
exports.index = async (req, res) => {
    const { page, limit, skip } = pageParams(req.query);
    const { q, role, filter } = listFilter(req.query);
    const users = await UserModel.find(filter, "-password").sort({ _id: -1 }).skip(skip).limit(limit);
    const pages = await pagination(UserModel, filter, limit, page);
    res.status(200).json({
        status: "success",
        filter: { page, limit, q, role: role || null },
        data: { docs: users.map(publicUser), total: pages.totalRows, totalPages: pages.totalPages, page, limit },
        pages,
    });
};

// Xóa tài khoản
exports.delete = async (req, res) => {
    const id = assertObjectId(req.params.id);
    if (id === req.user._id) throw forbidden("Không thể tự xóa tài khoản của chính mình.");
    const target = await UserModel.findById(id, "-password");
    if (!target) throw notFound("Không tìm thấy tài khoản.");
    if (target.role === "admin") throw forbidden("Không thể xóa tài khoản quản trị viên. Hãy hạ quyền tài khoản này trước.");
    const deleted = await UserModel.findByIdAndDelete(id, { projection: "-password" });
    if (!deleted) throw notFound("Không tìm thấy tài khoản.");
    res.status(200).json({ status: "success", data: publicUser(deleted) });
};

// Xem một tài khoản
exports.listFilter = listFilter;

exports.getById = async (req, res) => {
    const id = assertObjectId(req.params.id);
    const user = await UserModel.findById(id, "-password");
    if (!user) throw notFound("Không tìm thấy tài khoản.");
    res.status(200).json({ status: "success", data: publicUser(user) });
};
