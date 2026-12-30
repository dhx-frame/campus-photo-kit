(function () {
  'use strict';

  const U = window.CampusPhotoKitUtils;
  const PRESETS = {
    original: null,
    archive: { width: 2560, height: 2560 },
    wechat: { width: 900, height: 383 },
    xiaohongshu: { width: 1080, height: 1440 },
    douyin: { width: 1080, height: 1920 },
    square: { width: 1080, height: 1080 },
  };

  const els = {};
  [
    'dateInput', 'eventInput', 'photographerInput', 'startInput', 'presetSelect',
    'modeSelect', 'formatSelect', 'qualityInput', 'qualityOutput', 'watermarkInput',
    'contactSheetInput', 'namePreview', 'demoButton', 'clearButton', 'dropZone',
    'fileInput', 'summary', 'sortNameButton', 'sortDateButton', 'photoList',
    'exportButton', 'status',
  ].forEach(function (id) { els[id] = document.getElementById(id); });

  let photos = [];
  let nextId = 1;

  function todayLocal() {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  }

  function settings() {
    return {
      date: els.dateInput.value || todayLocal(),
      event: els.eventInput.value,
      photographer: els.photographerInput.value,
      start: Math.max(1, Number(els.startInput.value) || 1),
      preset: PRESETS[els.presetSelect.value],
      mode: els.modeSelect.value,
      format: els.formatSelect.value,
      quality: Number(els.qualityInput.value) / 100,
      watermark: els.watermarkInput.value.trim(),
      contactSheet: els.contactSheetInput.checked,
    };
  }

  function exportedName(index, cfg) {
    return U.buildFileName({
      date: cfg.date,
      event: cfg.event,
      photographer: cfg.photographer,
      sequence: cfg.start + index,
      format: cfg.format,
    });
  }

  function setStatus(message, kind) {
    els.status.textContent = message || '';
    els.status.className = 'status' + (kind ? ' ' + kind : '');
  }

  function render() {
    const cfg = settings();
    els.qualityOutput.textContent = els.qualityInput.value + '%';
    els.namePreview.textContent = exportedName(0, cfg);

    const total = photos.reduce(function (sum, photo) { return sum + photo.file.size; }, 0);
    els.summary.textContent = photos.length
      ? photos.length + ' 张照片 · 原始大小 ' + U.formatBytes(total)
      : '还没有照片';

    const hasPhotos = photos.length > 0;
    els.clearButton.disabled = !hasPhotos;
    els.sortNameButton.disabled = !hasPhotos;
    els.sortDateButton.disabled = !hasPhotos;
    els.exportButton.disabled = !hasPhotos;

    els.photoList.innerHTML = '';
    photos.forEach(function (photo, index) {
      const item = document.createElement('li');
      item.className = 'photo-item';

      const img = document.createElement('img');
      img.src = photo.url;
      img.alt = '';

      const meta = document.createElement('div');
      meta.className = 'photo-meta';
      const original = document.createElement('strong');
      original.textContent = photo.file.name;
      original.title = photo.file.name;
      const detail = document.createElement('span');
      detail.textContent = U.formatBytes(photo.file.size);
      const exported = document.createElement('span');
      exported.className = 'exported';
      exported.textContent = '→ ' + exportedName(index, cfg);
      meta.append(original, detail, exported);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove-button';
      remove.textContent = '移除';
      remove.addEventListener('click', function () {
        URL.revokeObjectURL(photo.url);
        photos = photos.filter(function (entry) { return entry.id !== photo.id; });
        render();
      });

      item.append(img, meta, remove);
      els.photoList.appendChild(item);
    });
  }

  function addFiles(fileList) {
    const incoming = Array.from(fileList || []).filter(function (file) {
      return file.type.indexOf('image/') === 0;
    });
    if (!incoming.length) {
      setStatus('没有识别到图片文件，请选择 JPG、PNG 或 WebP。', 'error');
      return;
    }
    incoming.forEach(function (file) {
      photos.push({ id: nextId++, file: file, url: URL.createObjectURL(file) });
    });
    setStatus('已加入 ' + incoming.length + ' 张照片。', 'success');
    render();
  }

  async function loadBitmap(file) {
    if ('createImageBitmap' in window) {
      try {
        return await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch (error) {
        // Fall through to the HTMLImageElement path for older browsers.
      }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function canvasToBlob(canvas, format, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('浏览器无法生成 ' + format + ' 图片'));
      }, format, quality);
    });
  }

  function drawWatermark(ctx, width, height, text) {
    if (!text) return;
    const fontSize = Math.max(16, Math.round(Math.min(width, height) * 0.032));
    const padding = Math.max(14, Math.round(fontSize * 0.75));
    ctx.save();
    ctx.font = '600 ' + fontSize + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = Math.max(4, fontSize * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(text, width - padding, height - padding, width - padding * 2);
    ctx.restore();
  }

  async function processPhoto(photo, cfg) {
    const bitmap = await loadBitmap(photo.file);
    const sourceWidth = bitmap.naturalWidth || bitmap.width;
    const sourceHeight = bitmap.naturalHeight || bitmap.height;
    const target = U.fitDimensions(sourceWidth, sourceHeight, cfg.preset, cfg.mode);

    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (cfg.format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (target.crop) {
      ctx.drawImage(
        bitmap,
        target.crop.x, target.crop.y, target.crop.width, target.crop.height,
        0, 0, target.width, target.height
      );
    } else {
      ctx.drawImage(bitmap, 0, 0, target.width, target.height);
    }
    if (bitmap.close) bitmap.close();
    drawWatermark(ctx, target.width, target.height, cfg.watermark);

    const blob = await canvasToBlob(canvas, cfg.format, cfg.quality);
    return { blob: blob, width: target.width, height: target.height };
  }

  async function makeContactSheet(processed) {
    const columns = processed.length <= 4 ? 2 : processed.length <= 12 ? 3 : 4;
    const cellWidth = 420;
    const imageHeight = 280;
    const labelHeight = 42;
    const rows = Math.ceil(processed.length / columns);
    const canvas = document.createElement('canvas');
    canvas.width = columns * cellWidth;
    canvas.height = rows * (imageHeight + labelHeight);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f4f1ea';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '24px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#1d2521';

    for (let i = 0; i < processed.length; i += 1) {
      const entry = processed[i];
      const bitmap = await loadBitmap(entry.blob);
      const x = (i % columns) * cellWidth;
      const y = Math.floor(i / columns) * (imageHeight + labelHeight);
      const scale = Math.max(cellWidth / entry.width, imageHeight / entry.height);
      const drawWidth = entry.width * scale;
      const drawHeight = entry.height * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, cellWidth, imageHeight);
      ctx.clip();
      ctx.drawImage(bitmap, x + (cellWidth - drawWidth) / 2, y + (imageHeight - drawHeight) / 2, drawWidth, drawHeight);
      ctx.restore();
      if (bitmap.close) bitmap.close();
      ctx.fillText(entry.exportedName, x + 14, y + imageHeight + 29, cellWidth - 28);
    }
    return canvasToBlob(canvas, 'image/jpeg', 0.88);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  async function exportZip() {
    const cfg = settings();
    els.exportButton.disabled = true;
    setStatus('正在处理照片，请不要关闭页面…');
    try {
      const processed = [];
      for (let i = 0; i < photos.length; i += 1) {
        const result = await processPhoto(photos[i], cfg);
        processed.push({
          originalName: photos[i].file.name,
          exportedName: exportedName(i, cfg),
          width: result.width,
          height: result.height,
          originalBytes: photos[i].file.size,
          exportedBytes: result.blob.size,
          blob: result.blob,
        });
        setStatus('正在处理 ' + (i + 1) + ' / ' + photos.length + '…');
      }

      const files = [];
      for (const entry of processed) {
        files.push({ name: entry.exportedName, data: new Uint8Array(await entry.blob.arrayBuffer()) });
      }
      if (cfg.contactSheet) {
        const sheet = await makeContactSheet(processed);
        files.push({ name: 'contact-sheet.jpg', data: new Uint8Array(await sheet.arrayBuffer()) });
      }
      files.push({
        name: 'manifest.csv',
        data: new TextEncoder().encode(U.buildManifestCsv(processed)),
      });

      const zipBytes = U.createZipBytes(files);
      const zipName = U.sanitizeSegment(cfg.date, 'archive') + '-' +
        U.sanitizeSegment(cfg.event, 'campus-photos') + '.zip';
      downloadBlob(new Blob([zipBytes], { type: 'application/zip' }), zipName);

      const exportedTotal = processed.reduce(function (sum, entry) { return sum + entry.exportedBytes; }, 0);
      setStatus('导出完成：' + processed.length + ' 张照片，导出图片共 ' + U.formatBytes(exportedTotal) + '。', 'success');
    } catch (error) {
      console.error(error);
      setStatus('导出失败：' + error.message + '。可以减少照片数量后重试。', 'error');
    } finally {
      els.exportButton.disabled = photos.length === 0;
    }
  }

  async function addDemoPhotos() {
    const scenes = [
      ['demo-campus-morning.jpg', '#f2c879', '#5d8a72', '校园清晨'],
      ['demo-stage-light.jpg', '#26324f', '#c65d7b', '舞台灯光'],
      ['demo-library.jpg', '#d9c7a9', '#176b5b', '图书馆'],
    ];
    const files = [];
    for (const scene of scenes) {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createLinearGradient(0, 0, 1200, 800);
      gradient.addColorStop(0, scene[1]);
      gradient.addColorStop(1, scene[2]);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 1200, 800);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(930, 190, 130, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.font = '700 84px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(scene[3], 80, 680);
      const blob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
      files.push(new File([blob], scene[0], { type: 'image/jpeg', lastModified: Date.now() }));
    }
    addFiles(files);
  }

  els.dateInput.value = todayLocal();
  [
    els.dateInput, els.eventInput, els.photographerInput, els.startInput,
    els.presetSelect, els.modeSelect, els.formatSelect, els.qualityInput,
  ].forEach(function (input) {
    input.addEventListener('input', render);
    input.addEventListener('change', render);
  });

  els.dropZone.addEventListener('click', function () { els.fileInput.click(); });
  els.dropZone.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      els.fileInput.click();
    }
  });
  els.fileInput.addEventListener('change', function () {
    addFiles(els.fileInput.files);
    els.fileInput.value = '';
  });
  ['dragenter', 'dragover'].forEach(function (name) {
    els.dropZone.addEventListener(name, function (event) {
      event.preventDefault();
      els.dropZone.classList.add('dragging');
    });
  });
  ['dragleave', 'drop'].forEach(function (name) {
    els.dropZone.addEventListener(name, function (event) {
      event.preventDefault();
      els.dropZone.classList.remove('dragging');
    });
  });
  els.dropZone.addEventListener('drop', function (event) {
    addFiles(event.dataTransfer.files);
  });

  els.demoButton.addEventListener('click', addDemoPhotos);
  els.clearButton.addEventListener('click', function () {
    photos.forEach(function (photo) { URL.revokeObjectURL(photo.url); });
    photos = [];
    setStatus('');
    render();
  });
  els.sortNameButton.addEventListener('click', function () {
    photos.sort(function (a, b) { return a.file.name.localeCompare(b.file.name, 'zh-CN', { numeric: true }); });
    render();
  });
  els.sortDateButton.addEventListener('click', function () {
    photos.sort(function (a, b) { return a.file.lastModified - b.file.lastModified; });
    render();
  });
  els.exportButton.addEventListener('click', exportZip);

  render();
})();
