import type { StudyQuizItem } from './study-data';

export type InteractiveLessonKind =
  | 'ba-userflow'
  | 'ba-erd'
  | 'ba-fr-nfr'
  | 'web-anatomy-3d'
  | 'lab-box-flex'
  | 'lab-grid-scan'
  | 'lab-resp-hier'
  | 'net-http'
  | 'net-api'
  | 'net-storage'
  | 'fe-rendering'
  | 'fe-state'
  | 'fe-cache'
  | 'be-db'
  | 'be-oauth'
  | 'be-sync'
  | 'sec-core'
  | 'sec-test-deploy'
  | 'lab-threejs';

export interface StudyDeepDiveConcept {
  term: string;
  meaning: string;
  codeHint?: string;
}

export interface StudyDeepDiveStage {
  level: 'basic' | 'intermediate' | 'advanced';
  label: string;
  badge: string;
  analogy: string;
  summary: string;
  concepts: StudyDeepDiveConcept[];
}

export interface StudyProjectApplication {
  file: string;
  area: string;
  howUsed: string;
}

export interface StudyCommunityReview {
  pros: string[];
  cons: string[];
  whenToUse: string;
  whenToAvoid: string;
  verdict: string;
}

export interface StudyDeepDive {
  notebookLmUrl?: string;
  notebookLmNote: string;
  roadmapPreview: string[];
  stages: StudyDeepDiveStage[];
  projectApplications: StudyProjectApplication[];
  review: StudyCommunityReview;
}

export interface StudyLesson {
  id: string;
  trackId: string;
  code: string;
  title: string;
  shortDesc: string;
  baView: string;
  devView: string;
  whatnoteExample: string;
  interactiveKind: InteractiveLessonKind;
  illustration?: string;
  keyTakeaways: string[];
  quiz: StudyQuizItem;
  deepDive?: StudyDeepDive;
}

export interface StudyTrack {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  color: string;
  hex: number;
  side: 'left' | 'right';
  lessons: StudyLesson[];
}

