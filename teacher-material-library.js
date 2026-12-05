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
      const materials = library.materials.filter(material => material.bookId === book.id);
      if (materials.length) {
        prepareEditor('移動教材', '確認移動');
        fields.append(element('p', `《${book.name}》還有 ${materials.length} 份教材。請先移動教材，再刪除書籍。`));
        const destinations = library.books.filter(entry => entry !== book);
        if (!destinations.length) {
          fields.append(element('p', '請先新增另一本書籍，再移動教材。'));
          applyEdit = () => '請先新增另一本書籍。';
          save.hidden = true;
          cancel.focus();
          return;
        }
        const label = element('label', '移動到');
        const target = element('select');
        target.name = 'destination';
        target.required = true;
        const placeholder = element('option', '請選擇書籍');
        placeholder.value = '';
        target.append(placeholder);
        for (const entry of destinations) {
          const option = element('option', entry.name);
          option.value = entry.id;
          target.append(option);
        }
        label.append(target);
        fields.append(label);
        applyEdit = values => {
          const destination = destinations.find(entry => entry.id === values.get('destination'));
          if (!destination) return '請選擇要移到哪本書。';
          for (const material of materials) material.bookId = destination.id;
        };
        afterEdit = () => confirmBookRemoval(book);
        target.focus();
        return;
      }

      prepareEditor('刪除書籍', '確認刪除');
      save.classList.add('tml-confirm-delete');
      fields.append(element('p', `要刪除《${book.name}》嗎？`));
      applyEdit = () => {
        if (library.materials.some(material => material.bookId === book.id)) return '請先移動書中的教材。';
        library.books = library.books.filter(entry => entry !== book);
      };
      cancel.focus();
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

    function libraryTitle() {
      const head = element('header', undefined, 'tml-head');
      const title = element('div', undefined, 'tml-head-title');
      title.append(
        element('h2', '教材大廳'),
        element('span', '建置中(未開放)', 'tml-construction'),
        element('span', `${library.books.length} 個書名｜共 ${library.materials.length} 份教材`, 'tml-count')
      );
      head.append(title, dateSearch());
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
      head.append(heading, button('清除日期', () => {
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
