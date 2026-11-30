// Client-side PDF export. All layout/rendering is local; no external PDF service or library.
const StudentPDF = (() => {
  const W = 1600, H = 2263, M = 100, BOTTOM = H - 130;
  const COLORS = { ink: '#26332F', text: '#374151', cream: '#FFF1B8', blue: '#E0F1FA', pale: '#F2F9FD', line: '#D7E1E7', peach: '#F3C18E' };
  const FAMILY = '"PingFang TC","Microsoft JhengHei","Noto Sans TC",sans-serif';
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));
  function font(ctx, size, bold = false) { ctx.font = `${bold ? '600' : '400'} ${size}px ${FAMILY}`; }
  function wrap(ctx, value, width, size, bold = false) {
    font(ctx, size, bold);
    const lines = [];
    String(value == null ? '' : value).split('\n').forEach(paragraph => {
      let line = '';
      const tokens = paragraph.split(/(\s+)/).filter(Boolean);
      tokens.forEach(token => {
        if (ctx.measureText(line + token).width <= width) { line += token; return; }
        if (line.trim()) { lines.push(line.trimEnd()); line = ''; }
        if (ctx.measureText(token).width <= width) { line = token.trimStart(); return; }
        for (const char of Array.from(token)) {
          if (line && ctx.measureText(line + char).width > width) { lines.push(line); line = ''; }
          line += char;
        }
      });
      lines.push(line.trimEnd());
    });
    return lines.length ? lines : [''];
  }
  function text(ctx, value, x, y, size, bold = false, color = COLORS.ink, align = 'left') {
    font(ctx, size, bold); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'top'; ctx.fillText(String(value), x, y);
  }
  function lines(ctx, values, x, y, size, lineHeight, color = COLORS.text) {
    values.forEach((value, i) => text(ctx, value, x, y + i * lineHeight, size, false, color));
  }
  function roundRect(ctx, x, y, width, height, radius, color) {
    ctx.beginPath(); ctx.moveTo(x + radius, y); ctx.arcTo(x + width, y, x + width, y + height, radius); ctx.arcTo(x + width, y + height, x, y + height, radius); ctx.arcTo(x, y + height, x, y, radius); ctx.arcTo(x, y, x + width, y, radius); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  }
  function history(record) {
    const selected = [];
    const events = record.events || [];
    const start = events.find(event => event.type === 'started');
    if (start) selected.push({ at: start.at, label: 'Start 開始練習' });
    const milestones = [...new Set([.25, .5, .75].map(ratio => Math.ceil(record.totalWords * ratio)))];
    for (const count of milestones) {
      if (count >= record.totalWords) continue;
      const event = events.find(event => event.type === 'word_completed' && event.completedWords >= count);
      if (event) {
        selected.push({ at: event.at, label: `Done 完成 ${event.completedWords} / ${record.totalWords}` });
      }
    }
    const outcome = record.incomplete ? '本輪結束' : `Done 完成 ${record.completedWords}`;
    selected.push({ at: record.completedAt, label: `${outcome} · Stars 星星 ${record.stars}` });
    return selected;
  }
  function makeColumns(record) {
    const hasPy = record.vocabulary.some(word => (word.tiles || []).some(tile => String(tile.py || '').trim()));
    const hasForeign = record.vocabulary.some(word => String(word.translation || '').trim());
    const hasZy = record.vocabulary.some(word => (word.tiles || []).some(tile => annotation(tile).symbols.length));
    let wordWidth = W - 2 * M - 65 - (hasPy ? 340 : 0) - (hasForeign ? 405 : 0);
    const columns = [{ key: 'number', label: '序號', width: 65 }, { key: 'word', label: hasZy ? '詞彙（右側直式注音）' : '詞彙', width: wordWidth }];
    if (hasPy) columns.push({ key: 'py', label: '漢語拼音', width: 340 });
    if (hasForeign) columns.push({ key: 'foreign', label: record.metadata.language || '輔助外語', width: 405 });
    let x = M; columns.forEach(column => { column.x = x; x += column.width; });
    return columns;
  }
  function annotation(tile) {
    const raw = Array.isArray(tile.zy) ? tile.zy.join('') : String(tile.zy || '');
    let tone = String(tile.tone || '') || (raw.match(/[ˊˇˋ˙]/) || [''])[0];
    tone = ({ '1': '', '2': 'ˊ', '3': 'ˇ', '4': 'ˋ', '5': '˙' })[tone] ?? tone;
    return { symbols: Array.from(raw.replace(/[ˊˇˋ˙]/g, '')), tone };
  }
  function wordLines(ctx, word, width) {
    const tiles = word.tiles && word.tiles.length ? word.tiles : Array.from(word.text || '').map(zh => ({ zh }));
    const output = []; let row = [], rowWidth = 0;
    for (const tile of tiles) {
      const zy = annotation(tile); font(ctx, 46);
      const hanziWidth = ctx.measureText(tile.zh || '').width;
      const unitWidth = hanziWidth + (zy.symbols.length ? 18 + 24 + 22 + 16 : 16);
      if (row.length && rowWidth + unitWidth > width) { output.push(row); row = []; rowWidth = 0; }
      row.push({ text: tile.zh || '', zy, width: unitWidth, hanziWidth }); rowWidth += unitWidth;
    }
    if (row.length) output.push(row);
    return output.length ? output : [[]];
  }
  function firstHeader(ctx, record) {
    const title = wrap(ctx, record.metadata.materialName, W - 2 * M, 38, true);
    const name = wrap(ctx, '學生姓名：' + record.studentName, 675, 30);
    const classroom = record.metadata.className || !usesTypingResults(record.metadata.activityName)
      ? wrap(ctx, '班級：' + (record.metadata.className || '-'), 675, 30)
      : [];
    const teacher = wrap(ctx, '教師：' + record.metadata.teacherName, 675, 28);
    const typingLines = LearningRecord.typingResultLines(record);
    const statistics = typingLines.length ? typingLines : [`完成詞彙：${record.completedWords} / ${record.totalWords}`];
    const count = statistics.flatMap(value => wrap(ctx, value, 675, 28));
    const completion = wrap(ctx, (record.incomplete ? '本輪結束時間：' : '完成時間：') + LearningRecord.formatTime(record.completedAt, record.timeZone, true), W - 2 * M, 28);
    let y = 185;
    const titleY = y; y += title.length * 49 + 24;
    const activityY = y; y += 46;
    const nameY = y; y += Math.max(name.length, classroom.length) * 41 + 14;
    const teacherY = y; y += Math.max(teacher.length, count.length) * 39 + 14;
    const completionY = y; y += completion.length * 39 + 26;
    const sceneY = y, sceneHeight = record.listeningScene ? 334 : 0;
    y += sceneHeight;
    const timeline = history(record), historyY = y, historyHeight = 75 + timeline.length * 40;
    y += historyHeight + 28;
    if (y + 52 > BOTTOM - 160) {
      // Very long names / course labels switch to one full-width metadata column.
      const stack = [
        ...wrap(ctx, '學生姓名：' + record.studentName, W - 2 * M, 28),
        ...wrap(ctx, '班級：' + (record.metadata.className || '-'), W - 2 * M, 28),
        ...wrap(ctx, '教師：' + record.metadata.teacherName, W - 2 * M, 28),
        ...statistics.flatMap(value => wrap(ctx, value, W - 2 * M, 28))
      ];
      const stackedNameY = activityY + 46;
      const stackedCompletionY = stackedNameY + stack.length * 39 + 16;
      const stackedSceneY = stackedCompletionY + completion.length * 39 + 26;
      const stackedHistoryY = stackedSceneY + sceneHeight;
      return { title, titleY, activityY, stack, nameY: stackedNameY, completion, completionY: stackedCompletionY,
        timeline, sceneY: stackedSceneY, historyY: stackedHistoryY, historyHeight, tableY: stackedHistoryY + historyHeight + 80 };
    }
    return { title, name, classroom, teacher, count, completion, titleY, activityY, nameY, teacherY, completionY, timeline, sceneY, historyY, historyHeight, tableY: y + 52 };
  }
  function layout(record, ctx) {
    const columns = makeColumns(record), wordColumn = columns.find(column => column.key === 'word');
    const pyColumn = columns.find(column => column.key === 'py'), foreignColumn = columns.find(column => column.key === 'foreign');
    const header = firstHeader(ctx, record);
    const pages = [];
    function page(first) {
      const item = { first, tableY: first ? header.tableY : 230, rows: [] };
      pages.push(item); return item;
    }
    let currentPage = page(true), y = currentPage.tableY + 68;
    if (y > BOTTOM - 150) { currentPage = page(false); y = currentPage.tableY + 68; }
    const freshCapacity = BOTTOM - 230 - 68;
    record.vocabulary.forEach((word, index) => {
      const data = {
        term: wordLines(ctx, word, wordColumn.width - 40),
        py: pyColumn ? wrap(ctx, (word.tiles || []).map(tile => String(tile.py || '').trim()).filter(Boolean).join(' '), pyColumn.width - 40, 30) : [],
        foreign: foreignColumn ? wrap(ctx, word.translation || '', foreignColumn.width - 40, 30) : []
      };
      const offsets = { term: 0, py: 0, foreign: 0 }; let continuation = false;
      function remainingHeight() { return Math.max((data.term.length - offsets.term) * 104, (data.py.length - offsets.py) * 43, (data.foreign.length - offsets.foreign) * 43, 74) + 26; }
      while (offsets.term < data.term.length || offsets.py < data.py.length || offsets.foreign < data.foreign.length) {
        const fullHeight = remainingHeight(), available = BOTTOM - y;
        if (available < 110 || (fullHeight > available && fullHeight <= freshCapacity)) { currentPage = page(false); y = currentPage.tableY + 68; continue; }
        const allowed = BOTTOM - y;
        const counts = {
          term: Math.min(data.term.length - offsets.term, Math.max(0, Math.floor((allowed - 26) / 104))),
          py: Math.min(data.py.length - offsets.py, Math.max(0, Math.floor((allowed - 26) / 43))),
          foreign: Math.min(data.foreign.length - offsets.foreign, Math.max(0, Math.floor((allowed - 26) / 43)))
        };
        if (!counts.term && !counts.py && !counts.foreign) { currentPage = page(false); y = currentPage.tableY + 68; continue; }
        const height = Math.max(counts.term * 104, counts.py * 43, counts.foreign * 43, 74) + 26;
        currentPage.rows.push({ index, continuation, y, height,
          term: data.term.slice(offsets.term, offsets.term + counts.term),
          py: data.py.slice(offsets.py, offsets.py + counts.py),
          foreign: data.foreign.slice(offsets.foreign, offsets.foreign + counts.foreign) });
        offsets.term += counts.term; offsets.py += counts.py; offsets.foreign += counts.foreign;
        y += height; continuation = true;
        if (offsets.term < data.term.length || offsets.py < data.py.length || offsets.foreign < data.foreign.length) { currentPage = page(false); y = currentPage.tableY + 68; }
      }
    });
    return { pages, columns, header };
  }
  function drawWord(ctx, units, x, centerY) {
    let cursor = x;
    for (const unit of units) {
      font(ctx, 46); ctx.fillStyle = COLORS.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(unit.text, cursor, centerY);
      const symbols = unit.zy.symbols;
      if (symbols.length) {
        const zx = cursor + unit.hanziWidth + 18 + 12;
        const top = centerY - (symbols.length - 1) * 26 / 2;
        font(ctx, 24); ctx.textAlign = 'center';
        symbols.forEach((symbol, i) => ctx.fillText(symbol, zx, top + i * 26));
        ctx.strokeStyle = COLORS.ink; ctx.fillStyle = COLORS.ink; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (unit.zy.tone === '˙') { ctx.beginPath(); ctx.arc(zx, top - 20, 2.7, 0, Math.PI * 2); ctx.fill(); }
        else if (unit.zy.tone) {
          const tx = zx + 23; ctx.beginPath();
          if (unit.zy.tone === 'ˊ') { ctx.moveTo(tx - 5, centerY + 6); ctx.lineTo(tx + 5, centerY - 6); }
          else if (unit.zy.tone === 'ˋ') { ctx.moveTo(tx - 5, centerY - 6); ctx.lineTo(tx + 5, centerY + 6); }
          else if (unit.zy.tone === 'ˇ') { ctx.moveTo(tx - 6, centerY - 4); ctx.lineTo(tx, centerY + 5); ctx.lineTo(tx + 6, centerY - 4); }
          else { font(ctx, 24); ctx.fillText(unit.zy.tone, tx, centerY); }
          ctx.stroke();
        }
      }
      cursor += unit.width;
    }
  }
  function drawPage(ctx, plan, page, record, number, artwork) {
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    text(ctx, page.first ? 'My record 學習紀錄' : 'My record 學習紀錄（續）', M, 70, page.first ? 52 : 40, true);
    text(ctx, 'IMI MANDARIN', W - M, 90, 24, false, COLORS.text, 'right');
    ctx.strokeStyle = COLORS.peach; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(M, 148); ctx.lineTo(W - M, 148); ctx.stroke();
    if (page.first) {
      const h = plan.header;
      h.title.forEach((value, i) => text(ctx, value, M, h.titleY + i * 49, 38, true));
      text(ctx, '活動：' + studentActivityLabel(record), M, h.activityY, 28, true);
      if (h.stack) lines(ctx, h.stack, M, h.nameY, 28, 39);
      else {
        lines(ctx, h.name, M, h.nameY, 30, 41); lines(ctx, h.classroom, M + 725, h.nameY, 30, 41);
        lines(ctx, h.teacher, M, h.teacherY, 28, 39); lines(ctx, h.count, M + 725, h.teacherY, 28, 39);
      }
      lines(ctx, h.completion, M, h.completionY, 28, 39);
      if (artwork) drawResultScene(ctx, artwork, M, h.sceneY, W - 2 * M, 310);
      roundRect(ctx, M, h.historyY, W - 2 * M, h.historyHeight, 23, COLORS.cream);
      text(ctx, 'My record 學習紀錄', M + 28, h.historyY + 20, 30, true);
      h.timeline.forEach((event, i) => {
        const y = h.historyY + 65 + i * 40;
        text(ctx, LearningRecord.formatTime(event.at, record.timeZone), M + 28, y, 25, false, COLORS.text);
        ctx.fillStyle = '#D89B61'; ctx.beginPath(); ctx.arc(M + 180, y + 15, 4, 0, Math.PI * 2); ctx.fill();
        text(ctx, event.label, M + 204, y, 27);
      });
      text(ctx, record.incomplete ? '本輪練習詞彙' : '本次完成詞彙', M, h.tableY - 44, 31, true);
    } else {
      const material = wrap(ctx, record.metadata.materialName, W - 2 * M, 28)[0];
      text(ctx, material, M, 174, 28, false, COLORS.text);
    }
    ctx.fillStyle = COLORS.blue; ctx.fillRect(M, page.tableY, W - 2 * M, 68);
    plan.columns.forEach(column => {
      // Headers can wrap while retaining the row's fixed height.
      const size = column.key === 'number' ? 20 : 25;
      const label = wrap(ctx, column.label, column.width - 24, size, true);
      label.slice(0, 2).forEach((line, i) => text(ctx, line, column.x + column.width / 2, page.tableY + (label.length > 1 ? 7 : (68 - size) / 2) + i * 28, size, true, COLORS.ink, 'center'));
    });
    page.rows.forEach(row => {
      ctx.fillStyle = row.index % 2 ? '#FFFFFF' : COLORS.pale; ctx.fillRect(M, row.y, W - 2 * M, row.height);
      text(ctx, String(row.index + 1) + (row.continuation ? '續' : ''), M + 32.5, row.y + 34, row.continuation ? 19 : 24, false, COLORS.text, 'center');
      const wc = plan.columns.find(column => column.key === 'word');
      row.term.forEach((units, i) => drawWord(ctx, units, wc.x + 20, row.y + 13 + 52 + i * 104));
      const py = plan.columns.find(column => column.key === 'py'), foreign = plan.columns.find(column => column.key === 'foreign');
      if (py) lines(ctx, row.py, py.x + 20, row.y + 25, 30, 43);
      if (foreign) lines(ctx, row.foreign, foreign.x + 20, row.y + 25, 30, 43);
    });
    const end = page.rows.length ? page.rows[page.rows.length - 1].y + page.rows[page.rows.length - 1].height : page.tableY + 68;
    ctx.strokeStyle = COLORS.line; ctx.lineWidth = 2;
    for (const column of plan.columns) { ctx.beginPath(); ctx.moveTo(column.x, page.tableY); ctx.lineTo(column.x, end); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(W - M, page.tableY); ctx.lineTo(W - M, end); ctx.stroke();
    for (const y of [page.tableY, page.tableY + 68, ...page.rows.map(row => row.y + row.height)]) { ctx.beginPath(); ctx.moveTo(M, y); ctx.lineTo(W - M, y); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(M, H - 100); ctx.lineTo(W - M, H - 100); ctx.stroke();
    text(ctx, 'Made by IMI Teacher Evelyn', M, H - 74, 25, false, COLORS.text);
    text(ctx, `${number} / ${plan.pages.length}`, W - M, H - 74, 25, false, COLORS.text, 'right');
  }
  function pdfString(value) {
    const string = String(value); let hex = 'FEFF';
    for (let i = 0; i < string.length; i++) hex += string.charCodeAt(i).toString(16).padStart(4, '0');
    return '<' + hex + '>';
  }
  function assemblePDF(images, record) {
    const encoder = new TextEncoder();
    const bytes = value => encoder.encode(value);
    const objects = [];
    objects[1] = [bytes('<< /Type /Catalog /Pages 2 0 R >>')];
    const kids = images.map((_, index) => `${3 + index * 3} 0 R`).join(' ');
    objects[2] = [bytes(`<< /Type /Pages /Count ${images.length} /Kids [${kids}] >>`)];
    images.forEach((image, index) => {
      const pageId = 3 + index * 3, imageId = pageId + 1, contentId = pageId + 2;
      objects[pageId] = [bytes(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`)];
      objects[imageId] = [bytes(`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`), image, bytes('\nendstream')];
      const content = bytes('q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n');
      objects[contentId] = [bytes(`<< /Length ${content.length} >>\nstream\n`), content, bytes('endstream')];
    });
    const infoId = 3 + images.length * 3;
    objects[infoId] = [bytes(`<< /Title ${pdfString(record.metadata.materialName + ' - ' + record.studentName)} /Author (IMI Teacher Evelyn) /Creator (IMI Vocabulary Hub) >>`)];
    const parts = [], offsets = [0]; let length = 0;
    function append(part) { parts.push(part); length += part.length; }
    append(bytes('%PDF-1.4\n%IMI\n'));
    for (let id = 1; id < objects.length; id++) {
      offsets[id] = length; append(bytes(`${id} 0 obj\n`)); objects[id].forEach(append); append(bytes('\nendobj\n'));
    }
    const xref = length;
    append(bytes(`xref\n0 ${objects.length}\n0000000000 65535 f \n`));
    for (let id = 1; id < objects.length; id++) append(bytes(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`));
    append(bytes(`trailer\n<< /Size ${objects.length} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
    return new Blob(parts, { type: 'application/pdf' });
  }
  async function create(record, progress, signal) {
    if (!record || !record.nameConfirmedAt || !record.studentName || !record.completedAt) throw new Error('Name required');
    if (signal?.aborted) throw new DOMException('Canceled', 'AbortError');
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas unavailable');
    const artwork = record.listeningScene ? await loadResultScene(record.listeningScene) : null;
    const plan = layout(record, ctx), images = [];
    for (let i = 0; i < plan.pages.length; i++) {
      if (signal?.aborted) { canvas.width = canvas.height = 1; throw new DOMException('Canceled', 'AbortError'); }
      drawPage(ctx, plan, plan.pages[i], record, i + 1, artwork);
      const image = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image unavailable')), 'image/jpeg', .96));
      images.push(new Uint8Array(await image.arrayBuffer()));
      if (progress) progress(i + 1, plan.pages.length);
      await tick();
    }
    canvas.width = 1; canvas.height = 1;
    return { blob: assemblePDF(images, record), filename: studentResultFilename(record), pages: plan.pages.length };
  }
  return Object.freeze({ create, filename: studentResultFilename });
})();
window.IMIStudentPDF = StudentPDF;
