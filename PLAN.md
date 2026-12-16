# Kế hoạch dự án quản lý cá nhân và học viên

Tháng 12/2026 · Web trước, app sau · Ưu tiên công cụ miễn phí · Chưa dùng Rust

## Tổng quan

Một hệ thống gồm hai khu vực, chung giao diện và chung quy ước code:

- **Cá nhân:** lịch, việc hằng ngày, mục tiêu, chi tiêu. Chạy trên web, dùng được cả trên điện thoại.
- **Học viên (WhatNote):** giữ nguyên việc clone/pull Git, xem code, preview và chạy bài. Chạy trên máy của bạn, vì cần `git`, `python` và đọc ghi thư mục, những việc mà host web tĩnh không làm được.

### Màn hình chọn khu vực (Launcher)

Trang vào (`index.html`) luôn là bảng chọn khu vực. Lần nào mở trang web lên cũng thấy bảng này trước:

| Thẻ | Đi tới | Ghi chú |
| --- | --- | --- |
| **Lớp học (WhatNote)** | Trang lớp học ban đầu (server trên máy, `http://127.0.0.1:3000/`) | Chỉ bấm được khi đang ở máy tính có chạy server. Ở nơi khác, thẻ hiện "Chỉ dùng trên máy tính" |
| **Cá nhân** | Một nhóm riêng gồm: Hôm nay, Lịch và việc, Mục tiêu, Chi tiêu | Các module chưa làm xong thì hiện "Sắp có" |

- Thẻ Lớp học mở ra bằng cách chuyển trang thường (link), không gọi API từ trang web trên mạng vào máy bạn, nên không bị trình duyệt chặn.
- Có nút quay lại Launcher ở cả hai khu vực.
- Trang lớp học hiện tại (`index.html` của WhatNote) đổi tên thành `class.html`, để `index.html` dành cho Launcher. Các link "Trang chính" trong WhatNote cũ trỏ về `class.html`.

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Ngôn ngữ | TypeScript cho cả web và server |
| Giao diện | Svelte 5, Vite, giữ phong cách sticky-note của WhatNote |
| Dữ liệu cá nhân | Dexie (IndexedDB), sau thêm Supabase để đồng bộ |
| Server học viên | Node.js, Fastify, Zod để kiểm tra dữ liệu vào |
| Cài như app | vite-plugin-pwa |
| Kiểm thử | Vitest, Playwright |
| Quản lý mã | Git, GitHub, GitHub Actions, pnpm workspaces |
| Đưa lên mạng | Cloudflare Pages (chỉ phần cá nhân) |

## Cấu trúc thư mục

```
apps/web         giao diện (Launcher + phần Cá nhân + giao diện Học viên)
apps/local       server học viên (git, preview, chạy bài), tự phục vụ giao diện Học viên
packages/shared  kiểu dữ liệu và hàm dùng chung
legacy/          WhatNote bản cũ, giữ nguyên để vẫn chạy được cho tới khi xong Giai đoạn 4
```

**Cách triển khai hai phần:**

- Cloudflare Pages chỉ chứa Launcher và phần Cá nhân.
- Phần Học viên do `apps/local` phục vụ ngay trên máy bạn (vẫn build từ `apps/web`). Làm vậy để tránh việc trang HTTPS trên mạng gọi vào `http://127.0.0.1`: Safari chặn, Chrome bản mới hỏi quyền mạng cục bộ.

## Các module

| Module | Chức năng chính | Nơi chạy |
| --- | --- | --- |
| Core | Launcher, điều hướng, giao diện chung, cài đặt, sao lưu | Web |
| Hôm nay | Gom việc, chi tiêu, mục tiêu | Web |
| Lịch và việc | Việc theo ngày, lặp lại, hoàn thành | Web |
| Mục tiêu | Hạn, các bước, tiến độ | Web |
| Chi tiêu | Khoản thu chi, phân loại, thống kê tháng | Web |
| Lớp và học viên | Lớp, bài nộp, ghi chú, chấm điểm | Máy bạn |
| Git và xem bài | Clone/pull, cây thư mục, xem code, preview, PyQt, Canva | Máy bạn |
| Đồng bộ | Đăng nhập và đồng bộ dữ liệu cá nhân | Supabase |

