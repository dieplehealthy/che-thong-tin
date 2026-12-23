# che-thong-tin — bản GitHub Pages của redact.vibery.app

Đây là bản sao tĩnh của trang https://redact.vibery.app/ (mã nguồn và model thuộc về vibery).
Trang chạy hoàn toàn trong trình duyệt: ảnh không rời khỏi máy, mọi file đều nằm trong repo này.

Bản này đã được sửa đường dẫn để chạy dưới thư mục con. Bản đang chạy tại:
https://dieplehealthy.github.io/che-thong-tin/ (repo: https://github.com/dieplehealthy/che-thong-tin).

## Cách đưa lên một tài khoản GitHub khác

1. Tạo repo công khai, tên repo đúng là `che-thong-tin`.
2. Đưa toàn bộ nội dung thư mục này lên nhánh `main`.
3. Vào repo → Settings → Pages → Build and deployment: Branch `main`, thư mục `/ (root)` → Save.
4. Đợi 1–2 phút, mở `https://<tài-khoản>.github.io/che-thong-tin/`.

Nếu đặt tên repo khác `che-thong-tin`: chạy 1 lần trước khi đưa lên

```
node _tools/doi-ten-repo.mjs <tên-repo-mới>
```

rồi đưa lên. Script đổi tiền tố đường dẫn trong `index.html`, `sw.js`, `packs.json`, `assets/`.

## Tính năng thêm cho bản này

Bản gốc đã có sẵn: thêm nhiều ảnh / cả thư mục, tự che khuôn mặt và thông tin riêng tư trên mọi ảnh, lưới
"Ảnh của bạn" (lọc Tất cả / Cần xem lại), "Tải tất cả" (file ZIP) và "Lưu vào thư mục", cùng thao tác vẽ,
co kéo lớp che trên từng ảnh. Bản này thêm 2 thứ (file `assets/addon.js` + `assets/addon.css`):

- **Áp dụng cho tất cả ảnh**: trong màn xem lại ảnh (khi loạt có từ 2 ảnh), vẽ hoặc chọn 1 khung che rồi bấm
  "Áp dụng cho tất cả ảnh". Khung đó được vẽ lại theo đúng tỉ lệ trên mọi ảnh còn lại của loạt (kể cả ảnh khác
  kích thước, khác chiều). Khung tự vẽ có dạng tô đen hình chữ nhật; nếu vị trí trùng lớp che có sẵn trên ảnh
  khác thì ảnh đó được bỏ qua và có báo. Nên đưa ảnh về "Vừa khung hình" trước khi bấm.
- **Nút "Hướng dẫn"** ở thanh trên cùng: bảng hướng dẫn nhanh cách làm hàng loạt, vẽ/co kéo/xoá khung che,
  áp dụng cho cả loạt và phím tắt.

Muốn tự vẽ/co kéo: mở 1 ảnh, kéo chuột trên ảnh để vẽ khung mới (hoặc bấm "Thêm lớp che"), kéo 4 nút tròn ở góc
để co giãn, kéo trong khung để dời chỗ, bấm × để xoá; đổi kiểu che và hình dạng ở "Kiểu che" hoặc cột bên phải.

Lưu ý khi sửa `assets/addon.js`, `assets/addon.css` hay `index.html`: phải cập nhật lại danh sách `files` và
mã băm sha256 trong `sw.js` (nếu không service worker sẽ không cài được).

## Dùng offline

- Mở trang 1 lần khi có mạng. Service worker tải sẵn ~15.6 MB (app, WebAssembly ONNX Runtime, model khuôn mặt YuNet).
- Gói OCR chữ (29.7 MB) tự tải khi bạn thêm ảnh lần đầu (đọc chữ để che thông tin riêng tư); pdf.js (2.3 MB) tải khi mở PDF. Cả hai được lưu vào cache.
- Khi đủ, mục "Quyền riêng tư" hiện dòng "Có thể dùng khi không có mạng trên thiết bị này".
- Sau đó tắt mạng vẫn dùng bình thường. Xoá dữ liệu trang thì phải online lại.

## Ghi chú

- GitHub Pages không cho đặt header `COOP`/`COEP` như máy chủ gốc, nên OCR chạy đơn luồng (vẫn chạy, chậm hơn). Muốn đa luồng thì dùng Cloudflare Pages và thêm file `_headers` với `Cross-Origin-Opener-Policy: same-origin` và `Cross-Origin-Embedder-Policy: require-corp`.
- `_build.json` ghi tiền tố hiện tại; `_tools/doi-ten-repo.mjs` dùng file này. File thêm (`addon.js`, `addon.css`) không chứa tiền tố nên khi đổi tên repo chỉ cần cập nhật `assets/` và `sw.js` như script làm sẵn (nhớ tính lại mã băm trong `sw.js`).
- Giữ nguyên `.nojekyll` để GitHub Pages phục vụ file thô.
