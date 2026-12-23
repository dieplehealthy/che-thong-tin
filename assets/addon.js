/* Addon for the "Che thông tin" page (vibery redact copy).
 * Adds:
 *   1) In the photo review screen: button "Áp dụng cho tất cả ảnh" that redraws the selected
 *      cover layer (same relative position/size) on every other photo of the batch.
 *   2) A "Hướng dẫn" button in the header with a short guide (many photos, draw/resize shapes, batch apply, ZIP).
 * Works purely through the page DOM (no external requests). No inline styles (CSP style-src 'self').
 */
(() => {
  'use strict';
  if (window.__coverAddonLoaded) return;
  window.__coverAddonLoaded = true;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  const ICON_APPLY = '<svg class="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M5 15V5a2 2 0 0 1 2-2h10"></path></svg>';
  const ICON_HELP = '<svg class="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"></circle><path d="M9.6 9.2a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.3 1-1.3 1.9"></path><circle cx="12" cy="16.8" r=".6" fill="currentColor" stroke="none"></circle></svg>';

  // ---------------- toast ----------------
  let toastEl = null;
  let toastTimer = 0;
  function toast(msg, ms = 4500) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'addon-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), ms);
  }

  // ---------------- overlay (review screen) state ----------------
  function photoName() {
    const el = $('.step-head .file-name');
    const direct = el && (el.textContent || '').trim();
    if (direct) return direct;
    const head = $('.step-head');
    if (!head) return '';
    const text = head.innerText || '';
    for (const c of $$('canvas.preview-canvas')) {
      const bt = c.closest('button');
      const label = (bt && bt.getAttribute('aria-label')) || '';
      const name = label.replace(/^Xem lại\s+/, '').trim();
      if (name && text.includes(name)) return name;
    }
    return '';
  }

  function overlayState() {
    const head = $('.step-head');
    const cv = $('.editor-canvas');
    if (!head || !cv) return null;
    const mono = head.querySelector('.mono');
    const m = mono && mono.textContent.match(/(\d+)\s*\/\s*(\d+)/);
    if (!m) return null;
    const text = document.body.innerText || '';
    return {
      head, cv,
      index: +m[1],
      total: +m[2],
      name: photoName(),
      busy: /Đang đọc chữ|Đang tìm khuôn mặt|Đang tải bộ|Đang chuẩn bị|Đang xử lý/.test(text),
    };
  }

  // ---------------- displayed image box on the canvas (canvas bitmap pixels) ----------------
  function fitBox(cv, aspect) {
    const pad = 12;
    const aw = Math.max(1, cv.width - 2 * pad);
    const ah = Math.max(1, cv.height - 2 * pad);
    let w = Math.min(aw, ah * aspect);
    let h = w / aspect;
    if (h > ah) { h = ah; w = h * aspect; }
    return { x: (cv.width - w) / 2, y: (cv.height - h) / 2, w, h };
  }

  function brightBox(cv) {
    let data;
    try {
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      if (!ctx) return null;
      data = ctx.getImageData(0, 0, cv.width, cv.height).data;
    } catch (e) { return null; }
    const w = cv.width, h = cv.height;
    const step = Math.max(1, Math.round(Math.min(w, h) / 320));
    let minx = w, miny = h, maxx = -1, maxy = -1;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const i = (y * w + x) * 4;
        if (data[i + 3] < 80) continue;
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        if (lum > 56) {
          if (x < minx) minx = x;
          if (x > maxx) maxx = x;
          if (y < miny) miny = y;
          if (y > maxy) maxy = y;
        }
      }
    }
    if (maxx < 0 || maxx - minx < 8 || maxy - miny < 8) return null;
    return { x: minx, y: miny, w: maxx - minx + step, h: maxy - miny + step };
  }

  function imageBox(cv, name) {
    let aspect = null;
    const previews = $$('canvas.preview-canvas');
    let pc = null;
    if (name) {
      for (const c of previews) {
        const bt = c.closest('button');
        const label = (bt && bt.getAttribute('aria-label')) || '';
        if (label === 'Xem lại ' + name || label.endsWith(' ' + name)) { pc = c; break; }
      }
    }
    if (!pc && previews.length) pc = previews[0];
    if (pc && pc.height) aspect = pc.width / pc.height;
    const bb = brightBox(cv);
    if (aspect) {
      const fb = fitBox(cv, aspect);
      if (!bb) return fb;
      const tol = 4;
      if (bb.x >= fb.x - tol && bb.y >= fb.y - tol && bb.x + bb.w <= fb.x + fb.w + tol + 2 && bb.y + bb.h <= fb.y + fb.h + tol + 2) return fb;
    }
    return bb;
  }

  // ---------------- helpers on layers ----------------
  function layerPageRects() {
    return $$('g.editor-cover').map((g) => {
      const r = g.getBoundingClientRect();
      return { g, left: r.left, top: r.top, right: r.right, bottom: r.bottom, sel: g.classList.contains('is-selected') };
    });
  }
  function pointBlocked(x, y) {
    for (const r of layerPageRects()) {
      const pad = r.sel ? 14 : 1;
      if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) return true;
    }
    return false;
  }

  function resetZoomIfNeeded() {
    const z = $('.zoom-level');
    if (!z) return;
    const m = (z.innerText || '').match(/(\d+)\s*%/);
    if (m && m[1] !== '100') z.click();
  }

  async function waitIdle(maxMs) {
    const t0 = Date.now();
    while (Date.now() - t0 < (maxMs || 120000)) {
      const s = overlayState();
      if (!s) return false;
      if (!s.busy) return true;
      await sleep(250);
    }
    return false;
  }

  async function goToIndex(target) {
    for (let guard = 0; guard < 90; guard++) {
      const s = overlayState();
      if (!s) throw new Error('closed');
      if (s.index === target) return s;
      const prev = s.index;
      const label = prev < target ? 'Ảnh tiếp' : 'Ảnh trước';
      const btn = $(`button[aria-label="${label}"]`);
      if (!btn || btn.disabled) throw new Error('nav');
      btn.click();
      let moved = false;
      for (let i = 0; i < 70; i++) {
        await sleep(55);
        const ns = overlayState();
        if (!ns) throw new Error('closed');
        if (ns.index !== prev) { moved = true; break; }
      }
      if (!moved) throw new Error('nav-timeout');
      await sleep(180);
      resetZoomIfNeeded();
      if (moved) {
        const now = overlayState();
        if (now && now.index === target) return now;
      }
    }
    throw new Error('nav-guard');
  }

  async function drawOnCanvas(cv, box, n) {
    const r = cv.getBoundingClientRect();
    const sx = cv.width / r.width, sy = cv.height / r.height;
    const toPage = (u, v) => [
      r.left + (box.x + u * box.w) / sx,
      r.top + (box.y + v * box.h) / sy,
    ];
    const corners = [
      [[n.x0, n.y0], [n.x1, n.y1]],
      [[n.x1, n.y0], [n.x0, n.y1]],
      [[n.x1, n.y1], [n.x0, n.y0]],
      [[n.x0, n.y1], [n.x1, n.y0]],
    ];
    let chosen = null;
    for (const [a, b] of corners) {
      const [x1, y1] = toPage(a[0], a[1]);
      if (!pointBlocked(x1, y1)) { chosen = [[x1, y1], toPage(b[0], b[1])]; break; }
    }
    if (!chosen) return false;
    const [[x1, y1], [x2, y2]] = chosen;
    const ev = (type, x, y, buttons) => new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true,
      clientX: x, clientY: y, screenX: x, screenY: y,
      button: 0, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true,
      width: 1, height: 1, pressure: buttons ? 0.5 : 0,
    });
    cv.dispatchEvent(ev('pointerdown', x1, y1, 1));
    await raf();
    for (let i = 1; i <= 6; i++) {
      cv.dispatchEvent(ev('pointermove', x1 + (x2 - x1) * i / 6, y1 + (y2 - y1) * i / 6, 1));
      await raf();
    }
    cv.dispatchEvent(ev('pointerup', x2, y2, 0));
    await sleep(110);
    return true;
  }

  // ---------------- apply selected layer to all photos ----------------
  let applying = false;
  const APPLY_LABEL = 'Áp dụng cho tất cả ảnh';

  function setApplyBusy(text) {
    if (!applyBtn) return;
    const span = applyBtn.querySelector('.addon-apply-text');
    if (span) span.textContent = text || APPLY_LABEL;
  }

  async function onApplyClick() {
    if (applying) return;
    let s = overlayState();
    if (!s) return;
    if (s.total < 2) { toast('Chỉ có 1 ảnh trong loạt.'); return; }
    if (s.busy) {
      setApplyBusy('Đang chờ xử lý ảnh…');
      const ok = await waitIdle(180000);
      setApplyBusy(APPLY_LABEL);
      if (!ok) { toast('Ảnh vẫn đang xử lý, hãy thử lại sau ít phút.'); return; }
      s = overlayState();
      if (!s) return;
    }
    resetZoomIfNeeded();
    await sleep(120);
    s = overlayState();
    if (!s) return;
    const startIndex = s.index, total = s.total, srcName = s.name;
    const sel = $('g.editor-cover.is-selected');
    if (!sel) { toast('Hãy vẽ hoặc bấm chọn một khung che trên ảnh này trước, rồi bấm lại.'); return; }
    const cv = s.cv;
    const srcBox = imageBox(cv, srcName);
    if (!srcBox) { toast('Không xác định được vùng ảnh để vẽ khung.'); return; }
    const cRect = cv.getBoundingClientRect();
    const csx = cv.width / cRect.width, csy = cv.height / cRect.height;
    const lr = sel.getBoundingClientRect();
    const n = {
      x0: clamp01(((lr.left - cRect.left) * csx - srcBox.x) / srcBox.w),
      y0: clamp01(((lr.top - cRect.top) * csy - srcBox.y) / srcBox.h),
      x1: clamp01(((lr.right - cRect.left) * csx - srcBox.x) / srcBox.w),
      y1: clamp01(((lr.bottom - cRect.top) * csy - srcBox.y) / srcBox.h),
    };
    if (n.x1 - n.x0 < 0.004 || n.y1 - n.y0 < 0.004) { toast('Khung đang chọn quá nhỏ để áp dụng.'); return; }

    applying = true;
    if (applyBtn) applyBtn.disabled = true;
    let done = 0, failed = 0;
    try {
      const visited = new Set([srcName]);
      let guard = 0, i = 1;
      while (visited.size < total && guard < total * 4 + 8) {
        guard++;
        if (i > total) i = 1;
        const st = await goToIndex(i);
        const name = st.name;
        if (name && visited.has(name)) { i++; continue; }
        if (name) visited.add(name);
        setApplyBusy(`Đang áp dụng ${visited.size}/${total}…`);
        const s2 = overlayState();
        if (!s2) throw new Error('closed');
        const cv2 = s2.cv;
        const box = imageBox(cv2, name);
        if (!box) { failed++; i++; continue; }
        const ok = await drawOnCanvas(cv2, box, n);
        if (ok) done++; else failed++;
        i++;
      }
      // go back to the photo we started on (its index may have shifted if the list was re-sorted)
      let back = false;
      for (let j = 1; j <= total && !back; j++) {
        const st = await goToIndex(j);
        if (!srcName || st.name === srcName) back = true;
      }
      if (!back) await goToIndex(startIndex).catch(() => {});
    } catch (e) {
      // keep whatever was done; restore UI in finally
    } finally {
      applying = false;
      if (applyBtn) { applyBtn.disabled = false; setApplyBusy(APPLY_LABEL); }
    }
    if (done === 0 && failed === 0) toast('Không áp dụng được. Hãy thử lại.');
    else if (failed > 0) toast(`Đã thêm khung che vào ${done}/${total - 1} ảnh. ${failed} ảnh bị bỏ qua (vị trí trùng lớp che cũ) — bạn tự vẽ bổ sung trên ảnh đó.`, 7000);
    else toast(`Đã thêm khung che vào ${done}/${total - 1} ảnh còn lại. Mở từng ảnh nếu muốn chỉnh lại.`, 5500);
  }

  // ---------------- buttons injection ----------------
  let applyBtn = null;

  function ensureApplyButton() {
    const s = overlayState();
    if (!s || s.total < 2) {
      if (applyBtn && applyBtn.isConnected) applyBtn.remove();
      applyBtn = null;
      return;
    }
    if (applyBtn && applyBtn.isConnected && applyBtn.parentElement === s.head) return;
    if (applyBtn && applyBtn.isConnected) applyBtn.remove();
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-line addon-apply';
    btn.title = 'Vẽ hoặc chọn một khung che trên ảnh này, rồi bấm để vẽ lại đúng vùng đó (theo tỉ lệ) trên mọi ảnh khác của loạt.';
    btn.innerHTML = ICON_APPLY + '<span class="addon-apply-text">' + APPLY_LABEL + '</span>';
    btn.addEventListener('click', onApplyClick);
    const close = s.head.querySelector('button[aria-label="Đóng"]');
    if (close && close.parentElement === s.head) s.head.insertBefore(btn, close);
    else s.head.appendChild(btn);
    applyBtn = btn;
  }

  function ensureHelpButton() {
    const actions = $('.top-actions');
    if (!actions) return;
    if ($('.addon-help', actions)) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-quiet compact addon-help';
    btn.title = 'Hướng dẫn nhanh: thêm nhiều ảnh, vẽ và co kéo khung che, áp dụng cho cả loạt, tải ZIP';
    btn.innerHTML = ICON_HELP + '<span class="wide-label">Hướng dẫn</span>';
    btn.addEventListener('click', openHelp);
    actions.appendChild(btn);
  }

  // ---------------- help dialog ----------------
  let modal = null;
  function buildModal() {
    modal = document.createElement('div');
    modal.className = 'addon-modal';
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Hướng dẫn sử dụng');
    modal.innerHTML = `
      <div class="addon-card" tabindex="-1">
        <h2>Hướng dẫn nhanh</h2>
        <p>Mọi việc làm ngay trên máy bạn: ảnh không được tải lên mạng.</p>
        <h3>Làm hàng loạt với nhiều ảnh</h3>
        <ol>
          <li>Bấm <b>Thêm ảnh</b> hoặc <b>Thêm thư mục</b> (hoặc thả nhiều ảnh / cả thư mục vào trang).</li>
          <li>App tự tìm khuôn mặt, đọc chữ và che thông tin trên mọi ảnh. Lưới <b>Ảnh của bạn</b> có nút <b>Tất cả</b> và <b>Cần xem lại</b>; bấm <b>Xem lại từng ảnh</b> để duyệt nhanh.</li>
          <li>Bấm <b>Tải tất cả</b> để tải 1 file ZIP gồm mọi ảnh đã che, hoặc <b>Lưu vào thư mục</b> để ghi thẳng vào thư mục bạn chọn.</li>
        </ol>
        <h3>Tự thêm hình che và co kéo</h3>
        <ol>
          <li>Bấm vào một ảnh để mở ảnh lớn.</li>
          <li><b>Kéo chuột trên ảnh</b> để vẽ khung che mới, hoặc bấm <b>Thêm lớp che</b> để thêm khung ở giữa ảnh.</li>
          <li><b>Kéo góc tròn</b> để co giãn, <b>kéo bên trong khung</b> để dời chỗ, bấm nút <b>×</b> cạnh khung để xoá. Chọn kiểu che (tô đen, làm mờ, ô vuông, emoji…) và hình dạng (bầu dục / chữ nhật) ở nút <b>Kiểu che</b> hoặc cột bên phải.</li>
        </ol>
        <h3>Che cùng một chỗ cho cả loạt ảnh</h3>
        <p>Vẽ một khung như ý (khung đang được chọn, có 4 nút tròn ở góc), rồi bấm <b>Áp dụng cho tất cả ảnh</b> ở thanh trên cùng. Khung đó được vẽ lại theo đúng tỉ lệ trên mọi ảnh còn lại trong loạt.</p>
        <p class="addon-note">Khung vẽ tự động có dạng tô đen hình chữ nhật. Nếu vị trí đó trùng lớp che có sẵn trên ảnh khác, ảnh đó được bỏ qua (app sẽ báo) — bạn tự vẽ bổ sung. Nên đưa ảnh về <b>Vừa khung hình</b> trước khi áp dụng.</p>
        <h3>Phím tắt khi đang xem ảnh</h3>
        <p><kbd>Tab</kbd> chọn khung · <kbd>mũi tên</kbd> dời khung · <kbd>Alt</kbd>+<kbd>mũi tên</kbd> đổi kích thước · <kbd>N</kbd> thêm khung · <kbd>Delete</kbd> xoá khung · <kbd>+</kbd>/<kbd>-</kbd> phóng to, thu nhỏ · <kbd>Esc</kbd> đóng ảnh.</p>
        <h3>Dùng khi không có mạng</h3>
        <p>Sau lần mở đầu (và lần đầu đọc chữ trên ảnh), mục <b>Quyền riêng tư</b> hiện dòng "Có thể dùng khi không có mạng trên thiết bị này" — khi đó tắt mạng vẫn dùng bình thường.</p>
        <div class="addon-card-foot"><button type="button" class="btn btn-main addon-close">Đóng</button></div>
      </div>`;
    modal.addEventListener('click', (e) => { if (e.target === modal) closeHelp(); });
    modal.querySelector('.addon-close').addEventListener('click', closeHelp);
    document.body.appendChild(modal);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal && !modal.hidden) { e.stopPropagation(); closeHelp(); } }, true);
  }
  function openHelp() {
    if (!modal) buildModal();
    modal.hidden = false;
    const card = modal.querySelector('.addon-card');
    if (card) card.focus();
  }
  function closeHelp() { if (modal) modal.hidden = true; }

  // ---------------- boot + observer ----------------
  let scheduled = false;
  function refresh() {
    scheduled = false;
    ensureHelpButton();
    ensureApplyButton();
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(refresh, 60);
  }
  function init() {
    refresh();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