## Quy ước dữ liệu (áp dụng từ Giai đoạn 1)

Để sau này thêm Supabase mà không phải chuyển đổi dữ liệu:

- Mỗi bản ghi có `id` dạng UUID (`crypto.randomUUID()`), không dùng số tự tăng.
- Mỗi bản ghi có `createdAt`, `updatedAt`, và `deletedAt` (xóa mềm, `null` nếu chưa xóa).
- Số tiền lưu bằng số nguyên VND, không dùng số thập phân.
- Ngày lưu dạng `YYYY-MM-DD`, thời điểm lưu dạng ISO 8601.
- Kiểu dữ liệu và schema Zod đặt trong `packages/shared`.

## Các giai đoạn

### Giai đoạn 0: Nền móng

**Mục tiêu:** có khung dự án và không làm mất WhatNote đang chạy.

- Đổi tên folder `ad` thành `WhatNote` (đóng workspace rồi đổi tay).
- Sao lưu dự án, chạy `git init`, đưa `data/` và `sources/` vào `.gitignore` để không lộ dữ liệu học viên.
- Sửa server cũ để chỉ nghe ở `127.0.0.1` (hiện `server.listen(PORT)` đang nghe trên mọi địa chỉ mạng, máy khác cùng Wi-Fi có thể gọi `run-python`).
- Chuyển code cũ vào `legacy/` cùng `data/` và `sources/`, cập nhật `start.bat` cho đúng đường dẫn.
- Tạo pnpm workspace, Vite, Svelte, TypeScript.
- Làm Launcher ở `index.html`: thẻ Lớp học trỏ tới trang lớp học cũ (đổi tên thành `class.html`), thẻ Cá nhân mở nhóm riêng với các module "Sắp có".

**Xong khi:** mở web thấy Launcher, bấm Lớp học vào được WhatNote cũ và mọi thứ vẫn chạy bình thường.

### Giai đoạn 1: Chi tiêu

**Mục tiêu:** có module đầu tiên dùng thật mỗi ngày.

- Thêm, sửa, xóa, phân loại, tổng theo tháng.
- Xuất và nhập file sao lưu (JSON).

**Xong khi:** bạn ghi chi tiêu bằng nó thay cho cách cũ.

### Giai đoạn 2: Lịch, việc và mục tiêu

**Mục tiêu:** quản lý được một ngày của bạn.

- Việc theo ngày và lặp lại, mục tiêu có tiến độ, trang Hôm nay.

**Xong khi:** mở trang là biết hôm nay cần làm gì.

### Giai đoạn 3: PWA và đồng bộ

**Mục tiêu:** dùng được trên điện thoại và máy tính.

- Cài ra màn hình chính, chạy offline.
- Supabase có đăng nhập và Row Level Security.

**Xong khi:** nhập ở điện thoại, máy tính cũng thấy.

### Giai đoạn 4: Chuyển WhatNote sang cấu trúc mới

**Mục tiêu:** giữ đủ tính năng cũ, code dễ bảo trì hơn.

- Viết test cho các API đang có trước khi tách `server.js`.
- Tách thành các phần Git, file, preview, chạy bài; chuyển giao diện sang Svelte từng màn hình.
- Thẻ Lớp học trên Launcher chuyển sang trỏ vào bản mới; xóa `legacy/` khi không còn dùng.

**Xong khi:** mọi việc bạn làm được trên bản cũ đều làm được trên bản mới.

### Giai đoạn 5: Mở rộng

**Mục tiêu:** thêm những gì bạn thấy thiếu khi dùng thật.

- Ghi chú và chấm điểm, nhắc việc, biểu đồ, nhánh GameMaker.
- Đóng gói bằng Capacitor nếu PWA chưa đủ.

**Xong khi:** mỗi tính năng mới đã được dùng thật.

## An toàn

- Server học viên chỉ lắng nghe ở `127.0.0.1` và kiểm tra `Origin`, `Host` để trang web lạ không gọi vào được.
- Không đưa server này lên mạng. Chỉ chạy code học viên sau khi đã xem qua.
- Không commit khóa bí mật (dùng `.env`, đã có trong `.gitignore`). Sao lưu dữ liệu định kỳ.
