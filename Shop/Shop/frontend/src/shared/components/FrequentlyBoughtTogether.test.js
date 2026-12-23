import React from "react";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import FrequentlyBoughtTogether from "./FrequentlyBoughtTogether";
import { getRecommendations } from "../../services/Api";

jest.mock("../../services/Api", () => ({ getRecommendations: jest.fn() }));

const ruleItem = (id, name) => ({
    product: { _id: id, name, image: `demo/${id}.svg`, price: 290000, category_id: "c1" },
    source: "association-rule",
    rule: { antecedent: ["p0"], consequent: [id], support: 0.061, supportCount: 61, confidence: 0.74, lift: 6.58 },
    explanation: "74% đơn có X cũng có Y",
});
const fallbackItem = (id, name) => ({
    product: { _id: id, name, image: `demo/${id}.svg`, price: 24990000, category_id: "c2" },
    source: "fallback",
    fallbackReason: "same-category",
    rule: null,
    explanation: "Không đủ luật kết hợp: sản phẩm cùng danh mục",
});
const response = (algorithm, items) => ({
    data: {
        status: "success",
        data: {
            algorithm,
            params: { minSupport: 0.01, minConfidence: 0.2, limit: 5 },
            items,
            meta: {
                miningMs: algorithm === "apriori" ? 15.44 : 3.21,
                cache: "miss",
                minedAt: "2026-10-26T03:00:00.000Z",
                transactionCount: 1000,
                minSupportCount: 10,
                frequentItemsetCount: 120,
                ruleCount: 174,
                matchedRuleCount: 6,
                ruleItemCount: items.filter((i) => i.source === "association-rule").length,
                fallbackCount: items.filter((i) => i.source === "fallback").length,
            },
        },
    },
});

const renderAt = (url) =>
    render(
        <MemoryRouter initialEntries={[url]}>
            <FrequentlyBoughtTogether productId="p0" />
        </MemoryRouter>
    );

// Mọi chữ kỹ thuật/nghiên cứu không được xuất hiện trên giao diện khách.
const TECHNICAL = /Apriori|FP-Growth|confidence|conf |lift|support|sup |khai phá|ms\b|nghiên cứu|thuật toán|luật|cache|Fallback|minh họa|tham khảo/i;

beforeEach(() => getRecommendations.mockReset());

test("Khách: hai khu vực 'Thường được mua cùng' và 'Có thể bạn cũng quan tâm', thẻ có ảnh/tên/giá/nút", async () => {
    getRecommendations.mockResolvedValue(response("fpgrowth", [ruleItem("a1", "Ốp lưng iPhone 15"), fallbackItem("f1", "iPhone 14 Pro Max")]));
    const { container } = renderAt("/ProductDetails-p0");

    expect(await screen.findByText("Thường được mua cùng")).toBeInTheDocument();
    expect(screen.getByText("Có thể bạn cũng quan tâm")).toBeInTheDocument();

    const ruleSection = screen.getByText("Thường được mua cùng").closest(".fbt-section");
    const fallbackSection = screen.getByText("Có thể bạn cũng quan tâm").closest(".fbt-section");
    expect(ruleSection).toHaveTextContent("Ốp lưng iPhone 15");
    expect(ruleSection).not.toHaveTextContent("iPhone 14 Pro Max");
    expect(fallbackSection).toHaveTextContent("iPhone 14 Pro Max");

    expect(screen.getByAltText("Ốp lưng iPhone 15")).toHaveAttribute("src", expect.stringContaining("images/products/demo/a1.svg"));
    expect(screen.getByText("290.000đ")).toBeInTheDocument();
    expect(container.querySelectorAll(".product-item.card")).toHaveLength(2); // dùng kiểu thẻ sẵn có
    const detail = screen.getAllByText("Xem chi tiết")[0].closest("a");
    expect(detail).toHaveAttribute("href", "/ProductDetails-a1");

    expect(container.textContent).not.toMatch(TECHNICAL);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(container.querySelector('a[href*="research"]')).toBeNull();
    expect(getRecommendations).toHaveBeenCalledWith("p0", { params: { algorithm: "fpgrowth" } });
});

test("Khách: chỉ có fallback thì không hiện khu vực 'Thường được mua cùng'", async () => {
    getRecommendations.mockResolvedValue(response("fpgrowth", [fallbackItem("f1", "iPhone 14 Pro Max")]));
    const { container } = renderAt("/ProductDetails-p0");
    expect(await screen.findByText("Có thể bạn cũng quan tâm")).toBeInTheDocument();
    expect(screen.queryByText("Thường được mua cùng")).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(TECHNICAL);
});

test("Khách: lỗi API hoặc không có gợi ý thì ẩn hẳn khu vực, không hiện thông báo kỹ thuật", async () => {
    // Chờ đúng Promise của API kết thúc (kể cả khi bị từ chối) rồi mới kiểm tra giao diện.
    const settle = (n) => act(() => getRecommendations.mock.results[n].value.then(() => {}, () => {}));

    getRecommendations.mockRejectedValue({ response: { data: { message: "Không đọc được dữ liệu sản phẩm/đơn hàng." } } });
    const { container } = renderAt("/ProductDetails-p0");
    await settle(0);
    expect(container).toBeEmptyDOMElement();

    getRecommendations.mockResolvedValue(response("fpgrowth", []));
    const second = renderAt("/ProductDetails-p0");
    await settle(1);
    expect(second.container).toBeEmptyDOMElement();
});

