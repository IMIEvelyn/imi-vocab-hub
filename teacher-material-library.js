/* Teacher-side material management preview. Student publishing will be wired separately. */
(() => {
  'use strict';

  const storageKey = 'imi-teacher-material-library-v1';
  const initialBooks = ['時代華語', '來學華語', '自編教材', '視聽華語', '當代中文'];
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
  const tones = ['lavender', 'green', 'peach', 'blue'];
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
      if (Array.isArray(stored?.books) && Array.isArray(stored?.materials)) return stored;
    } catch {
      // An unavailable local store still allows a page-session preview.
    }
    return {
      books: initialBooks.map((name, index) => ({id: String(index + 1), name})),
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

  const shortLanguage = Object.freeze({zh:'中',en:'英',vi:'越',id:'印尼',cs:'捷',ko:'韓',ja:'日',fr:'法',th:'泰',es:'西',fil:'菲',km:'柬'});
  const languageTone = Object.freeze({zh:0,en:1,vi:3,id:2,cs:4,ko:2,ja:3,fr:4,th:1,es:2,fil:3,km:4});

  function languageBadge(variant) {
    const code = variant?.code;
    const text = shortLanguage[code] ?? (variant ? '語' : '中');
    const badge = element('span', text, 'tml-language-badge tml-language-' + (languageTone[code] ?? 0));
    badge.title = variant?.language || (variant ? '未設定語種' : '純中文');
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
          else library.books.push({id: crypto.randomUUID(), name});
        });
      remove.hidden = !book;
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
      const content = element('div', undefined, 'tml-info-content');
      info.replaceChildren(head, content);

      function detail(list, caption, value, action) {
        const row = element('div', undefined, 'tml-info-detail');
        const description = element('dd');
        description.append(element('span', value || '未設定'));
        if (action) description.append(action);
        row.append(element('dt', caption), description);
        list.append(row);
      }

      function showSummary({focusAction, message} = {}) {
        title.textContent = '教材資訊';
        const details = element('dl', undefined, 'tml-info-details');
        const edit = button('修改教材資訊', showEdit);
        const move = button('移動到其他書籍', showMove);
        detail(details, '教材名稱', material.title, edit);
        detail(details, '所在書籍', library.books.find(book => book.id === material.bookId)?.name, move);
        detail(details, '班級分類', material.className || '未分類');
        detail(details, '製作日期', material.date?.replaceAll('-', '/'));
        const sharing = element('details', undefined, 'tml-info-share');
        sharing.append(element('summary', '分享工具'));
        for (const variant of material.variants ?? []) {
          const url = studentUrl(variant.url);
          const row = element('div', undefined, 'tu-row');
          const error = element('p', undefined, 'tu-status');
          error.setAttribute('role', 'status');
          const download = button('下載 QR', () => {
            try {
              makeQR(url, material.title, variant.code, variant.language).download.click();
            } catch {
              error.textContent = '無法產生 QR Code，請使用複製連結分享。';
            }
          });
          download.disabled = !url;
          download.setAttribute('aria-label', variant.language + ' 下載 QR');
          row.append(element('strong', variant.language), download, error);
          sharing.append(row);
        }
        const notice = element('p', message, 'tu-status');
        notice.setAttribute('role', 'status');
        const footer = element('div', undefined, 'tml-info-footer');
        footer.append(button('刪除教材紀錄', () => {
          if (!confirm('確定刪除「' + material.title + '」的教材紀錄？學生網址仍可使用。')) return;
          library.materials = library.materials.filter(entry => entry.id !== material.id);
          info.close();
          persist();
          status.textContent ||= '已刪除教材紀錄。';
          render();
          status.focus();
        }, 'tu-button tml-remove-book'));
        content.replaceChildren(details, notice, sharing, footer);
        if (focusAction) (focusAction === 'move' ? move : edit).focus();
      }

      function showForm(heading, caption, focusAction, apply) {
        title.textContent = heading;
        const form = element('form');
        const fields = element('div', undefined, 'tml-info-fields');
        const error = element('p', undefined, 'tu-status');
        error.setAttribute('role', 'status');
        const cancel = button('取消', () => showSummary({focusAction}));
        const submit = element('button', caption, 'tu-button tu-primary');
        submit.type = 'submit';
        const actions = element('div', undefined, 'tml-info-actions');
        actions.append(cancel, submit);
        form.append(fields, error, actions);
        form.addEventListener('submit', event => {
          event.preventDefault();
          apply(new FormData(form), error);
        });
        content.replaceChildren(form);
        return {fields, submit, error};
      }

      function showEdit() {
        const {fields} = showForm('修改教材資訊', '確認儲存', 'edit', (values, error) => {
          const title = values.get('title').trim();
          if (!title) {
            error.textContent = '請輸入教材名稱。';
            fields.querySelector('input').focus();
            return;
          }
          material.title = title;
          material.date = values.get('date');
          material.group = values.get('group').trim();
          material.className = values.get('className').trim();
          currentGroup = material.group;
          currentClass = null;
          persist();
          render();
          showSummary({focusAction: 'edit', message: status.textContent || '已儲存教材資訊。'});
        });
        appendFields(fields, [
          ['title', '教材名稱', material.title, 'text', true],
          ['date', '日期', material.date, 'date', true],
          ['group', '冊別／課次／主題', material.group],
          ['className', '班級分類', material.className]
        ]);
        fields.querySelector('input').focus();
      }

      function showMove() {
        const {fields, submit, error} = showForm('移動到其他書籍', '確認移動', 'move', values => {
          const destination = library.books.find(book =>
            book.id === values.get('destination') && book.id !== material.bookId);
          if (!destination) return;
          material.bookId = destination.id;
          persist();
          render();
          const message = '已移至〈' + destination.name + '〉';
          status.textContent ||= message;
          showSummary({focusAction: 'move', message: status.textContent});
        });
        const details = element('dl', undefined, 'tml-info-details');
        detail(details, '教材名稱', material.title);
        const route = element('div', undefined, 'tml-info-route');
        const source = element('dl', undefined, 'tml-info-details');
        detail(source, '原書籍', library.books.find(book => book.id === material.bookId)?.name);
        const arrow = element('span', '→', 'tml-info-route-arrow');
        arrow.setAttribute('aria-hidden', 'true');
        const label = element('label', '目標書籍');
        const target = element('select');
        target.name = 'destination';
        target.required = true;
        const placeholder = element('option', '請選擇書籍');
        placeholder.value = '';
        target.append(placeholder);
        for (const book of library.books) {
          if (book.id === material.bookId) continue;
          const option = element('option', book.name);
          option.value = book.id;
          target.append(option);
        }
        submit.disabled = true;
        target.addEventListener('change', () => { submit.disabled = !target.value; });
        target.disabled = target.options.length < 2;
        if (target.disabled) error.textContent = '目前沒有其他書籍可供移動。';
        label.append(target);
        route.append(source, arrow, label);
        fields.append(details, route);
        if (target.disabled) close.focus();
        else target.focus();
      }

      showSummary();
      info.showModal();
      close.focus();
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
      library.books.forEach((book, index) => {
        const tile = element('div', undefined, 'tml-book');
        const count = library.materials.filter(material => material.bookId === book.id).length;
        const open = button('', () => viewBook(book), `tml-book-open tml-${tones[index % tones.length]}`);
        open.append(icon('book-open'), element('strong', book.name), element('span', `${count} 份教材`));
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
        entries.forEach(material => cards.append(materialCard(material, classes.indexOf(material.className))));
        section.append(heading, cards);
        inner.append(section);
      }
      return inner;
    }

    function materialCard(material, index) {
      const card = element('article', undefined, `tml-material tml-${tones[index % tones.length]}`);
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
