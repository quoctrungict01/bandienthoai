// Các cấu hình đã chọn trên validation của GR2-demo. Chỉ học lại trên lịch sử
// hiện có của shop, không chạy Grid Search hoặc đọc báo cáo trong request.
const { fitBase, buildRanked } = require("../../../../research/ranking/recommender");
const { MiningBudgetError } = require("../../../../research/evaluation/budget");
const { RecommendationError } = require("./service");

const methods = [
    ["flat", "Luật một cấp", "flat", {}],
    ["m1", "M1 đa mức", "m1", {}],
    ["m2", "M2 nghiệp vụ", "m2-flat", {}],
    ["m1-m2", "M1 + M2", "m2-m1", {}],
    ["kulc", "M3 Kulc–IR", "flat", { strategy: "kulc-ir", beta: 0.5 }],
    ["diverse", "M3 đa dạng hóa", "flat", { lambda: 0.9 }],
    ["coverage", "M2 + M3-C", "m2-flat", { strategy: "kulc-ir", beta: 0, lambda: 0.75 }],
];

function buildComparison(transactions, products, algorithm) {
    const catalog = new Map(products.map(p => [p._id, p]));
    const categories = new Map(products.map(p => ["C:" + p.category_id, p.category]));
    const label = id => id.startsWith("C:") ? "Danh mục " + (categories.get(id) || id.slice(2)) : catalog.get(id)?.name || id;
    const history = transactions.map(items => ({ items }));
    if (!history.length || products.some(p => !p.category_id) || transactions.some(t => t.some(id => !catalog.has(id)))) {
        throw new RecommendationError(422, "INVALID_HISTORY", "Cần lịch sử đơn hàng và danh mục đầy đủ cho các sản phẩm để so sánh.");
    }
    const bases = new Map();
    const models = methods.map(([id, name, base, rank]) => {
        const params = base.includes("m1")
            ? { algorithm, productMinSupport: 0.002, categoryMinSupport: 0.1, minConfidence: 0.05, policy: "specific-first" }
            : { algorithm, minSupport: 0.003, minConfidence: 0.05 };
        if (!bases.has(base)) bases.set(base, fitBase(base, history, products, params));
        const model = buildRanked(bases.get(base), rank);
        return { id, name, params: { ...params, ...model.params }, model };
    });
    return query => models.map(({ id, name, params, model }) => ({
        id, name, params,
        items: model.explain(query).map(item => {
            const { productId, rule, source, fallbackReason, score, measures, diversityPenalty, nativeRank } = item;
            return {
                productId, name: label(productId), category: catalog.get(productId)?.category,
                source, fallbackReason, score, measures, diversityPenalty, nativeRank,
                rule: rule && {
                    label: label(rule.antecedent[0]) + " → " + label(rule.consequent[0]),
                    confidence: rule.confidence, lift: rule.lift, support: rule.support,
                },
            };
        }),
    }));
}

// Lưu tối đa hai mô hình so sánh theo thuật toán, làm mới khi danh mục thay đổi.
function compare(snapshot, products, algorithm, query) {
    const signature = JSON.stringify(products.map(p => [p._id, p.category_id, p.category, p.name, p.is_stock]));
    if (snapshot.catalogSignature !== signature) {
        snapshot.catalogSignature = signature;
        snapshot.comparisons = new Map();
    }
    try {
        if (!snapshot.comparisons.has(algorithm)) {
            snapshot.comparisons.set(algorithm, buildComparison(snapshot.transactions, products, algorithm));
        }
        return snapshot.comparisons.get(algorithm)(query);
    } catch (err) {
        if (err instanceof MiningBudgetError) throw new RecommendationError(422, "MINING_LIMIT", "Dữ liệu vượt giới hạn khai phá nghiên cứu.");
        throw err;
    }
}
module.exports = { compare };
