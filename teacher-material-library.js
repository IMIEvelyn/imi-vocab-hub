/* Teacher-side material management preview. Student publishing will be wired separately. */
(() => {
  'use strict';

  const storageKey = 'imi-teacher-material-library-v1';
  const initialBooks = ['時代華語', '來學華語', '自編教材', '視聽華語', '當代中文'];
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const legacyTones = ['lavender', 'green', 'peach', 'blue'];
  const palettes = Object.freeze({
    lavender: '淡紫', green: '鼠尾草綠', peach: '蜜桃', blue: '霧藍綠',
    rose: '玫瑰粉', honey: '蜂蜜黃', indigo: '靛藍'
  });
  const greetings = [
    '老師，辛苦了。夜深了，早點休息。',
    '老師，早安！祝今天上課順利。',
    '老師，午安！今天也辛苦了。',
    '老師，晚安！備課辛苦了。'
  ];

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, onClick, className = 'tu-button') {
    const node = element('button', text, className);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  }

  function dayKey(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map(part => String(part).padStart(2, '0')).join('-');
  }

  function greetingAt(date) {
    const hour = date.getHours();
    const index = hour < 5 ? 0 : hour < 11 ? 1 : hour < 17 ? 2 : 3;
    return {
      date: `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`,
      weekday: `星期${weekdays[date.getDay()]}`,
      message: greetings[index]
    };
  }

  function loadLibrary() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey));
      if (Array.isArray(stored?.books) && Array.isArray(stored?.materials)) {
        let migrated = false;
        stored.books.forEach((book, index) => {
          if (Object.hasOwn(palettes, book.tone)) return;
          book.tone = legacyTones[index % legacyTones.length];
          migrated = true;
        });
        if (migrated) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(stored));
          } catch {
            // Preserve the mapped palette in memory when storage is unavailable.
          }
        }
        return stored;
      }
    } catch {
      // An unavailable local store still allows a page-session preview.
    }
    return {
      books: initialBooks.map((name, index) => ({id: String(index + 1), name, tone: legacyTones[index % legacyTones.length]})),
      materials: []
    };
  }

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    path.setAttribute('d', name === 'book-open'
      ? 'M12 6c-4-3-7-3-10-2v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-3-1-6-1-10 2v15'
      : 'M3 9h18M7 3v4m10-4v4M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z');
    svg.append(path);
    return svg;
  }

  function languageBadge(variant) {
    const code = typeof variant?.code === 'string' ? variant.code.toUpperCase() : '';
    const badge = element('span', code || (variant ? '—' : 'ZH'), 'tml-language-badge');
    badge.setAttribute('aria-hidden', 'true');
    return badge;
  }

  function studentUrl(value) {
    try {
      const url = new URL(value);
      const pagePath = path => path.replace(/index\.html$/, '');
      if (url.origin === location.origin && pagePath(url.pathname) === pagePath(location.pathname)
          && url.searchParams.get('data')) return url.href;
    } catch {
      // A missing or invalid stored URL has no available link actions.
    }
    return null;
  }

  // A backup is a portable copy of the selected books, never a publishing operation.
  const backupFormat = 'imi-vocab-material-library';
  const backupLimit = 16 * 1024 * 1024;

  function backupText(value, required = false) {
    if (typeof value !== 'string' || value.length > 4096 || (required && !value.trim())) {
      throw Error('備份內容格式不正確。');
    }
    return value;
  }

  function backupDate(value) {
    if (value === undefined || value === '') return value;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw Error('備份日期格式不正確。');
    const parsed = new Date(value + 'T00:00:00.000Z');
    if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0, 10) !== value) throw Error('備份日期格式不正確。');
    return value;
  }

  function snapshot(value) {
    // Kept as inert backup data, never evaluated or substituted for authorization.
    return value && typeof value === 'object' && !Array.isArray(value) &&
      typeof value.vText === 'string' && value.vText.trim() ? value : undefined;
  }

  function linkedSnapshot(material) {
    if (snapshot(material.backupContent)) return material.backupContent;
    for (const variant of material.variants ?? []) {
      const link = studentUrl(variant.url);
      if (!link) continue;
      try {
        const data = new URL(link).searchParams.get('data');
        if (data) {
          const decoded = snapshot(StudentLinks.decode(data));
          if (decoded) return decoded;
        }
      } catch {
        // A legacy link may only be portable as a link.
      }
    }
  }

  async function makeBackup(library, selected) {
    const books = library.books.filter(book => selected.has(book.id));
    const readable = new Map();
    const resolve = async material => {
      const original = linkedSnapshot(material);
      if (original) return original;
      if (typeof window.imiManagedRead !== 'function') return;
      for (const variant of material.variants ?? []) {
        const link = studentUrl(variant.url);
        if (!link) continue;
        const url = new URL(link);
        if (url.searchParams.has('data')) continue;
        if (!readable.has(link)) readable.set(link, Promise.resolve().then(() => window.imiManagedRead(url)).then(snapshot, () => undefined));
        const data = await readable.get(link);
        if (data) return data;
      }
    };
    const packed = [];
    for (const book of books) {
      const entries = library.materials.filter(material => material.bookId === book.id);
      const materials = [];
      for (const {title, group, className, date, variants, backupContent} of entries) {
        const content = await resolve({variants, backupContent});
        materials.push({title, group, className, date, variants, ...(content ? {content} : {})});
      }
      const {name, tone, createdAt, createdDate, createdOn} = book;
      packed.push({name, tone, createdAt, createdDate, createdOn, materials});
    }
    return {format: backupFormat, version: 1, exportedAt: new Date().toISOString(), books: packed};
  }

  function parseBackup(raw) {
    const data = JSON.parse(raw);
    if (data?.format !== backupFormat || data.version !== 1 || !Array.isArray(data.books) ||
      !data.books.length || data.books.length > 300 || typeof data.exportedAt !== 'string' ||
      !Number.isFinite(Date.parse(data.exportedAt))) throw Error('請選擇詞序配對的教材備份 JSON。');
    let total = 0;
    const books = data.books.map(book => {
      if (!book || !Object.hasOwn(palettes, book.tone) || !Array.isArray(book.materials)) throw Error('書籍資料不完整。');
      total += book.materials.length;
      if (total > 5000) throw Error('一次最多匯入 5000 份教材。');
      const {tone} = book;
      const timestamps = {};
      for (const key of ['createdAt', 'createdDate', 'createdOn']) {
        if (book[key] === undefined) continue;
        if (typeof book[key] === 'string' && /^\d{4}-\d{2}-\d{2}(?:T[^\s]+)?$/.test(book[key]) && Number.isFinite(Date.parse(book[key])) ||
          typeof book[key] === 'number' && Number.isFinite(+new Date(book[key]))) timestamps[key] = book[key];
        else throw Error('書籍建立日期格式不正確。');
      }
      return {name: backupText(book.name, true).trim(), tone, ...timestamps, materials: book.materials.map(entry => {
        if (!entry || !Array.isArray(entry.variants) || entry.variants.length > 50 ||
          entry.content !== undefined && !snapshot(entry.content)) throw Error('教材資料不完整。');
        const variants = entry.variants.map(variant => {
          const {code, language, url} = variant ?? {};
          if (typeof url !== 'string' || !studentUrl(url)) throw Error('備份含無法辨識的學生網址。');
          return {code: backupText(code, true), language: backupText(language), url};
        });
        return {title: backupText(entry.title, true), group: backupText(entry.group ?? ''),
          className: backupText(entry.className ?? ''), date: backupDate(entry.date) ?? '', variants,
          ...(entry.content ? {backupContent: entry.content} : {})};
      })};
    });
    return {books, exportedAt: data.exportedAt, total};
  }

  const materialKey = m => JSON.stringify([m.title,m.group ?? '',m.className ?? '',m.date ?? '',
    (m.variants ?? []).map(v => JSON.stringify([v.code,v.language,v.url])).sort()]);

  function planBackup(library, data, mode, choices, resolutions, ids) {
    const books = [...library.books];
    const materials = [...library.materials];
    const conflicts = [];
    let added = 0, replaced = 0;
    const uid = key => {
      if (!ids.has(key)) ids.set(key, crypto.randomUUID());
      return ids.get(key);
    };
    for (const [i, incoming] of data.books.entries()) {
      const choice = choices[i];
      let book;
      if (mode === 'new') {
        const name = choice.name.trim();
        if (!name) return {error:'請填寫每本書的書名。'};
        if (!Object.hasOwn(palettes, choice.tone)) return {error:'請選擇書籍顏色。'};
        const existing = books.find(b => b.name === name);
        if (existing) {
          const existingKeys = new Set(materials.filter(m => m.bookId === existing.id).map(materialKey));
          const incomingKeys = new Set(incoming.materials.map(materialKey));
          if (library.books.includes(existing) && choice.tone === existing.tone &&
              existingKeys.size === incomingKeys.size && [...incomingKeys].every(key => existingKeys.has(key))) continue;
          return {error:`書名「${name}」已存在，請改名或使用合併。`};
        }
        const {createdAt, createdDate, createdOn} = incoming;
        book = {id:uid('book:'+i), name, tone:choice.tone, createdAt, createdDate, createdOn};
        books.push(book);
      } else {
        book = library.books.find(b => b.id === choice.destination);
        if (!book) return {error:'請為每本備份書籍選擇匯入位置。'};
      }
      for (const [j, material] of incoming.materials.entries()) {
        const key = i+':'+j;
        const record = {...material, bookId:book.id, id:uid('material:'+key)};
        const duplicate = materials.findIndex(m => m.bookId === book.id && materialKey(m) === materialKey(record));
        if (duplicate !== -1) {
          if (!materials[duplicate].backupContent && record.backupContent) {
            materials[duplicate] = {...materials[duplicate], backupContent:record.backupContent};
          }
          continue;
        }
        const matches = mode === 'merge' ? materials.filter(m => m.bookId === book.id && m.title.trim() === record.title.trim()) : [];
        if (!matches.length) { materials.push(record); added++; continue; }
        const resolved = resolutions.get(key);
        const target = matches.find(m => m.id === resolved?.target && materialKey(m) === resolved.targetKey);
        if (resolved?.action === 'keep') continue;
        if (resolved?.action === 'both') { materials.push(record); added++; continue; }
        if (resolved?.action === 'replace' && target) {
          materials[materials.indexOf(target)] = {...record, id:target.id};
          replaced++;
          continue;
        }
        // Stop at the first unresolved conflict so later choices compare with the actual result.
        conflicts.push({key, book, record, matches});
        return {conflicts};
      }
    }
    return {books, materials, added, replaced};
  }

  const linkListTitle = 'IMI 詞序配對｜教材連結清單';

  function linkListRows(library, selected) {
    const rows = [];
    for (const book of library.books) {
      if (!selected.has(book.id)) continue;
      rows.push({type:'book', text:book.name});
      const materials = library.materials.filter(item => item.bookId === book.id);
      if (!materials.length) rows.push({type:'meta', text:'尚無教材'});
      for (const item of materials) {
        const variants = (item.variants ?? []).filter(variant => {
          try {
            const url = new URL(variant.url);
            return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password && studentUrl(variant.url);
          } catch { return false; }
        });
        const metadata = [item.group, item.className, item.date].filter(Boolean).join('｜');
        if (variants.length === 1) {
          rows.push({type:'material', text:item.title, url:variants[0].url});
          rows.push({type:'meta', text:[metadata, variants[0].language || variants[0].code].filter(Boolean).join('｜')});
        } else {
          rows.push({type:'material', text:item.title});
          if (metadata) rows.push({type:'meta', text:metadata});
          for (const variant of variants) rows.push({type:'variant', text:variant.language || variant.code || '學生版', url:variant.url});
          if (!variants.length) rows.push({type:'meta', text:'沒有可用的學生連結'});
        }
      }
    }
    return rows.filter(row => row.text);
  }

  function listMarkup(text) {
    return String(text).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udfff]/gu, '')
      .replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }

  function listHTML(rows) {
    const tags = {book:'h2', material:'h3', meta:'p', variant:'p'};
    const content = rows.map(({text, url, type}) => {
      const label = listMarkup(text);
      const body = url ? '<a href="' + listMarkup(url) + '" rel="noreferrer">' + label + '</a>' : label;
      const tag = tags[type];
      return '<' + tag + ' class="' + type + '">' + body + '</' + tag + '>';
    }).join('\n');
    return new Blob(['<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta name="referrer" content="no-referrer"><title>' + linkListTitle + '</title>' +
      '<style>body{max-width:760px;margin:2rem auto;padding:0 1rem;color:#302a35;font:17px/1.6 system-ui,sans-serif;overflow-wrap:anywhere}' +
      'h2{padding:.2em .5em;background:#f1eaf5;margin:1.3em 0 .4em}h3,p{margin:.15em 0}h3{margin-top:.65em}' +
      '.meta,.variant{padding-inline-start:1em}.meta{color:#514858;font-size:.92em}a{color:#224d81}</style></head>' +
      '<body><main><h1>' + linkListTitle + '</h1>' + content + '</main></body></html>'], {type:'text/html;charset=utf-8'});
  }

  function mount({copyLink, makeQR, openUpdate}) {
    const library = loadLibrary();
    for (const material of library.materials) {
      if (typeof material.className === 'string') continue;
      const url = studentUrl(material.variants?.[0]?.url);
      material.className = '';
      if (url) {
        try {
          const data = StudentLinks.decode(new URL(url).searchParams.get('data'));
          material.className = typeof data.cName === 'string' ? data.cName.trim() : '';
        } catch {
          // Older entries without a readable student link remain unclassified.
        }
      }
    }
    const panel = element('section');
    panel.id = 'tuMaterialLibraryPanel';
    panel.hidden = true;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'tuMaterialLibraryTab');

    const status = element('p', '', 'tml-status');
    status.setAttribute('role', 'status');
    status.tabIndex = -1;
    const info = element('dialog', undefined, 'tu-dialog tml-editor tml-material-info');
    info.setAttribute('aria-labelledby', 'tmlMaterialInfoTitle');
    document.body.append(info);
    const editor = element('dialog', undefined, 'tu-dialog tml-editor');
    editor.setAttribute('aria-labelledby', 'tmlEditorTitle');
    const editorTitle = element('h2');
    editorTitle.id = 'tmlEditorTitle';
    const form = element('form');
    const fields = element('div');
    const formStatus = element('p');
    formStatus.setAttribute('role', 'alert');
    const cancel = button('取消', () => editor.close());
    const remove = button('刪除書籍', () => confirmBookRemoval(editedBook), 'tu-button tml-remove-book');
    const save = element('button', '確認儲存', 'tu-button tu-primary');
    save.type = 'submit';
    const formActions = element('div', undefined, 'tu-row');
    formActions.append(remove, cancel, save);
    form.append(fields, formStatus, formActions);
    editor.append(editorTitle, form);
    document.body.append(editor);

    let currentBook;
    let currentGroup = '';
    let currentClass = null;
    let selectedDate = '';
    let highlightedMaterial = '';
    let openedDate;
    let calendarOpen = false;
    let calendarMonth;
    let applyEdit;
    let editedBook;
    let pendingBookRemoval;
    let afterEdit;

    form.addEventListener('submit', event => {
      event.preventDefault();
      const error = applyEdit(new FormData(form));
      if (error) {
        formStatus.textContent = error;
        return;
      }
      const next = afterEdit;
      if (!next) editor.close();
      persist();
      render();
      next?.();
    });

    function persist() {
      try {
        localStorage.setItem(storageKey, JSON.stringify(library));
        status.textContent = '';
      } catch {
        status.textContent = '目前的變更僅保留在本次頁面。';
      }
    }

    function prepareEditor(title, action = '確認儲存') {
      editorTitle.textContent = title;
      formStatus.textContent = '';
      fields.replaceChildren();
      remove.hidden = true;
      save.hidden = false;
      save.disabled = false;
      save.classList.remove('tml-confirm-delete');
      save.textContent = action;
      afterEdit = undefined;
    }

    function editFields(title, definitions, apply) {
      prepareEditor(title);
      appendFields(fields, definitions);
      applyEdit = apply;
      editor.showModal();
    }

    function appendFields(container, definitions) {
      for (const [name, caption, value, type = 'text', required = false] of definitions) {
        const label = element('label', caption);
        const input = element('input');
        input.name = name;
        input.type = type;
        input.value = value ?? '';
        input.required = required;
        label.append(input);
        container.append(label);
      }
    }

    function editBook(book) {
      editedBook = book;
      pendingBookRemoval = undefined;
      editFields(book ? '編輯書名' : '新增教材書名',
        [['name', '書名', book?.name ?? '', 'text', true]], values => {
          const name = values.get('name').trim();
          if (!name) return '請輸入書名。';
          if (library.books.some(entry => entry !== book && entry.name === name)) return '這個書名已存在。';
          if (book) book.name = name;
          else {
            const tone = values.get('tone');
            if (!Object.hasOwn(palettes, tone)) return '請選擇書籍顏色。';
            library.books.push({id: crypto.randomUUID(), name, tone});
          }
        });
      remove.hidden = !book;
      if (book) return;
      const colors = element('fieldset', undefined, 'tml-palette');
      colors.setAttribute('aria-label', '書籍顏色');
      for (const [tone, name] of Object.entries(palettes)) {
        const swatch = element('label', undefined, 'tml-swatch tml-' + tone);
        const choice = element('input');
        choice.type = 'radio';
        choice.name = 'tone';
        choice.value = tone;
        choice.required = true;
        choice.setAttribute('aria-label', name);
        swatch.append(choice, element('span'));
        colors.append(swatch);
      }
      fields.append(colors, element('p', '建立後不可改色', 'tu-status tml-palette-note'));
    }

    function confirmBookRemoval(book) {
      if (!book || !library.books.includes(book)) return;
      const count = library.materials.filter(material => material.bookId === book.id).length;
      if (pendingBookRemoval !== book) {
        pendingBookRemoval = book;
        formStatus.textContent = count
          ? `《${book.name}》有 ${count} 份教材。若要保留，請先移到其他書籍。再次點「刪除書籍」會一併刪除教材紀錄。`
          : `再次點「刪除書籍」即可刪除《${book.name}》。`;
        return;
      }

      const books = library.books.filter(entry => entry !== book);
      const materials = library.materials.filter(material => material.bookId !== book.id);
      try {
        localStorage.setItem(storageKey, JSON.stringify({...library, books, materials}));
      } catch {
        pendingBookRemoval = undefined;
        formStatus.textContent = '無法儲存，書籍與教材都未刪除。';
        return;
      }
      library.books = books;
      library.materials = materials;
      pendingBookRemoval = undefined;
      editor.close();
      render();
      status.textContent = '已刪除書籍。';
      status.focus();
    }

    function showMaterialInfo(material) {
      const title = element('h2', '教材資訊');
      title.id = 'tmlMaterialInfoTitle';
      const close = button('關閉', () => info.close());
      const head = element('header', undefined, 'tml-info-head');
      head.append(title, close);

      const form = element('form', undefined, 'tml-info-content');
      const fields = element('fieldset', undefined, 'tml-info-fields');
      appendFields(fields, [['title', '教材名稱', material.title, 'text', true]]);
      const bookField = element('label', '所在書籍');
      const bookSelect = element('select');
      bookSelect.name = 'bookId';
      bookSelect.required = true;
      for (const book of library.books) {
        const option = element('option', book.name);
        option.value = book.id;
        bookSelect.append(option);
      }
      bookSelect.value = material.bookId;
      bookSelect.setAttribute('aria-label', '所在書籍');
      const bookPicker = element('span', undefined, 'tml-book-picker');
      const bookDisplay = element('span', undefined, 'tml-book-picker-display');
      bookDisplay.setAttribute('aria-hidden', 'true');
      const showBookName = () => {
        bookDisplay.textContent = bookSelect.selectedOptions[0]?.textContent || '';
      };
      showBookName();
      bookSelect.addEventListener('change', showBookName);
      bookPicker.append(bookDisplay, bookSelect);
      bookField.append(bookPicker);
      fields.append(bookField);
      appendFields(fields, [
        ['date', '製作日期', material.date, 'date', true],
        ['group', '冊別／課次／主題', material.group],
        ['className', '班級分類', material.className]
      ]);

      const error = element('p', undefined, 'tu-status');
      error.setAttribute('role', 'alert');
      const variants = (material.variants ?? []).map(variant => ({...variant, url: studentUrl(variant.url)}));
      function downloadQR(variant) {
        if (!variant?.url) return;
        error.textContent = '';
        try {
          makeQR(variant.url, material.title, variant.code, variant.language).download.click();
        } catch {
          error.textContent = '無法產生 QR Code，請使用複製連結分享。';
        }
      }

      const sharing = element('details', undefined, 'tml-info-share');
      sharing.append(element('summary', 'QR Code'));
      for (const variant of variants) {
        const row = element('div', undefined, 'tu-row');
        const download = button('下載 QR', () => downloadQR(variant));
        download.disabled = !variant.url;
        download.setAttribute('aria-label', variant.language + ' 下載 QR');
        row.append(element('strong', variant.language), download);
        sharing.append(row);
      }
      let desktopQR;
      if (variants.length > 1) {
        desktopQR = element('select', undefined, 'tu-button tml-desktop-qr');
        desktopQR.setAttribute('aria-label', '下載 QR');
        const prompt = element('option', '下載 QR');
        prompt.value = '';
        prompt.disabled = true;
        desktopQR.append(prompt);
        variants.forEach((variant, index) => {
          const option = element('option', variant.language || variant.code);
          option.value = String(index);
          option.disabled = !variant.url;
          desktopQR.append(option);
        });
        desktopQR.value = '';
        desktopQR.disabled = !variants.some(variant => variant.url);
        desktopQR.addEventListener('change', () => {
          const selected = desktopQR.value;
          desktopQR.value = '';
          if (selected !== '') downloadQR(variants[Number(selected)]);
        });
      } else {
        desktopQR = button('下載 QR', () => downloadQR(variants[0]), 'tu-button tml-desktop-qr');
        desktopQR.disabled = !variants[0]?.url;
      }

      const cancel = button('取消', () => info.close());
      const save = element('button', '儲存', 'tu-button tu-primary');
      save.type = 'submit';
      const footer = element('footer', undefined, 'tml-info-footer tml-info-actions');
      const deleteArea = element('section', undefined, 'tml-delete-confirm');
      deleteArea.hidden = true;
      const deleteButton = button('刪除教材紀錄', () => {
        deleteArea.hidden = false;
        footer.hidden = true;
        fields.disabled = true;
        abortDelete.focus();
      }, 'tu-button tml-remove-book');
      const abortDelete = button('保留教材', () => {
        deleteArea.hidden = true;
        fields.disabled = false;
        footer.hidden = false;
        deleteButton.focus();
      });
      const confirmDelete = button('確認刪除', () => {
        const materials = library.materials.filter(entry => entry.id !== material.id);
        if (!saveMaterialChanges(materials)) return;
        info.close();
        render();
        status.textContent = '已刪除教材紀錄。';
        status.focus();
      }, 'tu-button tu-primary tml-confirm-delete');
      const deleteActions = element('div', undefined, 'tml-info-actions');
      deleteActions.append(abortDelete, confirmDelete);
      deleteArea.append(element('p', '確定刪除這筆教材紀錄？學生網址仍可使用。'), deleteActions);
      footer.append(deleteButton, desktopQR, cancel, save);
      form.append(fields, sharing, deleteArea, error, footer);
      info.replaceChildren(head, form);

      function saveMaterialChanges(materials) {
        try {
          localStorage.setItem(storageKey, JSON.stringify({...library, materials}));
        } catch {
          error.textContent = '無法寫入瀏覽器儲存空間，請再試一次。';
          return false;
        }
        library.materials = materials;
        return true;
      }

      form.addEventListener('submit', event => {
        event.preventDefault();
        if (!deleteArea.hidden) return;
        const values = new FormData(form);
        const name = values.get('title').trim();
        if (!name) {
          error.textContent = '請輸入教材名稱。';
          form.elements.title.focus();
          return;
        }
        const book = library.books.find(entry => entry.id === values.get('bookId'));
        if (!book) {
          error.textContent = '請選擇所在書籍。';
          return;
        }
        const updated = {...material, title: name, bookId: book.id, date: values.get('date'),
          group: values.get('group').trim(), className: values.get('className').trim()};
        if (!saveMaterialChanges(library.materials.map(entry => entry.id === material.id ? updated : entry))) return;
        info.close();
        viewBook(book, updated);
        status.textContent = book.id === material.bookId ? '已儲存教材資訊。' : '已儲存並移至〈' + book.name + '〉。';
      });

      info.showModal();
      form.elements.title.focus();
    }

    function viewBook(book, material) {
      currentBook = book;
      currentClass = null;
      currentGroup = material?.group ?? library.materials.find(entry => entry.bookId === book.id)?.group ?? '';
      highlightedMaterial = material?.id ?? '';
      calendarOpen = false;
      render();
      const focus = highlightedMaterial
        ? [...panel.querySelectorAll('[data-material-id]')].find(node => node.dataset.materialId === highlightedMaterial)
        : panel.querySelector('.tml-inner h2');
      focus?.focus();
    }

    function backupDialog(title) {
      const dialog = element('dialog', undefined, 'tu-dialog tml-backup');
      dialog.setAttribute('aria-label', title);
      const heading = element('h2', title);
      const body = element('div', undefined, 'tml-backup-body');
      const notice = element('p', '', 'tml-backup-status');
      notice.setAttribute('role', 'status');
      const footer = element('div', undefined, 'tml-backup-actions');
      footer.append(button('取消', () => dialog.close()));
      dialog.append(heading, body, notice, footer);
      dialog.addEventListener('close', () => dialog.remove(), {once:true});
      document.body.append(dialog);
      return {dialog, body, notice, footer};
    }

    function importBookChoice(book, name, count) {
      const label = element('label', undefined, 'tml-import-row tml-' + book.tone);
      const field = element('input');
      field.type = 'radio';
      field.name = name;
      field.value = book.id;
      field.setAttribute('aria-label', book.name + '，' + count + ' 份教材');
      const ribbon = element('span', undefined, 'tml-import-ribbon');
      ribbon.setAttribute('aria-hidden', 'true');
      label.append(field, ribbon, element('strong', book.name, 'tml-import-name'),
        element('span', count + ' 份', 'tml-import-quantity'));
      return {label, field};
    }

    function openBackupExport() {
      const {dialog, body, notice, footer} = backupDialog('匯出教材');
      dialog.classList.add('tml-export-dialog');
      dialog.prepend(element('style', `
/* 匯出選書手帳；不共用匯入圖卡樣式。 */
.imi-teacher dialog.tml-backup.tml-export-dialog {
  width:min(850px, calc(100% - 24px)); padding:0; overflow:auto;
  border:1px solid #d7c5aa; border-radius:20px; background:#fffdf7; color:#392e26;
  box-shadow:0 18px 50px #5b473926;
}
.tml-export-dialog .tml-export-header {
  display:flex; justify-content:space-between; align-items:baseline; gap:12px; padding:22px 30px 15px;
}
.imi-teacher .tml-export-dialog h2 { margin:0; font-size:28px; font-family:"Noto Serif TC","Songti TC",serif; }
.tml-export-header > span { color:#746454; font-size:14px; white-space:nowrap; }
.tml-export-dialog .tml-export-body { display:block; }
.tml-export-dialog .tml-export-list {
  display:grid; gap:7px; align-content:start; max-height:48dvh; overflow-y:auto;
  padding:2px 30px 14px; box-sizing:border-box;
}
.imi-teacher .tml-export-dialog .tml-export-row {
  display:grid; grid-template-columns:23px 15px minmax(0,1fr) auto; align-items:center; gap:13px;
  min-height:52px; margin:0; padding:9px 15px; border:1px solid #e9dfd0; border-radius:9px;
  color:#392e26; background:#fffdf8; cursor:pointer; box-sizing:border-box;
}
.tml-export-dialog .tml-export-row:has(:checked) { background:#f4ebd9; border-color:#c9ad82; }
.tml-export-dialog .tml-export-row:hover { border-color:#a88861; }
.tml-export-dialog .tml-export-row:has(:focus-visible) { outline:2px solid #84623e; outline-offset:1px; }
.tml-export-dialog .tml-export-row input { margin:0; width:19px; height:19px; padding:0; accent-color:#6b4b33; }
.tml-export-dialog .tml-export-ribbon {
  width:13px; height:23px; background:var(--tml-line,#a78162); border-radius:3px 3px 0 0;
  clip-path:polygon(0 0,100% 0,100% 100%,50% 76%,0 100%);
}
.tml-export-dialog .tml-export-name { min-width:0; overflow-wrap:anywhere; font-size:20px; }
.tml-export-dialog .tml-export-quantity,
.tml-export-dialog .tml-export-count { font-size:15px; color:#634831; white-space:nowrap; }
.tml-export-dialog .tml-export-count { font-weight:650; }
.tml-export-dialog .tml-backup-actions {
  margin:0; padding:14px 30px 18px; border-top:1px solid #e4d5bd;
  background:#f9f2e5; justify-content:space-between; gap:10px;
}
.tml-export-dialog .tml-export-controls,
.tml-export-dialog .tml-export-feedback { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.tml-export-dialog .tml-export-feedback:not(:empty) { padding:0 30px; }
.tml-export-dialog .tml-export-feedback:has(.tml-backup-status:empty):not(:has(a)) { display:none; }
.imi-teacher .tml-export-dialog .tml-export-controls :is(button,select) {
  width:auto; margin:0; min-height:39px; border:1px solid #c9b79c; border-radius:8px;
  padding:7px 12px; background:#fffdf7; color:#453528; font-size:15px; white-space:nowrap;
}
.imi-teacher .tml-export-dialog .tml-export-controls button.tu-primary {
  color:#fff; background:#64462f; border-color:#64462f;
}
.imi-teacher .tml-export-dialog .tml-export-controls button:disabled {
  color:#665544; background:#e7dac8; border-color:#e7dac8;
}
@media (max-width:550px) {
  .tml-export-dialog .tml-export-header,
  .tml-export-dialog .tml-export-list,
  .tml-export-dialog .tml-backup-actions,
  .tml-export-dialog .tml-export-feedback:not(:empty) { padding-inline:16px; }
  .imi-teacher .tml-export-dialog .tml-export-row { padding-inline:10px; gap:8px; }
  .tml-export-dialog .tml-export-name { font-size:17px; }
}
      `));
      const heading = dialog.querySelector('h2');
      const header = element('div', undefined, 'tml-export-header');
      heading.before(header);
      header.append(heading, element('span', '選擇書籍'));
      body.classList.add('tml-export-body');
      const pick = element('div', undefined, 'tml-export-list');
      pick.setAttribute('role', 'group');
      pick.setAttribute('aria-label', '要匯出的書籍');
      const selected = new Set();
      const format = element('select');
      format.setAttribute('aria-label', '匯出格式');
      for (const [value,label] of [['json','JSON 備份'],['html','HTML 連結清單']]) {
        const option = element('option', label);
        option.value = value;
        format.append(option);
      }
      const selectedCounts = new Map();
      const summary = element('output', undefined, 'tml-export-count');
      summary.setAttribute('aria-live', 'polite');
      const controls = element('div', undefined, 'tml-export-controls');
      controls.append(format, footer.querySelector('button'));
      footer.append(summary, controls);
      const feedback = element('div', undefined, 'tml-export-feedback');
      notice.before(feedback);
      feedback.append(notice);
      function updateSummary() {
        let total = 0;
        for (const id of selected) total += selectedCounts.get(id) || 0;
        summary.textContent = `已選 ${selected.size} 本・${total} 份`;
      }
      let exporting = false, previousURL;
      const bookList = {books:[...library.books], materials:[...library.materials]};
      const confirm = button('匯出', async () => {
        if (exporting) return;
        exporting = true;
        confirm.disabled = true;
        format.disabled = true;
        const extension = format.value;
        const backingUp = extension === 'json';
        notice.textContent = backingUp ? '正在備份…' : '正在匯出連結清單…';
        const chosen = new Set(selected);
        let objectURL;
        try {
          let blob, data;
          if (backingUp) {
            data = await makeBackup(bookList, chosen);
            blob = new Blob([JSON.stringify(data)], {type:'application/json;charset=utf-8'});
            if (blob.size > backupLimit) throw Error('備份檔太大，請分批選書匯出。');
          } else {
            const rows = linkListRows(bookList, chosen);
            blob = listHTML(rows);
          }
          if (!dialog.open) return;
          objectURL = URL.createObjectURL(blob);
          const download = element('a', backingUp ? '下載備份' : '下載清單', 'tu-button');
          download.href = objectURL;
          download.download = (backingUp ? 'IMI-教材備份-' : 'IMI-教材連結清單-') + dayKey(new Date()) + '.' + extension;
          feedback.querySelector('a')?.remove();
          if (previousURL) URL.revokeObjectURL(previousURL);
          previousURL = objectURL;
          feedback.append(download);
          download.click();
          if (backingUp) {
            const entries = data.books.flatMap(book => book.materials);
            const linksOnly = entries.filter(material => !material.content).length;
            notice.textContent = '已備份 ' + data.books.length + ' 本書、' + entries.length + ' 份教材' +
              (linksOnly ? '（' + linksOnly + ' 份僅保留紀錄與網址）。' : '。');
          } else {
            notice.textContent = '已匯出 HTML 連結清單。';
          }
        } catch (error) {
          notice.textContent = error.message || '無法匯出資料。';
          if (objectURL) URL.revokeObjectURL(objectURL);
        } finally {
          exporting = false;
          format.disabled = false;
          confirm.disabled = !selected.size;
        }
      }, 'tu-button tu-primary');
      dialog.addEventListener('close', () => {
        if (previousURL) URL.revokeObjectURL(previousURL);
      }, {once:true});
      format.addEventListener('change', () => {
        feedback.querySelector('a')?.remove();
        if (previousURL) URL.revokeObjectURL(previousURL);
        previousURL = undefined;
        notice.textContent = '';
      });
      confirm.disabled = true;
      for (const book of bookList.books) {
        const count = bookList.materials.filter(material => material.bookId === book.id).length;
        selectedCounts.set(book.id, count);
        const label = element('label', undefined, 'tml-export-row tml-' + book.tone);
        const field = element('input');
        field.type = 'checkbox';
        field.name = 'backup-book';
        field.value = book.id;
        field.setAttribute('aria-label', book.name + '，' + count + ' 份教材');
        const ribbon = element('span', undefined, 'tml-export-ribbon');
        ribbon.setAttribute('aria-hidden', 'true');
        label.append(field, ribbon, element('strong', book.name, 'tml-export-name'),
          element('span', count + ' 份', 'tml-export-quantity'));
        field.addEventListener('change', () => {
          if (field.checked) selected.add(book.id);
          else selected.delete(book.id);
          updateSummary();
          confirm.disabled = !selected.size || exporting;
        });
        pick.append(label);
      }
      if (!bookList.books.length) pick.append(element('p', '沒有可匯出的書籍', 'tml-empty'));
      body.append(pick);
      controls.append(confirm);
      updateSummary();
      dialog.showModal();
    }

    function openBackupImport() {
      const {dialog, body, notice, footer} = backupDialog('匯入備份');
      dialog.prepend(element('style', `
              .imi-teacher .tml-import-targets { display:grid; gap:7px; padding:2px; }
              .imi-teacher .tml-import-targets .tml-import-row {
                display:grid; grid-template-columns:23px 15px minmax(0,1fr) auto; align-items:center;
                gap:13px; margin:0; min-height:49px; padding:8px 13px; border:1px solid #e9dfd0;
                border-radius:9px; background:#fffdf8; color:#392e26; cursor:pointer; box-sizing:border-box;
              }
              .tml-import-targets .tml-import-row:has(:checked) { background:#f4ead6; border-color:#bf9c6d; }
              .tml-import-targets .tml-import-row:hover { border-color:#a88861; }
              .tml-import-targets .tml-import-row:has(:focus-visible) { outline:2px solid #84623e; outline-offset:1px; }
              .imi-teacher .tml-import-targets .tml-import-row input {
                margin:0; width:19px; height:19px; padding:0; accent-color:#69482f;
              }
              .tml-import-targets .tml-import-ribbon {
                width:13px; height:22px; background:var(--tml-line,#a78162);
                clip-path:polygon(0 0,100% 0,100% 100%,50% 76%,0 100%); border-radius:3px 3px 0 0;
              }
              .tml-import-targets .tml-import-name { min-width:0; overflow-wrap:anywhere; font-size:20px; }
              .tml-import-targets .tml-import-quantity { white-space:nowrap; font-size:15px; color:#66523e; }
              @media (max-width:550px) {
                .imi-teacher .tml-import-targets .tml-import-row { padding-inline:8px; gap:7px; }
                .tml-import-targets .tml-import-name { font-size:17px; }
              }
      `));
      const fileLabel = element('label', '選擇備份 JSON');
      const file = element('input');
      file.type = 'file';
      file.accept = '.json,application/json';
      fileLabel.append(file);
      const summary = element('p', undefined, 'tml-backup-summary');
      const tabs = element('div', undefined, 'tml-backup-tabs');
      const modeChoices = element('div', undefined, 'tml-backup-plan');
      modeChoices.id = 'tmlBackupPlan';
      const conflictArea = element('div', undefined, 'tml-backup-conflicts');
      const resolutions = new Map(), ids = new Map();
      let data, choices, baseline, stored, plan, generation = 0, mode = 'merge';
      const tabMerge = button('模式一｜合併到現有書籍', () => showMode('merge'));
      const tabNew = button('模式二｜建立新書籍', () => showMode('new'));
      for (const tab of [tabMerge,tabNew]) tab.setAttribute('aria-controls', modeChoices.id);
      tabs.append(tabMerge,tabNew);
      tabs.hidden = true;
      body.append(fileLabel,summary,tabs,modeChoices,conflictArea);
      const submit = button('確認匯入', () => {
        if (!data || !plan?.books) return;
        try {
          if (baseline !== JSON.stringify(library) || stored !== localStorage.getItem(storageKey)) {
            throw Error('書架已變更，請重新選擇備份檔。');
          }
          // Persist the complete next library before replacing any live, in-memory data.
          localStorage.setItem(storageKey, JSON.stringify({...library, books:plan.books, materials:plan.materials}));
        } catch (error) {
          notice.textContent = error.name === 'QuotaExceededError' ?
            '瀏覽器空間不足，已保留原書架。請分批匯入。' : error.message || '無法儲存，原書架未變更。';
          return;
        }
        library.books = plan.books;
        library.materials = plan.materials;
        dialog.close();
        render();
        status.textContent = `已匯入：新增 ${plan.added} 份、覆蓋 ${plan.replaced} 份教材。`;
        status.focus();
      }, 'tu-button tu-primary');
      footer.append(submit);
      submit.disabled = true;

      file.addEventListener('change', async () => {
        const current = ++generation;
        data = choices = plan = undefined;
        submit.disabled = true;
        summary.textContent = '';
        notice.textContent = '';
        tabs.hidden = true;
        modeChoices.replaceChildren();
        conflictArea.replaceChildren();
        const selected = file.files?.[0];
        if (!selected) return;
        try {
          if (selected.size > backupLimit) throw Error('備份檔太大，請分批匯入。');
          const raw = await selected.text();
          if (generation !== current || !dialog.open) return;
          const parsed = parseBackup(raw.replace(/^\uFEFF/, ''));
          baseline = JSON.stringify(library);
          stored = localStorage.getItem(storageKey);
          data = parsed;
          choices = data.books.map(book => ({name:book.name, tone:book.tone, destination:''}));
          ids.clear();
          summary.textContent = new Date(data.exportedAt).toLocaleDateString('zh-TW') +
            '｜' + data.books.length + ' 本書｜' + data.total + ' 份教材';
          tabs.hidden = false;
          showMode('merge');
        } catch (error) {
          if (generation !== current || !dialog.open) return;
          const expected = !(error instanceof SyntaxError) && error.message;
          notice.textContent = expected || '不是有效的備份 JSON，原書架未變更。';
        }
      });

      function changed() {
        resolutions.clear();
        updatePlan();
      }

      function showMode(next) {
        if (!data) return;
        mode = next;
        tabMerge.setAttribute('aria-pressed', String(mode === 'merge'));
        tabNew.setAttribute('aria-pressed', String(mode === 'new'));
        modeChoices.replaceChildren();
        for (const [index, incoming] of data.books.entries()) {
          const fields = element('fieldset', undefined, 'tml-backup-book-plan');
          fields.append(element('legend', incoming.name + '｜' + incoming.materials.length + ' 份教材'));
          const choice = choices[index];
          if (mode === 'merge') {
            const targets = element('div', undefined, 'tml-import-targets');
            for (const book of library.books) {
              const entry = importBookChoice(book, 'backup-target-'+index,
                library.materials.filter(material => material.bookId === book.id).length);
              entry.field.checked = choice.destination === book.id;
              entry.field.addEventListener('change', () => { choice.destination = entry.field.value; changed(); });
              targets.append(entry.label);
            }
            fields.append(targets);
          } else {
            const settings = element('div', undefined, 'tml-backup-new-fields');
            const name = element('label', '書籍名稱');
            const input = element('input');
            input.value = choice.name;
            input.setAttribute('aria-label', incoming.name + '的新書書名');
            input.addEventListener('input', () => { choice.name = input.value; changed(); });
            name.append(input);
            const colors = element('label', '書籍顏色');
            const picker = element('select');
            picker.setAttribute('aria-label', incoming.name + '的新書顏色');
            for (const [tone, label] of Object.entries(palettes)) {
              const option = element('option', label);
              option.value = tone;
              picker.append(option);
            }
            picker.value = choice.tone;
            const swatch = element('span', '', 'tml-backup-color');
            const updateColor = () => { swatch.className = 'tml-backup-color tml-' + picker.value; };
            picker.addEventListener('change', () => { choice.tone = picker.value; updateColor(); changed(); });
            updateColor();
            colors.append(picker, swatch);
            settings.append(name,colors);
            fields.append(settings);
          }
          modeChoices.append(fields);
        }
        changed();
      }

      function updatePlan() {
        plan = planBackup(library, data, mode, choices, resolutions, ids);
        submit.disabled = !plan.books;
        notice.textContent = plan.error ?? '';
        conflictArea.replaceChildren();
        const conflict = plan.conflicts?.[0];
        if (!conflict) return;
        const section = element('section', undefined, 'tml-backup-conflict');
        const describe = material => [material.className || '未設班級', material.date || '無日期',
          material.variants?.map(item => item.language || item.code).join('、') || '無語種'].join('｜');
        const title = element('h3', '同名教材：' + conflict.book.name + '／' + conflict.record.title);
        title.tabIndex = -1;
        section.append(title,element('p','備份：'+describe(conflict.record)));
        const selector = element('label','目前：');
        const target = element('select');
        for (const material of conflict.matches) {
          const option = element('option', describe(material));
          option.value = material.id;
          target.append(option);
        }
        selector.append(target);
        section.append(selector);
        const actions = element('div', undefined, 'tml-backup-actions');
        for (const [action,label] of [['keep','保留目前版'],['replace','以備份覆蓋'],['both','兩份都保留']]) {
          actions.append(button(label, () => {
            const record = conflict.matches.find(item => item.id === target.value);
            resolutions.set(conflict.key,{action,target:target.value,targetKey:record && materialKey(record)});
            updatePlan();
            (conflictArea.querySelector('h3') ?? submit).focus();
          }));
        }
        section.append(actions);
        conflictArea.append(section);
      }
      dialog.showModal();
    }

    function libraryTitle() {
      const head = element('header', undefined, 'tml-head');
      const title = element('div', undefined, 'tml-head-title');
      title.append(
        element('h2', '教材大廳'),
        element('span', '建置中(未開放)', 'tml-construction'),
        element('span', `${library.books.length} 個書名｜共 ${library.materials.length} 份教材`, 'tml-count')
      );
      const actions = element('div', undefined, 'tml-backup-toolbar');
      actions.append(button('匯出教材', openBackupExport), button('匯入備份', openBackupImport), dateSearch());
      head.append(title, actions);
      return head;
    }

    function dateSearch() {
      const control = element('div', undefined, 'tml-date-control');
      const trigger = button('', () => {
        calendarOpen = !calendarOpen;
        if (calendarOpen) {
          const [year, month] = (selectedDate || dayKey(openedDate)).split('-').map(Number);
          calendarMonth = new Date(year, month - 1);
        }
        render();
        panel.querySelector('.tml-date-trigger').focus();
      }, 'tu-button tml-date-trigger');
      trigger.setAttribute('aria-expanded', String(calendarOpen));
      trigger.setAttribute('aria-label', selectedDate ? `依日期查找，目前為 ${selectedDate}` : '依日期查找');
      trigger.append(icon('calendar-days'), document.createTextNode(selectedDate.replaceAll('-', '/') || '依日期查找'));
      control.append(trigger);
      if (calendarOpen) control.append(calendar());
      control.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !calendarOpen) return;
        event.stopPropagation();
        calendarOpen = false;
        render();
        panel.querySelector('.tml-date-trigger').focus();
      });
      return control;
    }

    function calendar() {
      const year = calendarMonth.getFullYear();
      const month = calendarMonth.getMonth();
      const firstDay = calendarMonth.getDay();
      const days = new Date(year, month + 1, 0).getDate();
      const busy = new Set(library.materials.map(material => material.date));
      const popup = element('div', undefined, 'tml-calendar');
      const header = element('div', undefined, 'tml-calendar-head');
      const changeMonth = offset => {
        calendarMonth = new Date(year, month + offset);
        render();
        panel.querySelector(`[data-month-step="${offset}"]`).focus();
      };
      const previous = button('‹', () => changeMonth(-1));
      previous.dataset.monthStep = '-1';
      previous.setAttribute('aria-label', '上一個月');
      const next = button('›', () => changeMonth(1));
      next.dataset.monthStep = '1';
      next.setAttribute('aria-label', '下一個月');
      header.append(previous, element('strong', `${year} 年 ${month + 1} 月`), next);
      const grid = element('div', undefined, 'tml-calendar-grid');
      weekdays.forEach(day => grid.append(element('span', day)));
      for (let blank = 0; blank < firstDay; blank++) grid.append(element('span'));
      for (let day = 1; day <= days; day++) {
        const date = dayKey(new Date(year, month, day));
        const hasMaterial = busy.has(date);
        const tile = button(String(day), () => {
          selectedDate = date;
          calendarOpen = false;
          render();
          panel.querySelector('.tml-search-results h3').focus();
        }, 'tml-calendar-day');
        tile.classList.toggle('tml-busy-day', hasMaterial);
        tile.setAttribute('aria-label', `${date}${hasMaterial ? '，有教材' : ''}`);
        tile.setAttribute('aria-pressed', String(selectedDate === date));
        grid.append(tile);
      }
      popup.append(header, grid, element('p', '紅底＝有教材', 'tml-calendar-legend'));
      return popup;
    }

    function bookshelf() {
      const grid = element('div', undefined, 'tml-books');
      library.books.forEach(book => {
        const tile = element('div', undefined, 'tml-book');
        const count = library.materials.filter(material => material.bookId === book.id).length;
        const open = button('', () => viewBook(book), `tml-book-open tml-${book.tone}`);
        const name = element('strong', book.name);
        const units = Array.from(book.name).reduce((sum, char) => sum + (/^[\u0000-\u00ff]$/u.test(char) ? .55 : 1), 0);
        name.classList.toggle('tml-long-book-name', units > 12);
        open.append(icon('book-open'), name, element('span', `${count} 份教材`));
        const edit = button('編輯書名', () => editBook(book), 'tml-edit-book');
        edit.setAttribute('aria-label', `編輯書名：${book.name}`);
        tile.append(open, edit);
        grid.append(tile);
      });
      const welcome = element('div', undefined, 'tml-welcome');
      const writing = element('div', undefined, 'tml-greeting');
      const {date, weekday, message} = greetingAt(openedDate);
      const dateLine = element('p', date);
      dateLine.append(element('span', '・' + weekday));
      const image = element('img');
      image.src = 'assets/evelyn-tea.webp';
      image.alt = '';
      writing.append(dateLine, element('strong', message),
        button('＋ 新增教材書名', () => editBook(), 'tu-button tu-primary'));
      welcome.append(writing, image);
      grid.append(welcome);
      return grid;
    }

    function searchResults() {
      const section = element('section', undefined, 'tml-search-results');
      const matches = library.materials.filter(material => material.date === selectedDate);
      const head = element('header', undefined, 'tml-result-head');
      const heading = element('h3', `找到 ${matches.length} 份教材`);
      heading.tabIndex = -1;
      head.append(heading, button('返回教材大廳', () => {
        selectedDate = '';
        render();
        panel.querySelector('.tml-date-trigger').focus();
      }));
      section.append(head);
      if (!matches.length) section.append(element('p', '這一天沒有教材', 'tml-empty'));
      for (const material of matches) {
        const book = library.books.find(entry => entry.id === material.bookId);
        if (!book) continue;
        const result = button('', () => viewBook(book, material), 'tml-search-item');
        result.append(element('strong', material.title),
          element('span', [book.name, material.group, material.className].filter(Boolean).join(' · ')));
        section.append(result);
      }
      return section;
    }

    function bookPage() {
      const inner = element('div', undefined, 'tml-inner');
      const head = element('header', undefined, 'tml-inner-head');
      const title = element('h2', currentBook.name);
      title.tabIndex = -1;
      head.append(button('返回教材大廳', () => {
        currentBook = undefined;
        render();
        (selectedDate ? panel.querySelector('.tml-search-results h3') : panel.querySelector('.tml-date-trigger')).focus();
      }), title);
      inner.append(head);
      const materials = library.materials.filter(material => material.bookId === currentBook.id);
      const groups = [...new Set(materials.map(material => material.group))];
      if (!materials.length) {
        inner.append(element('p', '目前尚無教材', 'tml-empty'));
        return inner;
      }
      const select = element('select');
      select.setAttribute('aria-label', '冊別／課次／主題');
      for (const group of groups) {
        const option = element('option', group || '未分類');
        option.value = group;
        select.append(option);
      }
      select.value = groups.includes(currentGroup) ? currentGroup : groups[0];
      select.addEventListener('change', () => {
        currentGroup = select.value;
        currentClass = null;
        highlightedMaterial = '';
        render();
        panel.querySelector('.tml-inner select').focus();
      });
      inner.append(select);
      const lessonMaterials = materials.filter(material => material.group === select.value);
      const classes = [...new Set(lessonMaterials.map(material => material.className))];
      if (currentClass !== null && !classes.includes(currentClass)) currentClass = null;
      const filters = element('div', undefined, 'tml-class-filters');
      filters.setAttribute('role', 'group');
      filters.setAttribute('aria-label', '依班級篩選');
      for (const className of [null, ...classes]) {
        const filter = button(className === null ? '全部班級' : className || '未分類', () => {
          currentClass = className;
          highlightedMaterial = '';
          render();
          panel.querySelector('.tml-class-filters [aria-pressed="true"]').focus();
        });
        filter.setAttribute('aria-pressed', String(className === currentClass));
        filters.append(filter);
      }
      inner.append(filters);
      const byTitle = new Map();
      for (const material of lessonMaterials) {
        if (currentClass !== null && material.className !== currentClass) continue;
        if (!byTitle.has(material.title)) byTitle.set(material.title, []);
        byTitle.get(material.title).push(material);
      }
      for (const [title, entries] of byTitle) {
        const section = element('section', undefined, 'tml-lesson');
        const heading = element('h3', title);
        const cards = element('div', undefined, 'tml-class-cards');
        entries.forEach(material => cards.append(materialCard(material)));
        section.append(heading, cards);
        inner.append(section);
      }
      return inner;
    }

    function materialCard(material) {
      const card = element('article', undefined, `tml-material tml-${currentBook.tone}`);
      card.dataset.materialId = material.id;
      card.tabIndex = -1;
      card.classList.toggle('tml-highlight', material.id === highlightedMaterial);
      const head = element('header');
      const variants = material.variants ?? [];
      const ribbon = element('span', undefined, 'tml-ribbon');
      const languages = variants.map(variant => variant.language || '未設定語種').join('、');
      ribbon.setAttribute('role', 'img');
      ribbon.setAttribute('aria-label', languages || '純中文');
      ribbon.title = languages || '純中文';
      ribbon.append(languageBadge(variants[0]));
      const className = element('h4', material.className || '未分類');
      head.append(ribbon, className);
      if (material.date) {
        const date = element('time', '製作日期 ' + material.date.replaceAll('-', '/'), 'tml-material-date');
        date.dateTime = material.date;
        head.append(date);
      }

      const controls = element('div', undefined, 'tml-material-controls');
      const edit = button('修改詞彙', () => openUpdate(material.id));
      edit.disabled = !variants.some(variant => studentUrl(variant.url));
      controls.append(edit, button('教材資訊', () => showMaterialInfo(material)));
      if (variants.length > 1) {
        controls.append(languageActions(variants, '複製連結', true), languageActions(variants, '預覽', false));
      } else {
        controls.append(...linkAction(variants[0], '複製連結', true), ...linkAction(variants[0], '預覽', false));
      }
      card.append(head, controls);
      return card;
    }

    function linkAction(variant, caption, copying) {
      const url = studentUrl(variant?.url);
      if (!url) {
        const unavailable = button(caption, () => {});
        unavailable.disabled = true;
        return [unavailable];
      }
      if (copying) {
        const manual = element('input');
        manual.readOnly = true;
        manual.hidden = true;
        manual.value = url;
        manual.setAttribute('aria-label', (variant.language || '') + '學生連結');
        const copy = copyLink(url, manual, caption);
        copy.classList.add('tu-primary');
        return [copy, manual];
      }
      const preview = element('a', caption, 'tu-button');
      preview.href = url;
      preview.target = '_blank';
      preview.rel = 'noopener noreferrer';
      return [preview];
    }

    function languageActions(variants, caption, copying) {
      const popover = element('div', undefined, 'tml-language-options');
      popover.popover = 'auto';
      popover.id = 'tml-languages-' + crypto.randomUUID();
      popover.setAttribute('role', 'group');
      popover.setAttribute('aria-label', caption + '語種');
      const trigger = element('button', caption, copying ? 'tu-button tu-primary' : 'tu-button');
      trigger.type = 'button';
      trigger.classList.add('tml-language-trigger');
      trigger.setAttribute('popovertarget', popover.id);
      trigger.disabled = !variants.some(variant => studentUrl(variant.url));
      for (const variant of variants) {
        const language = variant.language || '未設定語種';
        const actions = linkAction(variant, language, copying);
        if (copying) actions[0].dataset.language = language;
        popover.append(...actions);
      }
      popover.addEventListener('beforetoggle', event => {
        if (event.newState !== 'open') return;
        const anchor = trigger.getBoundingClientRect();
        popover.style.left = Math.min(anchor.left, document.documentElement.clientWidth - 220) + 'px';
        if (window.innerHeight - anchor.bottom >= 144) {
          popover.style.top = anchor.bottom + 4 + 'px';
          popover.style.bottom = 'auto';
        } else {
          popover.style.top = 'auto';
          popover.style.bottom = window.innerHeight - anchor.top + 4 + 'px';
        }
      });
      const wrapper = element('div', undefined, 'tml-language-action');
      wrapper.append(trigger, popover);
      return wrapper;
    }

    function render() {
      const paper = element('div', undefined, 'tml-paper');
      if (currentBook) paper.append(bookPage());
      else paper.append(libraryTitle(), selectedDate ? searchResults() : bookshelf());
      panel.replaceChildren(paper, status);
    }

    function savedMaterial(id) {
      const material = library.materials.find(entry => entry.id === id);
      if (!material) return null;
      const book = library.books.find(entry => entry.id === material.bookId);
      return book ? {...material, bookName: book.name} : null;
    }

    function saveLinks({id, bookId, group, className = '', title, date, variants}) {
      const previous = savedMaterial(id);
      if (id && !previous) throw Error('找不到原教材，請重新選擇書籍。');
      const book = library.books.find(entry => entry.id === (previous?.bookId ?? bookId));
      if (!book) throw Error('請先選擇書籍。');
      const material = {
        id: previous?.id ?? crypto.randomUUID(),
        bookId: book.id,
        group: previous?.group ?? group.trim(),
        className: previous?.className ?? className.trim(),
        title, date: previous?.date ?? date, variants
      };
      const materials = previous
        ? library.materials.map(entry => entry.id === id ? material : entry)
        : [...library.materials, material];
      try {
        localStorage.setItem(storageKey, JSON.stringify({...library, materials}));
      } catch {
        throw Error('無法保存到此瀏覽器。學生連結仍可複製，請確認瀏覽器儲存空間後再試。');
      }
      library.materials = materials;
      if (openedDate) render();
      return {...material, bookName: book.name};
    }

    return {
      panel,
      books: () => library.books.map(({id, name}) => ({id, name})),
      savedMaterial,
      studentUrl,
      saveLinks,
      open() {
        if (!openedDate) {
          openedDate = new Date();
          render();
        }
      }
    };
  }

  window.IMITeacherMaterialLibrary = {mount, studentUrl};
})();
