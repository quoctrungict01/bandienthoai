#!/usr/bin/env node
// Đánh giá M1/M2/M3 trên ĐÚNG 1.000 đơn demo của website (kế hoạch seed 20261026, giống dữ liệu GR2 sau seed-demo).
// OFFLINE: không đọc .env, không kết nối MongoDB. Dùng lại các hàm đánh giá của research/ (chia thời gian 70/10/20,
// chọn tham số trên validation, test một lần, bootstrap theo đơn).
//
//   node scripts/evaluate-demo-extensions.js                 # ghi research-results/demo-extensions.{md,json}
//   node scripts/evaluate-demo-extensions.js --no-write

const fs = require("fs");
const path = require("path");
const { datasetFromSeedPlan } = require("../research/evaluation/dataset");
const { runMultilevelEvaluation } = require("../research/multilevel/evaluate");
const { summarizeM1Run } = require("../research/multilevel/aggregate");
const { runConstraintEvaluation } = require("../research/constraints/evaluate");
const { summarizeM2Run } = require("../research/constraints/aggregate");
const { runRankingEvaluation } = require("../research/ranking/evaluate");
const { summarizeM3Run } = require("../research/ranking/aggregate");

const RARE_THRESHOLD = 0.005;
const ROWS = [
    ["m1", "current-with-fallback", "Website cũ (sup 0.01, conf 0.2) + fallback"],
    ["m1", "tuned-with-fallback", "Luật một cấp, ngưỡng chọn trên validation + fallback"],
    ["m1", "m1-with-fallback", "M1 đa mức + fallback"],
    ["m2", "m2-flat-with-fallback", "M2 ràng buộc (bản đang chạy trên website)"],
    ["m2", "m2-m1-with-fallback", "M1 + M2"],
    ["m3", "flat:kulc-ir", "M3 xếp hạng Kulc–IR (trên luật một cấp)"],
    ["m3", "flat:diversified", "M3 đa dạng hóa danh mục (trên luật một cấp)"],
    ["m3", "m2-flat:m3C", "M2 + M3-C"],
];

function main() {
    const write = !process.argv.includes("--no-write");
    const dataset = datasetFromSeedPlan();
    const opts = { bootstrap: 1000, rareThreshold: RARE_THRESHOLD };
    const out = {
        dataset: { name: dataset.name, orders: dataset.orders.length, checksum: dataset.checksum },
        m1: summarizeM1Run(runMultilevelEvaluation(dataset, opts), {}),
        m2: summarizeM2Run(runConstraintEvaluation(dataset, opts), {}),
        m3: summarizeM3Run(runRankingEvaluation(dataset, opts), {}),
    };
    const byKey = (part, key) => out[part].results.find((r) => r.key === key).summary;
    const plaus = (key) => {
        const r = out.m2.results.find((x) => x.key === key) || out.m3.results.find((x) => x.key === key);
        return r && r.summary.plausibleItemRate !== undefined ? (r.summary.plausibleItemRate * 100).toFixed(1) : "–";
    };
    const pct = (x) => (x * 100).toFixed(1);
    const lines = [
        `# M1/M2/M3 trên 1.000 đơn demo của website`,
        ``,
        `Dữ liệu: ${dataset.name}, checksum ${dataset.checksum}. Test: ${out.m1.split.testQueries} truy vấn từ ${out.m1.split.test} đơn.`,
        `Ngưỡng chọn trên validation (luật một cấp): sup ${out.m1.tuning.flat.selected.minSupport}, conf ${out.m1.tuning.flat.selected.minConfidence}.`,
        ``,
        `| Phương pháp | Recall@5 | HitRate@5 | Coverage | Hợp lý nghiệp vụ |`,
        `|---|---:|---:|---:|---:|`,
        ...ROWS.map(([part, key, label]) => {
            const s = byKey(part, key);
            return `| ${label} | ${pct(s.recall)}% | ${pct(s.hitRate)}% | ${pct(s.coverage)}% | ${plaus(key)}% |`;
        }),
        ``,
    ];
    process.stdout.write(lines.join("\n"));
    if (write) {
        const dir = path.join(__dirname, "..", "research-results");
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "demo-extensions.md"), lines.join("\n"));
        fs.writeFileSync(path.join(dir, "demo-extensions.json"), JSON.stringify(out, null, 2));
        console.error(`\nĐã ghi ${path.join(dir, "demo-extensions")}.{md,json}`);
    }
}

main();
