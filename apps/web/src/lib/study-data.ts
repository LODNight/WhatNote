export interface AnatomyLayerInfo {
  id: string;
  name: string;
  tag: string;
  color: string;
  hex: number;
  zLevel: number;
  role: string;
  uxRule: string;
  exampleCode: string;
  // 3D layout coordinates on the virtual webpage (width=8, height=10)
  w: number;
  h: number;
  x: number;
  y: number;
}

export const ANATOMY_LAYERS: AnatomyLayerInfo[] = [
  {
    id: 'header',
    name: 'Header & Navbar',
    tag: '<header> / <nav>',
    color: '#2563EB',
    hex: 0x3b82f6,
    zLevel: 1,
    role: 'Định vị thương hiệu (logo), điều hướng chính và các nút hành động nhanh (đăng nhập, tìm kiếm).',
    uxRule: 'Giữ tối giản 1 hàng (cao 56–68px), tối đa 5–7 mục chính. Đặt position: sticky để luôn dễ bấm khi cuộn.',
    exampleCode: `<header class="navbar">\n  <a href="/">WhatNote</a>\n  <nav>...</nav>\n</header>`,
    w: 7.4,
    h: 1.0,
    x: 0,
    y: 3.7
  },
  {
    id: 'hero',
    name: 'Hero Section',
    tag: '<section class="hero">',
    color: '#D97706',
    hex: 0xf59e0b,
    zLevel: 2,
    role: 'Màn hình đầu tiên (Above the Fold) trả lời trong 3 giây: Trang này là gì? Giúp ích gì? Bấm vào đâu tiếp?',
    uxRule: 'Chỉ 1 tiêu đề lớn (H1), 1 câu mô tả ngắn và 1 nút CTA chính nổi bật. Tránh nhồi quá nhiều chữ.',
    exampleCode: `<section class="hero">\n  <h1>Tiêu đề giá trị cốt lõi</h1>\n  <p>Mô tả ngắn gọn trong 1–2 dòng.</p>\n  <button class="cta">Bắt đầu ngay</button>\n</section>`,
    w: 7.4,
    h: 2.0,
    x: 0,
    y: 2.0
  },
  {
    id: 'sidebar',
    name: 'Sidebar (Thanh bên)',
    tag: '<aside>',
    color: '#7C3AED',
    hex: 0x8b5cf6,
    zLevel: 3,
    role: 'Chứa mục lục, bộ lọc, danh sách lớp hoặc điều hướng phụ cho ứng dụng nhiều màn hình (Dashboard/Docs).',
    uxRule: 'Rộng cố định 220–280px trên Desktop; trên Mobile bắt buộc ẩn thành Drawer/Menu trượt để nhường 100% chiều ngang cho nội dung.',
    exampleCode: `<aside class="sidebar" aria-label="Mục lục">\n  <ul><li>Phần 1</li><li>Phần 2</li></ul>\n</aside>`,
    w: 2.0,
    h: 3.8,
    x: -2.7,
    y: -1.1
  },
  {
    id: 'main',
    name: 'Main Content & Cards',
    tag: '<main> / <article>',
    color: '#059669',
    hex: 0x10b981,
    zLevel: 4,
    role: 'Khu vực trung tâm chứa nội dung giá trị nhất: bài viết, lưới thẻ sản phẩm, bảng lịch, biểu đồ hoặc form.',
    uxRule: 'Giới hạn độ rộng đọc chữ (60–75 ký tự/dòng), dùng hệ lưới (Grid) đều khoảng cách (16px / 24px) để mắt dễ quét.',
    exampleCode: `<main class="content-grid">\n  <article class="card">Nội dung 1</article>\n  <article class="card">Nội dung 2</article>\n</main>`,
    w: 5.1,
    h: 3.8,
    x: 1.15,
    y: -1.1
  },
  {
    id: 'footer',
    name: 'Footer (Chân trang)',
    tag: '<footer>',
    color: '#475569',
    hex: 0x64748b,
    zLevel: 5,
    role: 'Điểm kết thúc an toàn: thông tin liên hệ, bản quyền, liên kết phụ và chuyển trang khi người dùng cuộn hết.',
    uxRule: 'Tông màu trầm hơn nội dung chính, chia 2–4 cột gọn gàng, không tranh giành sự chú ý với nút CTA.',
    exampleCode: `<footer class="site-footer">\n  <p>© 2026 WhatNote</p>\n</footer>`,
    w: 7.4,
    h: 1.0,
    x: 0,
    y: -3.7
  },
  {
    id: 'modal',
    name: 'Overlay / Modal (z-index cao)',
    tag: '<div role="dialog">',
    color: '#DC2626',
    hex: 0xef4444,
    zLevel: 6,
    role: 'Lớp nổi phía trên toàn bộ trang (z-index: 50–100) dùng cho hộp thoại tạo mới, thẻ chi tiết nổi (Popover) hoặc cảnh báo.',
    uxRule: 'Luôn có nền mờ tách biệt, hỗ trợ đóng bằng phím Escape và bấm ra ngoài. Không che mất ngữ cảnh khi không cần thiết.',
    exampleCode: `<div class="modal-backdrop">\n  <div role="dialog" aria-modal="true">...</div>\n</div>`,
    w: 3.4,
    h: 2.2,
    x: 0.4,
    y: 0.2
  }
];

