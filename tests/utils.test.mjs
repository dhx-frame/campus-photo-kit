import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const U = require('../src/utils.js');

assert.equal(
  U.buildFileName({
    date: '2026-12-30',
    event: '迎新 晚会',
    photographer: '小明',
    sequence: 7,
    format: 'image/jpeg',
  }),
  '2026-12-30-迎新-晚会-小明-007.jpg'
);

assert.equal(U.sanitizeSegment('活动/照片:*?', 'event'), '活动-照片');
assert.deepEqual(
  U.fitDimensions(4000, 3000, { width: 1080, height: 1440 }, 'fit'),
  { width: 1080, height: 810, crop: null }
);
assert.deepEqual(
  U.fitDimensions(4000, 3000, { width: 1080, height: 1440 }, 'crop'),
  {
    width: 1080,
    height: 1440,
    crop: { x: 875, y: 0, width: 2250, height: 3000 },
  }
);

const csv = U.buildManifestCsv([{
  originalName: 'IMG,001.jpg',
  exportedName: '2026-12-30-活动-001.jpg',
  width: 1080,
  height: 810,
  originalBytes: 2048,
  exportedBytes: 1024,
}]);
assert.match(csv, /"IMG,001\.jpg"/);
assert.match(csv, /2026-12-30-活动-001\.jpg,1080,810,2048,1024/);

const zip = U.createZipBytes([
  { name: '照片-001.jpg', data: new TextEncoder().encode('fake-jpeg') },
  { name: 'manifest.csv', data: new TextEncoder().encode(csv) },
]);
assert.equal(new DataView(zip.buffer, zip.byteOffset).getUint32(0, true), 0x04034b50);
assert.equal(U.crc32(new TextEncoder().encode('123456789')), 0xcbf43926);

console.log('All Campus Photo Kit utility tests passed.');

// --- v0.2: name template ---
const base = { date: '2026-12-31', event: '跨年 晚会', photographer: '小明', sequence: 7, format: 'image/jpeg' };
assert.equal(U.applyNameTemplate('{date}-{event}-{photographer}-{seq}', base),
  '2026-12-31-跨年-晚会-小明-007.jpg');
assert.equal(U.applyNameTemplate('{event}_{seq:2}', base), '跨年-晚会_07.jpg');
assert.equal(U.applyNameTemplate('{event}-{photographer}-{seq}',
  { ...base, photographer: '' }), '跨年-晚会-007.jpg');
assert.equal(U.applyNameTemplate('{unknown}-{seq}', base), '007.jpg');
assert.equal(U.applyNameTemplate('', base), '2026-12-31-跨年-晚会-小明-007.jpg');
assert.equal(U.applyNameTemplate('{event}', { ...base, format: 'image/png' }), '跨年-晚会.png');

// --- v0.2: unique names / dedupe key / reorder ---
assert.deepEqual(U.ensureUniqueNames(['a.jpg', 'a.jpg', 'b.jpg', 'a.jpg']),
  ['a.jpg', 'a-2.jpg', 'b.jpg', 'a-3.jpg']);
assert.equal(U.fileKey({ name: 'IMG.jpg', size: 10, lastModified: 5 }), 'IMG.jpg|10|5');
assert.deepEqual(U.moveItem([1, 2, 3], 0, 2), [2, 3, 1]);
assert.deepEqual(U.moveItem([1, 2, 3], 2, 0), [3, 1, 2]);
assert.deepEqual(U.moveItem([1, 2, 3], 9, 0), [1, 2, 3]);

// --- v0.2: watermark layout (preview and export share this) ---
const wm = U.watermarkLayout(1000, 800, {});
assert.equal(wm.textAlign, 'right');
assert.equal(wm.textBaseline, 'bottom');
assert.equal(wm.x, 1000 - wm.padding);
assert.equal(wm.y, 800 - wm.padding);
assert.equal(wm.opacity, 0.92);
const wmCenter = U.watermarkLayout(1000, 800, { position: 'center', size: 2, opacity: 0.5 });
assert.equal(wmCenter.x, 500);
assert.equal(wmCenter.y, 400);
assert.equal(wmCenter.opacity, 0.5);
assert.ok(wmCenter.fontSize > wm.fontSize);
assert.equal(U.watermarkLayout(1000, 800, { position: 'top-left' }).x,
  U.watermarkLayout(1000, 800, { position: 'top-left' }).padding);
// layout scales proportionally: preview-size canvas keeps the same ratios
const wmSmall = U.watermarkLayout(500, 400, {});
assert.ok(Math.abs(wmSmall.fontSize / wm.fontSize - 0.5) < 0.1);

console.log('v0.2 template / reorder / watermark tests passed.');
