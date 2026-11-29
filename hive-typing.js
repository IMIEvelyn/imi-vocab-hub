(() => {
  'use strict';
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

  function activityLink(label, activity) {
    const link = node('a', 'hive-control', label);
    const url = new URL(location.href);
    if (activity) url.searchParams.set('activity', activity);
    else url.searchParams.delete('activity');
    link.href = url.href;
    return link;
  }

  function activityCard(label, english, activity, filename) {
    const card = activityLink('', activity);
    card.classList.add('hive-activity-card');
    const thumbnail = node('img', 'hive-activity-thumbnail');
    thumbnail.src = 'assets/' + filename;
    thumbnail.alt = '';
    card.append(node('strong', '', label), node('span', '', english), thumbnail);
    return card;
  }

  function gardenMascots() {
    const illustration = node('img', 'hive-garden-mascots');
    illustration.src = 'assets/hive-garden-completion.webp';
    illustration.alt = '';
    return illustration;
  }

  function addActivityLink(parent) {
    parent.append(activityLink('← 返回 Back', ''));
  }

  function route(data) {
    const config = data.typing;
    if (!config || typeof config.pairing !== 'boolean') {
      throw Error('練習活動設定不完整，請向老師取得完整連結。');
    }
    const activity = new URLSearchParams(location.search).get('activity');
    if (config.pairing && activity === 'pairing') return false;

    if (config.pairing && activity !== 'typing') {
      const chooser = node('main', 'hive-picker');
      chooser.append(
        node('h1', '', data.mName || 'IMI 華語練習'),
        activityCard('詞序配對', 'Vocabulary Matching', 'pairing', 'hive-matching-thumb.webp'),
        activityCard('打字練習', 'Typing Practice', 'typing', 'hive-keyboard-thumb.webp'),
        gardenMascots()
      );
      document.title = data.mName || 'IMI 華語練習';
      byId('gameContainer').style.display = 'none';
      document.body.append(chooser);
    } else {
      mount(data);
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
  function dropCells(cards) {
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
    return supported.length ? supported : singleSupport;
  }

  function nextCell(cards, wordId, openingIndex) {
    const available = dropCells(cards);
    const separated = available.filter(cell => cards.every(card => {
      if (card.wordId !== wordId) return true;
      const vertical = Math.abs(card.level - cell.level), horizontal = Math.abs(hexX(card) - hexX(cell));
      return vertical > 1 || horizontal > (vertical === 0 ? 2 : 1);
    }));
    const pool = separated.length ? separated : available;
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

  function tileElement(card) {
    const wrapper = node('div', 'tile-wrapper hive-tile tone-' + card.toneCode + '-wrap');
    const tile = node('div', 'tile tone-' + card.toneCode);
    const reading = node('div', 'hive-reading');
    if (card.py) reading.append(node('div', 'hive-pinyin', card.py));
    const line = node('div', 'hive-hanzi-line');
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
    tile.append(reading);
    wrapper.append(tile);
    return wrapper;
  }

  function mount(data) {
    const config = data.typing;
    const vocabulary = IMIStudentVocabulary.read(data.vText);
    if (!vocabulary.length) throw Error('找不到可使用的詞彙。');
    validWords = vocabulary;
    document.title = (data.mName || 'IMI 華語練習') + ' · 打字練習';
    document.body.classList.add('imi-hive-typing');
    byId('gameContainer').style.display = 'none';

    const game = node('main', 'hive-game');
    game.setAttribute('aria-label', '打字練習');
    const script = IMIChineseFont.detect(vocabulary.map(word => ({word: word.str})));
    game.style.setProperty('--hive-hanzi-font', script === 'simplified' ? 'IMIPDFSimplified' : 'IMIPDFTraditional');
    const header = node('header', 'hive-header');
    if (config.pairing) addActivityLink(header);
    const controls = node('div', 'hive-header-controls');
    const tally = button('');
    tally.classList.add('hive-tally');
    tally.setAttribute('aria-label', '小星星助手');
    tally.setAttribute('aria-live', 'polite');

    const board = node('section', 'hive-board');
    board.setAttribute('aria-label', '蜂巢盤面');
    const welcomeHost = node('div', 'hive-welcome-host');
    welcomeHost.hidden = true;
    board.append(gardenMascots(), welcomeHost);
    const entry = node('section', 'hive-entry');
    const marquee = node('div', 'hive-marquee');
    marquee.setAttribute('aria-label', '教材詞彙');
    const track = node('div', 'hive-track');
    marquee.append(track);
    const form = node('form', 'hive-form');
    const input = node('input', 'hive-input');
    input.placeholder = '打字 Typing';
    input.setAttribute('aria-label', '打字 Typing');
    input.autocomplete = 'off';
    input.enterKeyHint = 'done';
    input.required = true;
    const submit = button('送出');
    submit.type = 'submit';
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
    board.append(message);

    const hasForeign = studentForeignEnabled && vocabulary.some(word => word.native);
    transVisible = hasForeign;
    byId('btnTrans').style.display = hasForeign ? '' : 'none';
    const langButton = button(data.lang || '外語');
    function updateMarquee() {
      langButton.setAttribute('aria-pressed', String(transVisible));

      if (!remaining.length) {
        track.replaceChildren();
        marquee.hidden = true;
        return;
      }
      marquee.hidden = false;
      const cycle = node('div', 'hive-cycle');
      for (let repeat = 0; repeat < Math.ceil(8 / remaining.length); repeat++) {
        for (const word of remaining) {
          const item = node('span', 'hive-marquee-item', word.str);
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
    if (hasForeign) {
      langButton.onclick = () => {
        toggleTranslation();
        updateMarquee();
      };
      controls.append(langButton);
    }
    const tiles = vocabulary.flatMap(word => word.tiles);
    annotationAvailable = {
      py: tiles.some(tile => tile.py),
      zy: tiles.some(tile => tile.zy.length)
    };
    // Previously issued links may specify an initial annotation. New links default to Hanzi.
    pinyinVisible = config.pinyin === true;
    zhuyinVisible = config.zhuyin === true;
    for (const id of ['btnPy', 'btnZy']) {
      const annotationButton = byId(id);
      annotationButton.classList.add('hive-control');
      controls.append(annotationButton);
    }
    header.append(controls, tally);
    game.append(header, board, entry);
    document.body.append(game);
    syncAnnotationVisibility();
    LearningRecord.attachPreviousButton();
    controls.prepend(byId('previousResultBtn'));

    const viewport = window.visualViewport;
    function resize() {
      const height = Math.floor(viewport?.height ?? innerHeight);
      const top = Math.max(0, Math.floor(viewport?.offsetTop ?? 0));
      game.style.setProperty('--hive-height', height + 'px');
      game.style.setProperty('--hive-top', top + 'px');
      const star = byId('bigStarFeedback');
      star.style.setProperty('--hive-star-top', top + 'px');
      star.style.setProperty('--hive-star-height', height + 'px');
      game.classList.toggle('hive-compact', height < 300);
      const welcomeScale = Math.min(1, game.clientWidth / 900, board.clientWidth / 800, board.clientHeight / 470);
      welcomeHost.style.setProperty('--welcome-scale', welcomeScale);
      welcomeHost.style.height = board.clientHeight / Math.max(welcomeScale, .01) + 'px';
    }
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    window.addEventListener('resize', resize);
    new ResizeObserver(resize).observe(board);
    resize();

    const boardCards = [];
    let remaining, queue, busy, messageTimer, composing = false;
    let hintTimer, hintUsed = false;
    let playing = false, feedback = null, activeDrop = null, currentDeal;
    const cardsOnBoard = () => [...boardCards];
    const settledCards = () => boardCards.filter(card => card.landed);
    function positionCards() {
      board.style.setProperty('--hive-levels', Math.max(1, ...boardCards.map(card => card.level + 1)));
      const occupied = new Set(settledCards().map(card => `${card.level}:${hexX(card)}`));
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
      const ordered = [...boardCards].sort((first, second) => first.level - second.level || first.column - second.column);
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

    const interval = [800, 1000, 1500, 2000].includes(config.dropInterval) ? config.dropInterval : 1000;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const delay = duration => new Promise(resolve => setTimeout(resolve, duration));

    async function deal(count, newRound = false) {
      const dropped = queue.splice(0, count);
      for (const [index, card] of dropped.entries()) {
        if (feedback) await feedback.wait;
        const started = performance.now();
        Object.assign(card, nextCell(boardCards, card.wordId, newRound ? index : -1));
        card.landed = false;
        card.element = tileElement(card);
        boardCards.push(card);
        positionCards();
        board.insertBefore(card.element, message);
        if (!reducedMotion.matches) {
          activeDrop = card.element.animate(
            [{transform:'translate(-50%, -105cqh)',opacity:.3},{transform:'translateX(-50%)',opacity:1}],
            {duration:420,easing:'cubic-bezier(.24,.8,.48,1)'}
          );
          await activeDrop.finished;
          activeDrop = null;
        }
        card.landed = true;
        positionCards();
        refreshInput();
        if (index + 1 < dropped.length) await delay(Math.max(0, interval - (performance.now() - started)));
      }
    }

    function clearBoard() {
      for (const card of boardCards.splice(0)) card.element.remove();
      positionCards();
    }

    function planDeal(pool, size, opening = false) {
      const ordered = shuffled(remaining);
      const fitting = ordered.filter(word => word.tiles.length <= size);
      // A lesson made entirely of long phrases needs enough cards for its shortest phrase.
      if (!fitting.length) fitting.push(ordered.reduce((shortest, word) =>
        word.tiles.length < shortest.tiles.length ? word : shortest));
      const randomPool = shuffled(pool);
      let fallback;
      // Try alternate cards to avoid starting with only complete words.
      for (const word of fitting.slice(0, opening ? 12 : 1)) {
        const matched = matchingCards(word, randomPool);
        const rest = randomPool.filter(card => !matched.includes(card));
        const count = Math.max(size, matched.length);
        const visible = [...matched, ...rest.slice(0, count - matched.length)];
        const candidate = {cards:[...shuffled(visible), ...rest.slice(count - matched.length)],count};
        fallback ||= candidate;
        if (!opening || visible.length < 5) return candidate;
        const playable = remaining.map(item => matchingCards(item, visible)).filter(cards => cards.length);
        if (playable.length <= 2 && new Set(playable.flat()).size < visible.length) return candidate;
      }
      return fallback;
    }

    function showMessage(text) {
      message.textContent = text;
      message.hidden = false;
      clearTimeout(messageTimer);
      messageTimer = setTimeout(() => { message.hidden = true; }, 1400);
    }

    function tallyStars() {
      tally.textContent = '⭐ ' + stars + ' / ' + vocabulary.length;
      tally.disabled = !playing || !!feedback || stars < 1 || !hintCards().length;
    }

    function hintCards() {
      const cards = settledCards();
      for (const word of remaining) {
        const matched = matchingCards(word, cards);
        if (matched.length) return matched;
      }
      return [];
    }

    function resetHint() {
      clearTimeout(hintTimer);
      tally.classList.remove('star-ready');
      if (playing && !feedback && stars > 0 && hintCards().length) {
        hintTimer = setTimeout(() => tally.classList.add('star-ready'), 10000);
      }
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

    function setBusy(value) {
      busy = value;
      input.readOnly = value;
      submit.disabled = value;
    }

    function refreshInput() {
      const cards = settledCards();
      setBusy(!playing || !!feedback || !remaining.some(word => matchingCards(word, cards).length));
      tallyStars();
      resetHint();
    }

    function startRound() {
      playing = false;
      clearBoard();
      remaining = [...vocabulary];
      const pool = vocabulary.flatMap(word => word.tiles.map(tile => ({...tile})));
      const opening = planDeal(pool, 5, true);
      queue = opening.cards;
      stars = 0;
      hintUsed = false;
      resetHint();
      setBusy(true);
      byId('winModal').style.display = 'none';
      input.value = '';
      resetCandidates();
      message.hidden = true;
      LearningRecord.begin(vocabulary);
      tallyStars();
      updateMarquee();
      welcomeHost.hidden = false;
      resize();
      runStartSequence(welcomeHost, () => {
        welcomeHost.hidden = true;
        LearningRecord.start();
        playing = true;
        currentDeal = deal(opening.count, true);
      });
      window.IMIStudentTypography?.prepareGreeting(script);
    }
    byId('restartBtn').onclick = () => {
      if (LearningRecord.canRestart()) startRound();
    };

    async function afterMatch(count) {
      const {release, pausedDrop} = feedback;
      pausedDrop?.play();
      release();
      await currentDeal;
      feedback = null;
      if (!remaining.length) {
        playing = false;
        triggerWin();
        return;
      }
      const boardCards = cardsOnBoard();
      const nextBoard = [...boardCards, ...queue.slice(0, count)];
      if (remaining.some(word => matchingCards(word, nextBoard).length)) {
        currentDeal = deal(count);
      } else {
        const reshuffle = planDeal([...boardCards, ...queue], Math.max(5, nextBoard.length));
        queue = reshuffle.cards;
        clearBoard();
        showMessage('重新洗牌');
        currentDeal = deal(reshuffle.count);
      }
      refreshInput();
    }

    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
    });
    function resetCandidates() {
      candidates.hidden = true;
      candidates.replaceChildren();
    }

    input.addEventListener('input', resetCandidates);
    entry.addEventListener('click', event => {
      if (event.target.closest('.hive-keyboard, .hive-keyboard-toggle')) resetCandidates();
    });

    form.addEventListener('submit', event => {
      event.preventDefault();
      if (busy || composing) return;
      resetCandidates();
      const cards = settledCards();
      const reading = keyboard.mode && IMIHiveKeyboard.parseReading(input.value, keyboard.mode);
      const answer = input.value.trim().normalize();
      const words = remaining.filter(word => {
        const matches = keyboard.mode
          ? reading && groupReadings.get(word.tiles[0].wordId)?.[keyboard.mode] === reading
          : word.str.normalize() === answer;
        return matches && matchingCards(word, cards).length;
      });
      const distinct = [...new Map(words.map(word => [word.str, word])).values()];
      if (!distinct.length) {
        showMessage('請再試一次');
      } else if (distinct.length === 1) {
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
    });

    function acceptAnswer(word) {
      if (busy || !remaining.includes(word)) return;
      const matched = new Set(matchingCards(word, settledCards()));
      if (!matched.size) return;
      resetCandidates();
      let release;
      const wait = new Promise(resolve => { release = resolve; });
      const pausedDrop = interval >= 1500 ? activeDrop : null;
      pausedDrop?.pause();
      feedback = {wait, release, pausedDrop};
      resetHint();
      board.querySelectorAll('.hive-hinted').forEach(tile => tile.classList.remove('hive-hinted'));
      setBusy(true);
      input.value = '';
      message.hidden = true;
      for (const card of matched) {
        boardCards.splice(boardCards.indexOf(card), 1);
        card.element.classList.add('hive-matched');
        setTimeout(() => card.element.remove(), 320);
      }
      settleCards();
      remaining.splice(remaining.indexOf(word), 1);
      updateMarquee();
      if (!hintUsed) stars++;
      hintUsed = false;
      LearningRecord.completedWord(word, stars);
      tallyStars();
      showStar(word, () => afterMatch(matched.size));
    }

    function showStar(word, next) {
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
      let closed = false, audioTimer, closeTimer;
      const earliestNext = performance.now() + 320;

      function dismiss(cancelSpeech) {
        if (closed) return;
        closed = true;
        clearTimeout(audioTimer);
        clearTimeout(closeTimer);
        if (cancelSpeech) window.IMISpeech.stop();
        star.classList.remove('show');
        star.onclick = null;
        setTimeout(next, Math.max(0, earliestNext - performance.now()));
      }

      function failed() {
        if (closed) return;
        clearTimeout(audioTimer);
        rescue.hidden = false;
      }

      function speak() {
        if (closed) return;
        rescue.hidden = true;
        clearTimeout(closeTimer);
        clearTimeout(audioTimer);
        audioTimer = setTimeout(() => {
          window.IMISpeech.stop();
          failed();
        }, Math.max(10000, Array.from(word.str).length * 2000));
        playAudio(word.speechPlan || word.ttsStr || word.str, {end: () => { clearTimeout(audioTimer); closeTimer = setTimeout(() => dismiss(false), 1000); }, error: failed});
      }
      star.onclick = () => dismiss(true);
      replay.onclick = event => { event.stopPropagation(); speak(); };
      speak();
    }

    window.addEventListener('pagehide', () => window.IMISpeech.stop());
    startRound();
  }

  window.IMIHiveTyping = Object.freeze({route, addActivityLink});
})();
