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


  var DEFAULT_NAME_TEMPLATE = '{date}-{event}-{photographer}-{seq}';

  /*
   * Editable file-name template. Supported tokens:
   *   {date} {event} {photographer} {seq} {seq:2} (zero-pad width 1-6)
   * Empty segments and unknown tokens are dropped, separators collapsed.
   * Falls back to the default template when the result would be empty.
   */
  function applyNameTemplate(template, options) {
    var values = {
      date: sanitizeSegment(options.date, 'undated'),
      event: sanitizeSegment(options.event, 'event'),
      photographer: sanitizeSegment(options.photographer, ''),
    };
    var sequence = Math.max(1, Number(options.sequence) || 1);
    var rendered = String(template || '')
      .replace(/\{seq(?::(\d+))?\}/g, function (match, width) {
        var pad = Math.min(6, Math.max(1, Number(width) || 3));
        return String(sequence).padStart(pad, '0');
      })
      .replace(/\{(date|event|photographer)\}/g, function (match, key) {
        return values[key];
      })
      .replace(/\{[a-z]+(?::\d+)?\}/gi, '')
      .replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/_{2,}/g, '_')
      .replace(/^[-_]+|[-_]+$/g, '');
    if (!rendered) {
      return applyNameTemplate(DEFAULT_NAME_TEMPLATE, options);
    }
    return rendered + '.' + extensionForFormat(options.format);
  }

  /* Make a list of names unique by appending -2, -3, ... before the extension. */
  function ensureUniqueNames(names) {
    var seen = {};
    return names.map(function (name) {
      if (!seen[name]) { seen[name] = 1; return name; }
      seen[name] += 1;
      var dot = name.lastIndexOf('.');
      var stem = dot > 0 ? name.slice(0, dot) : name;
      var ext = dot > 0 ? name.slice(dot) : '';
      var candidate = stem + '-' + seen[name] + ext;
      while (seen[candidate]) {
        seen[name] += 1;
        candidate = stem + '-' + seen[name] + ext;
      }
      seen[candidate] = 1;
      return candidate;
    });
  }

  /* Identity key used to skip the same file added twice. */
  function fileKey(file) {
    return [file.name, file.size, file.lastModified || 0].join('|');
  }

  /* Return a new array with the item at `from` moved to index `to`. */
  function moveItem(list, from, to) {
    var copy = list.slice();
    if (from < 0 || from >= copy.length) return copy;
    var target = Math.min(copy.length - 1, Math.max(0, to));
    var item = copy.splice(from, 1)[0];
    copy.splice(target, 0, item);
    return copy;
  }


  /*
   * Watermark geometry shared by the live preview and the final export,
   * so what the user sees is exactly what gets written into the photo.
   * options: { position: 'bottom-right'|'bottom-left'|'top-right'|'top-left'|'center',
   *            size: 0.5-2 multiplier (default 1), opacity: 0-1 (default 0.92) }
   */
  function watermarkLayout(width, height, options) {
    var opts = options || {};
    var sizeScale = Math.min(2, Math.max(0.5, Number(opts.size) || 1));
    var opacity = opts.opacity == null ? 0.92
      : Math.min(1, Math.max(0, Number(opts.opacity)));
    var fontSize = Math.max(12, Math.round(Math.min(width, height) * 0.032 * sizeScale));
    var padding = Math.max(10, Math.round(fontSize * 0.75));
    var position = opts.position || 'bottom-right';
    var layout = {
      fontSize: fontSize,
      padding: padding,
      opacity: opacity,
      maxWidth: Math.max(10, width - padding * 2),
      textAlign: 'right',
      textBaseline: 'bottom',
      x: width - padding,
      y: height - padding,
    };
    if (position === 'bottom-left') {
      layout.textAlign = 'left'; layout.x = padding;
    } else if (position === 'top-right') {
      layout.textBaseline = 'top'; layout.y = padding;
    } else if (position === 'top-left') {
      layout.textAlign = 'left'; layout.textBaseline = 'top';
      layout.x = padding; layout.y = padding;
    } else if (position === 'center') {
      layout.textAlign = 'center'; layout.textBaseline = 'middle';
      layout.x = Math.round(width / 2); layout.y = Math.round(height / 2);
    }
    return layout;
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
    DEFAULT_NAME_TEMPLATE: DEFAULT_NAME_TEMPLATE,
    sanitizeSegment: sanitizeSegment,
    applyNameTemplate: applyNameTemplate,
    ensureUniqueNames: ensureUniqueNames,
    fileKey: fileKey,
    moveItem: moveItem,
    watermarkLayout: watermarkLayout,
    extensionForFormat: extensionForFormat,
    buildFileName: buildFileName,
    fitDimensions: fitDimensions,
    buildManifestCsv: buildManifestCsv,
    formatBytes: formatBytes,
    crc32: crc32,
    createZipBytes: createZipBytes,
  };
});
