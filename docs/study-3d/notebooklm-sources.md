# Gói nguồn nạp NotebookLM — WhatNote Study (3D Web & Mô phỏng)

Tệp này tổng hợp danh sách nguồn chính thức và cấu trúc câu hỏi gợi ý để nạp vào NotebookLM cho notebook **`WhatNote Study — 3D Web & Graphics Lab`**.

## 1. Danh sách URL tài liệu chính thức (7 chủ đề)

1. **Three.js** — https://threejs.org/manual/
2. **React Three Fiber (R3F)** — https://r3f.docs.pmnd.rs/getting-started/introduction
3. **WebGL** — https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API
4. **GLSL Shaders** — https://thebookofshaders.com/
5. **WebGPU** — https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API
6. **Procedural Generation (Noise & FBM)** — https://thebookofshaders.com/11/ (2D Noise) & https://thebookofshaders.com/13/ (FBM)
7. **Physics Simulation (Rapier)** — https://rapier.rs/docs/user_guides/javascript/getting_started_js/

## 2. Prompt gợi ý khi hỏi NotebookLM

1. *Tổng quan kiến trúc:* "Giải thích mối liên hệ phân tầng giữa WebGL, WebGPU, GLSL/WGSL Shaders, Three.js, React Three Fiber, Procedural Generation và Physics Simulation cho người chỉ biết sơ về HTML/CSS/JS."
2. *Lộ trình Three.js:* "Từ tài liệu Three.js Manual, hãy chia lộ trình học Three.js thành 3 bậc (Cơ bản → Trung cấp → Nâng cao) kèm ví dụ thực tế và các bẫy hiệu năng thường gặp (draw call, shadow map, memory leak `dispose`)."
3. *Đánh giá lựa chọn công nghệ:* "So sánh ưu và nhược điểm khi dùng Three.js thuần (trong Svelte/Vanilla) so với React Three Fiber, và khi nào cần chuyển từ WebGL sang WebGPU/TSL."
