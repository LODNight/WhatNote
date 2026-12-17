# WhatNote — Quy tắc Thiết kế Giao diện (UI Design Rule)

Khi thiết kế hoặc chỉnh sửa bất kỳ màn hình, thẻ, hộp thoại hay thành phần giao diện nào trong dự án **WhatNote**, luôn tuân thủ nghiêm ngặt các nguyên tắc sau:

1. **Ưu tiên phong cách giấy note (Sticky-Note / Notebook) & Tối giản:**
   - Nền giấy chấm bi nhẹ (`#FAFAFA`), nét mực mảnh rõ (`#18181B`), bóng đổ phẳng sắc nét kiểu sổ tay (`2px–4px 0px #18181B`), bảng màu pastel nhẹ của giấy note (`yellow`, `mint`, `sky`, `lavender`, `peach`, `rose`).
   - Tiêu đề dùng font viết tay (`Patrick Hand`), nội dung dùng `Be Vietnam Pro`, mã/số liệu dùng `JetBrains Mono`.
2. **Tối giản thông tin trên mỗi tờ note:**
   - Tránh nhồi nhiều khung con lồng nhau trong cùng một thẻ.
   - Mỗi thẻ/note chỉ giữ các thông tin cốt lõi nhất (tiêu đề, 1–2 dòng tóm tắt, tối đa 1 nút hành động chính nổi bật); chi tiết dài hoặc form tạo/sửa luôn đưa vào hộp thoại (`ModalDialog`) hoặc thẻ nổi (`Popover`) khi người dùng bấm vào.
3. **Không gian thoáng & Phản hồi nhanh:**
   - Ưu tiên chiều rộng tối đa cho nội dung chính (lưới lịch, bảng dán note, cây kỹ năng 3D).
   - Luôn đảm bảo hiển thị gọn gàng, 0 tràn ngang trên cả Desktop (`1280px`) và Mobile (`390px`).
