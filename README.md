# che-thong-tin — bản GitHub Pages của redact.vibery.app

Đây là bản sao tĩnh của trang https://redact.vibery.app/ (mã nguồn và model thuộc về vibery).
Trang chạy hoàn toàn trong trình duyệt: ảnh không rời khỏi máy, mọi file đều nằm trong repo này.

Bản này đã được sửa đường dẫn để chạy dưới thư mục con `https://<tài-khoản>.github.io/che-thong-tin/`.

## Cách đưa lên GitHub Pages

1. Tạo repo công khai, tên repo đúng là `che-thong-tin`.
2. Đưa toàn bộ nội dung thư mục này lên nhánh `main` (dùng GitHub Desktop hoặc git, vì có ~230 file).
3. Vào repo → Settings → Pages → Build and deployment:
   - Source: `Deploy from a branch`
   - Branch: `main`, thư mục `/ (root)` → Save.
4. Đợi 1–2 phút, mở `https://<tài-khoản>.github.io/che-thong-tin/`.

Nếu đặt tên repo khác `che-thong-tin`: chạy 1 lần trước khi đưa lên

```
node _tools/doi-ten-repo.mjs <tên-repo-mới>
```

rồi đưa lên. Script đổi tiền tố đường dẫn trong `index.html`, `sw.js`, `packs.json`, `assets/`.

## Dùng offline

- Mở trang 1 lần khi có mạng. Service worker tải sẵn ~15.6 MB (app, WebAssembly ONNX Runtime, model khuôn mặt YuNet).
- Gói OCR chữ (29.7 MB) và pdf.js (2.3 MB) được tải ở lần đầu bạn bấm "Tìm chữ" / dùng PDF, rồi lưu vào cache.
- Khi đủ, mục "Quyền riêng tư" hiện dòng "Có thể dùng khi không có mạng trên thiết bị này".
- Sau đó tắt mạng vẫn dùng bình thường. Xoá dữ liệu trang thì phải online lại.

## Ghi chú

- GitHub Pages không cho đặt header `COOP`/`COEP` như máy chủ gốc, nên OCR chạy đơn luồng (vẫn chạy, chậm hơn). Muốn đa luồng thì dùng Cloudflare Pages và thêm file `_headers` với `Cross-Origin-Opener-Policy: same-origin` và `Cross-Origin-Embedder-Policy: require-corp`.
- `_build.json` ghi tiền tố hiện tại; `_tools/doi-ten-repo.mjs` dùng file này.
- Giữ nguyên `.nojekyll` để GitHub Pages phục vụ file thô.
