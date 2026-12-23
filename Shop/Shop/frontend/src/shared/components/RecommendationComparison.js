import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getRecommendations } from "../../services/Api";

const pct = x => (100 * x).toFixed(1) + "%";
const reason = item => item.fallbackReason === "same-category" ? "cùng danh mục" : "bán chạy";

function MethodDetails({ method }) {
    const { params: p, items } = method;
    return (
        <div role="region" className="fbt-breakdown" aria-label={method.name}>
            <h4>{method.name}</h4>
            <p>
                {p.productMinSupport ? <>Support sản phẩm ≥ {pct(p.productMinSupport)} · danh mục ≥ {pct(p.categoryMinSupport)}</> :
                    <>Support ≥ {pct(p.minSupport)}</>}
                {" · "}Confidence ≥ {pct(p.minConfidence)}
                {p.base.startsWith("m2") && " · Có lọc nghiệp vụ"}
                {p.strategy === "kulc-ir" && " · Kulc–IR β = " + p.beta}
                {p.lambda < 1 && " · Đa dạng hóa λ = " + p.lambda}
            </p>
            {!items.length && <p>Không có sản phẩm phù hợp.</p>}
            {items.length > 0 && (
                <div className="fbt-scroll">
                    <table aria-label={"Chi tiết " + method.name}>
                        <thead>
                            <tr>
                                <th>Hạng</th><th>Sản phẩm</th><th>Lý do gợi ý</th>
                                <th>Sup</th><th>Conf</th><th>Lift</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item, index) => (
                                <tr key={item.productId}>
                                    <th scope="row">{index + 1}</th>
                                    <td>
                                        <Link to={"/ProductDetails-" + item.productId + "?research=1"}>{item.name}</Link>
                                        <div className="fbt-category">{item.category}</div>
                                    </td>
                                    <td>
                                        <div>{item.rule ? item.rule.label : "Dự phòng · " + reason(item)}</div>
                                        {item.rule && item.score != null && (
                                            <div>Kulc {item.measures.kulczynski.toFixed(4)} · IR {item.measures.imbalanceRatio.toFixed(4)} · <b>Điểm {item.score.toFixed(4)}</b></div>
                                        )}
                                        {item.rule && p.lambda < 1 && (
                                            <div>Phạt trùng danh mục {(item.diversityPenalty * (1 - p.lambda)).toFixed(2)}</div>
                                        )}
                                    </td>
                                    <td>{item.rule ? pct(item.rule.support) : "—"}</td>
                                    <td>{item.rule ? pct(item.rule.confidence) : "—"}</td>
                                    <td>{item.rule ? item.rule.lift.toFixed(2) : "—"}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}

export default function RecommendationComparison({ productId, algorithm }) {
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");
    const [selected, select] = useState("m1");
    useEffect(() => {
        let active = true;
        getRecommendations(productId, { params: { algorithm, compare: "1" } })
            .then(({ data }) => {
                if (!data.data?.methods?.length) throw new Error();
                if (active) setResult(data.data);
            })
            .catch(err => {
                if (active) setError(err.response?.data?.message || "Không tải được bảng so sánh. Hãy đóng và mở lại.");
            });
        return () => { active = false; };
    }, [productId, algorithm]);

    if (error) return <p role="alert">{error}</p>;
    if (!result) return <p role="status">Đang tính gợi ý cho 7 phương pháp…</p>;
    const method = result.methods.find(m => m.id === selected);
    return (
        <div className="fbt-compare">
            <p>Top 5 trên {result.transactionCount} giao dịch hiện tại · Tham số chọn trên dữ liệu demo. Chọn tên phương pháp để xem chi tiết. Dấu * là gợi ý dự phòng.</p>
            <div className="fbt-scroll">
                <table>
                    <thead><tr><th>Phương pháp</th>{[1,2,3,4,5].map(n => <th key={n}>Hạng {n}</th>)}</tr></thead>
                    <tbody>{result.methods.map(m => (
                        <tr key={m.id} className={m === method ? "selected" : ""}>
                            <th scope="row"><button type="button" aria-pressed={m === method} onClick={() => select(m.id)}>{m.name}</button></th>
                            {[0,1,2,3,4].map(i => {
                                const item = m.items[i];
                                return <td key={i}>{item ? item.name + (item.rule ? "" : " *") : "—"}</td>;
                            })}
                        </tr>
                    ))}</tbody>
                </table>
            </div>
            <MethodDetails method={method} />
        </div>
    );
}
