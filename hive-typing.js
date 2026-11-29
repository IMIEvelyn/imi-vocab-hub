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

  function addActivityLink(parent) {
    parent.append(activityLink('選擇活動', ''));
  }

  function route(data) {
    const config = data.typing;
    if (!config || typeof config.pairing !== 'boolean' ||
        typeof config.pinyin !== 'boolean' || typeof config.zhuyin !== 'boolean' ||
        !['show', 'hide', 'student'].includes(config.chinese)) {
      throw Error('練習活動設定不完整，請向老師取得完整連結。');
    }
    const activity = new URLSearchParams(location.search).get('activity');
    if (config.pairing && activity === 'pairing') return false;

    if (config.pairing && activity !== 'typing') {
      const chooser = node('main', 'hive-picker');
      chooser.append(
        node('h1', '', data.mName || 'IMI 華語練習'),
        activityLink('蜂巢配對', 'pairing'),
        activityLink('蜂巢打字練習', 'typing')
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

  function tileElement(card, config) {
    const wrapper = node('div', 'tile-wrapper hive-tile tone-' + card.toneCode + '-wrap');
    const tile = node('div', 'tile tone-' + card.toneCode);
    const reading = node('div', 'hive-reading');
    if (config.pinyin && card.py) reading.append(node('div', 'hive-pinyin', card.py));
    const line = node('div', 'hive-hanzi-line');
    line.append(node('span', 'hive-hanzi', card.zh));
    if (config.zhuyin && card.zy.length) {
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
    document.title = (data.mName || 'IMI 華語練習') + ' · 蜂巢打字練習';
    document.body.classList.add('imi-hive-typing');
    byId('gameContainer').style.display = 'none';

    const game = node('main', 'hive-game');
    game.setAttribute('aria-label', '蜂巢打字練習');
    const script = IMIVocabExport.detectChineseFont(vocabulary.map(word => ({word: word.str})));
    game.style.setProperty('--hive-hanzi-font', script === 'simplified' ? 'IMIPDFSimplified' : 'IMIPDFTraditional');
    const header = node('header', 'hive-header');
    if (config.pairing) addActivityLink(header);
    const controls = node('div', 'hive-header-controls');
    const tally = node('span', 'hive-tally');
    tally.setAttribute('aria-live', 'polite');

    const board = node('section', 'hive-board');
    board.setAttribute('aria-label', '蜂巢盤面');
    const entry = node('section', 'hive-entry');
    const marquee = node('div', 'hive-marquee');
    marquee.setAttribute('aria-label', '教材詞彙');
    const track = node('div', 'hive-track');
    marquee.append(track);
    const form = node('form', 'hive-form');
    const input = node('input', 'hive-input');
    input.placeholder = '輸入完整詞彙';
    input.setAttribute('aria-label', '輸入完整詞彙');
    input.autocomplete = 'off';
    input.enterKeyHint = 'done';
    input.required = true;
    const submit = button('送出');
    submit.type = 'submit';
    form.append(input, submit);
    entry.append(marquee, form);
    const message = node('p', 'hive-message');
    message.hidden = true;
    message.setAttribute('role', 'status');
    board.append(message);

    let chineseVisible = config.chinese !== 'hide';
    const hasForeign = data.disableTrans !== 'true' && vocabulary.some(word => word.native);
    transVisible = hasForeign;
    byId('btnTrans').style.display = hasForeign ? '' : 'none';
    const langButton = button(data.lang || '外語');
    const chineseButton = button('中文');
    function updateMarquee() {
      const visible = chineseVisible && (config.chinese !== 'hide');
      marquee.hidden = !visible;
      chineseButton.setAttribute('aria-pressed', String(visible));
      langButton.hidden = !visible;
      langButton.setAttribute('aria-pressed', String(transVisible));
      if (!visible) return;

      const cycle = node('div', 'hive-cycle');
      for (let repeat = 0; repeat < Math.ceil(8 / vocabulary.length); repeat++) {
        for (const word of vocabulary) {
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
    if (config.chinese === 'student') {
      chineseButton.onclick = () => {
        chineseVisible = !chineseVisible;
        updateMarquee();
      };
      controls.append(chineseButton);
    }
    if (hasForeign) {
      langButton.onclick = () => {
        toggleTranslation();
        updateMarquee();
      };
      controls.append(langButton);
    }
    header.append(controls, tally);
    game.append(header, board, entry);
    document.body.append(game);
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
    }
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    window.addEventListener('resize', resize);
    resize();

    const lanes = [[], [], [], [], []];
    let remaining, queue, busy, messageTimer, composing = false;
    const cardsOnBoard = () => lanes.flat();
    const positions = () => lanes.forEach((lane, column) => lane.forEach((card, level) => {
      card.element.style.setProperty('--hive-column', column);
      card.element.style.setProperty('--hive-level', level);
    }));

    function deal(count, newRound = false) {
      const dropped = queue.splice(0, count);
      for (const [index, card] of dropped.entries()) {
        const available = lanes.filter(lane => lane.length < 2);
        const pool = available.length ? available : lanes.filter(lane => lane.length === Math.min(...lanes.map(group => group.length)));
        // Start with one stack when there are five cards, leaving room to read the rest of the board.
        const lane = newRound && index < 5
          ? lanes[[0, 2, 4, 0, 3][index]]
          : pool[Math.floor(Math.random() * pool.length)];
        lane.push(card);
        card.element = tileElement(card, config);
        card.element.style.setProperty('--hive-delay', Math.min(index, 8) * 45 + 'ms');
        board.insertBefore(card.element, message);
      }
      const levels = Math.max(1, ...lanes.map(lane => lane.length));
      board.style.setProperty('--hive-levels', levels);
      positions();
    }

    function clearBoard() {
      for (const lane of lanes) {
        for (const card of lane) card.element.remove();
        lane.length = 0;
      }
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
    }

    function startRound() {
      clearBoard();
      remaining = [...vocabulary];
      const pool = vocabulary.flatMap(word => word.tiles.map(tile => ({...tile})));
      const opening = planDeal(pool, 5, true);
      queue = opening.cards;
      stars = 0;
      busy = false;
      byId('winModal').style.display = 'none';
      input.value = '';
      input.readOnly = false;
      submit.disabled = false;
      message.hidden = true;
      LearningRecord.begin(vocabulary);
      LearningRecord.start();
      tallyStars();
      updateMarquee();
      deal(opening.count, true);
    }
    byId('restartBtn').onclick = () => {
      if (LearningRecord.canRestart()) startRound();
    };

    function afterMatch(count) {
      if (!remaining.length) {
        triggerWin();
        return;
      }
      deal(count);
      if (!remaining.some(word => matchingCards(word, cardsOnBoard()).length)) {
        const boardCards = cardsOnBoard();
        const reshuffle = planDeal([...boardCards, ...queue], Math.max(5, boardCards.length));
        queue = reshuffle.cards;
        clearBoard();
        deal(reshuffle.count);
        showMessage('重新洗牌');
      }
      busy = false;
      input.readOnly = false;
      submit.disabled = false;
    }

    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) event.preventDefault();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (busy || composing) return;
      const answer = input.value.trim().normalize();
      const cards = cardsOnBoard();
      const word = remaining.find(item => item.str.normalize() === answer && matchingCards(item, cards).length);
      if (!word) {
        showMessage('請再試一次');
        return;
      }
      busy = true;
      submit.disabled = true;
      input.readOnly = true;
      input.value = '';
      message.hidden = true;
      const matched = new Set(matchingCards(word, cards));
      for (const lane of lanes) {
        for (let index = lane.length - 1; index >= 0; index--) {
          if (!matched.has(lane[index])) continue;
          const [card] = lane.splice(index, 1);
          card.element.classList.add('hive-matched');
          setTimeout(() => card.element.remove(), 320);
        }
      }
      positions();
      remaining.splice(remaining.indexOf(word), 1);
      LearningRecord.completedWord(word, ++stars);
      tallyStars();
      showStar(word, () => afterMatch(matched.size));
    });

    function showStar(word, next) {
      const star = byId('bigStarFeedback'), content = byId('bigStarText');
      const replay = button('🔊'), close = button('×');
      replay.className = 'replay-audio-btn';
      replay.setAttribute('aria-label', '再聽一次');
      close.className = 'hive-close-star';
      close.setAttribute('aria-label', '關閉星星');
      const rescue = node('span', 'hive-audio-rescue', word.str);
      rescue.hidden = true;
      content.replaceChildren(node('div', 'star-text-zh', word.str));
      if (transVisible && word.native) content.append(node('div', 'star-text-en', word.native));
      content.append(replay, rescue, close);
      star.classList.add('show');
      let closed = false, audioDone = false, continued = false, audioTimer;
      const earliestNext = performance.now() + 320;
      function proceed() {
        if (!closed || !audioDone || continued) return;
        continued = true;
        setTimeout(next, Math.max(0, earliestNext - performance.now()));
      }
      function done() {
        clearTimeout(audioTimer);
        audioDone = true;
        proceed();
      }
      function failed() {
        rescue.hidden = false;
        done();
      }
      function speak() {
        audioDone = false;
        rescue.hidden = true;
        clearTimeout(audioTimer);
        audioTimer = setTimeout(() => {
          window.IMISpeech.stop();
          failed();
        }, 6000);
        playAudio(word.speechPlan, {end:done, error:failed});
      }
      function dismiss(cancelSpeech) {
        clearTimeout(closeTimer);
        if (cancelSpeech) {
          window.IMISpeech.stop();
          done();
        }
        closed = true;
        star.classList.remove('show');
        star.onclick = null;
        proceed();
      }
      const closeTimer = setTimeout(() => dismiss(false), 4000);
      star.onclick = () => dismiss(true);
      close.onclick = event => { event.stopPropagation(); dismiss(true); };
      replay.onclick = event => { event.stopPropagation(); speak(); };
      speak();
    }

    window.addEventListener('pagehide', () => window.IMISpeech.stop());
    startRound();
  }

  window.IMIHiveTyping = Object.freeze({route, addActivityLink});
})();
