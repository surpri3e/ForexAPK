import { state } from '../core/store.js';

/* تصویرهای آماده‌ی برنامه (فایل‌های مستقل WebP در www/assets/images) */
export const IMG = (name) => `assets/images/${name}.webp`;
const COVERS = ['purple_journal', 'stacked_books', 'ring_notebook', 'ink_bottle_pen', 'desk_lamp', 'fountain_pen'];

/** تصویر جلد هر دفترچه: به ترتیب دفترچه‌ها، تا تصویر تکراری پشت‌سرهم نیاید */
export function coverImage(nb) {
  const i = Math.max(0, state.notebooks.findIndex((n) => n.id === nb.id));
  return IMG(COVERS[i % COVERS.length]);
}
export const deco = (name, cls = '') => `<img class="deco ${cls}" src="${IMG(name)}" alt="" loading="lazy" decoding="async" />`;
