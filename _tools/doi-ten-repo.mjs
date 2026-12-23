// Đổi tiền tố đường dẫn khi đặt repo GitHub Pages với tên khác "che-thong-tin".
// Dùng: node _tools/doi-ten-repo.mjs <ten-repo-moi>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const buildFile = path.join(ROOT, '_build.json');
const build = JSON.parse(fs.readFileSync(buildFile, 'utf8'));
const oldP = build.prefix || '';
const name = process.argv[2];
if (!name || !/^[A-Za-z0-9._-]+$/.test(name)) {
  console.error('usage: node _tools/doi-ten-repo.mjs <ten-repo-moi> (chi gom chu, so, . _ -)');
  process.exit(1);
}
const newP = '/' + name;
if (oldP === newP) { console.log('Tien to khong doi:', newP); process.exit(0); }
const files = ['index.html', 'sw.js', 'packs.json',
  ...fs.readdirSync(path.join(ROOT, 'assets')).filter(f => /\.(js|css)$/.test(f)).map(f => 'assets/' + f)];
let total = 0;
for (const rel of files) {
  const full = path.join(ROOT, rel);
  const s = fs.readFileSync(full, 'utf8');
  const n = s.split(oldP + '/').length - 1;
  if (!n) { console.log('  (bo qua)', rel); continue; }
  fs.writeFileSync(full, s.split(oldP + '/').join(newP + '/'));
  total += n;
  console.log('  ', rel, '->', n, 'cho');
}
build.prefix = newP;
build.renamedTo = name;
fs.writeFileSync(buildFile, JSON.stringify(build, null, 2));
console.log('Da doi', oldP, '->', newP, '(' + total + ' vi tri). Nho copy vao repo ten', name + '.');
