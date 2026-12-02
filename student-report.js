// One canvas supplies both the on-screen report and the PNG export.
(() => {
  'use strict';
  const copy = (zh, en, separator = ' · ') => window.IMIStudentLanguage?.pair(zh, en, separator) ?? (zh + separator + en);
  const translate = english => window.IMIStudentLanguage?.get(english) ?? english;

  const WIDTH = 1080;
  const CARD_HEIGHT = 254;
  const EMPTY_CARD_HEIGHT = 60;
  const CARD_GAP = 14;
  const MAX_CHART_EXTRA = 104;
  const REVIEW_LINE_HEIGHT = 35;
  const RECENT_ATTEMPTS = 3;
  const INK = '#39483a';
  const MUTED = '#595c46';
  const GREEN = '#326b58';
  const ORANGE = '#965523';
  const PAPER = '#fffcf5';
  const GOLD = '#b5a37b';
  const activityStyle = {
    pairing: ['#edf0de', '#b8c2ad', 'hive-matching-icon.svg'],
    typing: ['#e4eef0', '#b5c7cf', 'hive-keyboard-thumb.webp'],
    listening: ['#f7ead8', '#dac3ac', null]
  };
  const imageFiles = {
    background: 'original-background.jpg',
    library: 'hive-report-library.webp',
    logo: 'hive-notebook-logo.webp',
    pairing: activityStyle.pairing[2],
    typing: activityStyle.typing[2]
  };
  let assetsPromise;

  function loadAssets() {
    if (!assetsPromise) {
      assetsPromise = Promise.all(Object.entries(imageFiles).map(async ([key, file]) => {
        const image = new Image();
        image.src = 'assets/' + file;
        await image.decode();
        return [key, image];
      })).then(Object.fromEntries).catch(error => {
        assetsPromise = null;
        throw error;
      });
    }
    return assetsPromise;
  }

  function element(tag, className, text) {
    const target = document.createElement(tag);
    if (className) target.className = className;
    if (text) target.textContent = text;
    return target;
  }

  function control(chinese, english, className) {
    const button = element('button', 'hive-control ' + (className || ''));
    button.type = 'button';
    const label = element('span', 'hive-bilingual');
    const translation = element('span', '', translate(english));
    translation.lang = window.IMIStudentLanguage?.language || 'en';
    translation.hidden = !translation.textContent;
    label.append(element('span', '', chinese), translation);
    button.append(label);
    return button;
  }

  function formatTime(record) {
    if (!record.startedAt || !record.completedAt) return '—';
    const seconds = Math.floor((Date.parse(record.completedAt) - Date.parse(record.startedAt)) / 1000);
    if (!Number.isFinite(seconds) || seconds < 0) return '—';
    return (seconds >= 60 ? Math.floor(seconds / 60) + ' 分 ' : '') + (seconds % 60) + ' 秒';
  }

  function layoutText(ctx, value, font, maxWidth) {
    ctx.font = font;
    const lines = [];
    let line = '';
    for (const char of value) {
      if (line && ctx.measureText(line + char).width > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
    if (line) lines.push(line);
    return lines;
  }

  function reviewLines(ctx, words, font, labelFont) {
    const label = '需加強（' + words.length + '詞）：';
    ctx.font = labelFont;
    const start = 64;
    const listStart = start + Math.ceil(ctx.measureText(label).width) + 3;
    ctx.font = font;
    const lines = [{x: listStart, text: ''}];
    words.forEach((word, index) => {
      const token = word + (index < words.length - 1 ? '、' : '');
      let line = lines[lines.length - 1];
      if (line.text && ctx.measureText(line.text + token).width > 1014 - line.x) {
        line = {x: start, text: ''};
        lines.push(line);
      }
      if (ctx.measureText(token).width > 1014 - line.x) {
        const wrapped = layoutText(ctx, line.text + token, font, 1014 - line.x);
        line.text = wrapped.shift();
        lines.push(...wrapped.map(text => ({x: start, text})));
      } else {
        line.text += token;
      }
    });
    return {label, lines};
  }

  function availableReportHeight() {
    const viewport = window.visualViewport;
    const width = Math.min((viewport?.width ?? document.documentElement.clientWidth) - 12, 620);
    const height = (viewport?.height ?? window.innerHeight) - 76;
    return width > 0 ? Math.floor(height * WIDTH / width) : 0;
  }

  function render(input, images, hanFamily) {
    const canvas = element('canvas');
    const ctx = canvas.getContext('2d');
    const han = size => size + 'px ' + hanFamily + ', serif';
    const regular = size => size + 'px system-ui, sans-serif';
    const bold = size => '700 ' + regular(size);
    const titles = layoutText(ctx, input.title, han(37), 735);
    const identities = layoutText(ctx, input.identity, han(32), 735);
    const review = reviewLines(ctx, input.reviewWords, han(28), han(29));
    const cardY = 247 + 42 * (titles.length - 1) + 37 * identities.length + REVIEW_LINE_HEIGHT * (review.lines.length - 1);
    const cards = input.activities.map(activity => ({
      ...activity,
      attempts: input.records.filter(record => record.metadata.activityName === activity.label)
        .slice(0, RECENT_ATTEMPTS).reverse()
    }));
    const activeCount = cards.filter(card => card.attempts.length).length;
    const emptyCount = cards.length - activeCount;
    const baseHeight = cardY + activeCount * CARD_HEIGHT + emptyCount * EMPTY_CARD_HEIGHT + cards.length * CARD_GAP + 138;
    const chartExtra = activeCount ? Math.max(0, Math.min(MAX_CHART_EXTRA,
      Math.floor((availableReportHeight() - baseHeight) / activeCount))) : 0;
    const cardHeight = card => card.attempts.length ? CARD_HEIGHT + chartExtra : EMPTY_CARD_HEIGHT;
    const height = baseHeight + activeCount * chartExtra;
    const footerY = height - 138;
    canvas.width = WIDTH;
    canvas.height = height;

    function text(value, x, y, font, color = INK, align = 'left') {
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y);
    }

    function rect(x, y, width, panelHeight, radius, fill, edge) {
      ctx.beginPath();
      ctx.roundRect(x, y, width, panelHeight, radius);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (edge) {
        ctx.strokeStyle = edge;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    function line(x, y, x2, y2, color, weight = 2) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = color;
      ctx.lineWidth = weight;
      ctx.stroke();
    }

    function dot(x, y, filled, radius = 9) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = filled ? GREEN : PAPER;
      ctx.fill();
      ctx.strokeStyle = filled ? GREEN : ORANGE;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    function imageFit(image, x, y, width, panelHeight) {
      const ratio = Math.min(width / image.naturalWidth, panelHeight / image.naturalHeight);
      const w = image.naturalWidth * ratio, h = image.naturalHeight * ratio;
      ctx.drawImage(image, x + (width - w) / 2, y + (panelHeight - h) / 2, w, h);
    }

    const bg = images.background;
    const scale = Math.max(WIDTH / bg.naturalWidth, height / bg.naturalHeight);
    const bgWidth = bg.naturalWidth * scale, bgHeight = bg.naturalHeight * scale;
    ctx.drawImage(bg, (WIDTH - bgWidth) / 2, (height - bgHeight) / 2, bgWidth, bgHeight);
    rect(34, 34, WIDTH - 52, height - 52, 30, '#a9916457');
    rect(24, 23, WIDTH - 54, height - 52, 29, '#fffaf0cf', '#d6c5a4');
    ctx.save();
    ctx.clip();
    for (let x = 26; x < WIDTH - 30; x += 39) line(x, 23, x, height - 29, '#9a906b27', 1);
    for (let y = 23; y < height - 29; y += 39) line(24, y, WIDTH - 30, y, '#9a906b27', 1);
    ctx.restore();

    text('練習活動總紀錄', 56, 79, han(62));
    titles.forEach((title, i) => text(title, 58, 148 + 42 * i, han(37)));
    const identityY = 193 + 42 * (titles.length - 1);
    identities.forEach((identity, i) => text(identity, 58, identityY + 37 * i, han(32)));
    imageFit(images.library, 803, 58, 210, 140);
    const reviewY = 245 + 42 * (titles.length - 1) + 37 * (identities.length - 1);
    ctx.setLineDash([7, 6]);
    line(56, reviewY - 22, 1024, reviewY - 22, GOLD);
    ctx.setLineDash([]);
    text(review.label, 64, reviewY, han(29), '#524867');
    review.lines.forEach((row, i) => text(row.text, row.x, reviewY + REVIEW_LINE_HEIGHT * i, han(28)));

    function showActivity(card, y) {
      const [tint, edge] = activityStyle[card.key];
      const height = cardHeight(card);
      rect(60, y + 4, 968, height, 22, '#ddccab');
      rect(56, y, 968, height, 22, PAPER, edge);
      rect(63, y + 7, 954, 46, 16, tint);
      ctx.setLineDash([7, 6]);
      rect(64, y + 8, 952, height - 16, 16, null, edge);
      ctx.setLineDash([]);
      ctx.fillStyle = edge;
      ctx.beginPath();
      ctx.moveTo(49, y + 11);
      ctx.lineTo(139, y + 11);
      ctx.lineTo(129, y + 30);
      ctx.lineTo(139, y + 50);
      ctx.lineTo(49, y + 50);
      ctx.fill();
      if (images[card.key]) {
        imageFit(images[card.key], 63, y + 13, 53, 34);
      } else {
        ctx.fillStyle = '#694a32';
        ctx.beginPath();
        ctx.moveTo(67, y + 26);
        ctx.lineTo(79, y + 26);
        ctx.lineTo(92, y + 18);
        ctx.lineTo(92, y + 43);
        ctx.lineTo(79, y + 35);
        ctx.lineTo(67, y + 35);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(87, y + 30, 21, -.75, .75);
        ctx.strokeStyle = '#694a32';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      text(card.label, 154, y + 30, han(33));
      if (!card.attempts.length) {
        text('尚未練習 · 0 次', 998, y + 31, han(26), MUTED, 'right');
        return;
      }
      text('練習次數:' + card.count + '次', 998, y + 31, han(26), MUTED, 'right');
      line(77, y + 60, 1003, y + 60, '#d6cdb8');
      const xs = card.attempts.length === 1 ? [659] : card.attempts.length === 2 ? [460, 805] : [437, 664, 891];
      const top = y + 78, bottom = y + 150 + Math.round(chartExtra * .62);
      const attemptY = y + 173 + Math.round(chartExtra * .72);
      const progressY = y + 205 + Math.round(chartExtra * .85);
      const timeY = y + 233 + Math.round(chartExtra * .95);
      text('星星得分率', 78, y + 85, bold(28));
      for (const rate of [0, 50, 100]) {
        const axis = bottom - (bottom - top) * rate / 100;
        text(rate + '%', 313, axis, regular(26), MUTED, 'right');
        line(330, axis, 985, axis, '#d6cdb8');
      }
      text('完成狀態／詞彙', 78, progressY, regular(26), MUTED);
      text('練習時間', 78, timeY, regular(27), MUTED);

      const points = card.attempts.map((record, index) => {
        const rate = record.totalWords > 0 && Number.isFinite(record.stars)
          ? Math.round(100 * record.stars / record.totalWords) : null;
        return {
          record, rate, x: xs[index],
          y: rate === null ? null : bottom - (bottom - top) * Math.min(100, Math.max(0, rate)) / 100
        };
      });
      const completed = points.filter(point => !point.record.incomplete && point.y !== null);
      completed.slice(1).forEach((point, index) => line(completed[index].x, completed[index].y, point.x, point.y, GREEN, 3));
      for (const {record, rate, x, y: py} of points) {
        const complete = !record.incomplete;
        const color = complete ? GREEN : ORANGE;
        if (py !== null) {
          if (py + 10 < bottom) line(x, py + 10, x, bottom, '#dce4d9');
          dot(x, py, complete);
          const label = rate + '% · ' + record.stars + '/' + record.totalWords;
          const labelFont = bold(points.length < 3 ? 27 : 25);
          ctx.font = labelFont;
          const labelWidth = ctx.measureText(label).width;
          if (points.length < 3 && x + 18 + labelWidth <= 1000) {
            rect(x + 12, py - 15, Math.ceil(labelWidth) + 12, 30, 5, PAPER);
            text(label, x + 18, py, labelFont, color);
          } else {
            const labelX = Math.min(x, 1000 - labelWidth / 2);
            const labelY = py > top + 28 ? py - 22 : py + 22;
            rect(labelX - labelWidth / 2 - 4, labelY - 14, labelWidth + 8, 28, 5, PAPER);
            text(label, labelX, labelY, labelFont, color, 'center');
          }
        }
        text('第 ' + record.attempt + ' 次', x, attemptY, bold(24), MUTED, 'center');
        text((complete ? '已完成' : '未完成') + ' · ' + record.completedWords + '/' + record.totalWords, x, progressY, bold(27), color, 'center');
        text(formatTime(record), x, timeY, regular(27), INK, 'center');
      }
    }

    let activityY = cardY;
    for (const card of cards) {
      showActivity(card, activityY);
      activityY += cardHeight(card) + CARD_GAP;
    }
    dot(67, footerY + 13, true, 7);
    text('已完成', 86, footerY + 13, regular(21), MUTED);
    dot(201, footerY + 13, false, 7);
    text('未完成', 220, footerY + 13, regular(21), MUTED);
    if (cards.some(card => card.attempts.some(record => formatTime(record) === '—'))) {
      text('— 未記錄用時', 340, footerY + 13, regular(21), MUTED);
    }
    if (cards.some(card => card.count > RECENT_ATTEMPTS)) {
      text('各活動顯示最近 ' + RECENT_ATTEMPTS + ' 次', 1000, footerY + 13, regular(21), MUTED, 'right');
    }
    ctx.setLineDash([7, 6]);
    line(56, footerY + 43, 1024, footerY + 43, GOLD);
    ctx.setLineDash([]);
    imageFit(images.logo, 62, footerY + 57, 72, 42);
    text('@ Made by IMI Teacher Studio', 147, footerY + 78, bold(22), '#6b4d2b');

    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', [
      '練習活動總紀錄', input.title, input.identity, review.label + input.reviewWords.join('、'),
      ...cards.map(card => [card.label + '，練習次數:' + card.count + '次' + (card.count ? '' : '，尚未練習'),
        ...card.attempts.map(record => '第 ' + record.attempt + ' 次，' +
          (record.incomplete ? '未完成' : '已完成') + '，詞彙 ' + record.completedWords + '/' + record.totalWords +
          '，星星 ' + record.stars + '/' + record.totalWords + '，' + formatTime(record))].join('。'))
    ].join('。'));
    return canvas;
  }

  function download(file) {
    const url = URL.createObjectURL(file);
    const link = element('a');
    link.href = url;
    link.download = file.name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function open(input) {
    const hanFamily = input.script === 'simplified' ? 'IMIPDFSimplified' : 'IMIPDFTraditional';
    const [images] = await Promise.all([loadAssets(), document.fonts.load('36px ' + hanFamily)]);
    const canvas = render(input, images, hanFamily);
    const dialog = element('dialog', 'imi-report-dialog');
    dialog.setAttribute('aria-label', copy('練習活動總紀錄', 'Practice Report', ' · '));
    const preview = element('div', 'imi-report-preview');
    preview.style.setProperty('--imi-report-ratio', canvas.width / canvas.height);
    preview.append(canvas);
    const actions = element('div', 'imi-report-actions');
    const close = control('返回', 'Back', 'imi-report-back');
    close.onclick = () => dialog.close();
    const save = control('下載圖片', 'Download Image', 'imi-report-download');
    const share = control('分享圖片', 'Share Image', 'imi-report-share');
    const status = element('p');
    status.hidden = true;
    status.setAttribute('role', 'status');

    const filename = (input.title + '-' + input.studentName + '-練習活動總紀錄')
      .replace(/[\\/:*?"<>|]/g, '-').slice(0, 100) + '.png';
    // Encode before the click so Web Share is called with the tap's user activation.
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    const file = blob && new File([blob], filename, {type: 'image/png'});
    function showStatus(message) {
      status.textContent = message;
      status.hidden = false;
    }
    save.onclick = () => {
      status.hidden = true;
      if (file) download(file);
      else showStatus(copy('請直接截圖', 'Take a screenshot', ' · '));
    };
    function unavailableShare() {
      showStatus(mobileExportControls.matches
        ? copy('請直接截圖', 'Take a screenshot', ' · ') : copy('請先下載圖片', 'Download the image first', ' · '));
    }
    share.onclick = async () => {
      status.hidden = true;
      if (!file) {
        showStatus(copy('請直接截圖', 'Take a screenshot', ' · '));
        return;
      }
      const payload = {files: [file]};
      try {
        if (typeof navigator.share !== 'function' || !navigator.canShare?.(payload)) {
          unavailableShare();
          return;
        }
        share.disabled = true;
        await navigator.share(payload);
      } catch (error) {
        if (error.name !== 'AbortError') unavailableShare();
      } finally {
        share.disabled = false;
      }
    };
    actions.append(close, save, share, status);
    dialog.append(preview, actions);
    document.body.append(dialog);
    dialog.addEventListener('close', () => dialog.remove(), {once: true});
    dialog.showModal();
  }

  window.IMIPracticeReport = Object.freeze({open});
})();
