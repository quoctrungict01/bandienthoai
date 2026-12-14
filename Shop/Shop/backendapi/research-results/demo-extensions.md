# M1/M2/M3 trên 1.000 đơn demo của website

Dữ liệu: GR2-demo (tái tạo offline), checksum d1eb602b9280f67944583f56b7e9f832539a7925. Test: 281 truy vấn từ 200 đơn.
Ngưỡng chọn trên validation (luật một cấp): sup 0.003, conf 0.05.

| Phương pháp | Recall@5 | HitRate@5 | Coverage | Hợp lý nghiệp vụ |
|---|---:|---:|---:|---:|
| Website cũ (sup 0.01, conf 0.2) + fallback | 54.4% | 61.6% | 97.6% | 71.2% |
| Luật một cấp, ngưỡng chọn trên validation + fallback | 71.2% | 75.1% | 92.7% | 78.6% |
| M1 đa mức + fallback | 74.9% | 78.3% | 85.4% | 81.7% |
| M2 ràng buộc (bản đang chạy trên website) | 73.2% | 76.2% | 65.9% | 100.0% |
| M1 + M2 | 75.6% | 79.0% | 68.3% | 100.0% |
| M3 xếp hạng Kulc–IR (trên luật một cấp) | 72.1% | 76.2% | 92.7% | 78.6% |
| M3 đa dạng hóa danh mục (trên luật một cấp) | 71.7% | 75.4% | 82.9% | 80.2% |
| M2 + M3-C | 74.6% | 78.3% | 68.3% | 100.0% |
