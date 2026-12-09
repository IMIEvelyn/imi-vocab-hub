(() => {
  'use strict';
  const copy = (zh, en, separator = ' · ') => window.IMIStudentLanguage?.pair(zh, en, separator) ?? (zh + separator + en);

  const scenes = [
    'planting.webp', 'garden.webp', 'cabin.webp', 'library.webp',
    'station.webp', 'valley.webp', 'coast.webp'
  ];
  const cardWidth = 100, cardHeight = 116;
  const shape = [[.5,0],[1,.25],[1,.75],[.5,1],[0,.75],[0,.25]];

  function validDuration(minutes) {
    return typeof minutes === 'number' && minutes > 0 &&
      minutes * 60000 >= 1 && Number.isSafeInteger(Math.round(minutes * 60000));
  }

  function prepareWords(raw) {
    const fallback = window.pinyinPro && (word => window.pinyinPro.pinyin(word, {type:'array',toneType:'none'}));
    const readings = IMIHiveKeyboard.readingsByGroup(raw, fallback);
    const answers = new Set();
    const words = [];
    for (const word of IMIStudentVocabulary.read(raw)) {
      if (!word.tiles.length) continue;
      const pronunciation = readings.get(word.tiles[0].wordId);
      const answer = word.str.normalize();
      const cue = pronunciation.zhuyin || pronunciation.pinyin || JSON.stringify(word.speechPlan);
      const identity = JSON.stringify([cue,answer]);
      if (answers.has(identity)) continue;
      answers.add(identity);
      words.push({...word,answer,cue,characters:pronunciation.characters});
    }
    return words;
  }

  function candidateFinder(words) {
    const index = {pinyin:new Map(),zhuyin:new Map()};
    for (const word of words) {
      for (const {char,pinyin,zhuyin} of word.characters) {
        for (const [mode,reading] of [['pinyin',pinyin],['zhuyin',zhuyin]]) {
          if (!reading) continue;
          if (!index[mode].has(reading)) index[mode].set(reading,new Set());
          index[mode].get(reading).add(char);
        }
      }
    }
    return (mode,reading) => {
      const lesson = [...(index[mode].get(reading) || [])];
      const pronunciations = mode==='pinyin' ? [reading] : IMIHiveKeyboard.pinyinForZhuyin(reading);
      const common = new Set(pronunciations.flatMap(value=>[...(window.IMIListeningHomophones?.get(value) || '')]));
      return lesson.concat([...common].filter(char=>!lesson.includes(char)).slice(0,2));
    };
  }

  // Row ends share an edge across both stagger directions.
  function arrange(words) {
    const count = words.reduce((sum, word) => sum + word.tiles.length, 0);
    const columns = Math.ceil(Math.sqrt(count * 1.45));
    const rows = Math.ceil(count / columns);
    let index = 0;
    return {
      width: cardWidth * (columns + .5),
      height: cardHeight * (.75 * (rows - 1) + 1),
      groups: words.map(word => word.tiles.map(tile => {
        const row = Math.floor(index / columns), offset = index++ % columns;
        const column = row % 2 ? columns - 1 - offset : offset;
        return {tile, x: cardWidth * (column + .5 * (row % 2)), y: cardHeight * .75 * row};
      }))
    };
  }

  function paint(canvas, layout, picture, states, complete, preview = false) {
    const ratio = Math.min(1, 1200 / Math.max(layout.width, layout.height));
    canvas.width = Math.ceil(layout.width * ratio);
    canvas.height = Math.ceil(layout.height * ratio);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    const {width,height} = layout;
    const draw = () => {
      ctx.fillStyle = '#fff5dd';
      ctx.fillRect(0, 0, width, height);
      if (!picture?.naturalWidth) return;
      const scale = Math.min(width / picture.naturalWidth, height / picture.naturalHeight);
      const w = picture.naturalWidth * scale, h = picture.naturalHeight * scale;
      ctx.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
    };
    if (complete) {
      draw();
      return;
    }
    ctx.fillStyle = '#f5e8d0';
    ctx.fillRect(0, 0, width, height);
    for (const state of preview ? [undefined, 'clear', 'hint'] : ['clear', 'hint']) {
      ctx.save();
      ctx.beginPath();
      layout.groups.forEach((group, index) => {
        if (states[index] !== state) return;
        for (const card of group) {
          shape.forEach(([x,y], point) => {
            const px = card.x + x * cardWidth, py = card.y + y * cardHeight;
            if (point) ctx.lineTo(px, py);
            else ctx.moveTo(px, py);
          });
          ctx.closePath();
        }
      });
      ctx.clip();
      if (state) draw();
      if (state !== 'clear') {
        ctx.fillStyle = state ? '#fff8eaaa' : '#e8cfa8';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }
  }

  function mount(data, ui, hasBack) {
    const {node,button,confirmButton,materialCard,addActivityLink,showIdentity,makeReviewCards,displayControls,openActivityAnswerStar} = ui;
    const byId = id => document.getElementById(id);
    const words = prepareWords(data.vText);
    if (!words.length) throw Error('找不到可使用的詞彙。');
    const duration = validDuration(data.listening.durationMinutes) ? Math.round(data.listening.durationMinutes * 60000) : 0;
    const layout = arrange(words);
    validWords = words;
    document.title = (data.mName || 'IMI 華語練習') + ' · 聽音辨字';
    document.body.classList.add('imi-hive-typing');
    byId('gameContainer').style.display = 'none';
    transVisible=studentForeignEnabled && words.some(word => word.native);
    byId('btnTrans').style.display=transVisible ? '' : 'none';
    annotationAvailable={
      py:words.some(word=>word.tiles.some(tile=>tile.py)),
      zy:words.some(word=>word.tiles.some(tile=>tile.zy.length))
    };

    const game = node('main', 'hive-game hive-listening');
    game.tabIndex = -1;
    const header = node('header', 'hive-header');
    if (hasBack) addActivityLink(header);
    const title = node('h1', 'listen-title', '聽音辨字');
    const hint = button('');
    hint.classList.add('hive-tally');
    hint.setAttribute('aria-label', '小星星助手');
    const finger = byId('starBtn').querySelector('.finger-guide').cloneNode(true);
    finger.setAttribute('aria-hidden', 'true');
    const tally = node('span');
    hint.append(tally, finger);
    header.append(title, hint);
    const material = materialCard(data, true);

    const timer = node('div', 'listen-time');
    timer.hidden = true;
    const honey = node('span', 'hive-capacity-honey');
    honey.setAttribute('aria-hidden','true');
    const capacity = node('div', 'hive-capacity listen-capacity');
    const bar = node('span', 'listen-time-bar');
    const clock = node('output', 'listen-clock');
    capacity.append(bar);
    timer.append(honey,capacity,clock);
    timer.setAttribute('role','timer');
    timer.setAttribute('aria-label','剩餘時間');
    capacity.setAttribute('aria-hidden','true');

    const board = node('section', 'listen-board');
    board.setAttribute('aria-label','蜂巢盤面');
    const scroller = node('div', 'listen-scroll');
    const landscape = node('div', 'listen-landscape');
    landscape.style.setProperty('--listen-width', layout.width);
    landscape.style.setProperty('--listen-height', layout.height);
    landscape.style.setProperty('--listen-min-width', Math.ceil(layout.width * .54) + 'px');
    const canvas = node('canvas', 'listen-art');
    canvas.setAttribute('aria-hidden','true');
    landscape.append(canvas);
    scroller.append(landscape);
    const welcome = node('div', 'hive-welcome-host listen-welcome');
    const review = node('section','listen-review');
    const reviewHeading = node('h2','listen-review-heading',copy('複習字卡', 'Review', ' · '));
    reviewHeading.id = 'listenReviewHeading';
    reviewHeading.tabIndex = -1;
    review.setAttribute('aria-labelledby',reviewHeading.id);
    let reviewView;
    const begin = button(copy('✓ 開始', 'Start', ' '));
    review.hidden = true;
    board.append(scroller,welcome,review);
    function refreshReviewCards() {
      if (phase !== 'review') return;
      reviewView?.reset();
      reviewView = makeReviewCards(words,{
        pinyin:pinyinVisible, zhuyin:zhuyinVisible, foreign:transVisible
      });
      review.replaceChildren(reviewHeading,reviewView.cards,reviewView.status,begin);
    }
    const controls = displayControls({hasForeign:transVisible, language:data.lang, changed:refreshReviewCards});
    const play = node('section', 'listen-play');
    play.append(header,material,controls,timer,board);

    const entry = node('section','hive-entry listen-entry');
    const form = node('form','hive-form listen-form');
    const speaker = button('🔊');
    const speakerFinger = finger.cloneNode(true);
    speaker.classList.add('listen-speaker');
    speaker.append(speakerFinger);
    speaker.setAttribute('aria-label',copy('播放／重聽', 'Listen', ' · '));
    const input = node('input','hive-input');
    input.placeholder = copy('打字', 'Typing', ' ');
    input.setAttribute('aria-label',copy('打字', 'Typing', ' '));
    input.autocomplete = 'off';
    input.enterKeyHint = 'done';
    input.required = true;
    const submit = confirmButton();
    form.append(speaker,input,submit);
    const message = node('p','listen-message');
    message.setAttribute('role','status');
    message.hidden = true;
    entry.append(form,message);
    game.append(play,entry);
    document.body.append(game);
    syncAnnotationVisibility();
    const keyboard = IMIHiveKeyboard.mount(input,form,entry,{findCharacters:candidateFinder(words)});

    const groups = layout.groups.map(group => group.map(card => {
      const element = node('span', 'listen-tile');
      element.style.left = 100 * card.x / layout.width + '%';
      element.style.top = 100 * card.y / layout.height + '%';
      element.style.width = 100 * cardWidth / layout.width + '%';
      element.style.height = 100 * cardHeight / layout.height + '%';
      const face = node('span','listen-face');
      element.append(face);
      element.setAttribute('aria-hidden','true');
      landscape.append(element);
      return {element,face,card};
    }));

    let phase='ready', studentName='', index=0, states=[], starsEarned=0, usedHint=false, hinted=false, rescued=false;
    let questionOrder=[], questionPosition=0;
    let scene, picture, composing=false, audioGuard, speechSerial=0, hintTimer;
    let remaining=duration, deadline=null, ticker, audioStarted=false, closeAnswerStar;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const delay = milliseconds => new Promise(resolve => setTimeout(resolve,reduced.matches ? 0 : milliseconds));

    function viewport() {
      const visual = window.visualViewport;
      if (visual && Math.abs(visual.scale - 1) > .02) return;
      const height=visual?.height ?? innerHeight;
      game.style.setProperty('--hive-height',height + 'px');
      game.style.setProperty('--hive-top', (visual?.offsetTop ?? 0) + 'px');
      game.classList.toggle('hive-compact',height<500);
      game.classList.toggle('hive-short-entry',height<500);
    }
    viewport();
    window.visualViewport?.addEventListener('resize',viewport);
    window.visualViewport?.addEventListener('scroll',viewport);
    window.addEventListener('resize',viewport);
    new ResizeObserver(() => {
      const scale=Math.min(1,board.clientWidth / 800,board.clientHeight / 470);
      welcome.style.setProperty('--welcome-scale',scale);
      welcome.style.height = board.clientHeight / Math.max(scale,.01) + 'px';
      const artScale = Math.min(
        Math.max(0, board.clientWidth - 28) / layout.width,
        Math.max(0, board.clientHeight - 28) / layout.height
      );
      landscape.style.setProperty('--listen-desktop-width', Math.floor(layout.width * artScale) + 'px');
      if (phase==='first' || phase==='prompt' || phase==='answer') centerGroup();
    }).observe(board);

    function refresh() {
      timer.hidden = !duration || !audioStarted;
      input.readOnly = phase !== 'answer';
      submit.disabled = phase !== 'answer';
      keyboard.toggle.disabled = phase !== 'answer';
      speaker.disabled = phase !== 'first' && phase !== 'prompt' && phase !== 'answer';
      speaker.classList.toggle('listen-first', phase === 'first');
      hint.disabled = phase !== 'answer' || hinted || starsEarned < 1;
      tally.textContent = '⭐ ' + starsEarned + ' / ' + words.length;
      clearTimeout(hintTimer);
      hint.classList.remove('star-ready');
      if (!hint.disabled) hintTimer=setTimeout(()=>hint.classList.add('star-ready'),10000);
    }
    function show(value) {
      message.textContent=value;
      message.hidden=!value;
    }
    function renderTime() {
      const seconds=Math.ceil(remaining/1000);
      clock.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
      timer.classList.toggle('listen-time-low',seconds<=30);
      bar.style.width=(duration ? 100*remaining/duration : 0)+'%';
    }
    function updateTime() {
      if (deadline===null) return;
      remaining=Math.max(0,deadline-performance.now());
      renderTime();
      if (!remaining) finish(true);
    }
    function pauseTime() {
      if (deadline!==null) remaining=Math.max(0,deadline-performance.now());
      deadline=null;
      clearInterval(ticker);
      renderTime();
    }
    function runTime() {
      if (!duration || deadline!==null) return;
      deadline=performance.now()+remaining;
      ticker=setInterval(updateTime,100);
      updateTime();
    }
    function stopAudio() {
      speechSerial++;
      clearTimeout(audioGuard);
      window.IMISpeech.stop();
    }
    function speak() {
      if (phase!=='first' && phase!=='prompt' && phase!=='answer') return;
      if (phase==='first') phase='prompt';
      show('');
      refresh();
      const word=words[index];
      const token=++speechSerial;
      clearTimeout(audioGuard);
      const current=()=>token===speechSerial && (phase==='prompt' || phase==='answer');
      const onStart=()=>{
        if (!current()) return;
        audioStarted=true;
        LearningRecord.start();
        phase='answer';
        refresh();
        runTime();
      };
      const onError=()=>{
        if (!current()) return;
        clearTimeout(audioGuard);
        rescued=true;
        phase='answer';
        refresh();
        if (audioStarted) runTime();
        if (phase==='answer') show('🔊 '+word.str);
      };
      audioGuard=setTimeout(()=>{
        window.IMISpeech.stop();
        onError();
      },Math.max(10000,Array.from(word.str).length*2000));
      try {
        playAudio(word.speechPlan || word.ttsStr || word.str,{
          start:onStart,
          end:()=>{
            if (!current()) return;
            clearTimeout(audioGuard);
            if (phase==='prompt') onStart();
          },
          error:onError
        });
      } catch { onError(); }
    }
    speaker.onclick=speak;

    begin.onclick=()=>{
      if (phase!=='review') return;
      // Shuffle only the prompt order; the board, review and records keep their original word IDs.
      questionOrder=words.map((_, wordIndex)=>wordIndex);
      for (let i=questionOrder.length-1; i>0; i--) {
        const j=Math.floor(Math.random()*(i+1));
        [questionOrder[i],questionOrder[j]]=[questionOrder[j],questionOrder[i]];
      }
      questionPosition=0;
      index=questionOrder[questionPosition];
      review.hidden=true;
      reviewView.reset();
      review.replaceChildren();
      reviewView = null;
      scroller.hidden=false;
      phase='first';
      focusGroup();
      refresh();
      speaker.focus({preventScroll:true});
    };

    function focusGroup(groupIndex=index) {
      for (const {element} of groups[groupIndex]) element.classList.add('listen-active');
      centerGroup(groupIndex);
    }
    function centerGroup(groupIndex=index) {
      const active=groups[groupIndex];
      const first=active[0].element;
      const left=Math.min(...active.map(({element})=>element.offsetLeft));
      const right=Math.max(...active.map(({element})=>element.offsetLeft+element.offsetWidth));
      const bottom=active.at(-1).element.offsetTop+first.offsetHeight;
      scroller.scrollTo({
        left:right-left<=scroller.clientWidth ? (left+right-scroller.clientWidth)/2 : first.offsetLeft-first.offsetWidth,
        top:(first.offsetTop+bottom-scroller.clientHeight)/2,
        behavior:'instant'
      });
    }

    function loadScene(change) {
      if (!scene || change) {
        const choices=scenes.filter(asset=>asset!==scene);
        scene=choices[Math.floor(Math.random()*choices.length)];
      }
      const image=new Image();
      picture=image;
      image.onload=()=>{
        if (picture===image && phase!=='finished') paint(canvas,layout,picture,states,false);
      };
      image.src='assets/listening/'+scene;
    }
    function restart(name, previous) {
      closeAnswerStar?.(false);
      stopAudio();
      pauseTime();
      phase='ready';
      studentName=name;
      remaining=duration;
      index=0;
      questionOrder=[];
      questionPosition=0;
      states=[];
      starsEarned=0;
      usedHint=hinted=rescued=composing=audioStarted=false;
      stars=0;
      keyboard.close();
      input.value='';
      show('');
      renderTime();
      groups.flat().forEach(({element,face})=>{
        element.hidden=false;
        element.className='listen-tile';
        face.textContent='';
      });
      loadScene(!previous?.listeningUsedHint);
      paint(canvas,layout,picture,states,false);
      studentName=showIdentity(material,data.cName,studentName);
      LearningRecord.begin(words,studentName);
      byId('winModal').style.display='none';
      refresh();
      welcome.hidden=false;
      runStartSequence(welcome,()=>{
        welcome.hidden=true;
        phase='review';
        scroller.hidden=true;
        refreshReviewCards();
        review.hidden=false;
        refresh();
        reviewHeading.focus({preventScroll:true});
      },{skipGreeting:previous?.incomplete===true});
    }
    byId('restartBtn').onclick=()=>{
      if(!LearningRecord.canRestart()) return;
      const previous=LearningRecord.getLastCompleted();
      restart(previous.studentName,previous);
    };

    function finish(incomplete) {
      if(phase==='finished') return;
      phase='finished';
      pauseTime();
      stopAudio();
      refresh();
      input.blur();
      const full=!incomplete && starsEarned===words.length && !usedHint;
      paint(canvas,layout,picture,states,full,true);
      stars=starsEarned;
      triggerWin(incomplete,{
        listeningScene:canvas.toDataURL('image/jpeg',.84),
        listeningUsedHint:usedHint
      });
    }

    hint.onclick=()=>{
      updateTime();
      if(hint.disabled) return;
      starsEarned--;
      hinted=usedHint=true;
      const {element,face,card}=groups[index][0];
      face.textContent=card.tile.zh;
      element.classList.add('listen-open');
      refresh();
    };
    input.addEventListener('compositionstart',()=>{composing=true;});
    input.addEventListener('compositionend',()=>{composing=false;});
    input.addEventListener('input',()=>{if(!rescued)show('');});
    input.addEventListener('keydown',event=>{
      if(event.key==='Enter' && (event.isComposing || event.keyCode===229)) event.preventDefault();
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(phase!=='answer' || composing) return;
      updateTime();
      if(phase!=='answer') return;
      if (keyboard.hasDraft) {
        show(copy('選一個字', 'Choose a character', ' · '));
        return;
      }
      const answer=input.value.trim().normalize(), cue=words[index].cue;
      const matched=words.findIndex((word,position)=>!states[position] && word.cue===cue && word.answer===answer);
      if (matched===-1) {
        if (answer) LearningRecord.reviewWord(words[index]);
        show(copy('再試一次', 'Try again', ' · '));
        return;
      }
      pauseTime();
      phase='reveal';
      stopAudio();
      show('');
      if (matched!==index) {
        for (const {element,face} of groups[index]) {
          element.classList.remove('listen-active','listen-open');
          face.textContent='';
        }
        focusGroup(matched);
      }
      if(!hinted && !rescued) starsEarned++;
      LearningRecord.completedWord(words[matched],starsEarned);
      refresh();
      const group=groups[matched];
      const flipInterval=Math.min(70,310/Math.max(1,group.length-1));
      for(const [position,{element,face,card}] of group.entries()){
        face.textContent=card.tile.zh;
        element.style.setProperty('--listen-delay', position*flipInterval+'ms');
        element.classList.add('listen-open');
      }
      const feedback = new Promise(resolve => {
        closeAnswerStar = openActivityAnswerStar(words[matched], material, resume => {
          closeAnswerStar = null;
          resolve(resume);
        });
      });
      await delay(620);
      if (phase !== 'reveal') return;
      for(const {element} of group) element.hidden=true;
      states[matched]=hinted || rescued ? 'hint' : 'clear';
      paint(canvas,layout,picture,states,false);
      if (!await feedback || phase !== 'reveal') return;
      while (questionPosition<questionOrder.length && states[questionOrder[questionPosition]]) questionPosition++;
      if(questionPosition===questionOrder.length){
        finish(false);
        return;
      }
      index=questionOrder[questionPosition];
      input.value='';
      hinted=rescued=false;
      focusGroup();
      await delay(180);
      phase='prompt';
      speak();
    });

    window.addEventListener('pagehide',()=>{
      closeAnswerStar?.(false);
      reviewView?.reset();
      stopAudio();
    });
    renderTime();
    refresh();
    restart(LearningRecord.studentName());
  }

  window.IMIHiveListening=Object.freeze({mount,validDuration});
})();