export const STUDY_TRACKS: StudyTrack[] = [
  {
    id: 'track-1-ba',
    index: 1,
    title: 'Chặng 1: Tư duy BA & Hệ thống',
    subtitle: 'User Flow, Sitemap, ERD & FR/NFR trước khi viết code',
    color: '#D97706',
    hex: 0xf59e0b,
    side: 'right',
    lessons: [
      {
        id: '1-1-userflow',
        trackId: 'track-1-ba',
        code: '1.1',
        title: 'User Flow, Sitemap & Kiến trúc Module',
        shortDesc: 'Cách BA phân rã ý tưởng thành màn hình, luồng tương tác và mối nối giữa người dùng – giao diện – máy chủ.',
        baView: 'Xác định rõ từng nhóm người dùng (Actor), điểm vào (Launcher), điều kiện rẽ nhánh và đầu ra mong muốn trước khi vẽ UI.',
        devView: 'Chuyển Sitemap thành hệ thống Route (`/`, `/personal/*`, `/study`, `/class.html`) và tách rõ phần chạy tĩnh vs phần chạy cục bộ.',
        whatnoteExample: 'WhatNote tách 3 nhánh trên Launcher: Lớp học (chạy local `127.0.0.1:3000`), Cá nhân (IndexedDB/PWA) và Study (3D/GSAP).',
        interactiveKind: 'ba-userflow',
        illustration: '/study/ba-blueprint.jpg',
        keyTakeaways: [
          'Luôn vẽ User Flow trước khi code để phát hiện sớm nhánh lỗi hoặc màn hình thừa.',
          'Mỗi khối trên sơ đồ cần rõ: Ai thao tác? Dữ liệu đi đâu? Trạng thái rỗng/lỗi ra sao?',
          'Tách rõ phần trình duyệt làm được (UI, IndexedDB) và phần bắt buộc cần Server (git, python, đọc ổ cứng).'
        ],
        quiz: {
          id: 'q-1-1',
          question: 'Khi BA vẽ User Flow cho màn hình Launcher của WhatNote, yếu tố nào quan trọng nhất cần thể hiện?',
          options: [
            'Màu sắc mã hex chính xác của từng nút bấm',
            'Điểm vào, điều kiện rẽ nhánh (máy cá nhân vs điện thoại) và màn hình đích',
            'Tên biến TypeScript trong file App.svelte',
            'Dung lượng file CSS sau khi build'
          ],
          correctIndex: 1,
          explanation: 'User Flow tập trung vào hành trình người dùng, các điểm quyết định (decision diamond) và luồng đi giữa các màn hình.'
        }
      },
      {
        id: '1-2-erd',
        trackId: 'track-1-ba',
        code: '1.2',
        title: 'Data Modeling & Sơ đồ ERD (Thực thể – Quan hệ)',
        shortDesc: 'Hiểu bảng dữ liệu, khóa chính UUID, quan hệ 1-N và xóa mềm để hệ thống mở rộng không phải đập đi làm lại.',
        baView: 'Định nghĩa chính xác thực thể nghiệp vụ (Giao dịch, Công việc, Mục tiêu, Lớp học) và quan hệ giữa chúng.',
        devView: 'Chuẩn hóa schema bằng Zod + Dexie + PostgreSQL với `id: uuid`, `updatedAt`, `deletedAt` (soft delete) ngay từ ngày đầu.',
        whatnoteExample: 'Mỗi `Goal` có quan hệ 1–N với `GoalStep[]`, lưu tọa độ `posX/posY` cho Pinboard; `Transaction` lưu số nguyên VND tránh sai số dấu phẩy động.',
        interactiveKind: 'ba-erd',
        illustration: '/study/ba-blueprint.jpg',
        keyTakeaways: [
          'Dùng UUID thay cho số tự tăng (1, 2, 3) để tránh trùng ID khi đồng bộ offline giữa điện thoại và máy tính.',
          'Xóa mềm bằng `deletedAt` giúp đồng bộ lệnh xóa lên Cloud (Supabase) mà không làm dữ liệu cũ sống lại.',
          'Tiền tệ luôn lưu số nguyên (VND) thay vì số thực (`float`) để tránh lỗi làm tròn `0.1 + 0.2 !== 0.3`.'
        ],
        quiz: {
          id: 'q-1-2',
          question: 'Tại sao hệ thống hỗ trợ offline + đồng bộ nhiều thiết bị nên dùng UUID thay cho ID tự tăng (1, 2, 3)?',
          options: [
            'UUID ngắn hơn số nguyên',
            'Tránh đụng độ trùng ID khi 2 thiết bị cùng tạo bản ghi lúc mất mạng',
            'IndexedDB không lưu được số nguyên',
            'UUID giúp giao diện đẹp hơn'
          ],
          correctIndex: 1,
          explanation: 'Nếu điện thoại và máy tính cùng tạo bản ghi số #5 lúc offline, khi sync lên server sẽ bị xung đột ID. UUID đảm bảo duy nhất toàn cục.'
        }
      },
      {
        id: '1-3-fr-nfr',
        trackId: 'track-1-ba',
        code: '1.3',
        title: 'Yêu cầu Chức năng (FR) vs Phi chức năng (NFR)',
        shortDesc: 'Phân biệt "Hệ thống làm được gì" (FR) và "Hệ thống chạy tốt/an toàn thế nào" (NFR).',
        baView: 'Viết tiêu chí nghiệm thu (Acceptance Criteria) đủ cả FR (thêm/sửa/xóa) lẫn NFR (tải < 1s, dùng được offline, khóa 127.0.0.1).',
        devView: 'Ánh xạ NFR thành giải pháp kỹ thuật: PWA cho offline, Origin check cho bảo mật, Cache-First cho tốc độ.',
        whatnoteExample: 'FR: "Xem lịch Google 2 chiều". NFR: "Chỉ gọi API 1 lần/tháng, tải lại trang không lag/OOM, không lộ dữ liệu học viên lên Git".',
        interactiveKind: 'ba-fr-nfr',
        keyTakeaways: [
          'Dự án hay hỏng không phải vì thiếu tính năng (FR) mà vì bỏ quên NFR (hiệu năng, bảo mật, responsive, sao lưu).',
          'Mọi NFR đều cần đo được cụ thể (ví dụ: 0 tràn ngang ở 390px, khóa port 127.0.0.1, 0 lỗi console).'
        ],
        quiz: {
          id: 'q-1-3',
          question: 'Yêu cầu "Server học viên chỉ lắng nghe ở 127.0.0.1 và chặn Origin từ web lạ" thuộc loại nào?',
          options: [
            'Yêu cầu chức năng (FR)',
            'Yêu cầu phi chức năng về Bảo mật (NFR - Security)',
            'Thiết kế màu sắc (UI Theme)',
            'Yêu cầu phần cứng'
          ],
          correctIndex: 1,
          explanation: 'Bảo mật, hiệu năng, khả năng chạy offline và khả năng mở rộng đều là Non-Functional Requirements (NFR).'
        }
      }
    ]
  },
  {
    id: 'track-2-layout',
    index: 2,
    title: 'Chặng 2: Cấu trúc & Bố cục Web',
    subtitle: 'Giải phẫu 3D trang web, Box Model, Flexbox, Grid & Responsive',
    color: '#2563EB',
    hex: 0x3b82f6,
    side: 'left',
    lessons: [
      {
        id: '2-1-anatomy-3d',
        trackId: 'track-2-layout',
        code: '2.1',
        title: 'Giải phẫu 3D một trang Web (Three.js)',
        shortDesc: 'Tách 6 lớp kiến trúc của trang web trong không gian 3D để hiểu vai trò từng khu vực và chiều sâu z-index.',
        baView: 'Hiểu vị trí chuẩn của Header, Hero, Sidebar, Main, Footer và Modal để duyệt wireframe chuẩn mực.',
        devView: 'Sử dụng đúng thẻ HTML5 ngữ nghĩa (`<header>`, `<main>`, `<aside>`, `<footer>`, `role="dialog"`) và quản lý z-index có tầng lớp.',
        whatnoteExample: 'Thanh Navbar dính (`z-index: 40`), thẻ Popover nổi của Lịch (`z-index: 70`), hộp thoại Modal (`z-index: 80`).',
        interactiveKind: 'web-anatomy-3d',
        keyTakeaways: [
          'Trang web có cả chiều phẳng (X, Y) lẫn chiều sâu xếp lớp (Z — stacking context).',
          'Mỗi trang chỉ nên có 1 thẻ `<main>` duy nhất chứa nội dung cốt lõi.'
        ],
        quiz: {
          id: 'q-2-1',
          question: 'Thẻ HTML ngữ nghĩa nào phù hợp nhất cho nội dung chính duy nhất của một trang web?',
          options: ['<div class="main">', '<main>', '<section>', '<aside>'],
          correctIndex: 1,
          explanation: 'Thẻ <main> giúp trình duyệt, SEO và trình đọc màn hình xác định ngay vùng nội dung chính.'
        }
      },
      {
        id: '2-2-box-flex',
        trackId: 'track-2-layout',
        code: '2.2',
        title: 'CSS Box Model & Flexbox (Bố cục 1 chiều)',
        shortDesc: 'Làm chủ 4 lớp Margin–Border–Padding–Content và nghệ thuật căn chỉnh 1 chiều bằng Flexbox.',
        baView: 'Biết cách yêu cầu khoảng thở (padding/gap) để giao diện không bị dính chữ, dễ bấm trên điện thoại.',
        devView: 'Luôn bật `box-sizing: border-box` và dùng Flexbox cho thanh điều hướng, hàng nút, thẻ tóm tắt.',
        whatnoteExample: 'Thanh điều hướng `.wn-nav-inner` và hàng nút lọc tháng của WhatNote đều dùng Flexbox + `flex-wrap: wrap`.',
        interactiveKind: 'lab-box-flex',
        keyTakeaways: [
          'Padding nằm trong viền (ăn nền), Margin nằm ngoài viền (tách các khối).',
          'Flexbox căn trục chính bằng `justify-content` và trục phụ bằng `align-items`.'
        ],
        quiz: {
          id: 'q-2-2',
          question: 'Trong CSS Box Model, khoảng cách nằm BÊN TRONG đường viền gọi là gì?',
          options: ['Margin', 'Gap', 'Padding', 'Outline'],
          correctIndex: 2,
          explanation: 'Padding là khoảng đệm bên trong border, tạo không gian thở cho nội dung.'
        }
      },
      {
        id: '2-3-grid-scan',
        trackId: 'track-2-layout',
        code: '2.3',
        title: 'CSS Grid, Bento & Đường quét mắt Z/F',
        shortDesc: 'Thiết kế lưới 2 chiều (Bento, Holy Grail, lịch 7 cột) kết hợp tâm lý mắt đọc Z-Pattern & F-Pattern.',
        baView: 'Đặt thông tin quan trọng nhất & nút hành động chính (CTA) đúng điểm rơi tự nhiên của mắt người dùng.',
        devView: 'Dùng `display: grid` với `repeat(7, minmax(0, 1fr))` để chia cột đều không bao giờ vỡ chiều rộng.',
        whatnoteExample: 'Lưới lịch 7 cột T2–CN và lưới 3 thẻ Launcher của WhatNote dùng CSS Grid 2 chiều.',
        interactiveKind: 'lab-grid-scan',
        keyTakeaways: [
          'Z-Pattern hợp với Landing Page ít chữ; F-Pattern hợp với trang bài viết / dashboard nhiều thông tin.',
          '`minmax(0, 1fr)` là bí quyết chống chữ dài làm phình cột Grid.'
        ],
        quiz: {
          id: 'q-2-3',
          question: 'Khi nào nên ưu tiên CSS Grid thay vì Flexbox?',
          options: [
            'Chỉ cần xếp 3 nút trên 1 hàng ngang',
            'Cần kiểm soát đồng thời cả hàng lẫn cột (2 chiều) như lưới lịch 7 cột hoặc Bento Grid',
            'Khi muốn đổi font chữ',
            'CSS Grid không dùng được trên điện thoại'
          ],
          correctIndex: 1,
          explanation: 'Flexbox chuyên cho 1 chiều, còn CSS Grid kiểm soát đồng thời cả hàng và cột (2 chiều).'
        }
      },
      {
        id: '2-4-resp-hier',
        trackId: 'track-2-layout',
        code: '2.4',
        title: 'Responsive Breakpoints & Phân cấp thị giác',
        shortDesc: 'Biến cùng 1 giao diện hiển thị đẹp trên cả Desktop, Tablet lẫn Mobile với 3 trụ cột thị giác.',
        baView: 'Kiểm tra giao diện ở ít nhất 2 kích thước chuẩn (`1280px` và `390px`) trước khi nghiệm thu.',
        devView: 'Dùng `@media (max-width: 640px)`, ẩn cột phụ, chuyển ô lịch thành chấm màu và giữ 1 nút CTA nổi bật nhất.',
        whatnoteExample: 'Lịch WhatNote trên Desktop hiện tiêu đề 2 dòng; xuống Mobile (`<= 640px`) tự thu gọn thành chấm màu để 0 tràn ngang.',
        interactiveKind: 'lab-resp-hier',
        keyTakeaways: [
          'Phân cấp thị giác dựa trên 3 trụ cột: Tỷ lệ chữ (Scale), Khoảng trắng (8px rhythm) và Tương phản (1 CTA chính).',
          'Mobile-friendly nghĩa là 0 thanh cuộn ngang ngoài ý muốn và vùng bấm đủ lớn.'
        ],
        quiz: {
          id: 'q-2-4',
          question: 'Trong một thẻ giao diện, nên có bao nhiêu nút hành động chính (Primary CTA) nổi bật nhất?',
          options: ['Càng nhiều càng tốt (4–5 nút xanh)', 'Duy nhất 1 nút chính, các nút phụ dùng kiểu nhẹ hơn', 'Không cần phân biệt màu nút', 'Chỉ dùng chữ không cần nút'],
          correctIndex: 1,
          explanation: 'Giữ duy nhất 1 nút chính giúp người dùng nhận ra hành động quan trọng nhất ngay lập tức.'
        }
      }
    ]
  },
  {
    id: 'track-3-network',
    index: 3,
    title: 'Chặng 3: Mạng, HTTP & Trình duyệt',
    subtitle: 'Request/Response, REST API, Mã trạng thái & Lưu trữ phía Client',
    color: '#059669',
    hex: 0x10b981,
    side: 'right',
    lessons: [
      {
        id: '3-1-http',
        trackId: 'track-3-network',
        code: '3.1',
        title: 'DNS, HTTP/HTTPS & Mã trạng thái (Status\u00A0Code)',
        shortDesc: 'Hiểu trọn hành trình 1 lần gõ địa chỉ web và cách đọc nhanh mã trạng thái 200, 301, 401, 403, 404, 500.',
        baView: 'Khi test hệ thống thấy lỗi 401/403/404/500, biết ngay lỗi do chưa đăng nhập, thiếu quyền hay lỗi server để báo đúng người.',
        devView: 'Trả đúng HTTP method (`GET/POST/PATCH/DELETE`), status code và header `Cache-Control` phù hợp.',
        whatnoteExample: 'Google OAuth báo `403: access_denied` khi email chưa thêm vào Test users; `legacy/server.js` trả `403` nếu Origin lạ gọi `/api/*`.',
        interactiveKind: 'net-http',
        illustration: '/study/network-oauth.jpg',
        keyTakeaways: [
          '2xx: Thành công · 3xx: Chuyển hướng · 4xx: Lỗi từ phía client/quyền · 5xx: Lỗi bên trong server.',
          '401 = Chưa xác thực (chưa đăng nhập); 403 = Đã biết bạn là ai nhưng không có quyền truy cập.'
        ],
        quiz: {
          id: 'q-3-1',
          question: 'Sự khác nhau cốt lõi giữa mã lỗi HTTP 401 và 403 là gì?',
          options: [
            '401 là lỗi mạng, 403 là lỗi trình duyệt',
            '401 là chưa đăng nhập / token hết hạn; 403 là đã xác thực nhưng bị từ chối quyền',
            '401 là không tìm thấy trang, 403 là thành công',
            'Hai mã hoàn toàn giống nhau'
          ],
          correctIndex: 1,
          explanation: '401 Unauthorized (chưa xác thực danh tính) khác 403 Forbidden (không đủ quyền thực hiện).'
        }
      },
      {
        id: '3-2-api',
        trackId: 'track-3-network',
        code: '3.2',
        title: 'REST API, JSON & Hợp đồng API (API Contract)',
        shortDesc: 'Cách Frontend, Backend và BA thống nhất cấu trúc dữ liệu gửi lên / trả về không bao giờ lệch pha.',
        baView: 'Viết bảng đặc tả trường dữ liệu (tên trường, bắt buộc hay không, kiểu dữ liệu, ví dụ JSON) làm chuẩn chung.',
        devView: 'Dùng Zod schema dùng chung ở `packages/shared` để kiểm tra dữ liệu vào/ra tự động cả Frontend lẫn Backend.',
        whatnoteExample: '`GET /api/repos`, `POST /api/repos/:id/sync` và `TransactionSchema` trong `@whatnote/shared`.',
        interactiveKind: 'net-api',
        keyTakeaways: [
          'API Contract tốt giúp Frontend và Backend làm việc song song mà không phải chờ nhau.',
          'Luôn validate dữ liệu đầu vào ở cả Client (UX nhanh) và Server (an toàn).'
        ],
        quiz: {
          id: 'q-3-2',
          question: 'Method HTTP nào đúng chuẩn REST để cập nhật một phần thông tin sự kiện (ví dụ chỉ đổi giờ)?',
          options: ['GET', 'PATCH', 'DELETE', 'HEAD'],
          correctIndex: 1,
          explanation: 'PATCH dùng để cập nhật một phần bản ghi (Google Calendar API cũng dùng PATCH khi sửa sự kiện).'
        }
      },
      {
        id: '3-3-storage',
        trackId: 'track-3-network',
        code: '3.3',
        title: 'Lưu trữ phía Trình duyệt: Cookie vs LocalStorage vs IndexedDB',
        shortDesc: 'Chọn đúng nơi lưu dữ liệu trên trình duyệt để vừa nhanh, vừa giữ phiên, vừa chạy được offline.',
        baView: 'Hiểu dữ liệu nào mất khi đóng tab, dữ liệu nào còn trên máy và tại sao cần nút Xuất/Nhập sao lưu JSON.',
        devView: 'LocalStorage cho cấu hình nhỏ (`zoom`, `token`), IndexedDB (Dexie) cho dữ liệu bảng lớn (Chi tiêu, Việc, Mục tiêu).',
        whatnoteExample: 'Đổi token Google từ `sessionStorage` sang `localStorage` giúp không mất phiên khi đóng tab; Dexie lưu toàn bộ dữ liệu cá nhân.',
        interactiveKind: 'net-storage',
        keyTakeaways: [
          'SessionStorage chết khi đóng tab; LocalStorage sống lâu nhưng chỉ lưu chuỗi nhỏ (~5MB).',
          'IndexedDB lưu được hàng trăm MB dữ liệu có cấu trúc & truy vấn nhanh — nền tảng của app offline.'
        ],
        quiz: {
          id: 'q-3-3',
          question: 'Nên dùng cơ chế lưu trữ nào trên trình duyệt cho hàng nghìn khoản Chi tiêu & Công việc offline?',
          options: ['Cookie', 'SessionStorage', 'IndexedDB (qua Dexie)', 'URL Query String'],
          correctIndex: 2,
          explanation: 'IndexedDB hỗ trợ dung lượng lớn, lưu object có chỉ mục và chạy bất đồng bộ không làm đơ giao diện.'
        }
      }
    ]
  },
  {
    id: 'track-4-frontend',
    index: 4,
    title: 'Chặng 4: Frontend hiện đại & Hiệu suất',
    subtitle: 'CSR/SSR/PWA, Component State & Tối ưu chống lag / OOM',
    color: '#7C3AED',
    hex: 0x8b5cf6,
    side: 'left',
    lessons: [
      {
        id: '4-1-rendering',
        trackId: 'track-4-frontend',
        code: '4.1',
        title: 'CSR vs SSR vs SSG vs PWA',
        shortDesc: 'Hiểu 4 mô hình dựng trang web để chọn kiến trúc đúng mục đích (miễn phí, SEO hay dùng như app).',
        baView: 'Web bán hàng/tin tức cần SEO mạnh → SSR/SSG; công cụ cá nhân cài lên điện thoại → SPA + PWA.',
        devView: 'Build Vite + Svelte tĩnh deploy miễn phí lên Cloudflare Pages, gắn `vite-plugin-pwa` để chạy offline.',
        whatnoteExample: 'Phần Cá nhân & Study của WhatNote là SPA + PWA tĩnh, còn phần Lớp học chạy Node local.',
        interactiveKind: 'fe-rendering',
        keyTakeaways: [
          'CSR (SPA) mượt như app sau khi tải xong; SSR tốt cho SEO & lần tải đầu nhanh.',
          'PWA biến trang web thành ứng dụng cài ra màn hình chính không cần lên App Store.'
        ],
        quiz: {
          id: 'q-4-1',
          question: 'Lợi ích lớn nhất của PWA (Progressive Web App) cho ứng dụng quản lý cá nhân WhatNote là gì?',
          options: [
            'Tự động chạy được file Python trên iPhone',
            'Cài ra màn hình chính điện thoại và mở dùng được kể cả khi mất mạng',
            'Không cần viết HTML và CSS',
            'Tự động miễn phí máy chủ cơ sở dữ liệu lớn'
          ],
          correctIndex: 1,
          explanation: 'PWA giúp cài web ra màn hình chính như app và cache giao diện để dùng offline.'
        }
      },
      {
        id: '4-2-state',
        trackId: 'track-4-frontend',
        code: '4.2',
        title: 'Component, State & Bẫy vòng lặp Re-render (OOM)',
        shortDesc: 'Hiểu luồng dữ liệu 1 chiều và bài học thực tế từ lỗi tràn bộ nhớ (Out of Memory) trong `$effect`.',
        baView: 'Biết cách mô tả trạng thái màn hình (Loading / Empty / Success / Error) để tránh giao diện giật hoặc đứng.',
        devView: 'Không bao giờ vừa đọc vừa ghi cùng 1 reactive state trong `$effect` mà không có `untrack()` và `AbortController`.',
        whatnoteExample: 'Chính lỗi `$effect` đọc `gcalEvents.length` rồi ghi `gcalEvents` đã gây vòng lặp fetch vô hạn — và được xử lý dứt điểm bằng `untrack()`.',
        interactiveKind: 'fe-state',
        keyTakeaways: [
          'Derived state (`$derived`) luôn thuần khiết, không gọi API bên trong.',
          'Mọi hiệu ứng phụ (`$effect`) gọi mạng cần hủy request cũ (`AbortController`) khi đổi tham số.'
        ],
        quiz: {
          id: 'q-4-2',
          question: 'Nguyên nhân chính gây lỗi Out of Memory trong `$effect` của Svelte 5 là gì?',
          options: [
            'Dùng quá nhiều màu pastel',
            '$effect vừa theo dõi (đọc) vừa ghi đè cùng một biến state khiến nó tự kích hoạt lại vô hạn',
            'Tắt Service Worker trên localhost',
            'Đặt tên biến bằng tiếng Việt'
          ],
          correctIndex: 1,
          explanation: 'Khi một effect đọc đồng bộ và cập nhật lại chính dependency của nó, nó tạo thành vòng lặp vô hạn.'
        }
      },
      {
        id: '4-3-cache',
        trackId: 'track-4-frontend',
        code: '4.3',
        title: 'Caching, Code Splitting & Tối ưu tốc độ',
        shortDesc: 'Làm trang web phản hồi tức thì bằng Cache-First, tách gói Lazy Load và tránh kẹt cache cũ.',
        baView: 'Hiểu sự đánh đổi giữa "tốc độ tức thì" (dùng cache) và "dữ liệu mới nhất" (bấm nút Làm mới `↻`).',
        devView: 'Dùng dynamic `import()` tách Three.js/GSAP ra chunk riêng; gửi `Cache-Control: no-store` cho `index.html`.',
        whatnoteExample: 'Study (Three.js + GSAP) được tải lười thành chunk riêng `StudyView.js`, không làm chậm trang Cá nhân; Lịch dùng Cache-First gọi API đúng 1 lần/tháng.',
        interactiveKind: 'fe-cache',
        keyTakeaways: [
          'Dynamic import giúp người dùng chỉ tải thư viện nặng (3D/Chart) khi thực sự mở màn hình đó.',
          'Không bao giờ cache cứng `index.html` và `sw.js` nếu không muốn người dùng bị kẹt ở bản lỗi cũ.'
        ],
        quiz: {
          id: 'q-4-3',
          question: 'Tại sao WhatNote dùng dynamic `import()` cho module Study chứa Three.js?',
          options: [
            'Vì Three.js không hỗ trợ static import',
            'Để chỉ tải mã 3D khi người dùng mở Study, giữ trang chủ & Cá nhân tải siêu nhanh',
            'Để tăng dung lượng file chính',
            'Để tắt TypeScript'
          ],
          correctIndex: 1,
          explanation: 'Code splitting (lazy load) giúp giảm thời gian tải ban đầu cho các trang không dùng tới 3D.'
        }
      }
    ]
  },
  {
    id: 'track-5-backend',
    index: 5,
    title: 'Chặng 5: Backend, Database & OAuth',
    subtitle: 'SQL vs NoSQL, Xác thực OAuth 2.0, Phân quyền RLS & Đồng bộ',
    color: '#0891B2',
    hex: 0x06b6d4,
    side: 'right',
    lessons: [
      {
        id: '5-1-db',
        trackId: 'track-5-backend',
        code: '5.1',
        title: 'SQL vs NoSQL & Chỉ mục (Database Index)',
        shortDesc: 'Hiểu khi nào chọn bảng quan hệ (PostgreSQL/SQLite) và khi nào chọn tài liệu (JSON/IndexedDB/Firestore).',
        baView: 'Dữ liệu có quan hệ chặt, báo cáo tài chính/tổng hợp tháng → SQL mạnh; dữ liệu linh hoạt/nháp nhanh → NoSQL.',
        devView: 'Tạo Index trên cột hay lọc (`user_id`, `updated_at`, `date`) để truy vấn luôn nhanh kể cả khi có hàng trăm nghìn dòng.',
        whatnoteExample: '`supabase/schema.sql` tạo index `(user_id, updated_at)` cho cả 3 bảng `wn_transactions`, `wn_tasks`, `wn_goals`.',
        interactiveKind: 'be-db',
        illustration: '/study/network-oauth.jpg',
        keyTakeaways: [
          'Không có DB tốt nhất cho mọi bài toán — chọn theo cấu trúc dữ liệu và kiểu truy vấn chính.',
          'Thiếu Index là nguyên nhân số 1 khiến hệ thống chạy chậm khi dữ liệu lớn dần.'
        ],
        quiz: {
          id: 'q-5-1',
          question: 'Tác dụng chính của Database Index (chỉ mục) là gì?',
          options: [
            'Mã hóa mật khẩu người dùng',
            'Tăng tốc độ tìm kiếm & lọc dữ liệu thay vì phải quét toàn bộ bảng',
            'Tự động sao lưu dữ liệu sang Google Drive',
            'Nén ảnh tải lên'
          ],
          correctIndex: 1,
          explanation: 'Index hoạt động giống mục lục sách, giúp DB nhảy thẳng tới dòng cần tìm thay vì đọc từng dòng.'
        }
      },
      {
        id: '5-2-oauth',
        trackId: 'track-5-backend',
        code: '5.2',
        title: 'AuthN vs AuthZ: OAuth 2.0 & Row Level Security',
        shortDesc: 'Giải mã trọn vẹn luồng đăng nhập Google OAuth 2.0 và cơ chế bảo vệ dữ liệu từng người dùng (RLS).',
        baView: 'Phân biệt Xác thực (Bạn là ai?) và Phân quyền (Bạn được xem/sửa dòng dữ liệu nào?), thiết kế Test users khi thử nghiệm.',
        devView: 'OAuth 2.0 dùng `Client ID` + `Scope` để lấy `Access Token` có hạn dùng; Postgres RLS chặn đọc trộm bằng `auth.uid() = user_id`.',
        whatnoteExample: 'Luồng Google Calendar OAuth trong `gcal-api.ts` và policy RLS trong `supabase/schema.sql`.',
        interactiveKind: 'be-oauth',
        illustration: '/study/network-oauth.jpg',
        keyTakeaways: [
          'OAuth 2.0 cho phép ứng dụng truy cập Google Calendar mà KHÔNG BAO GIỜ biết mật khẩu Gmail của bạn.',
          'Row Level Security (RLS) bảo vệ dữ liệu ngay ở tầng Database, không chỉ dựa vào code Frontend.'
        ],
        quiz: {
          id: 'q-5-2',
          question: 'Trong OAuth 2.0, WhatNote dùng thứ gì để gọi Google Calendar API sau khi bạn bấm Cho phép?',
          options: ['Mật khẩu Gmail của bạn', 'Access Token có thời hạn và phạm vi (scope) cụ thể', 'Số điện thoại', 'File HTML của trang'],
          correctIndex: 1,
          explanation: 'Google cấp Access Token giới hạn theo đúng scope đã duyệt, giúp bạn có thể thu hồi quyền bất cứ lúc nào.'
        }
      },
      {
        id: '5-3-sync',
        trackId: 'track-5-backend',
        code: '5.3',
        title: 'Đồng bộ 2 chiều, Offline-First & Xử lý Xung đột',
        shortDesc: 'Cách dữ liệu trên điện thoại và máy tính hòa nhập nhau mà không mất bản ghi hay tạo bản sao trùng.',
        baView: 'Quy định rõ luật thắng khi 2 máy sửa cùng 1 mục (ví dụ: Last-Write-Wins theo `updatedAt`).',
        devView: 'Merge theo `id` (UUID), so sánh `updatedAt`, dùng `deletedAt` để truyền lệnh xóa an toàn.',
        whatnoteExample: 'Hàm `importBackupBundle()` trong `db.ts` tự so sánh `item.updatedAt >= existing.updatedAt` nên nhập đi nhập lại không bao giờ trùng.',
        interactiveKind: 'be-sync',
        keyTakeaways: [
          'Offline-First ghi ngay xuống máy (nhanh 0ms) rồi mới đồng bộ lên Cloud khi có mạng.',
          'Luôn cần 3 trường vàng: `id` (UUID), `updatedAt` (ISO timestamp), `deletedAt` (nullable).'
        ],
        quiz: {
          id: 'q-5-3',
          question: 'Chiến lược Last-Write-Wins dựa vào trường dữ liệu nào để quyết định giữ bản nào khi gộp dữ liệu?',
          options: ['Tên tiêu đề dài hơn', 'Thời điểm cập nhật gần nhất (`updatedAt`)', 'Màu giấy note', 'Kích thước màn hình'],
          correctIndex: 1,
          explanation: 'So sánh mốc thời gian `updatedAt` giúp giữ lại bản chỉnh sửa mới nhất một cách nhất quán.'
        }
      }
    ]
  },
  {
    id: 'track-6-prod',
    index: 6,
    title: 'Chặng 6: Bảo mật, Kiểm thử & Vận hành',
    subtitle: 'CORS, XSS, file .env, Kim tự tháp Test & Quy trình Deploy',
    color: '#DC2626',
    hex: 0xef4444,
    side: 'left',
    lessons: [
      {
        id: '6-1-security',
        trackId: 'track-6-prod',
        code: '6.1',
        title: 'Bảo mật Web cốt lõi: CORS, Origin, XSS & Secret',
        shortDesc: 'Những lỗ hổng phổ biến nhất trên web và cách phòng thủ thực tế ngay từ dòng code đầu tiên.',
        baView: 'Đặt yêu cầu bảo mật rõ ràng: không lộ thông tin học viên, không công khai API chạy lệnh máy tính, không lưu mật khẩu trần.',
        devView: 'Bind server local ở `127.0.0.1`, kiểm tra `Host`/`Origin`, escape HTML chống XSS, đưa `.env` và `data/` vào `.gitignore`.',
        whatnoteExample: '`legacy/server.js` kiểm tra `isAllowedLocalHost` & `isAllowedLocalOrigin` trả `403` cho web lạ; `gcal.ts` chỉ cho phép nhúng `https://calendar.google.com`.',
        interactiveKind: 'sec-core',
        illustration: '/study/security-deploy.jpg',
        keyTakeaways: [
          'Không bao giờ commit khóa bí mật (`.env`) hay dữ liệu cá nhân (`data/`, `sources/`) lên Git.',
          'Luôn coi mọi dữ liệu người dùng nhập vào là không đáng tin cậy — phải validate & escape.'
        ],
        quiz: {
          id: 'q-6-1',
          question: 'Vì sao server học viên (`legacy/server.js`) bắt buộc phải bind ở `127.0.0.1` thay vì `0.0.0.0`?',
          options: [
            'Để chạy nhanh gấp 10 lần',
            'Để chỉ máy của bạn gọi được, ngăn máy khác trong cùng Wi-Fi gọi vào lệnh chạy Python cục bộ',
            'Vì Node.js không hỗ trợ 0.0.0.0',
            'Để đổi màu giao diện'
          ],
          correctIndex: 1,
          explanation: 'Bind 127.0.0.1 khóa server trong phạm vi máy cá nhân, tránh rủi ro thực thi mã từ xa qua mạng LAN.'
        }
      },
      {
        id: '6-2-test-deploy',
        trackId: 'track-6-prod',
        code: '6.2',
        title: 'Kiểm thử (Unit / E2E / UAT) & Quy trình Git / Deploy',
        shortDesc: 'Xây dựng lưới an toàn giúp bạn tự tin nâng cấp hệ thống mà không làm hỏng tính năng cũ.',
        baView: 'Viết kịch bản UAT (User Acceptance Testing) theo đúng luồng người dùng thật và tiêu chí "Xong khi..." (Definition of Done).',
        devView: 'Kết hợp Vitest (Unit Test logic thuần), kiểm thử trình duyệt (E2E desktop + mobile), commit Git nhỏ gọn từng bước & sao lưu định kỳ.',
        whatnoteExample: 'WhatNote có 15 unit test (Vitest) cho `@whatnote/shared`, `gcal`, `calendar-grid` + kiểm tra trình duyệt cả `1280px` và `390px` sau mỗi thay đổi.',
        interactiveKind: 'sec-test-deploy',
        illustration: '/study/security-deploy.jpg',
        keyTakeaways: [
          'Unit Test kiểm tra công thức nhanh trong vài mili-giây; E2E kiểm tra luồng bấm thật trên trình duyệt.',
          'Commit Git theo từng tính năng nhỏ giúp dễ dàng quay lại (rollback) khi gặp sự cố.'
        ],
        quiz: {
          id: 'q-6-2',
          question: 'Vai trò của UAT (User Acceptance Testing) trong quy trình phát triển phần mềm là gì?',
          options: [
            'Kiểm tra tốc độ quạt CPU',
            'Xác nhận sản phẩm đáp ứng đúng nghiệp vụ & luồng sử dụng thực tế trước khi bàn giao',
            'Thay thế hoàn toàn Git',
            'Tự động viết mã CSS'
          ],
          correctIndex: 1,
          explanation: 'UAT đảm bảo phần mềm không chỉ chạy không lỗi kỹ thuật mà còn giải quyết đúng bài toán người dùng.'
        }
      }
    ]
  },
  {
    id: 'track-7-graphics',
    index: 7,
    title: 'Chặng 7: Đồ họa 3D Web & Mô phỏng',
    subtitle: 'Three.js (Mẫu), R3F, WebGL, GLSL, WebGPU, Procedural & Physics',
    color: '#0D9488',
    hex: 0x0d9488,
    side: 'right',
    lessons: [
      {
        id: '7-1-threejs',
        trackId: 'track-7-graphics',
        code: '7.1',
        title: 'Three.js — Làm chủ Không gian 3D trên Trình duyệt',
        shortDesc: 'Hiểu bản chất Scene, Camera, Mesh, ánh sáng PBR, đổ bóng và tối ưu GPU bằng InstancedMesh — từ người mới biết sơ về Web tới triển khai thực tế.',
        baView: 'Đánh giá được khi nào 3D giúp người dùng hiểu sản phẩm/kiến trúc nhanh hơn (như cây kỹ năng, giải phẫu trang web) và khi nào 3D chỉ làm chậm máy.',
        devView: 'Tổ chức cảnh Three.js tách khỏi reactive state (`$state`), luôn gọi `.dispose()` dọn VRAM, kẹp `devicePixelRatio <= 2` và gom vật thể lặp bằng `InstancedMesh`.',
        whatnoteExample: 'WhatNote dùng trực tiếp Three.js trong `SkillTree3D.svelte` (rễ cây 3D + Raycaster + chiếu nhãn 2D) và `WebAnatomy3D.svelte` (tách lớp Z-index 3D).',
        interactiveKind: 'lab-threejs',
        keyTakeaways: [
          'Mọi cảnh Three.js chỉ gồm 4 trụ cột: `Scene` (sân khấu), `Camera` (mắt nhìn), `Mesh = Geometry + Material` (đạo cụ) và `Renderer` (máy vẽ lên `<canvas>`).',
          'Muốn có ánh sáng & bóng đổ thật phải dùng `MeshStandardMaterial` (PBR), bật `shadowMap` và đặt đèn `DirectionalLight` — `MeshBasicMaterial` bỏ qua đèn hoàn toàn.',
          'Trên thực tế, kẻ thù số 1 của FPS là quá nhiều Draw Call và quên `dispose()` tài nguyên GPU khi rời trang.'
        ],
        quiz: {
          id: 'q-7-1',
          question: 'Khi muốn hiển thị 300 tờ giấy note 3D cùng hình dáng mà vẫn giữ FPS mượt trên điện thoại, kỹ thuật Three.js nào hiệu quả nhất?',
          options: [
            'Tạo 300 `new THREE.Mesh()` riêng lẻ và tăng `devicePixelRatio` lên 4',
            'Dùng `THREE.InstancedMesh` để gom tất cả vào 1 Draw Call duy nhất',
            'Đổi tất cả sang thẻ `<div>` có `box-shadow`',
            'Tắt `requestAnimationFrame` và dùng `setInterval` 1ms'
          ],
          correctIndex: 1,
          explanation: '`InstancedMesh` giúp CPU gửi toàn bộ 300 ma trận vị trí trong 1 lần vẽ (Draw Call) thay vì 300 lần, giảm nghẽn CPU→GPU rõ rệt.'
        },
        deepDive: {
          notebookLmUrl: 'https://notebook.google.com/notebook/f3b6c3d8-17b1-4abe-9d32-1f436a6a3be1',
          notebookLmNote: 'Đã liên kết NotebookLM (`WhatNote Study — 3D Web & Graphics Lab`) với 6 nguồn chuẩn (`threejs.org/manual`, `R3F`, `MDN WebGL`, `The Book of Shaders`, `MDN WebGPU`, `Rapier`) và tổng hợp bản mẫu tại `docs/study-3d/research-7-topics.md`.',
          roadmapPreview: [
            '7.1 Three.js (Mẫu hoàn chỉnh)',
            '7.2 React Three Fiber',
            '7.3 WebGL',
            '7.4 GLSL Shaders',
            '7.5 WebGPU',
            '7.6 Procedural Generation',
            '7.7 Physics Simulation'
          ],
          stages: [
            {
              level: 'basic',
              label: '1. Cơ bản',
              badge: 'Cho người mới biết sơ về Web',
              analogy: 'Hãy tưởng tượng bạn đang quay phim trên điện thoại: `Scene` là phim trường, `Camera` là ống kính máy quay, `Mesh` là đạo cụ gồm khung xương (`Geometry`) + lớp vỏ (`Material`), còn `Renderer` là thợ chụp hình vẽ thành ảnh vào thẻ `<canvas>` 60 lần mỗi giây.',
              summary: 'Bạn không cần giỏi toán 3D cao cấp mới bắt đầu được. Chỉ cần nắm đúng 4 khối lắp ghép của Three.js là đã hiểu cách bất kỳ website 3D nào hoạt động.',
              concepts: [
                {
                  term: 'Scene & Scenegraph',
                  meaning: 'Sân khấu 3D gốc chứa mọi vật thể, đèn và camera. Các vật thể có thể lồng vào nhau theo cây cha–con (`Group`), xoay cha thì con xoay theo.',
                  codeHint: 'new THREE.Scene()'
                },
                {
                  term: 'PerspectiveCamera (FOV)',
                  meaning: 'Camera phối cảnh giống mắt người: vật ở xa trông nhỏ hơn vật ở gần. Thông số `FOV` quyết định góc ống kính rộng (75°+) hay hẹp tele (30°).',
                  codeHint: 'PerspectiveCamera(fov, aspect, near, far)'
                },
                {
                  term: 'Geometry + Material = Mesh',
                  meaning: '`Geometry` là hình dáng làm từ các tam giác (`BoxGeometry`, `SphereGeometry`); `Material` là chất liệu bề mặt. Ghép cả hai tạo thành vật thể `Mesh`.',
                  codeHint: 'new THREE.Mesh(geo, mat)'
                },
                {
                  term: 'Render Loop (60 FPS)',
                  meaning: 'Trình duyệt gọi `requestAnimationFrame` ~60 lần/giây để xoay nhẹ vật thể rồi bảo `renderer.render(scene, camera)` vẽ khung hình mới.',
                  codeHint: 'requestAnimationFrame(animate)'
                }
              ]
            },
            {
              level: 'intermediate',
              label: '2. Trung cấp',
              badge: 'Ánh sáng PBR, Đổ bóng & Tương tác',
              analogy: 'Cùng một tờ giấy note và một chiếc thìa inox: đặt dưới cùng một ngọn đèn, tờ giấy tán xạ ánh sáng dịu (độ nhám cao), còn chiếc thìa phản chiếu sắc nét (kim loại cao). Đó chính là vật liệu vật lý PBR.',
              summary: 'Bước từ khối 3D "phẳng như hoạt hình" sang hình khối có chiều sâu, bóng đổ và tương tác chuột tự nhiên.',
              concepts: [
                {
                  term: 'MeshBasic vs MeshStandard (PBR)',
                  meaning: '`MeshBasicMaterial` luôn sáng đều 100% và bỏ qua mọi nguồn đèn. `MeshStandardMaterial` tính ánh sáng thật dựa trên `roughness` (nhám) và `metalness` (kim loại).',
                  codeHint: 'roughness: 0.45, metalness: 0.15'
                },
                {
                  term: 'AmbientLight & DirectionalLight',
                  meaning: '`AmbientLight` là ánh sáng nền nhẹ tránh vùng tối bị đen kịt; `DirectionalLight` giống ánh nắng mặt trời chiếu theo hướng và tạo bóng đổ.',
                  codeHint: 'dirLight.castShadow = true'
                },
                {
                  term: 'ShadowMap (3 bước bật bóng)',
                  meaning: 'Để thấy bóng đổ, phải bật đủ 3 nơi: `renderer.shadowMap.enabled = true`, đèn `castShadow = true`, vật `castShadow = true` và sàn `receiveShadow = true`.',
                  codeHint: 'PCFSoftShadowMap'
                },
                {
                  term: 'CanvasTexture & HTML Projection',
                  meaning: 'Có thể vẽ chữ/UI lên `<canvas>` 2D rồi dán thành chất liệu 3D (như `WebAnatomy3D`), hoặc chiếu tọa độ 3D ra X/Y màn hình để gắn thẻ note HTML.',
                  codeHint: 'vec.project(camera)'
                }
              ]
            },
            {
              level: 'advanced',
              label: '3. Nâng cao',
              badge: 'Tối ưu GPU, Raycaster & WebGPU/TSL',
              analogy: 'Giả sử bạn cần giao 200 lá thư tới cùng một tòa nhà: gửi 200 chuyến xe riêng (200 Draw Call) sẽ kẹt xe ngay ở cổng; gom tất cả vào 1 xe tải (`InstancedMesh`) thì chỉ mất 1 chuyến.',
              summary: 'Khi đưa 3D lên web thật (đặc biệt trên điện thoại), thành bại nằm ở số lượng Draw Call, mật độ pixel (DPR) và dọn bộ nhớ GPU.',
              concepts: [
                {
                  term: 'InstancedMesh (Giảm Draw Call)',
                  meaning: 'Vẽ hàng trăm/hàng nghìn vật thể cùng Geometry bằng 1 lệnh GPU duy nhất, mỗi bản sao có vị trí, góc xoay và màu sắc riêng.',
                  codeHint: 'new THREE.InstancedMesh(geo, mat, count)'
                },
                {
                  term: 'Raycaster (Bấm chọn 3D)',
                  meaning: 'Bắn một tia vô hình từ tọa độ con trỏ chuột qua ống kính camera vào không gian 3D để tìm chính xác khối đang bị chạm.',
                  codeHint: 'raycaster.intersectObject(mesh)'
                },
                {
                  term: 'Quản lý DPR & Render On Demand',
                  meaning: 'Luôn kẹp `Math.min(devicePixelRatio, 2)` để không bắt GPU tính quá tải trên màn hình Retina, và chỉ render khi có chuyển động để tiết kiệm pin.',
                  codeHint: 'renderer.setPixelRatio(Math.min(dpr, 2))'
                },
                {
                  term: 'Dọn rác GPU (.dispose) & WebGPU/TSL',
                  meaning: 'WebGL không tự giải phóng VRAM như JS dọn RAM — phải gọi `.dispose()` khi hủy scene. Thế hệ mới của Three.js đang bổ sung `WebGPURenderer` & `TSL` + `OffscreenCanvas` (Worker).',
                  codeHint: 'geo.dispose(); mat.dispose();'
                }
              ]
            }
          ],
          projectApplications: [
            {
              file: 'SkillTree3D.svelte',
              area: 'Cây Kỹ Năng 6–7 Chặng (Study)',
              howUsed: 'Tạo thân và nhánh cây hữu cơ bằng `CatmullRomCurve3` + `TubeGeometry`, bắt click bằng `Raycaster`, và chiếu tọa độ 3D ra 2D để ghim thẻ sticky note HTML.'
            },
            {
              file: 'WebAnatomy3D.svelte',
              area: 'Giải phẫu trang Web 3D (Bài 2.1)',
              howUsed: 'Dùng `CanvasTexture` vẽ nhãn HTML5 lên 6 tấm `BoxGeometry`, kết hợp GSAP tách lớp theo chiều sâu `z-index` khi người dùng kéo thanh trượt.'
            },
            {
              file: 'ThreeJsPlaygroundLab.svelte',
              area: 'Phòng Lab tương tác Bài 7.1',
              howUsed: 'Chạy 3 cấp độ Cơ bản → Trung cấp → Nâng cao trực tiếp với đồng hồ đo `Triangles`, `Draw Calls`, `FPS` thật từ `renderer.info.render`.'
            }
          ],
          review: {
            pros: [
              'Che giấu sự phức tạp dài dòng của WebGL/GLSL thuần, giúp dựng cảnh 3D hoàn chỉnh chỉ trong vài chục dòng code.',
              'Độc lập framework: nhúng trực tiếp rất mượt vào Svelte 5 (như WhatNote), Vue hoặc JavaScript thuần mà không phụ thuộc React.',
              'Hệ sinh thái tài liệu, loader (`.GLTF`), hậu kỳ và ví dụ cộng đồng lớn nhất trên web; có lộ trình tiến lên `WebGPURenderer` & `TSL` + `OffscreenCanvas`.',
              'Dễ ghép nối với thư viện animation (`GSAP`) hoặc engine vật lý WASM (`Rapier`).'
            ],
            cons: [
              'Quản lý vòng đời bộ nhớ GPU thủ công: quên gọi `.dispose()` cho geometry/material/renderer khi chuyển màn hình sẽ gây rò rỉ VRAM.',
              'Kích thước gói thư viện khá nặng (~600KB+ trước nén) nếu không tách chunk lazy-load qua dynamic `import()`.',
              'Khi chạy trên backend WebGL mặc định, cảnh có quá nhiều mesh riêng lẻ vẫn bị nghẽn CPU Draw Call và thiếu Compute Shader gốc (cho đến khi WebGPU phủ sóng đồng bộ hơn).',
              'Lập trình kiểu mệnh lệnh (imperative) dễ rối nếu nhồi toàn bộ logic scene vào một file UI lớn.'
            ],
            whenToUse: 'Dùng khi cần sơ đồ 3D tương tác, trực quan hóa kiến thức/sản phẩm, game nhẹ hoặc chạy trong app Svelte/Vue/Vanilla JS.',
            whenToAvoid: 'Tránh dùng cho form/bảng biểu thông thường (dùng HTML/CSS nhanh, nhẹ và chuẩn accessibility hơn), hoặc khi nhóm đã dùng React 100% và muốn viết scene theo JSX (khi đó cân nhắc React Three Fiber).',
            verdict: 'Kết luận: Three.js là "cánh cửa chuẩn mực nhất" để bước vào đồ họa 3D Web — đủ dễ để người mới hiểu ngay sau 1 buổi, và đủ sâu để đi tiếp tới Shader, WebGPU và Physics.'
          }
        }
      }
    ]
  }
];

export const ALL_STUDY_LESSONS: StudyLesson[] = STUDY_TRACKS.flatMap((t) => t.lessons);

export function getTrackById(trackId: string): StudyTrack | undefined {
  return STUDY_TRACKS.find((t) => t.id === trackId);
}

export function getLessonById(lessonId: string): StudyLesson | undefined {
  return ALL_STUDY_LESSONS.find((l) => l.id === lessonId);
}
