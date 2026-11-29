/* Data-only compatibility layer. Original student DOM, game rules and speech function remain unchanged. */
(()=>{
  'use strict';
  const legacyParse=parseAndStart;
  function read(raw){
    return IMIVocabData.parse(raw).map(word=>({
      str:word.word,
      ttsStr:word.tts,
      speechPlan:IMIVocabData.speechPlan(word),
      native:word.meaning,
      tiles:word.atoms.map(atom=>({
        wordId:word.id,toneCode:String(atom.tone),zh:atom.char,py:atom.pinyin,
        zy:Array.from(atom.zhuyin),tone:atom.mark,native:word.meaning
      }))
    }));
  }
  window.IMIStudentVocabulary=Object.freeze({read});
  parseAndStart=function(raw){
    try{validWords=read(raw);}catch(_){return legacyParse(raw);}
    originalVocabString=raw;
    tileQueue=validWords.flatMap(word=>word.tiles);
    const hasPy=tileQueue.some(tile=>tile.py),hasZy=tileQueue.some(tile=>tile.zy.length);
    document.getElementById('btnPy').style.display=hasPy?'flex':'none';
    document.getElementById('btnZy').style.display=hasZy?'flex':'none';
    annotationAvailable={py:hasPy,zy:hasZy};
    syncAnnotationVisibility();
    initGame();
  };
})();