test("?research=1: đổi Apriori/FP-Growth không tải lại trang, có chỉ số luật và giữ ?research=1 khi chuyển sản phẩm", async () => {
    getRecommendations.mockImplementation((id, { params }) =>
        Promise.resolve(response(params.algorithm, [ruleItem("a1", "Ốp lưng iPhone 15"), fallbackItem("f1", "iPhone 14 Pro Max")]))
    );
    const { container } = renderAt("/ProductDetails-p0?research=1");

    expect(await screen.findByText(/3.21 ms/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "FP-Growth" })).toHaveAttribute("aria-pressed", "true");
    expect(container.textContent).toMatch(/conf 74\.0% · lift 6\.58/);
    expect(container.textContent).toMatch(/sup 6\.1% \(61 đơn\)/);
    expect(screen.getByText("Fallback: cùng danh mục")).toBeInTheDocument();
    expect(screen.getAllByText("Xem chi tiết")[0].closest("a")).toHaveAttribute("href", "/ProductDetails-a1?research=1");

    fireEvent.click(screen.getByRole("button", { name: "Apriori" }));
    expect(await screen.findByText(/15.44 ms/)).toBeInTheDocument();
    expect(getRecommendations).toHaveBeenLastCalledWith("p0", { params: { algorithm: "apriori" } });
    expect(screen.getByRole("button", { name: "Apriori" })).toHaveAttribute("aria-pressed", "true");

    // Các câu dành cho báo cáo đã được bỏ.
    expect(container.textContent).not.toMatch(/chỉ để tham khảo|cùng tập luật/);
});

test("?research=1: lỗi API được hiện để kiểm thử", async () => {
    getRecommendations.mockRejectedValue({ response: { data: { message: "Không đọc được dữ liệu sản phẩm/đơn hàng." } } });
    renderAt("/ProductDetails-p0?research=1");
    expect(await screen.findByText("Không đọc được dữ liệu sản phẩm/đơn hàng.")).toBeInTheDocument();
});

test("?research=1: nút bật/tắt ràng buộc M2 gửi constraints=none và hiện số luật bị loại", async () => {
    getRecommendations.mockImplementation((id, { params }) => {
        const res = response(params.algorithm, [ruleItem("a1", "Ốp lưng iPhone 15")]);
        res.data.data.params.constraints = params.constraints || "business";
        res.data.data.meta.skipped = { constraint: params.constraints === "none" ? 0 : 2 };
        return Promise.resolve(res);
    });
    renderAt("/ProductDetails-p0?research=1");

    expect(await screen.findByText(/Luật bị loại do ràng buộc: 2/)).toBeInTheDocument();
    expect(getRecommendations).toHaveBeenLastCalledWith("p0", { params: { algorithm: "fpgrowth" } });
    expect(screen.getByRole("button", { name: "Ràng buộc nghiệp vụ M2: Bật" })).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Ràng buộc nghiệp vụ M2: Tắt" }));
    expect(await screen.findByText(/Luật bị loại do ràng buộc: 0/)).toBeInTheDocument();
    expect(getRecommendations).toHaveBeenLastCalledWith("p0", { params: { algorithm: "fpgrowth", constraints: "none" } });
});

test("Khách: không có nút ràng buộc và luôn gọi API với tham số mặc định", async () => {
    getRecommendations.mockResolvedValue(response("fpgrowth", [ruleItem("a1", "Ốp lưng iPhone 15")]));
    renderAt("/ProductDetails-p0");
    expect(await screen.findByText("Ốp lưng iPhone 15")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ràng buộc/ })).toBeNull();
    expect(getRecommendations).toHaveBeenLastCalledWith("p0", { params: { algorithm: "fpgrowth" } });
});

test("So sánh theo sản phẩm: chuyển M1 sang M3 rồi quay lại M2", async () => {
    const normal = response("fpgrowth", [ruleItem("a1", "Ốp iPhone")]);
    const item = { productId: "a2", name: "Củ sạc", rule: { label: "Danh mục iPhone → Củ sạc", confidence: 0.4, support: 0.1, lift: 2 } };
    const params = { base: "m1", minConfidence: 0.05, productMinSupport: 0.002, categoryMinSupport: 0.1, lambda: 1 };
    const methods = [
        { id: "m1", name: "M1 đa mức", params, items: [item] },
        { id: "kulc", name: "M3 Kulc–IR", params: { base: "flat", minSupport: 0.003, minConfidence: 0.05, strategy: "kulc-ir", beta: 0.5, lambda: 1 },
            items: [{ ...item, score: 0.25, measures: { kulczynski: 0.5, imbalanceRatio: 1 } }] },
    ];
    getRecommendations.mockResolvedValueOnce(normal).mockResolvedValueOnce({ data: { data: { methods, transactionCount: 1000 } } }).mockResolvedValue(normal);
    renderAt("/ProductDetails-p0?research=1");
    await screen.findByText("Ốp iPhone");
    fireEvent.click(screen.getByText("So sánh 7 phương pháp"));
    expect(await screen.findByText(item.rule.label)).toBeInTheDocument();
    expect(getRecommendations).toHaveBeenLastCalledWith("p0", { params: { algorithm: "fpgrowth", compare: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "M3 Kulc–IR" }));
    expect(screen.getByText("Điểm 0.2500")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Đóng so sánh"));
    await screen.findByText("Ốp iPhone");
    expect(screen.queryByRole("table")).toBeNull();
});
