/* Data-only compatibility layer. Original student DOM, game rules and speech function remain unchanged. */
(()=>{
  'use strict';
  const legacyParse=parseAndStart;
  function read(raw, full = false){
    const hideAnnotations = studentTestMode && !full;
    return IMIVocabData.parse(raw).map(word=>({
      str:word.word,
      ttsStr:word.tts,
      speechPlan:IMIVocabData.speechPlan(word),
      native:hideAnnotations ? '' : word.meaning,
      answerTranslation:word.meaning,
      tiles:word.atoms.map(atom=>({
        wordId:word.id,toneCode:String(atom.tone),zh:atom.char,
        py:hideAnnotations ? '' : atom.pinyin,
        zy:hideAnnotations ? [] : Array.from(atom.zhuyin),
        tone:hideAnnotations ? '' : atom.mark,
        native:hideAnnotations ? '' : word.meaning
      }))
    }));
  }
  window.IMIStudentVocabulary=Object.freeze({read});
  parseAndStart=function(raw){
    try{validWords=read(raw);}catch(_){return legacyParse(raw);}
    originalVocabString=raw;
    tileQueue=validWords.flatMap(word=>word.tiles);
    const hasPy=tileQueue.some(tile=>tile.py),hasZy=tileQueue.some(tile=>tile.zy.length);
    annotationAvailable={py:hasPy,zy:hasZy};
    syncAnnotationVisibility();
    initGame();
  };
})();
