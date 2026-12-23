# TrungShop — Website bán điện thoại và gợi ý sản phẩm bằng luật kết hợp

TrungShop là website thương mại điện tử bán điện thoại và phụ kiện, có trang quản trị riêng. Trên trang chi tiết sản phẩm, website gợi ý **"Thường được mua cùng"** bằng luật kết hợp khai phá từ lịch sử đơn hàng (Apriori / FP-Growth).

Đồ án gồm hai phần tách biệt:

| Phần | Nội dung | Trạng thái |
|---|---|---|
| **Ứng dụng website** | Shop (khách hàng), Admin (quản trị), Backend API | Chạy được; gợi ý dùng luật kết hợp một cấp (Chương 6) |
| **Nghiên cứu học thuật** | Đánh giá offline; M1 (luật đa mức), M2 (có ràng buộc), M3 (xếp hạng, đa dạng hóa) — Chương 7 | Có mã, test và báo cáo; **M2 (ràng buộc nghiệp vụ) đã tích hợp vào website**, M1 và M3 có trong bảng so sánh nghiên cứu |

Tài liệu tham khảo: Han, Kamber, Pei, *Data Mining: Concepts and Techniques*, 3rd Ed., Chương 6–7.

## Mục lục

1. [Công nghệ](#1-công-nghệ)
2. [Cấu trúc dự án](#2-cấu-trúc-dự-án)
3. [Cài đặt và chạy](#3-cài-đặt-và-chạy)
4. [Dữ liệu demo](#4-dữ-liệu-demo)
5. [Chức năng](#5-chức-năng)
6. [Phần nghiên cứu khai phá dữ liệu](#6-phần-nghiên-cứu-khai-phá-dữ-liệu)
7. [Hướng dẫn demo](#7-hướng-dẫn-demo)
8. [Kiểm thử](#8-kiểm-thử)
9. [Giới hạn và hướng phát triển](#9-giới-hạn-và-hướng-phát-triển)

---

## 1. Công nghệ

Phiên bản lấy từ `package.json` và `node_modules` đã cài.

| Thành phần | Công nghệ chính |
|---|---|
| Backend (`Shop/Shop/backendapi`) | Node.js, Express 4.18, Mongoose 6.10 (driver MongoDB 4.14), jsonwebtoken 9, bcrypt 5, multer, config, dotenv, nodemon |
| Shop (`Shop/Shop/frontend`) | React 18.2, React Router 6.4, Redux 4 + react-redux 8, axios, Create React App (react-scripts 5.0.1), Bootstrap 4 (CSS/JS tĩnh trong `public/`) |
| Admin (`Admin/Admin`) | React 18.2, React Router 6.4, react-bootstrap 2.10, Bootstrap 5.3, axios, Create React App (react-scripts 5.0.1) |
| Cơ sở dữ liệu | MongoDB (chạy local, một instance) |
| Khai phá dữ liệu | Apriori, FP-Growth, sinh luật và độ đo **tự cài đặt** trong `src/apps/services/mining/`. Các gói npm `apriori`, `node-apriori`, `node-fpgrowth` còn trong `package.json` từ mã gốc nhưng không được `require` ở đâu. |
| Kiểm thử | Backend: `node:test` của Node.js. Frontend: Jest + React Testing Library (đi kèm react-scripts) |

Môi trường đã dùng để phát triển và kiểm thử: **Node.js 20.20.2**, **MongoDB Community 9.0.4**, Windows 11.

---

## 2. Cấu trúc dự án

```
.
├── Shop/Shop/
│   ├── backendapi/            Backend API (Express + MongoDB)
│   │   ├── config/            Cấu hình (cổng, prefix API, DB_URI, kiểm tra biến môi trường)
│   │   ├── src/
│   │   │   ├── apps/controllers, models, middlewares
│   │   │   ├── apps/services/mining/          Apriori, FP-Growth, sinh luật, độ đo (Chương 6)
│   │   │   ├── apps/services/recommendation/  Dịch vụ gợi ý đang chạy trên website
│   │   │   ├── libs/          Giá, coupon, thống kê, phân quyền JWT, rate limit, CORS...
│   │   │   ├── routers/       Định tuyến /api/v1/...
│   │   │   └── public/images/products/   Ảnh sản phẩm (gồm ảnh minh họa demo/*.svg)
│   │   ├── research/          Mã nghiên cứu: evaluation, datasets, multilevel (M1), constraints (M2), ranking (M3)
│   │   ├── research-results/  Báo cáo .md và số liệu .json của các thực nghiệm
│   │   ├── scripts/           seed-demo, create-admin, e2e/prepare-e2e-db, benchmark-*, evaluate-*
│   │   ├── test/              Test backend (node:test)
│   │   └── .env.example       Mẫu biến môi trường
│   └── frontend/              Website Shop (React)
└── Admin/Admin/               Trang quản trị (React)
```

Báo cáo nghiên cứu tổng hợp: [`Shop/Shop/backendapi/research-results/chapter6-7-summary.md`](Shop/Shop/backendapi/research-results/chapter6-7-summary.md).

---

## 3. Cài đặt và chạy

### 3.1 Yêu cầu

- Node.js 20 LTS và npm
- MongoDB Community Server chạy tại `127.0.0.1:27017` (không cần tài khoản)
- Git

### 3.2 Lấy mã nguồn

```bash
git clone https://github.com/maithiphuongmpt-droid/HUST-Product-Recommendation.git
cd HUST-Product-Recommendation
git checkout feature/recommendation-mining
```

### 3.3 Cài dependency

```bash
cd Shop/Shop/backendapi && npm install && cd ../../..
cd Shop/Shop/frontend   && npm install && cd ../../..
cd Admin/Admin          && npm install && cd ../..
```

### 3.4 Cấu hình backend

Trong `Shop/Shop/backendapi`, sao chép file mẫu thành `.env`:

```bash
cp .env.example .env            # PowerShell: Copy-Item .env.example .env
```

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `DB_URI` | Có | Chuỗi kết nối MongoDB. Mặc định trong file mẫu: `mongodb://127.0.0.1:27017/GR2` |
| `JWT_SECRET` | Có | Khóa ký JWT, **ngẫu nhiên, tối thiểu 32 ký tự**. Backend từ chối khởi động nếu còn giá trị mẫu |
| `SERVER_PORT` | Không | Cổng backend, mặc định `8000` |
| `PREFIX_API_VERSION` | Không | Mặc định `/api/v1` |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS` | Không | Cấu hình email; để trống `MAIL_USER`/`MAIL_PASS` thì tắt email |
| `CORS_ORIGINS` | Không | Origin được gọi API, phân tách bằng dấu phẩy. Mặc định `http://localhost:3000`, `http://localhost:3001` (và `127.0.0.1` tương ứng) |

Tạo `JWT_SECRET`: **xóa dòng `JWT_SECRET=...` mẫu** trong `.env`, rồi chạy lệnh sau trong `backendapi`. Lệnh ghi khóa thẳng vào `.env`, không in ra màn hình.

```bash
node -e "require('fs').appendFileSync('.env','JWT_SECRET='+require('crypto').randomBytes(48).toString('hex')+'\n')"
```

> Không commit file `.env` (đã có trong `.gitignore`).

### 3.5 Chạy ba ứng dụng

Bật MongoDB trước, rồi mở **ba terminal**:

| Ứng dụng | Thư mục | Lệnh | Địa chỉ |
|---|---|---|---|
| Backend | `Shop/Shop/backendapi` | `npm start` | http://localhost:8000/api/v1 |
| Shop | `Shop/Shop/frontend` | `npm start` | http://localhost:3000 |
| Admin | `Admin/Admin` | xem bên dưới | http://localhost:3001 |

Admin phải chạy ở cổng 3001 (vì Shop đã dùng 3000):

```bash
PORT=3001 npm start              # PowerShell: $env:PORT=3001; npm start
```

Lưu ý:

- Hai frontend gọi API tại `http://localhost:8000` (cố định trong `src/shared/constants/app.js` của mỗi frontend). Nếu đổi cổng backend, phải sửa cả hai file này.
- Khi khởi động, backend in `Connected!` lúc kết nối được MongoDB. Nếu MongoDB chưa bật, backend vẫn chạy, tự thử kết nối lại, và các API cần dữ liệu trả lỗi 503.

### 3.6 Tạo tài khoản admin đầu tiên

Website **không có** tài khoản admin mặc định. Không thể tạo hay nâng quyền admin qua giao diện hay API. Tạo admin bằng script, chạy trong `Shop/Shop/backendapi`:

```bash
node scripts/create-admin.js --email <email-cua-ban>
```

Script hỏi họ tên và mật khẩu. Mật khẩu được nhập ẩn, tối thiểu 10 ký tự, có cả chữ và số, và được băm bcrypt trước khi lưu.

- Script chỉ ghi vào MongoDB trên localhost, theo `DB_URI`.
- Nếu email đã là tài khoản thành viên, script từ chối. Muốn nâng tài khoản đó lên admin, chạy lại với `--promote-existing` và xác nhận lại email.

Sau đó đăng nhập Admin tại http://localhost:3001/login. Tài khoản thành viên tự đăng ký trên Shop.

---

## 4. Dữ liệu demo

### 4.1 Database mới trống: seed dữ liệu giả lập

`scripts/seed-demo.js` tạo dữ liệu **giả lập**:

- 10 danh mục;
- 41 sản phẩm, có ảnh minh họa SVG sẵn trong repo;
- 1.000 đơn hàng có cài sẵn các mẫu mua kèm, ví dụ điện thoại ⇒ ốp lưng / kính cường lực / củ sạc.

Script **không tạo tài khoản** nào. Thông tin khách trong đơn là dữ liệu giả. Các đơn ở trạng thái chờ xác nhận.

Chạy trong `Shop/Shop/backendapi`:

```bash
node scripts/seed-demo.js --offline                  # chỉ in kế hoạch, không kết nối DB
node scripts/seed-demo.js                            # dry-run: đọc DB, in những gì SẼ chèn
node scripts/seed-demo.js --apply --confirm-db GR2   # ghi dữ liệu
```

An toàn:

- Script chỉ chấp nhận MongoDB trên localhost **và database tên `GR2`** (lấy từ `DB_URI`).
- Mặc định là dry-run.
- Script không xóa, không ghi đè: bản ghi đã tồn tại được giữ nguyên, nên chạy lại nhiều lần vẫn an toàn.

> ⚠️ Chỉ seed vào database dành cho demo/thử nghiệm, **không** seed vào database đang chứa dữ liệu thật.
>
> Trên máy mới, `GR2` chưa tồn tại: lệnh `--apply` ở trên sẽ tạo nó với dữ liệu giả lập.

### 4.2 Database thử GR2_E2E cho kiểm thử thao tác ghi

Để thử đặt hàng, coupon, CRUD... mà không làm thay đổi `GR2`, hãy sao chép dữ liệu sang database riêng `GR2_E2E`.

`scripts/e2e/prepare-e2e-db.js`:

- **chỉ** chấp nhận nguồn `mongodb://127.0.0.1:27017/GR2` và đích `mongodb://127.0.0.1:27017/GR2_E2E` (không nhận `localhost`, cổng khác hay tên database khác);
- chỉ **đọc** GR2;
- từ chối nếu GR2_E2E đã có dữ liệu, và không bao giờ xóa gì.

Script sao chép danh mục, sản phẩm và đơn hàng **đã ẩn danh** (thay họ tên, SĐT, email, địa chỉ; bỏ `user_id`). Script **không** sao chép tài khoản, bình luận hay coupon.

**Điều kiện:** `GR2` phải có dữ liệu. Trên máy mới, làm mục 4.1 trước.

Chạy trong `Shop/Shop/backendapi`. **Tắt backend đang chạy với GR2 trước** (Shop/Admin luôn gọi cổng 8000).

PowerShell:

```powershell
$env:E2E_DB_URI = "mongodb://127.0.0.1:27017/GR2_E2E"
node scripts/e2e/prepare-e2e-db.js            # xem trước, không ghi
node scripts/e2e/prepare-e2e-db.js --apply    # tạo GR2_E2E

# Trỏ backend vào GR2_E2E CHỈ trong terminal này (không sửa .env)
$env:DB_URI = "mongodb://127.0.0.1:27017/GR2_E2E"
node scripts/create-admin.js --email <email-admin-thu>
npm start
```

Bash:

```bash
export E2E_DB_URI=mongodb://127.0.0.1:27017/GR2_E2E
node scripts/e2e/prepare-e2e-db.js
node scripts/e2e/prepare-e2e-db.js --apply
export DB_URI=mongodb://127.0.0.1:27017/GR2_E2E
node scripts/create-admin.js --email <email-admin-thu>
npm start
```

Sau đó:

- **Xác nhận đang dùng GR2_E2E:** đăng nhập Admin bằng tài khoản vừa tạo. Tài khoản này chỉ có trong GR2_E2E.
- **Quay lại GR2:** đóng terminal (biến môi trường mất theo), rồi chạy `npm start` như bình thường.
- **Ảnh upload thử:** được lưu vào `src/public/images/products/`, nên xóa sau khi thử.
- **Muốn làm lại từ đầu:** tự xóa database `GR2_E2E` bằng MongoDB Compass hoặc mongosh, rồi chạy lại `--apply`.

---

## 5. Chức năng

### Shop (http://localhost:3000)

| Nhóm | Chức năng |
|---|---|
| Tài khoản | Đăng ký, đăng nhập (JWT), hồ sơ, đổi mật khẩu, địa chỉ giao hàng mặc định |
| Sản phẩm | Tìm kiếm tiếng Việt có/không dấu, lọc theo danh mục, khoảng giá, còn hàng; sắp xếp; phân trang; giá khuyến mãi |
| Mua hàng | Giỏ hàng; đặt hàng cho **khách chưa đăng nhập** và thành viên; áp mã giảm giá (xem trước trước khi đặt). Giá và tổng tiền do backend tính lại từ DB |
| Sau mua | Trang đặt hàng thành công (mã đơn); "Đơn hàng của tôi" có trạng thái và chi tiết giảm giá |
| Tương tác | Bình luận sản phẩm (cần đăng nhập) |
| Gợi ý | "Thường được mua cùng" (từ luật kết hợp) và "Có thể bạn cũng quan tâm" (dự phòng) trên trang chi tiết |

### Admin (http://localhost:3001)

| Nhóm | Chức năng |
|---|---|
| Đăng nhập & phân quyền | Chỉ tài khoản `admin`. Backend kiểm tra quyền ở mọi API quản trị, với vai trò đọc lại từ DB mỗi request |
| Sản phẩm, danh mục | Thêm/sửa/xóa, upload ảnh; không xóa được danh mục còn sản phẩm |
| Đơn hàng | Danh sách, lọc theo trạng thái, tìm theo mã đơn/tên/SĐT, xem chi tiết. Chuyển trạng thái: Chờ xác nhận → Đã xác nhận → Đang giao → Đã giao (chỉ đi tiến từng bước); hủy được khi đơn đang Chờ xác nhận hoặc Đã xác nhận |
| Mã giảm giá | Tạo/sửa, giảm theo số tiền hoặc %, đơn tối thiểu, giảm tối đa, thời hạn, giới hạn lượt; bật/vô hiệu hóa |
| Thành viên | Tìm kiếm, lọc theo vai trò; chỉ có **xóa** (có xác nhận). Vì quyền riêng tư của khách, admin **không thêm tài khoản, không sửa** họ tên, email, mật khẩu, số điện thoại của thành viên; khách tự sửa trong trang tài khoản. Không xóa được tài khoản admin hay chính mình |
| Bình luận | Danh sách, tìm kiếm, xóa có xác nhận (không hiển thị email người bình luận) |
| Dashboard | Doanh thu hôm nay/tháng/năm, biểu đồ theo ngày/tháng, sản phẩm bán chạy, số đơn theo trạng thái. **Doanh thu chỉ tính đơn "Đã giao"** |

---

## 6. Phần nghiên cứu khai phá dữ liệu

### 6.1 Khái niệm dùng trên website (Chương 6)

Với luật A ⇒ B trên tập đơn hàng:

| Độ đo | Công thức | Ý nghĩa |
|---|---|---|
| Support | P(A ∪ B) | Tỷ lệ đơn chứa cả A và B |
| Confidence | P(B \| A) = sup(A ∪ B) / sup(A) | Trong các đơn có A, bao nhiêu đơn có B |
| Lift | P(B \| A) / P(B) | > 1: A và B xuất hiện cùng nhau nhiều hơn ngẫu nhiên |
| Kulczynski | ½ (P(A \| B) + P(B \| A)) | Độ đo null-invariant (giáo trình mục 6.3) |
| IR | \|sup(A) − sup(B)\| / (sup(A) + sup(B) − sup(A ∪ B)) | Mức mất cân bằng giữa A và B |

- **Apriori** sinh tập ứng viên theo từng mức và cắt tỉa theo tính chất anti-monotone (Hình 6.4).
- **FP-Growth** nén giao dịch thành FP-tree và khai phá đệ quy không cần sinh ứng viên (Hình 6.9).
- Hai thuật toán cho **cùng tập phổ biến và cùng luật**; điều này được kiểm chứng bằng test và ở mọi cấu hình benchmark.

**Trên website:**

- Dịch vụ gợi ý dùng luật một cấp, khai phá từ đơn hàng trong MongoDB, với ngưỡng **support 0,003 và confidence 0,05**. Ngưỡng này được chọn trên tập validation của 1.000 đơn demo (chia theo thời gian), thay cho 0,01 / 0,2 đặt theo cảm tính trước đây: Recall@5 tăng từ 54,4% lên 71,2%.
- **Ràng buộc nghiệp vụ M2 bật mặc định** (`src/apps/services/recommendation/business-rules.js`) cho cả luật và gợi ý dự phòng: đang xem điện thoại thì không gợi ý điện thoại khác; ốp lưng/kính cường lực phải đúng dòng máy (theo tên). Điện thoại hay phụ kiện xác định theo **tên danh mục** (iPhone, Apple, Samsung, Xiaomi, OPPO, Vivo, Nokia, Sony, ...).
- Mặc định dùng FP-Growth.
- Thêm `?research=1` vào URL trang chi tiết sản phẩm sẽ hiện bảng nghiên cứu: nút chuyển Apriori / FP-Growth, nút bật/tắt ràng buộc M2 và chỉ số của luật. Bảng này không có link nào trên giao diện khách. API: `?algorithm=apriori|fpgrowth`, `?constraints=business|none`.
- Trong chế độ nghiên cứu, chọn **So sánh 7 phương pháp** để xem Top-5 của luật một cấp, M1, M2, M1 + M2, M3 Kulc–IR, M3 đa dạng hóa và M2 + M3-C. Bấm tên từng hàng để xem luật nguồn và các chỉ số. Dấu * chỉ gợi ý dự phòng. Thử iPhone 12 64GB hoặc Củ sạc nhanh Samsung 45W.
- API gợi ý với `?compare=1&algorithm=fpgrowth` (hoặc `apriori`) dùng toàn bộ lịch sử hiện tại và các cấu hình cố định trong `src/apps/services/recommendation/comparison.js` đã chọn trên validation GR2-demo. Bảng so sánh độc lập với nút bật/tắt M2. Báo cáo offline dùng 800 đơn để học và 200 đơn để chấm nên danh sách có thể khác. Khi triển khai backend cần giữ thư mục `research/` cùng `src/`.


### 6.2 Nghiên cứu mở rộng (Chương 7) — M2 đã tích hợp, M1/M3 ở mức nghiên cứu

| Mã | Nội dung | Thư mục mã |
|---|---|---|
| M1 | Luật kết hợp **đa mức** (mục 7.2.1): sản phẩm ↔ danh mục | `research/multilevel/` |
| M2 | Khai phá **có ràng buộc nghiệp vụ** (mục 7.3). Ví dụ: không gợi ý điện thoại khi đang xem điện thoại, ốp/kính đúng dòng máy, còn hàng. Gồm M2-A (ràng buộc luật) và M2-B (cắt tỉa anti-monotone) | `research/constraints/` |
| M3 | **Xếp hạng lại** bằng Kulczynski/IR có phạt sản phẩm phổ biến, và **đa dạng hóa** Top-K theo danh mục | `research/ranking/` |
| — | Khung đánh giá offline (chia theo thời gian 70/10/20, Top-5, bootstrap) và bộ sinh dữ liệu R1/R1b | `research/evaluation/`, `research/datasets/` |

Kết quả và kết luận chi tiết nằm ở `research-results/`:

- `demo-extensions.md`: M1/M2/M3 trên **đúng 1.000 đơn demo của website** (`node scripts/evaluate-demo-extensions.js`);
- `chapter6-7-summary.md`: tổng kết;
- `phase4-step3-m1-*.md`: M1;
- `phase4-step4-m2-*.md`: M2;
- `phase4-step5-m3-evaluation.md`: M3;
- `benchmark-mining.md`, `phase4-step2-benchmark.md`: thời gian chạy.

> ⚠️ **Mọi số liệu đánh giá đều trên dữ liệu giả lập** (bộ sinh có cài sẵn luật mua kèm). Chúng cho biết phương pháp tìm lại được cấu trúc đã cài tốt đến đâu, **không** phải bằng chứng hiệu quả với khách hàng thật.
>
> Báo cáo cũng ghi rõ:
> - cải thiện lớn nhất đến từ việc **chọn ngưỡng trên tập validation**, chứ không đến từ thuật toán mới;
> - nhiều thay đổi ở M1/M2/M3 là **đánh đổi**, ví dụ M2 làm gợi ý 100% hợp lý nghiệp vụ nhưng giảm độ phủ.

### 6.3 Chạy lại thực nghiệm

Các script trong `scripts/` chạy **offline**: không đọc `.env`, không kết nối MongoDB. Mặc định chúng **ghi đè** file trong `research-results/`. Muốn chạy thử mà không đổi kết quả gốc, dùng `--out` trỏ tới thư mục khác:

```bash
cd Shop/Shop/backendapi
node scripts/benchmark-mining.js --out ket-qua-thu            # Apriori vs FP-Growth
node scripts/evaluate-multilevel.js --out ket-qua-thu         # M1 (khoảng 5 phút)
node scripts/evaluate-constraints.js --out ket-qua-thu        # M2
node scripts/evaluate-ranking.js --out ket-qua-thu            # M3
```

---

## 7. Hướng dẫn demo

Chuẩn bị:

- Đã seed dữ liệu (mục 4.1), hoặc dùng GR2_E2E (mục 4.2) nếu không muốn ghi vào GR2.
- Đã tạo admin.
- Ba ứng dụng đang chạy.

1. **Gợi ý mua kèm:**
   - Trên Shop, tìm "iphone 15" (hoặc "galaxy s24"), mở **iPhone 15 128GB** hoặc **Samsung Galaxy S24 Ultra 256GB**.
   - Mục "Thường được mua cùng" hiện các phụ kiện suy ra từ luật, ví dụ ốp lưng, kính cường lực, củ sạc.
2. **Giải thích thuật toán:** thêm `?research=1` vào URL trang sản phẩm, chuyển Apriori ↔ FP-Growth. Hai thuật toán cho cùng gợi ý; bảng hiện support, confidence, lift của từng luật.
3. **Coupon:** trong Admin → *Mã giảm giá*, tạo một mã, ví dụ giảm 10%.
4. **Đặt hàng:**
   - Trên Shop, đăng ký tài khoản, thêm sản phẩm vào giỏ, áp mã, đặt hàng.
   - Trang thành công hiện mã đơn; đơn xuất hiện trong *Đơn hàng của tôi*.
5. **Chuyển trạng thái:** trong Admin → *Đơn hàng*, mở đơn vừa đặt, chuyển lần lượt Đã xác nhận → Đang giao → Đã giao.
6. **Dashboard:** doanh thu hôm nay tăng đúng bằng tổng tiền đơn, biểu đồ có cột mới, sản phẩm lên bảng bán chạy.

> Đơn seed đều đang "Chờ xác nhận", nên Dashboard hiện doanh thu 0 cho đến khi có đơn "Đã giao".

---

## 8. Kiểm thử

| Phần | Lệnh (chạy trong thư mục tương ứng) | Kết quả lần chạy gần nhất |
|---|---|---|
| Backend | `node --test test/` (Node 22: liệt kê file, vd. `node --test $(find test -name "*.test.js")`) | 270 test: 269 pass, 1 skip, 0 fail |
| Shop | `npm test -- --watchAll=false` | 67/67 pass |
| Admin | `npm test -- --watchAll=false` | 37/37 pass |
| Build | `npm run build` (Shop và Admin) | Thành công (còn cảnh báo lint ở một số file cũ) |

`package.json` của backend chưa khai báo script `test`, nên dùng trực tiếp `node --test test/`.

**Các loại test:**

- **Unit test:**
  - Thuật toán khai phá, tái hiện các bảng/ví dụ của giáo trình (Bảng 6.1, Hình 7.2–7.4, Bảng 6.9...);
  - Apriori ≡ FP-Growth; độ đo;
  - giá, coupon, thống kê, kiểm tra dữ liệu, rate limit, CORS, kết nối DB;
  - mã nghiên cứu M1/M2/M3 và giao thức chống rò rỉ dữ liệu.
- **Test API với dữ liệu giả trong bộ nhớ (mock):**
  - chạy app Express thật nhưng thay model MongoDB bằng dữ liệu giả;
  - kiểm phân quyền khách/thành viên/admin, token, IDOR, đặt hàng, coupon, CRUD quản trị, thống kê.
- **Test giao diện:** React Testing Library trong jsdom, API được mock.
- **Integration test (chỉ đọc) với MongoDB:**
  - đọc đơn hàng trong GR2 và kiểm tra gợi ý Apriori/FP-Growth;
  - mặc định bị **bỏ qua** (đây là 1 test skip ở trên);
  - chỉ bật khi đã có GR2 với dữ liệu seed trên `127.0.0.1:27017`.

  ```bash
  RECO_DB_IT=1 node --test test/recommendation/db.integration.test.js
  # PowerShell: $env:RECO_DB_IT="1"; node --test test/recommendation/db.integration.test.js
  ```

> Các thao tác **ghi** (đặt hàng, coupon, chuyển trạng thái, CRUD) mới được kiểm bằng test với dữ liệu giả trong bộ nhớ. Chưa có bộ test tự động chạy ghi trên MongoDB thật. Mục 4.2 mô tả cách tự kiểm thủ công trên GR2_E2E.

---

## 9. Giới hạn và hướng phát triển

| Giới hạn | Hướng phát triển |
|---|---|
| Dữ liệu đơn hàng và mọi thực nghiệm là **dữ liệu giả lập** | Thu thập đơn hàng thật; chọn lại ngưỡng support/confidence trên validation theo thời gian |
| M1, M3 mới ở mức nghiên cứu, **chưa tích hợp** vào website (M2 đã tích hợp) | Tích hợp M1 nếu shop có nhiều sản phẩm bán chậm; cân nhắc xếp hạng Kulczynski (M3) |
| Hủy đơn **không hoàn lượt** coupon đã dùng | Hoàn lượt một lần duy nhất khi chuyển sang "Đã hủy" |
| MongoDB standalone, **không có transaction**: nếu backend dừng đúng lúc giữ lượt coupon và trước khi lưu đơn, một lượt có thể bị mất | Dùng replica set và transaction, hoặc script đối soát lượt dùng |
| Chưa có unique index cho mã coupon (trùng mã chỉ được chặn ở tầng ứng dụng) | Tạo `unique` index cho `coupons.code` |
| JWT sống 7 ngày, lưu trong **localStorage**; chỉ bị thu hồi khi đổi mật khẩu | Token ngắn hạn + refresh token, cookie `HttpOnly` |
| Rate limit (đăng nhập, đăng ký, xem trước coupon) lưu **trong bộ nhớ**: mất khi khởi động lại, không chia sẻ giữa nhiều instance | Lưu bộ đếm ở Redis |
| **Chưa gửi email** xác nhận đơn hàng | Bật gửi email qua cấu hình `MAIL_*` |
| URL API cố định `http://localhost:8000` trong mã hai frontend | Đọc từ biến môi trường lúc build |
| Ảnh upload được lưu trong thư mục mã nguồn (`src/public/images/products/`) | Lưu trữ file riêng (thư mục ngoài repo hoặc object storage) |
| Admin coi mọi lỗi 403 là mất quyền và chuyển về trang đăng nhập | Phân biệt 403 do quyền và 403 do quy tắc nghiệp vụ |
| Trang "Đặt hàng thành công" mất thông tin khi tải lại trang | Cho phép tra cứu đơn theo mã |
| Còn cảnh báo lint ở một số file giao diện cũ | Dọn dẹp dần |
