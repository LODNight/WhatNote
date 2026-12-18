# Nghiên cứu Chuyên sâu 7 Công nghệ Đồ họa 3D Web & Mô phỏng (WhatNote Study)

> **NotebookLM đã liên kết:** [WhatNote Study — 3D Web & Graphics Lab](https://notebook.google.com/notebook/f3b6c3d8-17b1-4abe-9d32-1f436a6a3be1) (6/6 nguồn tài liệu chính thức đã nạp thành công).  
> Tài liệu tổng hợp cho **Chặng 7: Đồ họa 3D Web & Mô phỏng** trong nhánh Study của WhatNote.  
> Mục tiêu: giúp người mới chỉ biết sơ về Web (HTML/CSS/JS) hiểu bản chất từ **Cơ bản → Trung cấp → Nâng cao**, nhìn thấy ngay qua **tương tác trực tiếp**, biết **cách áp dụng vào WhatNote** và nắm rõ **Ưu / Nhược điểm thực tế từ cộng đồng**.

### Nguồn đã liên kết trong NotebookLM (6/6 thành công)
1. `https://threejs.org/manual/` — *three.js manual*
2. `https://r3f.docs.pmnd.rs/getting-started/introduction` — *Introduction - React Three Fiber*
3. `https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API` — *WebGL: 2D and 3D graphics for the web (MDN)*
4. `https://thebookofshaders.com/` — *The Book of Shaders*
5. `https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API` — *WebGPU API (MDN)*
6. `https://rapier.rs/docs/user_guides/javascript/getting_started_js/` — *Getting started | Rapier*

---

## 1. Bản đồ mối quan hệ 7 công nghệ (Kiến trúc phân tầng)

Để không bị ngợp khi học đồ họa 3D trên trình duyệt, hãy hình dung 7 công nghệ nằm trên 4 tầng liên kết chặt chẽ với nhau:

```
┌─────────────────────────────────────────────────────────────────┐
│ TẦNG 4 — KỸ THUẬT ỨNG DỤNG & MÔ PHỎNG                           │
│   • Procedural Generation (Tạo địa hình, mây, cây bằng toán học)│
│   • Physics Simulation (Trọng lực, va chạm, đàn hồi: Rapier...) │
├─────────────────────────────────────────────────────────────────┤
│ TẦNG 3 — FRAMEWORK WRAPPER (Khai báo theo Component)            │
│   • React Three Fiber (R3F) — viết Three.js bằng JSX của React  │
├─────────────────────────────────────────────────────────────────┤
│ TẦNG 2 — ENGINE / THƯ VIỆN 3D (Quản lý Cảnh, Đèn, Camera, Mesh) │
│   • Three.js (Dùng được cho Vanilla JS, Svelte 5, Vue, React)   │
├─────────────────────────────────────────────────────────────────┤
│ TẦNG 1 — NỀN TẢNG GPU & NGÔN NGỮ SHADER                         │
│   • WebGL (API truyền thống, phổ biến 99% thiết bị)             │
│   • WebGPU (API thế hệ mới, có Compute Shader, đa luồng)        │
│   • GLSL Shaders (Ngôn ngữ viết mã chạy từng đỉnh/điểm ảnh GPU) │
└─────────────────────────────────────────────────────────────────┘
```

- **Người mới bắt đầu từ đâu?** Bắt đầu từ **Three.js** (Tầng 2) vì nó ẩn đi phần thiết lập dài dòng của WebGL/WebGPU, giúp bạn dựng cảnh 3D đầu tiên chỉ trong vài chục dòng code. Sau đó mới đào sâu xuống **WebGL / GLSL / WebGPU** để hiểu GPU hoạt động thế nào, hoặc mở rộng lên **R3F / Procedural / Physics**.

---

## 2. Mục 1 (BẢN MẪU ĐẦY ĐỦ): Three.js

### 2.1 Khái niệm trọng tâm & Lộ trình Cơ bản → Nâng cao

#### Bậc 1 — Cơ bản: Phim trường 3D thu nhỏ
- **Ví dụ đời thường:** Hãy tưởng tượng bạn quay một cảnh phim bằng điện thoại:
  - `Scene` = **Sân khấu / Phim trường** chứa mọi đồ vật và đèn.
  - `Camera` (`PerspectiveCamera`) = **Ống kính máy quay**, quyết định góc nhìn rộng hay hẹp (`FOV`), nhìn gần hay xa (`near`/`far`).
  - `Mesh` = **Đạo cụ trên sân khấu**, ghép từ 2 mảnh:
    - `Geometry` = **Khung xương / Hình dáng** (hộp, cầu, hình xuyến...) làm từ hàng loạt tam giác.
    - `Material` = **Lớp da / Chất liệu** phủ bên ngoài (nhám, bóng, phát sáng...).
  - `Renderer` (`WebGLRenderer`) = **Thợ chụp hình** lấy `Scene` + `Camera` vẽ thành ảnh 2D lên thẻ `<canvas>` khoảng 60 lần mỗi giây (`requestAnimationFrame`).

#### Bậc 2 — Trung cấp: Ánh sáng PBR, Đổ bóng & Tương tác
- **Chất liệu vật lý (PBR — Physically Based Rendering):** `MeshStandardMaterial` mô phỏng ánh sáng giống đời thật qua 2 thanh trượt trực quan:
  - `roughness` (`0 → 1`): `0` bóng loáng như gương/gạch men, `1` lì nhám như giấy nhám/vải.
  - `metalness` (`0 → 1`): `0` vật liệu phi kim (nhựa, giấy note, gỗ), `1` kim loại phản chiếu môi trường.
- **Bẫy kinh điển của người mới:** Dùng `MeshBasicMaterial` rồi thắc mắc *"tại sao thêm đèn mà màu không đổi?"* — vì `Basic` bỏ qua hoàn toàn ánh sáng. Muốn có sáng tối và bóng đổ phải dùng `MeshStandardMaterial` + `AmbientLight` + `DirectionalLight`.
- **Đổ bóng (`ShadowMap`):** Cần bật ở 3 nơi mới thấy bóng: `renderer.shadowMap.enabled = true`, `light.castShadow = true`, `mesh.castShadow = true` và mặt sàn `floor.receiveShadow = true`.

#### Bậc 3 — Nâng cao: Tối ưu GPU, Raycasting & Kỷ nguyên WebGPU/TSL
- **Draw Call & `InstancedMesh`:** Mỗi lần CPU bảo GPU *"vẽ vật A đi"* là 1 **Draw Call**. Vẽ 300 tờ note bằng 300 `Mesh` riêng lẻ khiến CPU gửi 300 lệnh mỗi khung hình → tụt FPS trên điện thoại. Dùng `InstancedMesh` gom 300 khối cùng hình dáng thành **1 Draw Call duy nhất**, hiệu năng tăng vọt.
- **Giới hạn `devicePixelRatio`:** Màn hình Retina có `DPR = 3` (tính gấp 9 lần số pixel so với `DPR = 1`). Chuẩn sản xuất luôn kẹp `Math.min(window.devicePixelRatio, 2)`.
- **Raycaster (Bấm chọn vật thể 3D):** Bắn một tia vô hình từ vị trí chuột qua ống kính camera vào cảnh 3D để biết con trỏ đang chạm vào khối nào.
- **Giải phóng bộ nhớ (`dispose`):** WebGL không tự dọn VRAM như JavaScript dọn RAM. Khi hủy component hoặc đổi hình liên tục, phải gọi `geometry.dispose()`, `material.dispose()`, `renderer.dispose()`.
- **Xu hướng & Tối ưu từ Three.js Manual (NotebookLM):** Bổ sung thêm kỹ thuật **Rendering On Demand** (chỉ vẽ lại khi có tương tác thay vì chạy 60fps liên tục gây hao pin), **OffscreenCanvas** trong Web Worker để chuyển việc vẽ khỏi luồng chính, và `WebGPURenderer` + **TSL (Three.js Shading Language)** viết 1 lần chạy cả WGSL lẫn GLSL.

### 2.2 Áp dụng trong WhatNote
1. **Cây kỹ năng 3D (`apps/web/src/components/study/SkillTree3D.svelte`):** Dựng thân rễ bằng `CatmullRomCurve3` + `TubeGeometry`, dùng `Raycaster` bắt click vào nút chặng và chiếu tọa độ 3D sang 2D (`.project(camera)`) để ghim thẻ sticky note HTML lên đúng đầu cành.
2. **Giải phẫu trang web 3D (`apps/web/src/components/study/WebAnatomy3D.svelte`):** Tạo texture từ `<canvas>` 2D (`CanvasTexture`) dán lên các tấm `BoxGeometry`, kết hợp GSAP tách lớp theo trục Z (`z-index`).
3. **Phòng Lab tương tác Bài 7.1 (`apps/web/src/components/study/ThreeJsPlaygroundLab.svelte`):** Trực quan hóa 3 cấp độ Cơ bản (Geometry, FOV, Wireframe) → Trung cấp (PBR Roughness/Metalness, ShadowMap) → Nâng cao (`InstancedMesh`, DPR, `Raycaster` + HUD đo `Draw Calls` / `Triangles` / `FPS`).

### 2.3 Đánh giá thực tế từ cộng đồng
- **Ưu điểm:**
  - Thư viện 3D web phổ biến nhất, hệ sinh thái ví dụ và tài liệu khổng lồ.
  - Độc lập framework: chạy mượt trực tiếp trong Svelte 5 (như WhatNote), Vue hoặc JS thuần mà không ép buộc kiến trúc React.
  - Đã hỗ trợ lộ trình nâng cấp lên `WebGPURenderer` và `TSL` mà vẫn giữ API `Scene`/`Mesh` quen thuộc.
- **Nhược điểm:**
  - Dung lượng bundle khá lớn (nên tách chunk lazy-load bằng dynamic `import()`, như WhatNote tách `StudyView`).
  - Lập trình kiểu mệnh lệnh (imperative): scene càng lớn càng dễ rối vòng lặp render và trạng thái nếu không tách module rõ ràng.
  - Tự quản lý dọn rác bộ nhớ GPU (`dispose()`); quên giải phóng khi chuyển trang dễ gây tràn VRAM / mất WebGL Context.
- **Khi nào nên dùng:** Mọi dự án web cần 3D (Svelte, Vue, Vanilla JS), công cụ giáo dục trực quan, bản đồ/sơ đồ tương tác, web thương hiệu sáng tạo.

---

## 3. Tóm tắt nghiên cứu 6 chủ đề tiếp theo (Chuẩn bị cho các bài 7.2 → 7.7)

### Mục 2 — React Three Fiber (R3F) *(Bài 7.2 dự kiến)*
- **Bản chất:** Bộ renderer của React dành cho Three.js (`<Canvas>`, `<mesh>`, `<boxGeometry />`, hook `useFrame`), không thay thế Three.js mà biến cảnh 3D thành cây Component khai báo (declarative) và tận dụng hệ sinh thái `@react-three/drei`.
- **Lộ trình Cơ bản → Nâng cao:** JSX scene graph & props tự động dispose → `useFrame` & ref mutation (tránh `setState` trong vòng lặp 60fps!) → kết hợp Zustand / `drei` / `Suspense` lazy loading.
- **Ý tưởng Lab trong WhatNote:** Vì WhatNote viết bằng Svelte 5, Lab sẽ mô phỏng so sánh trực tiếp **"Imperative Three.js vs Declarative Component Tree"**: kéo thông số số lượng nút/màu/trạng thái để xem bên nào tạo boilerplate, bên nào dễ dính bẫy `re-render` 60fps (có đồng hồ đo Reconcile vs Direct Ref Mutation).
- **Ưu / Nhược (Cộng đồng 2025–2026):**
  - *Ưu:* Gắn kết mượt với React state/UI, tự động cleanup `dispose`, hệ sinh thái `drei` / `react-three/rapier` / `postprocessing` cực nhanh để ra sản phẩm.
  - *Nhược:* Phụ thuộc hoàn toàn vào React (không dùng thẳng được trong Svelte/Vue); dễ làm tụt FPS nghiêm trọng nếu người mới gọi `setState` bên trong `useFrame`; debug shader/buffer sâu đôi khi bị vướng vòng đời React.

### Mục 3 — WebGL *(Bài 7.3 dự kiến)*
- **Bản chất:** API đồ họa cấp thấp (Low-level) của trình duyệt giao tiếp trực tiếp với GPU dựa trên OpenGL ES. WebGL không có khái niệm "đèn" hay "camera" sẵn — chỉ có **Buffer dữ liệu đỉnh**, **Vertex Shader**, **Fragment Shader** và **Pipeline vẽ tam giác**.
- **Lộ trình Cơ bản → Nâng cao:** Vẽ 1 tam giác từ mảng tọa độ (`Float32Array` + VBO) → Ma trận biến đổi MVP (Model–View–Projection) & Texture 2D → WebGL 2 (VAO, Instancing, Framebuffer/FBO hậu kỳ) & giới hạn đơn luồng của WebGL.
- **Ý tưởng Lab trong WhatNote:** Trình mô phỏng **WebGL Graphics Pipeline** từng bước: người dùng chỉnh trực tiếp tọa độ 3 đỉnh tam giác (`x, y`), bật/tắt `Depth Test`, `Cull Face`, `Blending` và thấy ngay ma trận `Model × View × Projection` biến đổi mảng số thành pixel trên màn hình.
- **Ưu / Nhược:**
  - *Ưu:* Chạy trên gần như 100% thiết bị (desktop, mobile cũ, iOS, Android); kiểm soát tuyệt đối từng byte gửi lên GPU; tài liệu & ShaderToy tích lũy hơn 10 năm.
  - *Nhược:* Code khởi tạo dài dòng (hàng trăm dòng chỉ để vẽ 1 hình vuông); kiến trúc cũ đơn luồng CPU→GPU, thiếu Compute Shader gốc nên nghẽn khi mô phỏng hàng triệu hạt.

### Mục 4 — GLSL Shaders *(Bài 7.4 dự kiến)*
- **Bản chất:** Ngôn ngữ lập trình kiểu C (`OpenGL Shading Language`) chạy song song hàng nghìn nhân GPU cùng lúc: **Vertex Shader** tính vị trí từng đỉnh (`gl_Position`), **Fragment Shader** tính màu từng điểm ảnh (`gl_FragColor`).
- **Lộ trình Cơ bản → Nâng cao:** Hệ tọa độ chuẩn hóa `uv` (`0..1`) & trộn màu `mix()` → Sóng sin/cos, hàm định hình (`smoothstep`, `step`), biến thời gian `uTime` làm gợn sóng bề mặt → Raymarching / SDF (Signed Distance Fields) & hiệu ứng hậu kỳ (CRT, Bloom, Glitch).
- **Ý tưởng Lab trong WhatNote:** **Shader Studio Mini** chạy thật trên `ShaderMaterial` của Three.js: 1 bên là các preset hiệu ứng (Sóng giấy note, Gradient cực quang, Vòng tròn SDF, Lưới chấm bi động) và thanh trượt `uTimeSpeed`, `uFrequency`, `uAmplitude`, `uMixColor`; bên kia hiển thị dòng code GLSL đang chạy và giải thích từng biến `uniform` / `varying`.
- **Ưu / Nhược:**
  - *Ưu:* Tính toán song song siêu nhanh trên GPU (tạo hiệu ứng nước, lửa, biến dạng mặt lưới mượt 60fps mà CPU gần như nhàn rỗi).
  - *Nhược:* Tư duy lập trình ngược hoàn toàn với JS (không `console.log`, mọi pixel chạy độc lập); lỗi biên dịch shader khó debug; đang dần phải học thêm WGSL/TSL khi chuyển sang WebGPU.

### Mục 5 — WebGPU *(Bài 7.5 dự kiến)*
- **Bản chất:** Chuẩn API đồ họa & tính toán GPU thế hệ mới thay thế WebGL (dựa trên Vulkan/Metal/DX12), sử dụng ngôn ngữ **WGSL**. Điểm đột phá lớn nhất là **Compute Shader** — dùng GPU tính toán phi đồ họa (vật lý, AI, mô phỏng hàng trăm nghìn hạt) ngay trên trình duyệt.
- **Lộ trình Cơ bản → Nâng cao:** Pipeline hiện đại (`Adapter → Device → RenderPipeline`) → Storage Buffer & WGSL cơ bản → Compute Shader đẩy 100.000+ hạt & cầu nối Three.js `WebGPURenderer` / `TSL`.
- **Ý tưởng Lab trong WhatNote:** Bộ so sánh trực quan **CPU/WebGL vs GPU Compute (WebGPU)** (kiểm tra `navigator.gpu` thật trên máy người dùng, tự fallback mô phỏng rõ ràng nếu trình duyệt chưa bật WebGPU): kéo thanh trượt số lượng hạt (`1,000 → 100,000`) và so sánh tải CPU vs GPU giữa vòng lặp JS và mô hình Compute Shader.
- **Ưu / Nhược:**
  - *Ưu:* Hiệu năng vượt trội nhờ giảm nghẽn CPU driver, hỗ trợ Compute Shader mở khóa mô phỏng quy mô lớn (hàng trăm nghìn tới hàng triệu hạt), ngôn ngữ WGSL sạch và an toàn hơn GLSL.
  - *Nhược:* Thiết bị cũ / một số trình duyệt doanh nghiệp hoặc cấu hình iOS cũ vẫn cần đường dự phòng WebGL 2; API & hệ sinh thái WGSL/TSL đang thay đổi nhanh, tài liệu cộng đồng ít hơn WebGL.

### Mục 6 — Procedural Generation *(Bài 7.6 dự kiến)*
- **Bản chất:** Tạo nội dung 3D/2D tự động bằng thuật toán toán học (thay vì vẽ tay file 3D nặng hàng chục MB): từ địa hình núi đồi, đám mây, vân đá, cây cối đến mê cung. Trọng tâm là **Noise (Perlin / Simplex)**, **FBM (Fractional Brownian Motion — chồng nhiều lớp sóng)** và **Seed (hạt giống tái lập)**.
- **Lộ trình Cơ bản → Nâng cao:** `Math.random()` vs Pseudo-Random có `Seed` → Value/Perlin Noise 2D tạo độ cao liên tục → FBM (`octaves`, `frequency`, `lacunarity`, `persistence`) tạo địa hình núi/biển chân thực & L-Systems tạo nhánh cây.
- **Ý tưởng Lab trong WhatNote:** **Trình tạo Địa hình / Hòn đảo Giấy Note 3D (Procedural Terrain Lab)**: thanh trượt `Seed`, `Octaves (1–6)`, `Frequency`, `Amplitude`, `Water Level` biến đổi ngay lưới `PlaneGeometry` 3D theo thời gian thực (tô màu đỉnh theo độ cao: nước → cát → cỏ → tuyết).
- **Ưu / Nhược:**
  - *Ưu:* Dung lượng tải về cực nhỏ (chỉ vài KB công thức toán), khả năng biến thiên gần như vô tận, tạo bản đồ/cây cối động theo dữ liệu người dùng.
  - *Nhược:* Khó kiểm soát nghệ thuật chính xác từng góc như nghệ sĩ nặn tay (art-direction); nếu chạy trên CPU cho lưới quá dày sẽ gây giật khung hình khi đổi thông số liên tục.

### Mục 7 — Physics Simulation *(Bài 7.7 dự kiến)*
- **Bản chất:** Mô phỏng quy luật vật lý (trọng lực, vận tốc, ma sát, độ nảy, va chạm vật rắn Rigid Body, khớp nối) bằng vòng lặp bước thời gian cố định (`Fixed Timestep`), tách biệt khỏi tốc độ dựng hình (FPS).
- **Lộ trình Cơ bản → Nâng cao:** Euler Integration đơn giản (`v += g*dt`, `y += v*dt`) & Fixed Timestep → Va chạm hình học (AABB / Sphere) & Hệ số đàn hồi `restitution` / ma sát `friction` → Engine chuyên dụng **Rapier (Rust → WebAssembly)** vs **Cannon-es (JS thuần)**.
- **Ý tưởng Lab trong WhatNote:** **Hộp Vật Lý Giấy Note 3D (Physics Sandbox)**: thả các khối note/hình cầu rơi xuống sàn nghiêng, cho phép chỉnh trực tiếp `Gravity (Trọng lực)`, `Restitution (Độ nảy)`, `Friction (Ma sát)`, `Time Scale (Slow-motion)` và nút `Thả thêm khối` / `Bật lực đẩy` để quan sát va chạm, xoay và cân bằng.
- **Ưu / Nhược:**
  - *Ưu:* Mang lại cảm giác tương tác "có trọng lượng" và sống động tự nhiên cho game, mô phỏng kỹ thuật, đồ họa tương tác; Rapier (WASM) xử lý rất nhanh hàng nghìn vật thể.
  - *Nhược:* Dễ gặp lỗi vật thể xuyên tường ở tốc độ cao (tunneling) nếu timestep lớn; đồng bộ ma trận vị trí/xoay giữa Engine vật lý (WASM/Worker) và Three.js Mesh đòi hỏi quản lý vòng đời chặt chẽ; Rapier thêm dung lượng tệp `.wasm`.
