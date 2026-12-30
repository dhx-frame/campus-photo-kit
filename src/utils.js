/*
 * Campus Photo Kit - pure helpers shared by the browser app and Node tests.
 * No dependencies. Photos never leave the user's device.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.CampusPhotoKitUtils = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function sanitizeSegment(value, fallback) {
    const cleaned = String(value == null ? '' : value)
      .trim()
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '');
    return cleaned || fallback || '';
  }

  function extensionForFormat(format) {
    if (format === 'image/png') return 'png';
    if (format === 'image/webp') return 'webp';
    return 'jpg';
  }

  function buildFileName(options) {
    const date = sanitizeSegment(options.date, 'undated');
    const event = sanitizeSegment(options.event, 'event');
    const photographer = sanitizeSegment(options.photographer, '');
    const sequence = String(Math.max(1, Number(options.sequence) || 1)).padStart(3, '0');
    const ext = extensionForFormat(options.format);
    const parts = [date, event];
    if (photographer) parts.push(photographer);
    parts.push(sequence);
    return parts.join('-') + '.' + ext;
  }

  function fitDimensions(width, height, preset, mode) {
    if (!preset || !preset.width || !preset.height) {
      return { width: width, height: height, crop: null };
    }
    if (mode === 'crop') {
      const scale = Math.max(preset.width / width, preset.height / height);
      const cropWidth = Math.min(width, Math.round(preset.width / scale));
      const cropHeight = Math.min(height, Math.round(preset.height / scale));
      return {
        width: preset.width,
        height: preset.height,
        crop: {
          x: Math.round((width - cropWidth) / 2),
          y: Math.round((height - cropHeight) / 2),
          width: cropWidth,
          height: cropHeight,
        },
      };
    }
    const scale = Math.min(1, preset.width / width, preset.height / height);
    return {
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      crop: null,
    };
  }

  function csvCell(value) {
    const text = String(value == null ? '' : value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  function buildManifestCsv(rows) {
    const header = ['original_name', 'exported_name', 'width', 'height', 'original_bytes', 'exported_bytes'];
    const lines = [header.join(',')];
    rows.forEach(function (row) {
      lines.push([
        row.originalName,
        row.exportedName,
        row.width,
        row.height,
        row.originalBytes,
        row.exportedBytes,
      ].map(csvCell).join(','));
    });
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '—';
    if (bytes < 1024) return bytes + ' B';
    const units = ['KB', 'MB', 'GB'];
    let value = bytes / 1024;
    let unit = units[0];
    for (let i = 1; i < units.length && value >= 1024; i += 1) {
      value /= 1024;
      unit = units[i];
    }
    return value.toFixed(value >= 10 ? 1 : 2) + ' ' + unit;
  }

  const CRC_TABLE = (function () {
    const table = new Int32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
    return table;
  })();

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  /*
   * Minimal ZIP writer (stored / no compression). Exported photos are
   * already compressed formats, so storing them keeps this dependency-free
   * without meaningfully increasing archive size.
   */
  function createZipBytes(files) {
    const encoder = new TextEncoder();
    const chunks = [];
    const central = [];
    let offset = 0;

    function push(bytes) {
      chunks.push(bytes);
      offset += bytes.length;
    }

    files.forEach(function (file) {
      const nameBytes = encoder.encode(file.name);
      const data = file.data instanceof Uint8Array ? file.data : new Uint8Array(file.data);
      const crc = crc32(data);
      const localOffset = offset;

      const local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x0800, true); // UTF-8 file names
      local.setUint16(8, 0, true); // stored
      local.setUint16(10, 0, true);
      local.setUint16(12, 0x21, true); // 1980-01-01
      local.setUint32(14, crc, true);
      local.setUint32(18, data.length, true);
      local.setUint32(22, data.length, true);
      local.setUint16(26, nameBytes.length, true);
      local.setUint16(28, 0, true);
      push(new Uint8Array(local.buffer));
      push(nameBytes);
      push(data);

      const header = new DataView(new ArrayBuffer(46));
      header.setUint32(0, 0x02014b50, true);
      header.setUint16(4, 20, true);
      header.setUint16(6, 20, true);
      header.setUint16(8, 0x0800, true);
      header.setUint16(10, 0, true);
      header.setUint16(12, 0, true);
      header.setUint16(14, 0x21, true);
      header.setUint32(16, crc, true);
      header.setUint32(20, data.length, true);
      header.setUint32(24, data.length, true);
      header.setUint16(28, nameBytes.length, true);
      header.setUint32(42, localOffset, true);
      central.push(new Uint8Array(header.buffer));
      central.push(nameBytes);
    });

    const centralStart = offset;
    central.forEach(push);
    const centralSize = offset - centralStart;

    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, centralStart, true);
    push(new Uint8Array(end.buffer));

    const out = new Uint8Array(offset);
    let cursor = 0;
    chunks.forEach(function (chunk) {
      out.set(chunk, cursor);
      cursor += chunk.length;
    });
    return out;
  }

  return {
    sanitizeSegment: sanitizeSegment,
    extensionForFormat: extensionForFormat,
    buildFileName: buildFileName,
    fitDimensions: fitDimensions,
    buildManifestCsv: buildManifestCsv,
    formatBytes: formatBytes,
    crc32: crc32,
    createZipBytes: createZipBytes,
  };
});
