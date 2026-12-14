// Ràng buộc nghiệp vụ M2 trên website: luật nghiệp vụ, xếp hạng có ràng buộc, service và đối chiếu với bản nghiên cứu.
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildBusinessRules, modelOf } = require("../../src/apps/services/recommendation/business-rules");
const { rankRecommendations, indexSingleItemRules } = require("../../src/apps/services/recommendation/ranking");
const { createRecommendationService } = require("../../src/apps/services/recommendation/service");

const id = (n) => n.toString(16).padStart(24, "0");
const P = {
    ip15: { _id: id(1), name: "iPhone 15 128GB", category: "iPhone", category_id: "c-ip" },
    ip14: { _id: id(2), name: "iPhone 14 Pro Max 128GB", category: "iPhone", category_id: "c-ip" },
    s24: { _id: id(3), name: "Samsung Galaxy S24 Ultra 256GB", category: "Samsung", category_id: "c-ss" },
    case15: { _id: id(4), name: "Ốp lưng silicon iPhone 15", category: "Ốp lưng & Cường lực", category_id: "c-op" },
    glass15: { _id: id(5), name: "Kính cường lực iPhone 15", category: "Ốp lưng & Cường lực", category_id: "c-op" },
    caseS24: { _id: id(6), name: "Ốp lưng Galaxy S24 Ultra", category: "Ốp lưng & Cường lực", category_id: "c-op" },
    charger: { _id: id(7), name: "Củ sạc nhanh USB-C 20W", category: "Sạc & Cáp", category_id: "c-sac" },
    case14: { _id: id(8), name: "Ốp lưng trong suốt iPhone 14 series", category: "Ốp lưng & Cường lực", category_id: "c-op" },
};
const products = Object.values(P).map((p) => ({ ...p, is_stock: true, price: 100 }));

test("modelOf: ốp/kính gắn dòng máy, phụ kiện chung trả null", () => {
    assert.equal(modelOf("Ốp lưng silicon iPhone 15"), "iphone 15");
    assert.equal(modelOf("Ốp lưng trong suốt iPhone 14 series"), "iphone 14");
    assert.equal(modelOf("Kính cường lực Galaxy S24 Ultra"), "galaxy s24 ultra");
    assert.equal(modelOf("Củ sạc nhanh USB-C 20W"), null);
});

test("Luật nghiệp vụ: A2 không gợi ý điện thoại trên trang điện thoại; A3 ốp/kính đúng dòng máy", () => {
    const b = buildBusinessRules(products);
    assert.equal(b.kindOf(P.ip15._id), "phone");
    assert.equal(b.kindOf(P.charger._id), "accessory");
    assert.equal(b.violation(P.ip15._id, P.ip14._id), "A2-phone-to-phone");
    assert.equal(b.violation(P.ip15._id, P.caseS24._id), "A3-incompatible");
    assert.equal(b.violation(P.case15._id, P.caseS24._id), "A3-incompatible"); // không máy nào hợp cả hai
    assert.equal(b.allowed(P.ip15._id, P.case15._id), true);
    assert.equal(b.allowed(P.ip15._id, P.charger._id), true); // sạc/cáp dùng chung
    assert.equal(b.allowed(P.ip14._id, P.case14._id), true); // "iPhone 14 series" hợp "iPhone 14 Pro Max"
    assert.equal(b.allowed(P.case15._id, P.ip15._id), true); // phụ kiện ⇒ điện thoại hợp lệ
    assert.equal(b.allowed(P.case15._id, P.ip14._id), false);
    assert.equal(b.allowed(P.ip15._id, P.ip15._id), false);
    assert.equal(b.allowed(P.ip15._id, id(99)), false); // sản phẩm không có trong danh mục
});

test("Luật nghiệp vụ: tên danh mục so khớp không phân biệt hoa/thường, gồm cả 'Apple', 'Oppo' của dữ liệu cũ", () => {
    const b = buildBusinessRules([
        { _id: "a", name: "Iphone 14-Plus", category: "Apple" },
        { _id: "o", name: "Oppo Reno 10", category: "Oppo" },
        { _id: "k", name: "Sạc type C", category: "Phụ kiện" },
    ]);
    assert.equal(b.kindOf("a"), "phone");
    assert.equal(b.kindOf("o"), "phone");
    assert.equal(b.kindOf("k"), "accessory");
    assert.equal(b.allowed("a", "o"), false);
});

