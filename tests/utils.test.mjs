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
