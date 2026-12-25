# LogiWare v2 — Trạm Giữ Hộ Hàng Shipper Chung Cư (3 Quyền Đăng Nhập Riêng Biệt)

Phiên bản v2 tách biệt hoàn toàn **3 phân hệ đăng nhập riêng biệt (`ADMIN`, `STAFF`, `CUSTOMER`)** và bổ sung trọn vẹn quy trình vận hành thực tế:

## Các tính năng chính (v2)
1. **3 Quyền đăng nhập tách biệt:** Trang Đăng nhập / Đăng ký riêng biệt cho Admin, Nhân viên kho và Cư dân (không còn chuyển quyền trực tiếp trong app; cần Đăng xuất để vào tài khoản khác).
2. **Admin Workspace:**
   - **Duyệt yêu cầu xử lý khẩn (`urgent_requests`):** Duyệt hoặc từ chối kèm ghi chú các yêu cầu giao gấp, ứng COD khẩn, xử lý hàng dễ vỡ/đông lạnh.
   - **Báo cáo thu nhập & đơn hàng:** Thống kê chi tiết doanh thu theo loại phí (giữ hộ, lưu qua đêm, giao tận cửa, phạt quá hạn, đối soát hoàn COD) và trạng thái đơn.
   - **Danh sách nhân viên & công việc phụ trách:** Theo dõi từng nhân viên đang phụ trách bao nhiêu đơn, danh sách đơn cụ thể chịu trách nhiệm và số lượt nhập/xuất đã thực hiện.
   - **Sổ ghi nhận Nhập / Xuất kho (`warehouse_movements`):** Truy vết đầy đủ mọi lượt đơn VÀO và RA.
3. **Staff Workspace:**
   - **Nhận đơn & chịu trách nhiệm:** Nhân viên nhận Walk-in hoặc được hệ thống phân phối đều đơn online sẽ được gắn `assigned_staff_id` chịu trách nhiệm xuyên suốt.
   - **Phân phối đều tự động (Least-Loaded Auto-Assignment):** Mọi đơn cư dân gửi online đều tự động chia đều cho các nhân viên đang hoạt động (ưu tiên người có ít đơn đang phụ trách nhất).
   - **Ghi nhận tự động mọi lượt vào & ra:** Mỗi thao tác Check-in (Nhập kho) và Check-out (Trả tại quầy hoặc Giao tận cửa) đều tự động ghi vào bảng `warehouse_movements` và `order_status_logs`.
4. **Customer Portal:**
   - **Gửi online nhờ shipper đưa tới kho:** Cư dân khai báo đơn online trước, hệ thống tự động phân công nhân viên tiếp nhận.
   - **Lấy hàng tại nhà (Giao tận cửa):** Bấm nút "Lấy hàng tại nhà" ngay trên kiện hàng đang lưu để nhân viên kho mang lên tận căn hộ (có thể chọn xử lý khẩn để Admin duyệt ưu tiên).
   - **Đặt khung giờ tan làm 17h:** Có Pessimistic Lock chống quá tải slot (`409 Conflict`).

## Tài khoản đăng nhập mẫu (Mật khẩu chung: `Demo@123`)
| Vai trò | Email | SĐT | Họ tên |
|---|---|---|---|
| **ADMIN** | `admin@logiware.demo` | `0900000001` | Trần Minh Đức |
| **STAFF 1** | `staff1@logiware.demo` | `0900000002` | Lê Thị Mai |
| **STAFF 2** | `staff2@logiware.demo` | `0900000012` | Phạm Quốc Bảo |
| **STAFF 3** | `staff3@logiware.demo` | `0900000022` | Nguyễn Minh Tuấn |
| **CUSTOMER** | `customer@logiware.demo` | `0900000003` | Nguyễn Văn Khách (S1.02-1205) |

## Cách chạy nhanh (Hỗ trợ sẵn cả .NET 8 lẫn .NET 10)
```bash
# 1. Nếu trước đó bạn đã chạy bản v1, tắt container cũ để tránh trùng cổng 5432:
docker rm -f logiware_postgres 2>/dev/null || true

# 2. Bật PostgreSQL 16 mới:
docker compose up -d

# 3. Chạy Backend (Terminal 1):
cd backend/Warehouse.Api
dotnet restore
dotnet run

# 4. Chạy Frontend (Terminal 2):
cd frontend
npm install
npm run dev
```
Mở `http://localhost:5173` để vào trang Đăng nhập.