test("Xếp hạng có ràng buộc: luật vi phạm bị bỏ và đếm, fallback cũng chỉ lấy sản phẩm hợp lệ", () => {
    const rule = (q, confidence) => ({ antecedent: [P.ip15._id], consequent: [q], support: 0.1, supportCount: 10, confidence, lift: 2 });
    const ruleIndex = indexSingleItemRules([rule(P.ip14._id, 0.9), rule(P.case15._id, 0.8), rule(P.caseS24._id, 0.7)]);
    const productsById = new Map(products.map((p) => [p._id, p]));
    const b = buildBusinessRules(products);
    const itemCounts = new Map([[P.ip14._id, 50], [P.s24._id, 40], [P.charger._id, 30], [P.glass15._id, 20]]);
    const { items, skipped } = rankRecommendations(
        { productId: P.ip15._id, ruleIndex, productsById, itemCounts },
        { limit: 3, allow: (q) => b.allowed(P.ip15._id, q) }
    );
    assert.deepEqual(items.map((i) => [i.productId, i.source]), [
        [P.case15._id, "association-rule"],
        [P.charger._id, "fallback"], // bán chạy nhất trong các sản phẩm HỢP LỆ (bỏ qua iPhone 14, S24)
        [P.glass15._id, "fallback"],
    ]);
    assert.equal(skipped.constraint, 2);
    assert.ok(items.every((i) => b.allowed(P.ip15._id, i.productId)));
});

test("Service: mặc định bật ràng buộc (dùng TÊN danh mục từ loader); ?constraints=none trả lại hành vi cũ", async () => {
    // 40 đơn: iPhone 15 hay mua kèm iPhone 14 (vô lý nghiệp vụ) và ốp iPhone 15.
    const orders = [];
    for (let i = 0; i < 20; i++) orders.push({ items: [{ prd_id: P.ip15._id }, { prd_id: P.ip14._id }, { prd_id: P.case15._id }] });
    for (let i = 0; i < 20; i++) orders.push({ items: [{ prd_id: P.charger._id }] });
    const svc = createRecommendationService({
        loadOrders: async () => orders,
        loadFingerprint: async () => "f",
        loadProducts: async () => products,
    });
    const on = await svc.recommend(P.ip15._id, {});
    assert.equal(on.params.constraints, "business");
    assert.ok(on.items.every((i) => i.product._id !== P.ip14._id && i.product._id !== P.s24._id), "không có điện thoại khác");
    assert.equal(on.meta.skipped.constraint, 1);
    assert.equal(on.items[0].product._id, P.case15._id);

    const off = await svc.recommend(P.ip15._id, { constraints: "none" });
    assert.equal(off.params.constraints, "none");
    assert.ok(off.items.some((i) => i.product._id === P.ip14._id && i.source === "association-rule"));
});

test("Đối chiếu bản nghiên cứu M2: trên 1.000 đơn demo, website cho đúng danh sách của m2-flat-with-fallback", () => {
    const { datasetFromSeedPlan } = require("../../research/evaluation/dataset");
    const { constrainedFlatRecommender } = require("../../research/constraints/recommender");
    const { mine } = require("../../src/apps/services/mining");
    const ds = datasetFromSeedPlan();
    const history = ds.orders;
    const minSupport = 0.003;
    const minConfidence = 0.05;
    const research = constrainedFlatRecommender({ minSupport, minConfidence, mode: "post" }).fit(history, ds.products);

    const { rules } = mine(history.map((o) => o.items), { algorithm: "fpgrowth", minSupport, minConfidence });
    const ruleIndex = indexSingleItemRules(rules);
    const productsById = new Map(ds.products.map((p) => [p._id, { ...p }]));
    const itemCounts = new Map();
    for (const o of history) for (const pid of o.items) itemCounts.set(pid, (itemCounts.get(pid) || 0) + 1);
    const b = buildBusinessRules(ds.products);
    for (const p of ds.products) {
        const web = rankRecommendations({ productId: p._id, ruleIndex, productsById, itemCounts }, { limit: 5, allow: (q) => b.allowed(p._id, q) })
            .items.map((i) => [i.productId, i.source]);
        const res = research.recommend(p._id).map((i) => [i.productId, i.source]);
        assert.deepEqual(web, res, p.name);
    }
});
