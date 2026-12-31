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
    'templateInput', 'progressWrap', 'progressBar', 'progressText',
    'watermarkPositionSelect', 'watermarkSizeInput', 'watermarkSizeOutput',
    'watermarkOpacityInput', 'watermarkOpacityOutput', 'watermarkPreview',
    'previewPrevButton', 'previewNextButton', 'previewLabel',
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
      watermarkPosition: els.watermarkPositionSelect.value,
      watermarkSize: Number(els.watermarkSizeInput.value) / 100,
      watermarkOpacity: Number(els.watermarkOpacityInput.value) / 100,
      contactSheet: els.contactSheetInput.checked,
      template: els.templateInput.value.trim() || U.DEFAULT_NAME_TEMPLATE,
    };
  }

  function exportedName(index, cfg) {
    return U.applyNameTemplate(cfg.template, {
      date: cfg.date,
      event: cfg.event,
      photographer: cfg.photographer,
      sequence: cfg.start + index,
      format: cfg.format,
    });
  }

  /* Exported names for the whole list, de-duplicated (template without {seq}). */
  function exportedNames(cfg) {
    return U.ensureUniqueNames(photos.map(function (photo, index) {
      return exportedName(index, cfg);
    }));
  }

  /* ---- remember settings (local only, never uploaded) ---- */
  var SETTINGS_KEY = 'campus-photo-kit-settings-v2';
  var PERSISTED = [
    ['eventInput', 'event'], ['photographerInput', 'photographer'],
    ['presetSelect', 'preset'], ['modeSelect', 'mode'],
    ['formatSelect', 'format'], ['qualityInput', 'quality'],
    ['watermarkInput', 'watermark'], ['templateInput', 'template'],
    ['watermarkPositionSelect', 'watermarkPosition'],
    ['watermarkSizeInput', 'watermarkSize'],
    ['watermarkOpacityInput', 'watermarkOpacity'],
  ];

  function saveSettings() {
    try {
      var data = { contactSheet: els.contactSheetInput.checked };
      PERSISTED.forEach(function (pair) { data[pair[1]] = els[pair[0]].value; });
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(data));
    } catch (error) { /* private mode etc. - settings just won't persist */ }
  }

  function restoreSettings() {
    try {
      var data = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || 'null');
      if (!data) return;
      PERSISTED.forEach(function (pair) {
        if (typeof data[pair[1]] === 'string' && data[pair[1]] !== '') {
          els[pair[0]].value = data[pair[1]];
        }
      });
      if (typeof data.contactSheet === 'boolean') {
        els.contactSheetInput.checked = data.contactSheet;
      }
    } catch (error) { /* ignore broken saved settings */ }
  }

  function setStatus(message, kind) {
    els.status.textContent = message || '';
    els.status.className = 'status' + (kind ? ' ' + kind : '');
  }

  function render() {
    const cfg = settings();
    els.qualityOutput.textContent = els.qualityInput.value + '%';
    var names = exportedNames(cfg);
    els.namePreview.textContent = names[0] || exportedName(0, cfg);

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
      exported.textContent = '→ ' + names[index];
      meta.append(original, detail, exported);

      item.draggable = true;
      item.title = '拖动可调整顺序';
      item.addEventListener('dragstart', function (event) {
        event.dataTransfer.setData('text/plain', String(index));
        event.dataTransfer.effectAllowed = 'move';
        item.classList.add('dragging-item');
      });
      item.addEventListener('dragend', function () {
        item.classList.remove('dragging-item');
      });
      item.addEventListener('dragover', function (event) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
      });
      item.addEventListener('drop', function (event) {
        event.preventDefault();
        var from = Number(event.dataTransfer.getData('text/plain'));
        if (Number.isInteger(from) && from !== index) {
          photos = U.moveItem(photos, from, index);
          render();
        }
      });

      const controls = document.createElement('div');
      controls.className = 'photo-controls';
      [['↑', index - 1, '上移'], ['↓', index + 1, '下移']].forEach(function (spec) {
        const move = document.createElement('button');
        move.type = 'button';
        move.className = 'move-button';
        move.textContent = spec[0];
        move.title = spec[2];
        move.setAttribute('aria-label', spec[2]);
        move.disabled = spec[1] < 0 || spec[1] >= photos.length;
        move.addEventListener('click', function () {
          photos = U.moveItem(photos, index, spec[1]);
          render();
        });
        controls.appendChild(move);
      });

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove-button';
      remove.textContent = '移除';
      remove.addEventListener('click', function () {
        URL.revokeObjectURL(photo.url);
        photos = photos.filter(function (entry) { return entry.id !== photo.id; });
        render();
      });

      controls.appendChild(remove);
      item.append(img, meta, controls);
      els.photoList.appendChild(item);
    });
    schedulePreview();
  }

  function addFiles(fileList) {
    const all = Array.from(fileList || []);
    const images = all.filter(function (file) {
      return file.type.indexOf('image/') === 0;
    });
    const skippedNonImage = all.length - images.length;
    const known = {};
    photos.forEach(function (photo) { known[U.fileKey(photo.file)] = true; });
    let added = 0;
    let skippedDuplicate = 0;
    images.forEach(function (file) {
      const key = U.fileKey(file);
      if (known[key]) { skippedDuplicate += 1; return; }
      known[key] = true;
      photos.push({ id: nextId++, file: file, url: URL.createObjectURL(file) });
      added += 1;
    });
    if (!added) {
      setStatus(skippedDuplicate
        ? '这些照片已经在列表里了，没有重复加入。'
        : '没有识别到图片文件，请选择 JPG、PNG 或 WebP。', 'error');
      return;
    }
    let message = '已加入 ' + added + ' 张照片。';
    if (skippedDuplicate) message += ' 跳过 ' + skippedDuplicate + ' 张重复文件。';
    if (skippedNonImage) message += ' 忽略 ' + skippedNonImage + ' 个非图片文件。';
    setStatus(message, 'success');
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

  /* One drawing path for both the live preview and the exported photo. */
  function drawWatermark(ctx, width, height, cfg) {
    if (!cfg.watermark) return;
    const layout = U.watermarkLayout(width, height, {
      position: cfg.watermarkPosition,
      size: cfg.watermarkSize,
      opacity: cfg.watermarkOpacity,
    });
    ctx.save();
    ctx.font = '600 ' + layout.fontSize + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = layout.textAlign;
    ctx.textBaseline = layout.textBaseline;
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = Math.max(4, layout.fontSize * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,' + layout.opacity + ')';
    ctx.fillText(cfg.watermark, layout.x, layout.y, layout.maxWidth);
    ctx.restore();
  }

  /* ---- live watermark preview ---- */
  let previewIndex = 0;
  let previewBitmap = null;
  let previewBitmapId = null;
  let previewTimer = null;

  async function renderPreview() {
    const cfg = settings();
    els.watermarkSizeOutput.textContent = els.watermarkSizeInput.value + '%';
    els.watermarkOpacityOutput.textContent = els.watermarkOpacityInput.value + '%';
    const canvas = els.watermarkPreview;
    const ctx = canvas.getContext('2d');
    previewIndex = Math.min(previewIndex, Math.max(0, photos.length - 1));
    els.previewPrevButton.disabled = previewIndex <= 0;
    els.previewNextButton.disabled = previewIndex >= photos.length - 1;

    if (!photos.length) {
      canvas.width = 720; canvas.height = 450;
      ctx.fillStyle = '#e8e3d8'; ctx.fillRect(0, 0, 720, 450);
      ctx.fillStyle = '#68736d';
      ctx.font = '28px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('选好照片后，这里实时预览水印效果', 360, 225);
      els.previewLabel.textContent = '选好照片后，这里实时显示加水印后的效果，和导出一致。';
      return;
    }

    const photo = photos[previewIndex];
    try {
      if (previewBitmapId !== photo.id) {
        if (previewBitmap && previewBitmap.close) previewBitmap.close();
        previewBitmap = await loadBitmap(photo.file);
        previewBitmapId = photo.id;
      }
    } catch (error) {
      els.previewLabel.textContent = '这张照片无法预览：' + photo.file.name;
      return;
    }
    const sourceWidth = previewBitmap.naturalWidth || previewBitmap.width;
    const sourceHeight = previewBitmap.naturalHeight || previewBitmap.height;
    // Same target-size math as export, scaled down to fit the preview box.
    const target = U.fitDimensions(sourceWidth, sourceHeight, cfg.preset, cfg.mode);
    const scale = Math.min(1, 720 / target.width, 540 / target.height);
    canvas.width = Math.max(1, Math.round(target.width * scale));
    canvas.height = Math.max(1, Math.round(target.height * scale));
    if (cfg.format === 'image/jpeg') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (target.crop) {
      ctx.drawImage(previewBitmap,
        target.crop.x, target.crop.y, target.crop.width, target.crop.height,
        0, 0, canvas.width, canvas.height);
    } else {
      ctx.drawImage(previewBitmap, 0, 0, canvas.width, canvas.height);
    }
    drawWatermark(ctx, canvas.width, canvas.height, cfg);
    els.previewLabel.textContent = '预览 ' + (previewIndex + 1) + ' / ' + photos.length +
      '：' + photo.file.name + '（导出尺寸 ' + target.width + '×' + target.height + '）';
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 60);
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
    drawWatermark(ctx, target.width, target.height, cfg);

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

  function setProgress(done, total, label) {
    els.progressWrap.hidden = false;
    els.progressBar.style.width = (total ? Math.round(done / total * 100) : 0) + '%';
    els.progressText.textContent = label || ('正在处理 ' + done + ' / ' + total);
  }

  async function exportZip() {
    const cfg = settings();
    const names = exportedNames(cfg);
    els.exportButton.disabled = true;
    setStatus('正在处理照片，请不要关闭页面…');
    setProgress(0, photos.length);
    try {
      const processed = [];
      const failed = [];
      for (let i = 0; i < photos.length; i += 1) {
        try {
          const result = await processPhoto(photos[i], cfg);
          processed.push({
            originalName: photos[i].file.name,
            exportedName: names[i],
            width: result.width,
            height: result.height,
            originalBytes: photos[i].file.size,
            exportedBytes: result.blob.size,
            blob: result.blob,
          });
        } catch (error) {
          console.error(photos[i].file.name, error);
          failed.push(photos[i].file.name);
        }
        setProgress(i + 1, photos.length);
      }
      if (!processed.length) {
        throw new Error('全部照片都处理失败（' + failed.join('、') + '），请确认文件没有损坏');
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
      let doneMessage = '导出完成：' + processed.length + ' 张照片，导出图片共 ' + U.formatBytes(exportedTotal) + '。';
      if (failed.length) {
        doneMessage += ' 有 ' + failed.length + ' 张处理失败已跳过：' + failed.join('、');
      }
      setStatus(doneMessage, failed.length ? 'error' : 'success');
    } catch (error) {
      console.error(error);
      setStatus('导出失败：' + error.message + '。可以减少照片数量后重试。', 'error');
    } finally {
      els.progressWrap.hidden = true;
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
  restoreSettings();
  [
    els.dateInput, els.eventInput, els.photographerInput, els.startInput,
    els.presetSelect, els.modeSelect, els.formatSelect, els.qualityInput,
    els.watermarkInput, els.templateInput, els.contactSheetInput,
    els.watermarkPositionSelect, els.watermarkSizeInput, els.watermarkOpacityInput,
  ].forEach(function (input) {
    input.addEventListener('input', function () { saveSettings(); render(); });
    input.addEventListener('change', function () { saveSettings(); render(); });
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
    previewIndex = 0; previewBitmapId = null;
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
  els.previewPrevButton.addEventListener('click', function () {
    previewIndex = Math.max(0, previewIndex - 1); renderPreview();
  });
  els.previewNextButton.addEventListener('click', function () {
    previewIndex = Math.min(photos.length - 1, previewIndex + 1); renderPreview();
  });

  render();
})();