export interface StudyQuizItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const LAYOUT_QUIZ: StudyQuizItem[] = [
  {
    id: 'q1',
    question: 'Thẻ HTML ngữ nghĩa nào phù hợp nhất cho nội dung chính duy nhất của một trang web?',
    options: ['<div class="main">', '<main>', '<section>', '<aside>'],
    correctIndex: 1,
    explanation: 'Thẻ <main> giúp trình duyệt, công cụ tìm kiếm (SEO) và trình đọc màn hình nhận diện ngay khu vực nội dung chính của trang.'
  },
  {
    id: 'q2',
    question: 'Khi nào nên ưu tiên CSS Grid thay vì Flexbox?',
    options: [
      'Khi căn chỉnh các nút trên 1 hàng ngang duy nhất',
      'Khi cần bố cục 2 chiều (cả hàng lẫn cột cùng lúc, như lưới lịch 7 cột hoặc Bento Grid)',
      'Khi muốn đổi màu chữ',
      'CSS Grid chỉ chạy trên máy tính, không chạy trên điện thoại'
    ],
    correctIndex: 1,
    explanation: 'Flexbox mạnh cho bố cục 1 chiều (1 hàng hoặc 1 cột), còn CSS Grid sinh ra để kiểm soát đồng thời cả hàng và cột (2 chiều).'
  },
  {
    id: 'q3',
    question: 'Trong CSS Box Model, khoảng cách nằm BÊN TRONG đường viền (giữa border và nội dung) gọi là gì?',
    options: ['Margin', 'Gap', 'Padding', 'Outline'],
    correctIndex: 2,
    explanation: 'Padding tạo khoảng thở bên trong viền (ăn theo màu nền của khối), còn Margin tạo khoảng cách tách khối đó ra khỏi các khối bên ngoài.'
  },
  {
    id: 'q4',
    question: 'Mô hình mắt đọc chữ Z (Z-Pattern) thường áp dụng hiệu quả nhất cho loại trang nào?',
    options: [
      'Trang bài báo dài nhiều chữ (Blog / Wikipedia)',
      'Landing Page có ít chữ, ảnh lớn và nút CTA rõ ràng',
      'Bảng tính Excel nhiều cột',
      'Trang cài đặt hệ thống'
    ],
    correctIndex: 1,
    explanation: 'Trang ít chữ như Landing Page dẫn mắt theo hình chữ Z (Logo → Menu → Hero/Ảnh → Nút CTA). Trang nhiều chữ dùng F-Pattern.'
  }
];
