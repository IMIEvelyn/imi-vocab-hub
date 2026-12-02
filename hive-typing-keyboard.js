(() => {
  'use strict';
  const copy = (zh, en, separator = ' · ') => window.IMIStudentLanguage?.pair(zh, en, separator) ?? (zh + separator + en);
  const toneMarks = ['ˉ', 'ˊ', 'ˇ', 'ˋ', '˙'];
  // Standard IMI Multimodal Zhuyin layout. The bottom row adds answer-editing controls.
  const zhuyinRows = [
    ['ㄅ','ㄉ','ˇ','ˋ','ㄓ','ˊ','˙','ㄚ','ㄞ','ㄢ','ㄦ'],
    ['ㄆ','ㄊ','ㄍ','ㄐ','ㄔ','ㄗ','ㄧ','ㄛ','ㄟ','ㄣ'],
    ['ㄇ','ㄋ','ㄎ','ㄑ','ㄕ','ㄘ','ㄨ','ㄜ','ㄠ','ㄤ'],
    ['ㄈ','ㄌ','ㄏ','ㄒ','ㄖ','ㄙ','ㄩ','ㄝ','ㄡ','ㄥ']
  ];
  const pinyinRows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnmüê'].map(row => Array.from(row));
  const accentTones = {'\u0304':1, '\u0301':2, '\u030c':3, '\u0300':4};
  const separators = /[\s'’]+/u;
  // Syllables that the combinations table intentionally omits.
  const standalone = Object.entries({
    zhi:'ㄓ',chi:'ㄔ',shi:'ㄕ',ri:'ㄖ',zi:'ㄗ',ci:'ㄘ',si:'ㄙ',
    yi:'ㄧ',ya:'ㄧㄚ',yo:'ㄧㄛ',ye:'ㄧㄝ',yao:'ㄧㄠ',you:'ㄧㄡ',yan:'ㄧㄢ',yin:'ㄧㄣ',yang:'ㄧㄤ',ying:'ㄧㄥ',yong:'ㄩㄥ',
    wu:'ㄨ',wa:'ㄨㄚ',wo:'ㄨㄛ',wai:'ㄨㄞ',wei:'ㄨㄟ',wan:'ㄨㄢ',wen:'ㄨㄣ',wang:'ㄨㄤ',weng:'ㄨㄥ',
    yu:'ㄩ',yue:'ㄩㄝ',yuan:'ㄩㄢ',yun:'ㄩㄣ',
    a:'ㄚ',o:'ㄛ',e:'ㄜ',ê:'ㄝ',ai:'ㄞ',ei:'ㄟ',ao:'ㄠ',ou:'ㄡ',an:'ㄢ',en:'ㄣ',ang:'ㄤ',eng:'ㄥ',er:'ㄦ'
  }).map(([py, zh]) => ({py, zh}));
  const toneNames = ['一聲', '二聲', '三聲', '四聲', '輕聲'];
  const pinyinBase = syllable => IMIVocabData.bare(syllable).replace(/[1-5]$/, '').replace(/u:|v/g, 'ü');

  function parseReading(value, mode) {
    const tokens = value.trim().split(separators);
    const syllables = [];
    for (const token of tokens) {
      if (mode === 'zhuyin') {
        const match = token.match(/^(?:([ㄅ-ㄩ]+)([ˉˊˇˋ˙1-5])|˙([ㄅ-ㄩ]+))$/u);
        if (!match) return null;
        const tone = match[3] ? 5 : Number(match[2]) || toneMarks.indexOf(match[2]) + 1;
        syllables.push((match[1] || match[3]) + tone);
      } else {
        const digitalTone = Number(token.match(/[1-5]$/u)?.[0] || 0);
        const accents = [...token.normalize('NFD')].filter(symbol => symbol in accentTones);
        const tone = digitalTone || accentTones[accents[0]];
        const bare = pinyinBase(token);
        if (!tone || accents.length > 1 || (digitalTone && accents.length && tone !== accentTones[accents[0]]) ||
            !/^[a-züê]+$/u.test(bare)) return null;
        syllables.push(bare + tone);
      }
    }
    return syllables.join(' ');
  }

  function readingsByGroup(raw, completeMissing) {
    const byZhuyin = new Map(), byPinyin = new Map();
    for (const {py, zh} of [...IMIPhonetic.syllables, ...standalone]) {
      const bare = pinyinBase(py);
      if (!byZhuyin.has(zh)) byZhuyin.set(zh, new Set());
      if (!byPinyin.has(bare)) byPinyin.set(bare, new Set());
      byZhuyin.get(zh).add(bare);
      byPinyin.get(bare).add(zh);
    }
    const only = values => values?.size === 1 ? values.values().next().value : '';
    return new Map(IMIVocabData.parse(raw).map(word => {
      const py = [], zh = [];
      const fallback = completeMissing && word.atoms.some(atom => !atom.pinyin && !atom.zhuyin)
        ? completeMissing(word.word)
        : [];
      for (const [index, atom] of word.atoms.entries()) {
        const importedPinyin = pinyinBase(atom.pinyin || (!atom.zhuyin && fallback[index]) || '');
        const pinyin = importedPinyin || only(byZhuyin.get(atom.zhuyin));
        const zhuyin = atom.zhuyin || only(byPinyin.get(importedPinyin));
        py.push(pinyin && /^[a-züê]+$/u.test(pinyin) ? pinyin + atom.tone : '');
        zh.push(zhuyin ? zhuyin + atom.tone : '');
      }
      return [word.id, {
        pinyin: py.every(Boolean) ? py.join(' ') : null,
        zhuyin: zh.every(Boolean) ? zh.join(' ') : null,
        characters: word.atoms.map(({char}, index) => ({char, pinyin: py[index], zhuyin: zh[index]}))
      }];
    }));
  }

  function pinyinForZhuyin(reading) {
    const syllable = reading.slice(0, -1), tone = reading.at(-1);
    return [...IMIPhonetic.syllables, ...standalone]
      .filter(({zh}) => zh === syllable)
      .map(({py}) => pinyinBase(py) + tone);
  }

  function mount(input, form, entry, {findCharacters} = {}) {
    const create = (tag, css, label) => {
      const element = document.createElement(tag);
      if (css) element.className = css;
      if (label) element.textContent = label;
      return element;
    };
    const button = (text, handler, css = 'hive-control') => {
      const control = create('button', css, text);
      control.type = 'button';
      control.onclick = handler;
      return control;
    };
    let mode = 'pinyin', reading = '';
    function setValue(value) {
      if (input.value === value) return;
      input.value = value;
      input.dispatchEvent(new Event('input', {bubbles: true}));
    }

    const panel = create('div', 'hive-keyboard');
    panel.id = 'hiveInputKeyboard';
    panel.hidden = true;
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', '拼音與注音鍵盤');
    const choices = create('div', 'hive-answer-candidates');
    choices.hidden = true;
    function setOpen(open) {
      panel.hidden = !open;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      input.inputMode = panel.hidden ? 'text' : 'none';
      if (!panel.hidden) input.blur();
      if (findCharacters) reading = '';
      else setValue('');
      render();
    }
    const toggle = button('⌨', () => setOpen(panel.hidden), 'hive-control hive-keyboard-toggle');
    toggle.setAttribute('aria-label', copy('站內鍵盤', 'Keyboard', " "));
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', panel.id);
    form.insertBefore(toggle, form.querySelector('button[type="submit"]'));
    entry.append(panel);
    // Pointer taps operate the custom keyboard without moving focus or zooming the page.
    const keepFocus = event => { if (event.button === 0) event.preventDefault(); };
    toggle.addEventListener('mousedown', keepFocus);
    panel.addEventListener('mousedown', keepFocus);

    function insert(character, tone = false) {
      if (input.readOnly) return;
      if (findCharacters) {
        if (tone && !reading) return;
        reading = reading.replace(/[1-5ˉˊˇˋ˙]$/u, '') + character;
        renderChoices();
        return;
      }
      if (!tone) {
        setValue(input.value + character);
        return;
      }
      const current = input.value.split(separators).at(-1);
      if (!current || /[1-5ˉˊˇˋ˙]$/u.test(current)) return;
      setValue(input.value + character + ' ');
    }

    function renderChoices() {
      choices.hidden = !reading;
      choices.replaceChildren();
      if (!reading) return;
      const parsed = parseReading(reading, mode);
      const caption = mode === 'pinyin' && parsed
        ? IMIVocabData.tonePinyin(parsed.slice(0, -1), Number(parsed.at(-1)))
        : reading;
      const label = create('span', 'hive-candidate-reading', caption);
      label.setAttribute('role', 'status');
      choices.append(label);
      if (!parsed) return;
      const characters = findCharacters(mode, parsed);
      if (!characters.length) choices.append(create('span', 'hive-candidate-reading', copy('沒有候選字', 'No matches', ' · ')));
      for (const character of characters) {
        choices.append(button(character, event => {
          if (input.readOnly) return;
          reading = '';
          setValue(input.value + character);
          renderChoices();
          if (event.detail === 0) panel.querySelector('[aria-pressed="true"]').focus({preventScroll: true});
        }, 'hive-control hive-candidate-character'));
      }
    }

    function render() {
      panel.dataset.phonetics = mode;
      const modes = create('div', 'hive-keyboard-modes');
      for (const [value, title] of [['pinyin', copy('拼音', 'Pinyin', ' ')], ['zhuyin', copy('注音', 'Zhuyin', ' ')]]) {
        const control = button(title, event => {
          if (mode !== value) {
            if (findCharacters) reading = '';
            else setValue('');
          }
          mode = value;
          render();
          if (event.detail === 0) panel.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
        });
        control.setAttribute('aria-pressed', String(mode === value));
        modes.append(control);
      }
      const remove = button('⌫', () => {
        if (input.readOnly) return;
        if (reading) {
          reading = Array.from(reading).slice(0, -1).join('');
          renderChoices();
        } else setValue(Array.from(input.value.trimEnd()).slice(0, -1).join(''));
      }, 'hive-control hive-key-delete');
      remove.setAttribute('aria-label', copy('刪除', 'Delete', " "));
      modes.append(remove);
      panel.replaceChildren(modes);
      if (findCharacters) {
        panel.prepend(choices);
        renderChoices();
      }
      const rows = mode === 'zhuyin' ? zhuyinRows : [...pinyinRows, toneMarks];
      for (const symbols of rows) {
        const row = create('div', 'hive-keyboard-row');
        for (const symbol of symbols) {
          const index = toneMarks.indexOf(symbol);
          const css = index >= 0 ? 'hive-key hive-key-tone' : 'hive-key';
          const caption = mode === 'pinyin' && index === 4 ? copy('輕聲', 'Neutral tone', " ") : symbol;
          const key = button(caption, () => insert(mode === 'pinyin' && index >= 0 ? String(index + 1) : symbol, index >= 0), css);
          if (index >= 0) key.setAttribute('aria-label', caption === symbol ? toneNames[index] : caption);
          row.append(key);
        }
        panel.append(row);
      }
      if (mode === 'zhuyin') {
        const spaceRow = create('div', 'hive-keyboard-row');
        const space = button(copy('一聲', 'First tone', " "), () => insert('ˉ', true), 'hive-key hive-key-tone hive-key-space');
        spaceRow.append(space);
        panel.append(spaceRow);
      }
    }
    return {
      toggle,
      close: () => { if (!panel.hidden) setOpen(false); },
      get hasDraft() { return Boolean(reading); },
      get mode() { return panel.hidden ? null : mode; }
    };
  }

  window.IMIHiveKeyboard = Object.freeze({mount, parseReading, readingsByGroup, pinyinForZhuyin});
})();
