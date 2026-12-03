(() => {
  'use strict';
  const copy = (zh, en, separator = ' · ') => window.IMIStudentLanguage?.pair(zh, en, separator) ?? (zh + separator + en);
  const translate = english => window.IMIStudentLanguage?.get(english) ?? english;
  const byId = id => document.getElementById(id);

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function button(text) {
    const control = node('button', 'hive-control', text);
    control.type = 'button';
    return control;
  }

  function confirmButton() {
    const control = button('');
    control.type = 'submit';
    control.append(bilingual('確定', 'Confirm'));
    return control;
  }

  function activityLink(label, activity) {
    const link = node('a', 'hive-control', label);
    const url = new URL(location.href);
    if (activity) url.searchParams.set('activity', activity);
    else url.searchParams.delete('activity');
    url.searchParams.delete('name');
    link.href = url.href;
    return link;
  }

  function activityLabel(label, english, activity) {
    const labelGroup = node('span', 'hive-activity-caption');
    const translation = node('span', '', translate(english));
    translation.lang = window.IMIStudentLanguage?.language || 'en';
    translation.hidden = !translation.textContent;
    labelGroup.append(node('strong', '', label), translation);

    const ribbon = node('span', 'hive-notebook-ribbon');
    ribbon.setAttribute('aria-hidden', 'true');
    if (activity === 'pairing' || activity === 'typing') {
      const thumbnail = node('img');
      thumbnail.src = activity === 'pairing'
        ? 'assets/hive-matching-icon.svg?v=twemoji-20261201'
        : 'assets/hive-keyboard-thumb.webp';
      thumbnail.alt = '';
      ribbon.append(thumbnail);
    } else {
      ribbon.append(node('span', activity === 'listening' ? 'hive-speaker-mark' : 'hive-book-pages'));
    }
    return [ribbon, labelGroup];
  }

  function activityCard(label, english, activity) {
    const card = activityLink('', activity);
    card.classList.add('hive-activity-card', 'hive-notebook-note', 'hive-note-' + activity);
    const arrow = node('span', 'hive-activity-arrow', '›');
    arrow.setAttribute('aria-hidden', 'true');
    card.append(...activityLabel(label, english, activity), arrow);
    return card;
  }

  function notebookHeading(data) {
    const header = node('header', 'hive-notebook-heading');
    header.append(node('h1', '', data.mName || 'IMI 華語練習'));
    return header;
  }

  function courseDate(value) {
    return value.trim().replace(/^(\d{4})-(\d{2})-(\d{2})$/, (_, year, month, day) =>
      year + ' 年 ' + Number(month) + ' 月 ' + Number(day) + ' 日');
  }

  function teacherLabel(name) {
    const label = node('span', 'hive-teacher-label');
    const icon = node('img');
    icon.src = 'assets/teacher-chalkboard.svg';
    icon.alt = '';
    label.append(icon, node('span', '', name.trim()));
    return label;
  }

  function teacherPortrait(kind, className) {
    const portrait = node('img', className);
    portrait.src = 'assets/evelyn-' + kind + '.webp';
    portrait.alt = '';
    return portrait;
  }

  function addLobbyPortrait(header) {
    const figure = node('figure', 'hive-lobby-portrait');
    const caption = node('figcaption');
    const credit = node('span', '', 'Teacher Evelyn');
    credit.lang = 'en';
    caption.append(node('span', 'hive-tea-invitation', '喝杯臺灣茶'), credit);
    figure.append(teacherPortrait('tea'), caption);
    const rows = [...header.children];
    header.append(figure);

    function fitPortrait() {
      const range = document.createRange();
      const edge = header.getBoundingClientRect().right;
      const firstTop = rows[0].getBoundingClientRect().top;
      let textRight = header.getBoundingClientRect().left;
      for (const row of rows) {
        const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          range.selectNodeContents(walker.currentNode);
          for (const rect of range.getClientRects()) {
            if (rect.top - firstTop < 80) textRight = Math.max(textRight, rect.right);
          }
        }
      }
      const gap = edge - textRight - 6;
      const separateRow = gap < caption.offsetWidth;
      const height = rows.at(-1).getBoundingClientRect().bottom - firstTop + 15;
      const availableWidth = Math.min(gap, (height - caption.offsetHeight) * 1122 / 1402);
      header.classList.toggle('hive-lobby-portrait-row', separateRow);
      figure.style.setProperty('--tea-width', (separateRow ? 40 : Math.min(60, Math.max(30, Math.floor(availableWidth)))) + 'px');
    }

    new ResizeObserver(fitPortrait).observe(header);
    document.fonts?.ready.then(fitPortrait);
  }

  function notebookArtwork() {
    const artwork = node('div', 'hive-notebook-art');
    const signature = '@ Made by IMI Teacher Studio';
    const brand = node('a', 'hive-notebook-brand');
    brand.href = 'https://imiteacherevelyn.wixsite.com/mandarin-hub';
    brand.target = '_blank';
    brand.rel = 'noopener noreferrer';
    brand.setAttribute('aria-label', signature + ' · IMI 墨水心華語學堂（另開分頁）');
    const logo = node('img');
    logo.src = 'assets/hive-notebook-logo.webp';
    logo.alt = '';
    logo.width = 288;
    logo.height = 138;
    const credit = node('span', '', signature);
    credit.lang = 'en';
    brand.append(logo, credit);
    artwork.append(brand, gardenMascots());
    return artwork;
  }

  function gardenMascots() {
    const illustration = node('img', 'hive-garden-mascots');
    illustration.src = 'assets/hive-garden-completion.webp';
    illustration.alt = '';
    return illustration;
  }

  function addActivityLink(parent) {
    const back = activityLink(copy('← 返回', 'Back', ' '), '');
    parent.prepend(back);
  }

  function materialIcon(symbol) {
    const icon = node('span', 'hive-material-icon', symbol);
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  }

  function materialCard(data, compact = false) {
    const card = node('section', 'hive-material-card' + (compact ? ' hive-material-compact' : ''));
    card.setAttribute('aria-label', '教材資訊');
    if (data.mName) {
      const title = node(compact ? 'strong' : 'h1', 'hive-material-title', data.mName);
      if (compact) title.prepend(materialIcon('📚'));
      title.title = data.mName;
      card.append(title);
    }
    if (compact) {
      card.tabIndex = 0;
      if (data.tName?.trim()) card.append(teacherLabel(data.tName));
      const student = node('span', 'hive-material-student');
      student.hidden = true;
      card.append(student);
      return card;
    }
    const tags = node('div', 'hive-material-tags');
    const student = node('span', 'info-tag hive-material-student');
    student.hidden = true;
    tags.append(student);
    for (const [icon, label, value] of [['🎓', '學生／班級', data.cName], ['👩‍🏫', '老師', data.tName]]) {
      if (!value) continue;
      const text = icon + ' ' + value;
      const tag = node('span', 'info-tag', text);
      tag.title = label + ' ' + value;
      if (label === '學生／班級') tag.classList.add('hive-material-class');
      tags.append(tag);
    }
    if (tags.children.length > 1 || compact) card.append(tags);
    return card;
  }

  function showIdentity(material, teacherEntry, name) {
    const identity = LearningRecord.resolveIdentity(teacherEntry, name);
    const student = material.querySelector('.hive-material-student');
    student.textContent = identity.studentName;
    if (identity.studentName && material.classList.contains('hive-material-compact')) {
      student.prepend(materialIcon('👤'));
    }
    student.title = identity.studentName;
    student.hidden = false;
    return identity.studentName;
  }

  function displayControls({hasForeign, language, changed}) {
    const controls = node('div', 'hive-header-controls hive-display-controls');
    controls.setAttribute('aria-label', '顯示選項');
    if (hasForeign) {
      const foreign = button();
      const sync = () => updateTranslationControl(foreign, language || '外語');
      sync();
      foreign.onclick = () => {
        toggleTranslation();
        sync();
        changed();
      };
      controls.append(foreign);
    }
    for (const id of ['btnPy', 'btnZy']) {
      const annotation = byId(id);
      controls.append(annotation);
      annotation.addEventListener('click', changed);
    }
    controls.hidden = !hasForeign && (studentTestMode || (!annotationAvailable.py && !annotationAvailable.zy));
    return controls;
  }

  function availableActivities(data) {
    const {typing,listening} = data;
    return [(!typing && !listening || typing?.pairing || listening?.pairing) && 'pairing', typing && 'typing', listening && 'listening'].filter(Boolean);
  }

  function leaveActivity(data) {
    window.IMISpeech?.stop();
    location.replace(activityLink('', '').href);
  }

  function makeReviewCards(words, {pinyin, zhuyin, foreign}) {
    const cards = node('ul', 'listen-review-cards');
    const status = node('p', 'hive-review-status');
    status.hidden = true;
    status.setAttribute('role', 'status');
    let playing, generation = 0;
    function reset() {
      generation++;
      if (playing) {
        playing.removeAttribute('data-playing');
        window.IMISpeech.stop();
        playing = null;
      }
      status.hidden = true;
    }
    for (const word of words) {
      const card = node('li','listen-review-card');
      const term = node('div','listen-review-term');
      for (const tile of word.tiles) {
        const unit = node('span','review-unit');
        unit.append(node('span','review-hz',tile.zh));
        if (zhuyin && tile.zy.length) {
          const annotation = node('span','review-annotation');
          const symbols = node('span','review-symbols');
          symbols.append(...tile.zy.map(symbol=>node('span','',symbol)));
          annotation.append(symbols);
          if (tile.tone) annotation.append(node('span','review-tone'+(tile.tone==='˙'?' light':''),tile.tone));
          unit.append(annotation);
        }
        term.append(unit);
      }
      const reading = pinyin ? word.tiles.map(tile=>tile.py).filter(Boolean).join(' ') : '';
      if (reading) card.append(node('div','listen-review-pinyin',reading));
      card.append(term);
      if (foreign && word.native) card.append(node('div','listen-review-foreign',word.native));
      const speaker = button('🔊');
      speaker.classList.add('hive-review-speaker');
      speaker.setAttribute('aria-label', copy('播放', 'Play', ' / ') + ' ' + word.str);
      speaker.onclick = () => {
        reset();
        const token = generation;
        playing = speaker;
        speaker.setAttribute('data-playing', '');
        const finish = failed => {
          if (token !== generation) return;
          speaker.removeAttribute('data-playing');
          playing = null;
          if (failed) {
            status.textContent = copy('請再點一次喇叭', 'Tap to retry', ' · ');
            status.hidden = false;
          }
        };
        try {
          playAudio(word.speechPlan || word.ttsStr || word.str, {end:()=>finish(false),error:()=>finish(true)});
        } catch (_) {
          finish(true);
        }
      };
      card.append(speaker);
      cards.append(card);
    }
    return {cards,status,reset};
  }

  const activityNames = {
    pairing: ['詞序配對', 'Match', '⬢'],
    typing: ['打字練習', 'Type', '⌨'],
    listening: ['聽音辨字', 'Listen', '🔊']
  };

  function bilingual(zh, en) {
    const label = node('span', 'hive-bilingual');
    const english = node('small', '', translate(en));
    english.lang = window.IMIStudentLanguage?.language || 'en';
    english.hidden = !english.textContent;
    label.append(node('span', '', zh), english);
    return label;
  }

  function makeNeededReview(words) {
    const unique = [...new Map(words.map(word => [word.text.normalize(), word])).values()];
    if (!unique.length) return null;
    const section = node('section', 'hive-needed-review');
    const heading = node('h2');
    heading.append(bilingual('加油💪，需要複習的詞彙：' + unique.length, 'Words to review'));
    const view = makeReviewCards(unique.map(word => ({
      str:word.text, tiles:word.tiles, native:word.translation,
      speechPlan:word.speechPlan, ttsStr:word.ttsText
    })), {pinyin:true, zhuyin:true, foreign:true});
    section.append(heading, view.cards, view.status);
    return {section, reset:view.reset};
  }

  function recentReviewPriorities(records) {
    const priorities = new Map();
    for (const [activity] of Object.values(activityNames)) {
      const recent = records.filter(record => record.metadata.activityName === activity &&
        !record.incomplete && record.completedWords === record.totalWords).slice(0, 3);
      const latestByWord = new Map();
      for (const record of recent) {
        if (!Array.isArray(record.reviewWords)) continue;
        const errors = new Set(record.reviewWords.map(word => word.text.normalize()));
        for (const name of errors) {
          if (!latestByWord.has(name)) latestByWord.set(name, {count: 0, date: record.completedAt});
          const latest = latestByWord.get(name);
          if (latest) latest.count++;
        }
        // Older typing records did not capture wrong submissions for completed words.
        if (activity === '打字練習' && !record.typingReviewTracked) continue;
        for (const word of record.vocabulary || []) {
          const name = word.text.normalize();
          if (!latestByWord.has(name)) latestByWord.set(name, null);
        }
      }
      for (const [name, latest] of latestByWord) {
        if (!latest) continue;
        const previous = priorities.get(name);
        if (!previous || latest.count > previous.count ||
            (latest.count === previous.count && latest.date > previous.date)) {
          priorities.set(name, latest);
        }
      }
    }
    return priorities;
  }

  function appendHistory(chooser, records, data, available, identityText) {
    if (!records.length) return;
    const history = node('section', 'hive-lobby-history');
    const heading = node('h2');
    const label = bilingual('▤ 練習的紀錄', 'Practice history');
    label.classList.add('hive-history-report-title');
    const row = label.firstElementChild;
    row.classList.add('hive-history-report-heading-row');
    if (identityText) {
      const identity = node('span', 'hive-history-report-identity', identityText);
      identity.title = identityText;
      row.append(identity);
    }
    heading.append(label);
    const summary = node('header', 'hive-history-report-header');
    const report = button('');
    report.classList.add('hive-history-report-button');
    report.append(bilingual('繳交作業', 'Submit Homework'));
    summary.append(heading, report);
    const table = node('table');
    const header = table.createTHead().insertRow();
    for (const [zh, en] of [['活動','Activity'], ['次數','Times'], ['練習結果','Result'], ['成果','Details']]) {
      const cell = node('th');
      cell.scope = 'col';
      cell.append(bilingual(zh, en));
      header.append(cell);
    }
    const body = table.createTBody();
    const counts = new Map();
    const attempts = new Map();
    for (const record of [...records].reverse()) {
      const name = record.metadata.activityName;
      const count = (counts.get(name) || 0) + 1;
      counts.set(name, count);
      attempts.set(record.id, count);
    }
    for (const record of records) {
      const labels = Object.values(activityNames).find(([zh]) => zh === record.metadata.activityName);
      if (!labels) continue;
      const row = body.insertRow();
      row.insertCell().append(bilingual(labels[2] + ' ' + labels[0], labels[1]));
      row.insertCell().textContent = attempts.get(record.id);
      const result = row.insertCell();
      result.append(node('strong', '', record.completedWords + '/' + record.totalWords));
      if (record.incomplete) result.append(bilingual('未完成', 'Incomplete'));
      const view = button('');
      view.append(bilingual('◉ 查看', 'View'));
      view.onclick = () => LearningRecord.openHistory(record, view);
      row.insertCell().append(view);
    }
    history.append(summary, table, bilingual('紀錄保存在此裝置', 'Saved on this device'));
    chooser.append(history);

    const priorities = recentReviewPriorities(records);
    const vocabulary = IMIStudentVocabulary.read(data.vText, true);
    const words = vocabulary
      .map(word => ({word, priority:priorities.get(word.str.normalize())}))
      .filter(({priority}) => priority)
      .sort((a, b) => b.priority.count - a.priority.count || b.priority.date.localeCompare(a.priority.date))
      .map(({word}) => ({text:word.str, tiles:word.tiles, translation:word.native, speechPlan:word.speechPlan}));
    const reportStatus = node('p', 'hive-history-report-status');
    reportStatus.setAttribute('role', 'status');
    reportStatus.hidden = true;
    summary.append(reportStatus);
    report.onclick = async () => {
      report.disabled = true;
      reportStatus.hidden = true;
      try {
        await loadImiScript('student-report.js?v=6');
        await window.IMIPracticeReport.open({
          title: data.mName || 'IMI 華語練習',
          identity: identityText,
          studentName: LearningRecord.studentName(),
          script: IMIChineseFont.detect(vocabulary.map(word => ({word:word.str}))),
          activities: available.map(key => ({key, label: activityNames[key][0], count: counts.get(activityNames[key][0]) || 0})),
          records: records.map(record => ({...record, attempt:attempts.get(record.id)})),
          reviewWords: [...new Map(words.map(word => [word.text.normalize(), word.text])).values()]
        });
      } catch (error) {
        console.error(error);
        reportStatus.textContent = copy('無法開啟總紀錄，請再試一次', 'Please try again', ' · ');
        reportStatus.hidden = false;
      } finally {
        report.disabled = false;
      }
    };
    const review = makeNeededReview(words);
    if (review) {
      chooser.append(review.section);
      window.addEventListener('pagehide', review.reset);
      document.getElementById('winModal').addEventListener('focusin', review.reset);
    }
  }

  function showLobby(data, available, reviewing) {
    const chooser = node('main', 'hive-picker hive-garden-lobby');
    if (reviewing) {
      chooser.append(materialCard(data));
      addActivityLink(chooser);
      const heading = node('h2', 'listen-review-heading', copy('詞彙學習卡', 'Word cards', ' · '));
      const view = makeReviewCards(IMIStudentVocabulary.read(data.vText), {
        pinyin:!studentTestMode, zhuyin:!studentTestMode, foreign:studentForeignEnabled
      });
      chooser.classList.add('hive-review-page');
      chooser.append(heading, view.cards, view.status);
      window.addEventListener('pagehide', view.reset);
    } else {
      chooser.classList.add('hive-notebook', 'hive-progress-lobby');
      const records = LearningRecord.history();
      const trail = node('nav', 'hive-notebook-activities');
      trail.setAttribute('aria-label', copy('練習活動', 'Activities', ' / '));
      trail.append(activityCard('詞彙學習卡','Word cards','review'));
      for (const activity of available) {
        const [label, english] = activityNames[activity];
        const card = activityCard(label, english, activity);
        const entries = records.filter(record => record.metadata.activityName === label);
        const done = entries.some(record => !record.incomplete);
        const status = done ? ['已完成', 'Done'] : entries.length
          ? ['未完成', 'Incomplete'] : ['○ 尚未練習', 'Not started'];
        const badge = node('span','hive-lobby-status');
        const statusLine = bilingual(...status);
        const statusGroup = node('span', 'hive-lobby-status-group');
        if (entries.length) {
          const mark = node('span', 'hive-lobby-status-mark ' + (done ? 'is-star' : 'is-half-circle'));
          mark.setAttribute('aria-hidden', 'true');
          statusGroup.append(mark);
        }
        statusGroup.append(statusLine);
        badge.append(statusGroup);
        if (done) {
          badge.classList.add('is-done');
          const latest = entries.find(record => !record.incomplete);
          const seconds = latest.startedAt ? Math.floor((Date.parse(latest.completedAt) - Date.parse(latest.startedAt)) / 1000) : NaN;
          if (Number.isFinite(seconds) && seconds >= 0) {
            const duration = node('span', '', '🕒 ' + (seconds >= 60 ? Math.floor(seconds / 60) + ' 分鐘 ' : '') + seconds % 60 + ' 秒');
            duration.className = 'hive-lobby-duration';
            badge.prepend(duration);
          }
        }
        card.querySelector('.hive-activity-arrow').replaceWith(badge);
        trail.append(card);
      }
      const header = notebookHeading(data);
      const subtitle = translate('Vocabulary practice');
      if (subtitle) header.querySelector('h1').append(node('small', 'hive-material-english', subtitle));
      const studentName = LearningRecord.studentName();
      const teacher = String(data.tName || '').trim();
      const dateLabel = courseDate(data.dStr || '');
      const teacherLine = node('p', 'hive-lobby-teacher');
      if (teacher) teacherLine.append(teacherLabel(teacher));
      if (teacher && dateLabel) teacherLine.append(' · ');
      if (dateLabel) teacherLine.append(node('span','hive-course-date',dateLabel));
      if (teacherLine.childNodes.length) header.append(teacherLine);
      const identity = LearningRecord.resolveIdentity(data.cName, studentName);
      const identityText = [identity.className, identity.studentName].filter(Boolean).join(' · ');
      if (identityText) header.append(node('p','hive-lobby-identity',identityText));
      addLobbyPortrait(header);
      chooser.append(header, trail);
      appendHistory(chooser, records, data, available, identityText);
      chooser.append(notebookArtwork());
      window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
    }
    document.title = (data.mName || 'IMI 華語練習') + (reviewing ? ' · 詞彙學習卡' : '');
    byId('gameContainer').style.display = 'none';
    document.body.append(chooser);
  }

  function route(data) {
    for (const config of [data.typing,data.listening]) {
      if (config !== undefined && (!config || typeof config.pairing !== 'boolean')) {
        throw Error('練習活動設定不完整，請向老師取得完整連結。');
      }
    }
    const available = availableActivities(data);
    const params = new URLSearchParams(location.search);
    if (!LearningRecord.studentName()) {
      showNamePage(data, available);
      return true;
    }
    const requested = params.get('activity');
    const reviewing = requested === 'review';
    const activity = available.includes(requested) ? requested : '';
    if (activity) applyStudentDisplayMode(data, activity);
    if (activity === 'pairing') return false;
    if (activity === 'typing') {
      LearningRecord.setMetadata(data, '打字練習');
      mount(data);
    } else if (activity === 'listening') {
      LearningRecord.setMetadata(data, '聽音辨字');
      IMIHiveListening.mount(data, {node,button,confirmButton,materialCard,addActivityLink,showIdentity,makeReviewCards,displayControls}, true);
    } else {
      showLobby(data, available, reviewing);
    }
    return true;
  }

  // Consume distinct cards, so repeated characters still require a card for each occurrence.
  function matchingCards(word, cards) {
    const available = [...cards], matched = [];
    for (const tile of word.tiles) {
      const index = available.findIndex(card => card.zh === tile.zh);
      if (index === -1) return [];
      matched.push(available.splice(index, 1)[0]);
    }
    return matched;
  }

  function shuffled(cards) {
    const result = [...cards];
    for (let index = result.length - 1; index > 0; index--) {
      const target = Math.floor(Math.random() * (index + 1));
      [result[index], result[target]] = [result[target], result[index]];
    }
    return result;
  }

  const hexX = ({column, level}) => column * 2 + level % 2;
  const sameCell = (first, second) => first.column === second.column && first.level === second.level;
  function dropCells(cards, includeSingleSupport = false) {
    const top = cards.reduce((level, card) => Math.max(level, card.level), 0);
    const supported = [], singleSupport = [];
    for (let level = 0; level <= top + 1; level++) {
      for (let column = 0; column < 5 - level % 2; column++) {
        const cell = {column, level};
        if (cards.some(card => sameCell(cell, card))) continue;
        if (!level) {
          supported.push(cell);
          continue;
        }
        const below = cards.filter(card => card.level === level - 1 && Math.abs(hexX(card) - hexX(cell)) === 1).length;
        if (below === 2) supported.push(cell);
        else if (below === 1) singleSupport.push(cell);
      }
    }
    if (includeSingleSupport) return [...supported, ...singleSupport];
    return supported.length ? supported : singleSupport;
  }

  function nextCell(cards, wordId, openingIndex) {
    const available = dropCells(cards);
    const separated = dropCells(cards, true).filter(cell => cards.every(card => {
      if (card.wordId !== wordId) return true;
      const vertical = Math.abs(card.level - cell.level), horizontal = Math.abs(hexX(card) - hexX(cell));
      return vertical > 1 || horizontal > (vertical === 0 ? 2 : 1);
    }));
    const supportedAndSeparated = separated.filter(cell => available.some(other => sameCell(cell, other)));
    const pool = supportedAndSeparated.length ? supportedAndSeparated : separated.length ? separated : available;
    if (openingIndex === 0) {
      const middle = pool.find(cell => cell.level === 0 && cell.column === 2);
      if (middle) return middle;
    }
    if (openingIndex === 3) {
      const nested = pool.find(cell => cell.level === 1);
      if (nested) return nested;
    }
    const lowest = Math.min(...pool.map(cell => cell.level));
    const choices = pool.filter(cell => cell.level === lowest);
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function tileElement(card, hanziOnly) {
    const wrapper = node('div', 'tile-wrapper hive-tile tone-' + card.toneCode + '-wrap');
    const tile = node('div', 'tile tone-' + card.toneCode);
    if (hanziOnly) {
      tile.append(node('span', 'hive-hanzi hive-hanzi-only', card.zh));
      wrapper.append(tile);
      return wrapper;
    }
    tile.append(tileReading(card));
    wrapper.append(tile);
    return wrapper;
  }

  function tileReading(card) {
    const reading = node('span', 'hive-reading');
    if (card.py) reading.append(node('span', 'hive-pinyin', card.py));
    const line = node('span', 'hive-hanzi-line');
    line.append(node('span', 'hive-hanzi', card.zh));
    if (card.zy.length) {
      const phonetic = node('span', 'hive-phonetic');
      const column = node('span', 'hive-zhuyin');
      if (card.tone === '˙') column.append(node('span', 'hive-light-tone', card.tone));
      for (const symbol of card.zy) column.append(node('span', '', symbol));
      phonetic.append(column);
      if (card.tone && card.tone !== '˙') phonetic.append(node('span', 'hive-tone', card.tone));
      line.append(phonetic);
    }
    reading.append(line);
    return reading;
  }

  // A round counts a card entering the board, never a submitted answer.
  function missingTiles(word, cards) {
    const available = [...cards], missing = [];
    for (const tile of word.tiles) {
      const index = available.findIndex(card => card.zh === tile.zh);
      if (index < 0) missing.push(tile);
      else available.splice(index, 1);
    }
    return missing;
  }

  function openingQueue(words, queue) {
    const size = Math.min(5, queue.length);
    let best = queue.slice(0, size), bestScore = -Infinity;
    function consider(cards) {
      const complete = words.filter(word => matchingCards(word, cards).length);
      const used = new Set(complete.flatMap(word => matchingCards(word, cards)));
      const spare = cards.some(card => !used.has(card));
      const valid = complete.length <= 2 && spare;
      const score = (valid ? 1000 : 0) + (spare ? 100 : 0) - Math.max(0, complete.length - 2) * 100 + Math.min(2, complete.length) * 10;
      if (score > bestScore) { best = cards; bestScore = score; }
      return valid && complete.length === 2;
    }
    // Construct complete groups first, then a spare, rather than relying on a
    // lucky five-card draw from a large lesson. Validate cross-word matches too.
    const order = shuffled(words);
    outer: for (const first of order) {
      const group = matchingCards(first, queue);
      if (!group.length || group.length >= size) continue;
      for (const second of [null, ...order.filter(word => word !== first)]) {
        const rest = queue.filter(card => !group.includes(card));
        const next = second ? matchingCards(second, rest) : [];
        if (second && !next.length || group.length + next.length >= size) continue;
        const seed = [...group, ...next], pool = queue.filter(card => !seed.includes(card));
        for (let attempt = 0; attempt < Math.min(12, pool.length); attempt++) {
          const extra = pool.slice(attempt).concat(pool.slice(0, attempt)).slice(0, size - seed.length);
          if (consider([...seed, ...extra])) break outer;
        }
      }
    }
    if (bestScore < 1000) {
      for (let attempt = 0; attempt < 80; attempt++) if (consider(shuffled(queue).slice(0, size))) break;
    }
    const opening = shuffled(best);
    return [...opening, ...queue.filter(card => !best.includes(card))];
  }

  function chooseDrop(words, cards, queue, count, pending) {
    if (!queue.length) return {index:-1, pending:null};
    if (count < 7) return {index:0, pending:null}; // five opening cards + two rounds
    const feasible = word => {
      const missing = missingTiles(word, cards);
      return missing.length && !missingTiles({tiles:missing}, queue).length ? missing : null;
    };
    // An exception chain is recomputed after every answer; stale cards are never
    // assumed to remain on the board. Three-or-more-character words use this too.
    const candidates = words.map(word => ({word, missing:feasible(word)})).filter(item => item.missing);
    const chain = candidates.find(item => item.word === pending);
    const immediate = chain?.missing.length === 1 ? chain : candidates.find(item => item.missing.length === 1);
    if (immediate) return {index:queue.findIndex(card => card.zh === immediate.missing[0].zh), pending:null};
    if (chain) return {index:queue.findIndex(card => card.zh === chain.missing[0].zh), pending:chain.word};
    candidates.sort((a,b) => a.missing.length - b.missing.length);
    const target = candidates[0];
    if (target) return {index:queue.findIndex(card => card.zh === target.missing[0].zh), pending:target.word};
    // Every unfinished word is already complete on the board. Do not add an
    // unrelated card; the next answer will re-run scheduling.
    return {index:-1, pending:null};
  }

  function mount(data) {
    const config = data.typing;
    const marqueeScaffolding = studentForeignEnabled;
    const vocabulary = IMIStudentVocabulary.read(data.vText);
    if (!vocabulary.length) throw Error('找不到可使用的詞彙。');
    validWords = vocabulary;
    document.title = (data.mName || 'IMI 華語練習') + ' · 打字練習';
    document.body.classList.add('imi-hive-typing');
    byId('gameContainer').style.display = 'none';

    const game = node('main', 'hive-game hive-typing-game');
    const stackLimit = 5;
    game.setAttribute('aria-label', '打字練習');
    game.tabIndex = -1;
    const script = IMIChineseFont.detect(vocabulary.map(word => ({word: word.str})));
    game.style.setProperty('--hive-hanzi-font', script === 'simplified' ? 'IMIPDFSimplified' : 'IMIPDFTraditional');
    const header = node('header', 'hive-header');
    addActivityLink(header);
    const tally = button('');
    tally.classList.add('hive-tally');
    tally.setAttribute('aria-label', '小星星助手');
    tally.setAttribute('aria-live', 'polite');
    const tallyText = node('span');
    const finger = byId('starBtn').querySelector('.finger-guide').cloneNode(true);
    finger.setAttribute('aria-hidden', 'true');
    tally.append(tallyText, finger);

    const dropIntervals = [800, 1000, 1500, 2000, 2500];
    let interval = dropIntervals.includes(config.dropInterval) ? config.dropInterval : 1000;

    const board = node('section', 'hive-board');
    board.setAttribute('aria-label', '蜂巢盤面');
    board.style.setProperty('--hive-stack-rows', stackLimit);
    const welcomeHost = node('div', 'hive-welcome-host');
    welcomeHost.hidden = true;
    const stackEdge = node('div', 'hive-stack-edge');
    const capacity = node('div', 'hive-capacity');
    capacity.setAttribute('role', 'meter');
    capacity.setAttribute('aria-label', '蜂巢剩餘層數');
    capacity.setAttribute('aria-valuemin', '0');
    capacity.setAttribute('aria-valuemax', stackLimit);
    const capacitySlots = Array.from({length: stackLimit}, () => node('span', 'hive-capacity-slot'));
    capacity.append(...capacitySlots);
    const honey = node('span', 'hive-capacity-honey');
    const warning = node('span', 'hive-capacity-warning', '!');
    honey.setAttribute('aria-hidden', 'true');
    warning.setAttribute('aria-hidden', 'true');
    stackEdge.append(honey, capacity, warning);
    board.append(gardenMascots(), stackEdge, welcomeHost, byId('bigStarFeedback'));
    const entry = node('section', 'hive-entry');
    const marquee = node('div', 'hive-marquee');
    marquee.setAttribute('aria-label', '教材詞彙');
    const track = node('div', 'hive-track');
    marquee.append(track);
    const form = node('form', 'hive-form');
    const input = node('input', 'hive-input');
    input.placeholder = copy('打字', 'Typing', ' ');
    input.setAttribute('aria-label', copy('打字', 'Typing', ' '));
    input.autocomplete = 'off';
    input.enterKeyHint = 'done';
    input.required = true;
    const submit = confirmButton();
    submit.addEventListener('mousedown', event => {
      if (event.button === 0 && document.activeElement === input) event.preventDefault();
    });
    form.append(input, submit);
    const candidates = node('div', 'hive-answer-candidates');
    candidates.hidden = true;
    candidates.setAttribute('aria-label', '請選擇詞彙');
    entry.append(marquee, form, candidates);
    const keyboard = IMIHiveKeyboard.mount(input, form, entry);
    const groupReadings = IMIHiveKeyboard.readingsByGroup(data.vText);
    const message = node('p', 'hive-message');
    message.hidden = true;
    message.setAttribute('role', 'status');
    entry.append(message);

    const hasForeign = studentForeignEnabled && vocabulary.some(word => word.native);
    transVisible = hasForeign;
    byId('btnTrans').style.display = hasForeign ? '' : 'none';
    function updateMarquee() {
      if (!remaining.length) {
        track.replaceChildren();
        marquee.hidden = true;
        return;
      }
      marquee.hidden = false;
      const cycle = node('div', 'hive-cycle');
      for (let repeat = 0; repeat < Math.ceil(8 / remaining.length); repeat++) {
        for (const word of remaining) {
          const item = node('span', 'hive-marquee-item');
          if (marqueeScaffolding && (pinyinVisible || zhuyinVisible)) {
            item.classList.add('hive-marquee-annotated');
            item.append(...word.tiles.map(tileReading));
          } else {
            item.textContent = word.str;
          }
          if (transVisible && word.native) item.append(node('small', '', '(' + word.native + ')'));
          const separator = node('span', 'hive-separator', '✦');
          separator.setAttribute('aria-hidden', 'true');
          if (repeat) item.setAttribute('aria-hidden', 'true');
          cycle.append(item, separator);
        }
      }
      const duplicate = cycle.cloneNode(true);
      duplicate.setAttribute('aria-hidden', 'true');
      track.replaceChildren(cycle, duplicate);
      track.style.setProperty('--hive-marquee-time', Math.max(12, cycle.scrollWidth / 45) + 's');
    }
    const tiles = vocabulary.flatMap(word => word.tiles);
    annotationAvailable = {
      py: tiles.some(tile => tile.py),
      zy: tiles.some(tile => tile.zy.length)
    };
    // Previously issued links may specify an initial annotation. New links default to Hanzi.
    pinyinVisible = config.pinyin === true;
    zhuyinVisible = config.zhuyin === true;
    const controls = displayControls({hasForeign, language:data.lang, changed:updateMarquee});
    if (config.allowSpeedChange === true) {
      header.classList.add('hive-speed-row');
      const actions = node('div', 'hive-header-actions');
      const speed = node('label', 'hive-control hive-speed');
      const icon = node('span', 'hive-speed-icon');
      const caption = node('span', 'hive-speed-caption', copy('速度', 'Speed', ' · '));
      icon.setAttribute('aria-hidden', 'true');
      caption.setAttribute('aria-hidden', 'true');
      const select = node('select');
      select.setAttribute('aria-label', copy('掉卡速度', 'Drop speed', ' · '));
      for (const milliseconds of dropIntervals) {
        const option = node('option', '', milliseconds / 1000 + ' 秒 · ' + milliseconds / 1000 + ' s');
        option.value = String(milliseconds);
        select.append(option);
      }
      select.value = String(interval);
      select.addEventListener('change', () => {
        interval = Number(select.value);
      });
      speed.append(icon, caption, select);
      actions.append(speed, tally);
      header.append(actions);
    } else {
      header.append(tally);
    }
    const material = materialCard(data, true);
    const playArea = node('div', 'hive-play-area');
    const playContent = node('div', 'hive-play-content');
    playContent.append(header, material, controls, board);
    playArea.append(playContent);
    game.append(playArea, entry);
    document.body.append(game);
    syncAnnotationVisibility();

    const viewport = window.visualViewport;
    let viewportHeight;
    function resizeWelcome() {
      const welcomeScale = Math.min(1, game.clientWidth / 900, board.clientWidth / 800, board.clientHeight / 470);
      welcomeHost.style.setProperty('--welcome-scale', welcomeScale);
      welcomeHost.style.height = board.clientHeight / Math.max(welcomeScale, .01) + 'px';
    }
    function resize() {
      // Pinch zoom changes the visual viewport without changing the game layout.
      if (viewport && Math.abs(viewport.scale - 1) > .02) return;
      const height = Math.floor(viewport?.height ?? innerHeight);
      const top = Math.max(0, Math.floor(viewport?.offsetTop ?? 0));
      const keyboardOpening = viewportHeight > height && document.activeElement === input;
      viewportHeight = height;
      game.style.setProperty('--hive-height', height + 'px');
      game.style.setProperty('--hive-top', top + 'px');
      game.classList.toggle('hive-compact', height < 300);
      game.classList.toggle('hive-short-entry', height < 500);
      if (keyboardOpening) playArea.scrollTop = playArea.scrollHeight;
      resizeWelcome();
    }
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    window.addEventListener('resize', resize);
    new ResizeObserver(resizeWelcome).observe(board);
    resize();

    const boardCards = [];
    let remaining, queue, pendingWords, messageTimer, composing = false;
    let hintTimer, hintUsed = false;
    let playing = false, closeStar, activeDrop = null;
    let studentName = '';
    let dropTimer, dropDueAt, waitToDrop, dropCount, pendingDropWord;
    const settledCards = () => boardCards.filter(card => card.landed);
    const answerCards = () => activeDrop?.appeared ? boardCards : settledCards();
    const dropAppearance = new IntersectionObserver(entries => {
      const drop = activeDrop;
      if (!drop || !entries.some(entry => entry.target === drop.card.element && entry.intersectionRatio >= .01)) return;
      dropAppearance.unobserve(drop.card.element);
      drop.appeared = true;
      if (pendingWords) resolveAnswer(pendingWords);
    }, {root: board, threshold: .01});

    function positionCards() {
      const landed = settledCards();
      const remainingLevels = stackLimit - landed.reduce((highest, card) => Math.max(highest, card.level + 1), 0);
      stackEdge.dataset.free = remainingLevels;
      capacity.setAttribute('aria-valuenow', remainingLevels);
      capacitySlots.forEach((slot, index) => slot.classList.toggle('lit', index < remainingLevels));
      const occupied = new Set(landed.map(card => `${card.level}:${hexX(card)}`));
      for (const card of boardCards) {
        const x = hexX(card);
        const levelBelow = card.level - 1;
        card.element.style.setProperty('--hive-column', x / 2);
        card.element.style.setProperty('--hive-level', card.level);
        card.element.classList.toggle('hive-contact-left', card.landed && occupied.has(`${levelBelow}:${x - 1}`));
        card.element.classList.toggle('hive-contact-right', card.landed && occupied.has(`${levelBelow}:${x + 1}`));
      }
    }
    function settleCards() {
      const ordered = settledCards().sort((first, second) => first.level - second.level || first.column - second.column);
      const placed = [];
      for (const card of ordered) {
        const available = dropCells(placed);
        const cells = available.filter(cell => cell.level <= card.level);
        const closest = cells.find(cell => sameCell(cell, card)) || cells.sort((first, second) =>
          Math.abs(hexX(first) - hexX(card)) - Math.abs(hexX(second) - hexX(card)) ||
          second.level - first.level)[0] || available[0];
        Object.assign(card, closest);
        placed.push(card);
      }
      positionCards();
    }

    const slideDuration = 1500;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function nextQueueIndex() {
      const choice = chooseDrop(remaining, settledCards(), queue, dropCount, pendingDropWord);
      pendingDropWord = choice.pending;
      return choice.index;
    }

    function scheduleDrop() {
      if (!playing || closeStar || activeDrop || dropTimer || !queue.length) return;
      dropDueAt = performance.now() + waitToDrop;
      dropTimer = setTimeout(() => {
        dropTimer = null;
        dropNext();
      }, waitToDrop);
    }

    function dropNext() {
      const index = nextQueueIndex();
      if (index < 0) return;
      const [card] = queue.splice(index, 1);
      Object.assign(card, nextCell(boardCards, card.wordId, dropCount++));
      card.landed = false;
      card.element = tileElement(card, marqueeScaffolding);
      card.element.classList.add('hive-falling');
      boardCards.push(card);
      positionCards();
      board.append(card.element);
      // Start with the bottom of the card at the top of the current board.
      const start = 'translate(-50%, calc(-96cqh + var(--hive-level) * var(--hive-step)))';
      const animation = card.element.animate([
        {transform: reducedMotion.matches ? 'translateX(-50%)' : start},
        {transform: 'translateX(-50%)'}
      ], {duration:slideDuration, easing:'cubic-bezier(.28,.19,.32,1)'});
      function land() {
        if (activeDrop?.animation !== animation || closeStar) return;
        dropAppearance.unobserve(card.element);
        activeDrop = null;
        card.landed = true;
        card.element.classList.remove('hive-falling');
        positionCards();
        if (card.level + 1 >= stackLimit) {
          playing = false;
          clearPendingAnswer();
          refreshInput();
          input.blur();
          triggerWin(true);
          return;
        }
        waitToDrop = interval;
        if (pendingWords) resolveAnswer(pendingWords);
        refreshInput();
        scheduleDrop();
      }
      activeDrop = {animation, card, land, appeared: false};
      animation.onfinish = land;
      dropAppearance.observe(card.element);
    }

    function pauseDrops() {
      if (dropTimer) {
        clearTimeout(dropTimer);
        dropTimer = null;
        waitToDrop = Math.max(0, dropDueAt - performance.now());
      }
      activeDrop?.animation.pause();
    }

    function clearBoard() {
      clearTimeout(dropTimer);
      dropTimer = null;
      dropAppearance.disconnect();
      activeDrop?.animation.cancel();
      activeDrop = null;
      for (const card of boardCards.splice(0)) card.element.remove();
      positionCards();
    }

    function showMessage(text) {
      message.textContent = text;
      message.hidden = false;
      clearTimeout(messageTimer);
      messageTimer = setTimeout(() => { message.hidden = true; }, 1400);
    }

    function tallyStars() {
      tallyText.textContent = '⭐ ' + stars + ' / ' + vocabulary.length;
      tally.disabled = !playing || closeStar || stars < 1 || !hintCards().length;
    }

    function hintCards() {
      const cards = settledCards();
      for (const word of remaining) {
        const matched = matchingCards(word, cards);
        if (matched.length) return matched;
      }
      return [];
    }

    function syncHint() {
      if (tally.disabled) {
        clearTimeout(hintTimer);
        hintTimer = null;
        tally.classList.remove('star-ready');
      } else if (!hintTimer && !tally.classList.contains('star-ready')) {
        hintTimer = setTimeout(() => {
          hintTimer = null;
          tally.classList.add('star-ready');
        }, 10000);
      }
    }

    function resetHint() {
      clearTimeout(hintTimer);
      hintTimer = null;
      tally.classList.remove('star-ready');
      syncHint();
    }

    tally.onclick = () => {
      const cards = hintCards();
      if (tally.disabled || !cards.length) return;
      stars--;
      hintUsed = true;
      board.querySelectorAll('.hive-hinted').forEach(tile => tile.classList.remove('hive-hinted'));
      cards.forEach(card => card.element.classList.add('hive-hinted'));
      tallyStars();
      resetHint();
    };

    function refreshInput() {
      input.readOnly = !playing;
      submit.disabled = !playing;
      tallyStars();
      syncHint();
    }

    function startRound(skipGreeting = false) {
      playing = false;
      closeStar?.(true, false);
      clearBoard();
      remaining = [...vocabulary];
      queue = openingQueue(vocabulary, shuffled(vocabulary.flatMap(word => word.tiles.map(tile => ({...tile})))));
      pendingDropWord = null;
      dropCount = 0;
      waitToDrop = 0;
      composing = false;
      stars = 0;
      hintUsed = false;
      refreshInput();
      playArea.scrollTop = 0;
      byId('winModal').style.display = 'none';
      byId('btnPy').style.opacity = '';
      byId('btnZy').style.opacity = '';
      input.value = '';
      clearPendingAnswer();
      resetCandidates();
      message.hidden = true;
      studentName = showIdentity(material, data.cName, studentName);
      LearningRecord.begin(vocabulary, studentName);
      tallyStars();
      resetHint();
      updateMarquee();
      welcomeHost.hidden = false;
      resize();
      runStartSequence(welcomeHost, () => {
        welcomeHost.hidden = true;
        LearningRecord.start();
        playing = true;
        refreshInput();
        scheduleDrop();
      }, {skipGreeting, showAnnotations: !marqueeScaffolding});
      window.IMIStudentTypography?.prepareGreeting(script);
    }
    byId('restartBtn').onclick = () => {
      if (!LearningRecord.canRestart()) return;
      const result = LearningRecord.getLastCompleted();
      studentName = result.studentName;
      startRound(result.incomplete === true);
    };

    function afterMatch() {
      if (!remaining.length) {
        playing = false;
        clearPendingAnswer();
        clearBoard();
        refreshInput();
        input.blur();
        triggerWin();
        return;
      }
      if (activeDrop?.animation.currentTime >= slideDuration) {
        activeDrop.land();
        return;
      }
      activeDrop?.animation.play();
      refreshInput();
      scheduleDrop();
    }

    input.addEventListener('compositionstart', () => {
      composing = true;
      clearPendingAnswer();
      resetCandidates();
    });
    input.addEventListener('compositionend', () => { composing = false; });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
    });
    function resetCandidates() {
      candidates.hidden = true;
      candidates.replaceChildren();
    }

    function clearPendingAnswer() {
      if (!pendingWords) return;
      pendingWords = undefined;
      message.hidden = true;
    }

    input.addEventListener('input', () => {
      clearPendingAnswer();
      resetCandidates();
      resetHint();
    });

    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!playing || composing || !remaining.length) return;
      clearPendingAnswer();
      resetCandidates();
      const mode = keyboard.mode;
      const reading = mode && IMIHiveKeyboard.parseReading(input.value, mode);
      const answer = input.value.trim().normalize();
      const words = remaining.filter(word => mode
        ? reading && groupReadings.get(word.tiles[0].wordId)?.[mode] === reading
        : word.str.normalize() === answer);
      if (!words.length) {
        if (answer && (!mode || reading)) {
          const cards = answerCards();
          const targets = remaining.filter(word => matchingCards(word, cards).length);
          if (targets.length === 1) LearningRecord.reviewWord(targets[0]);
        }
        showMessage('請再試一次');
      }
      else if (!resolveAnswer(words)) {
        pendingWords = words;
        showMessage(copy('已送出', 'Sent', ' · '));
      }
    });

    function resolveAnswer(words) {
      const cards = answerCards();
      const ready = words.filter(word => remaining.includes(word) && matchingCards(word, cards).length);
      const distinct = [...new Map(ready.map(word => [word.str, word])).values()];
      if (!distinct.length) return false;
      clearPendingAnswer();
      if (distinct.length === 1) {
        acceptAnswer(distinct[0]);
      } else {
        for (const word of distinct) {
          const choice = button(word.str);
          choice.onclick = () => acceptAnswer(word);
          candidates.append(choice);
        }
        candidates.hidden = false;
        candidates.firstElementChild.focus({preventScroll:true});
      }
      return true;
    }

    function acceptAnswer(word) {
      if (!playing || !remaining.includes(word)) return;
      const matched = new Set(matchingCards(word, answerCards()));
      if (!matched.size) return;
      resetCandidates();
      if (closeStar) closeStar(true, false);
      else pauseDrops();
      if (activeDrop && matched.has(activeDrop.card)) {
        const {card, animation} = activeDrop;
        dropAppearance.unobserve(card.element);
        // Keep the disappearing card at its current position when the drop is cancelled.
        card.element.style.transform = getComputedStyle(card.element).transform;
        animation.cancel();
        activeDrop = null;
        waitToDrop = interval;
      }
      board.querySelectorAll('.hive-hinted').forEach(tile => tile.classList.remove('hive-hinted'));
      input.value = '';
      message.hidden = true;
      for (const card of matched) {
        boardCards.splice(boardCards.indexOf(card), 1);
        card.element.classList.add('hive-matched');
        setTimeout(() => card.element.remove(), 320);
      }
      settleCards();
      if (activeDrop) {
        const {card} = activeDrop;
        Object.assign(card, nextCell(settledCards(), card.wordId, -1));
        positionCards();
      }
      remaining.splice(remaining.indexOf(word), 1);
      updateMarquee();
      if (!hintUsed) stars++;
      hintUsed = false;
      LearningRecord.completedWord(word, stars);
      showStar(word);
      tallyStars();
      resetHint();
    }

    function showStar(word) {
      const star = byId('bigStarFeedback'), content = byId('bigStarText');
      const replay = button('🔊');
      replay.className = 'replay-audio-btn';
      replay.setAttribute('aria-label', '再聽一次');
      const rescue = node('span', 'hive-audio-rescue', word.str);
      rescue.hidden = true;
      content.replaceChildren(node('div', 'star-text-zh', word.str));
      if (word.answerTranslation) content.append(node('div', 'star-text-en', word.answerTranslation));
      content.append(replay, rescue);
      star.classList.add('show');
      let attempt = 0, audioTimer, closeTimer;

      function dismiss(cancelSpeech, resume = true) {
        if (closeStar !== dismiss) return;
        closeStar = null;
        clearTimeout(audioTimer);
        clearTimeout(closeTimer);
        star.classList.remove('show');
        star.onclick = null;
        if (cancelSpeech) window.IMISpeech.stop();
        if (resume) afterMatch();
      }

      function speak() {
        if (closeStar !== dismiss) return;
        const currentAttempt = ++attempt;
        rescue.hidden = true;
        clearTimeout(closeTimer);
        clearTimeout(audioTimer);

        let finished = false;
        function finish(failed) {
          if (finished || closeStar !== dismiss || currentAttempt !== attempt) return;
          finished = true;
          clearTimeout(audioTimer);
          rescue.hidden = !failed;
          closeTimer = setTimeout(() => {
            if (currentAttempt === attempt) dismiss(false);
          }, 1000);
        }
        audioTimer = setTimeout(() => {
          if (finished || closeStar !== dismiss || currentAttempt !== attempt) return;
          finish(true);
          window.IMISpeech.stop();
        }, Math.max(10000, Array.from(word.str).length * 2000));
        try {
          playAudio(word.speechPlan || word.ttsStr || word.str, {
            end: () => finish(false), error: () => finish(true)
          });
        } catch {
          finish(true);
        }
      }

      closeStar = dismiss;
      star.onclick = () => dismiss(true);
      replay.onclick = event => { event.stopPropagation(); speak(); };
      speak();
    }

    window.addEventListener('pagehide', () => window.IMISpeech.stop());
    remaining = [...vocabulary];
    positionCards();
    refreshInput();
    updateMarquee();

    studentName = LearningRecord.studentName();
    startRound();
  }

  function showNamePage(data, available) {
    const nameGate = node('form', 'hive-name-gate hive-notebook');
    const nameLabel = node('label', '', copy('名字', 'Name', ' '));
    nameLabel.htmlFor = 'hiveStudentName';
    const name = node('input', 'hive-input');
    name.id = 'hiveStudentName';
    name.type = 'text';
    name.autocomplete = 'name';
    name.enterKeyHint = 'done';
    name.maxLength = 80;
    name.required = true;
    const confirm = confirmButton();
    const nameError = node('p', '', copy('請輸入名字', 'Enter your name', ' · '));
    nameError.id = 'hiveNameError';
    nameError.setAttribute('role', 'alert');
    nameError.hidden = true;
    name.setAttribute('aria-describedby', nameError.id);
    nameGate.noValidate = true;
    const activities = node('ul', 'hive-notebook-activities hive-name-activities');
    const descriptions = {pairing:'Match', typing:'Look and type', listening:'Listen and type'};
    for (const activity of available) {
      const intro = node('li', 'hive-notebook-note hive-note-' + activity);
      intro.append(...activityLabel(activityNames[activity][0], descriptions[activity], activity));
      activities.append(intro);
    }
    if (available.length === 1) nameGate.classList.add('hive-note-' + available[0]);
    else nameGate.classList.add('hive-name-multiple');

    const heading = node('header', 'hive-notebook-heading hive-name-heading');
    const line = node('div', 'hive-name-info');
    line.append(node('h1', '', data.mName || 'IMI 華語練習'));
    if (data.tName?.trim()) line.append(teacherLabel(data.tName));
    if (data.dStr?.trim()) line.append(node('span', '', courseDate(data.dStr)));
    if (data.cName?.trim()) line.append(node('span', '', data.cName.trim()));
    heading.append(line, teacherPortrait('wave', 'hive-name-portrait'));
    nameGate.append(heading, activities, nameLabel, name, confirm, nameError, notebookArtwork());
    name.addEventListener('input', () => {
      nameError.hidden = true;
      name.removeAttribute('aria-invalid');
    });
    nameGate.addEventListener('submit', event => {
      event.preventDefault();
      const value = LearningRecord.cleanStudentName(name.value);
      if (!value) {
        nameError.hidden = false;
        name.setAttribute('aria-invalid', 'true');
        name.focus();
        return;
      }
      LearningRecord.selectName(value);
      const url = new URL(location.href);
      url.searchParams.delete('name');
      history.replaceState(null, '', url);
      page.remove();
      bootImiPage(data);
    });
    const page = node('main', 'hive-name-page');
    page.append(nameGate);
    document.title = (data.mName || 'IMI 華語練習') + ' · 名字';
    document.body.append(page);
  }

  window.IMIHiveTyping = Object.freeze({route, addActivityLink, materialCard, showIdentity, leaveActivity, makeNeededReview, dropRules:Object.freeze({missingTiles, openingQueue, chooseDrop})});
})();
