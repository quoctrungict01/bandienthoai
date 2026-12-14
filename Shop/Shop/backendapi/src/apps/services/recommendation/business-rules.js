// Ràng buộc nghiệp vụ M2 dùng trên WEBSITE (bản tích hợp của research/constraints/business.js).
//
// Tri thức nghiệp vụ được KHAI BÁO (ràng buộc do chủ shop đặt, giáo trình mục 7.3), không học từ dữ liệu:
//  - Danh mục điện thoại xác định theo TÊN danh mục (iPhone, Samsung, Xiaomi, ...); còn lại là phụ kiện.
//  - Ốp lưng và kính cường lực gắn với DÒNG MÁY ghi trong tên ("Ốp lưng silicon iPhone 15" -> "iphone 15"),
//    chỉ hợp với điện thoại có tên chứa dòng máy đó. Sạc, cáp, tai nghe, pin dự phòng dùng chuẩn chung,
//    được coi là hợp với mọi máy.
//
// Ràng buộc trên gợi ý "sản phẩm đang xem p ⇒ sản phẩm gợi ý q" (áp dụng cho CẢ luật và fallback):
//   A2  nếu p là điện thoại thì q phải là phụ kiện (không gợi ý điện thoại khác trên trang điện thoại)
//   A3  p và q tương thích (ốp/kính đúng dòng máy)
//   (A1 luật {p} ⇒ {q} do ranking.js đảm bảo; A4 còn hàng do ranking.js kiểm tra.)
//
// Với luật một sản phẩm ⇒ một sản phẩm, lọc theo A2–A3 khi xếp hạng cho cùng kết quả với việc đẩy
// ràng buộc B1–B3 vào Apriori/FP-Growth (đã kiểm chứng trong research), nên website không cần đổi thuật toán.

// So khớp không phân biệt hoa/thường. Danh sách gồm danh mục của dữ liệu demo và các hãng phổ biến khác.
const PHONE_CATEGORY_NAMES = Object.freeze([
    "iPhone", "Apple", "Samsung", "Xiaomi", "OPPO", "Vivo", "Nokia", "Sony", "Realme",
    "Huawei", "Honor", "Google", "Asus", "Motorola", "OnePlus", "Tecno", "Infinix", "Itel",
]);
const MODEL_SPECIFIC = /^(ốp lưng|kính cường lực)\s+(silicon\s+|trong suốt\s+)?/i;

/** Dòng máy của ốp/kính (chữ thường), hoặc null nếu là phụ kiện dùng chung. */
function modelOf(name) {
    const text = String(name || "").trim();
    if (!MODEL_SPECIFIC.test(text)) return null;
    return text.replace(MODEL_SPECIFIC, "").replace(/\s+series$/i, "").trim().toLowerCase();
}

/**
 * @param {{_id: string, name: string, category?: string|null}[]} products  sản phẩm (category = TÊN danh mục)
 * @param {{phoneCategoryNames?: string[]}} [options]
 * @returns {{kindOf: (id: string) => "phone"|"accessory"|null, compatible: (a: string, b: string) => boolean,
 *            allowed: (p: string, q: string) => boolean, violation: (p: string, q: string) => string|null}}
 */
function buildBusinessRules(products, { phoneCategoryNames = PHONE_CATEGORY_NAMES } = {}) {
    const phoneNames = new Set(phoneCategoryNames.map((x) => x.toLowerCase()));
    const info = new Map();
    for (const p of products) {
        const kind = phoneNames.has(String(p.category || "").trim().toLowerCase()) ? "phone" : "accessory";
        info.set(String(p._id), { kind, name: String(p.name || ""), model: kind === "accessory" ? modelOf(p.name) : null });
    }
    const phones = [...info.values()].filter((x) => x.kind === "phone");
    const fits = (phone, acc) => acc.model === null || phone.name.toLowerCase().includes(acc.model);

    function compatible(a, b) {
        const x = info.get(String(a));
        const y = info.get(String(b));
        if (!x || !y) return false;
        if (x.kind === "phone" && y.kind === "phone") return true; // A2 xử lý riêng
        if (x.kind === "phone") return fits(x, y);
        if (y.kind === "phone") return fits(y, x);
        if (x.model === null || y.model === null) return true;
        return phones.some((ph) => fits(ph, x) && fits(ph, y)); // hai ốp/kính cùng hợp ít nhất một máy
    }

    /** Lý do vi phạm A2/A3, hoặc null nếu gợi ý p ⇒ q hợp lý. */
    function violation(p, q) {
        const x = info.get(String(p));
        const y = info.get(String(q));
        if (!x || !y) return "unknown-product";
        if (x.kind === "phone" && y.kind === "phone") return "A2-phone-to-phone";
        if (!compatible(p, q)) return "A3-incompatible";
        return null;
    }

    return {
        kindOf: (id) => (info.get(String(id)) || {}).kind || null,
        compatible,
        violation,
        allowed: (p, q) => String(p) !== String(q) && violation(p, q) === null,
    };
}

module.exports = { PHONE_CATEGORY_NAMES, modelOf, buildBusinessRules };
