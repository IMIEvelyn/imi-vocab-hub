/* Keep student Han, Latin and phonetic glyphs on the same faces as the vocabulary PDF. */
(()=>{'use strict';
const root=document.documentElement,selectors='.greet-hz,.review-hz,#displayMaterialName,#displayInfoTags .info-tag,.marquee-item,#reviewTitle';
const han=/[\p{Script=Han}，。？！、；：「」『』（）《》〈〉]/u;
const fontSurfaces='.hive-name-page,.hive-picker,.hive-game,#gameContainer,#winModal,#closeTypingReminder,#picturePreview,#reviewOverlay,#systemToast,#bigStarFeedback,.hive-ended,#openRoundResult';
const ignored='.imi-han-cell,.imi-student-han,.marquee-translation,.pairing-marquee-zhuyin,.pairing-marquee-pinyin,.greet-py,.greet-zhuyin-box,.review-annotation,#reviewPinyin,#reviewForeign';
let enabled=false,pending=false,epoch=0;
const cache=new Map();
// A visual scale never changes the original character's advance width or line height.
const scale=new URLSearchParams(location.search).get('fontSample')==='100'?1:1.05;
root.style.setProperty('--imi-han-scale',scale);
function decorate(){
 if(!enabled)return;
 document.querySelectorAll(selectors).forEach(host=>{
  const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT,{acceptNode(n){return n.parentElement.closest(ignored)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}}),nodes=[];
  while(walker.nextNode())nodes.push(walker.currentNode);
  for(const node of nodes){if(!han.test(node.data))continue;
   const fragment=document.createDocumentFragment();
   for(const char of node.data){if(!han.test(char)){fragment.append(document.createTextNode(char));continue;}
    const cell=document.createElement('span');cell.className='imi-han-cell';
    const metric=document.createElement('span');metric.className='imi-han-metric';metric.textContent=char;metric.setAttribute('aria-hidden','true');
    const ink=document.createElement('span');ink.className='imi-han-ink';ink.textContent=char;
    cell.append(metric,ink);fragment.append(cell);
   }node.replaceWith(fragment);
  }
 });
 document.querySelectorAll(fontSurfaces).forEach(host=>{
  const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT,{acceptNode(text){
   return han.test(text.data) && !text.parentElement.closest('.imi-han-cell,.imi-student-han,svg,script,style,textarea,select,canvas')
    ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
  }});
  const nodes=[];
  while(walker.nextNode())nodes.push(walker.currentNode);
  for(const text of nodes){
   const fragment=document.createDocumentFragment();
   for(const run of text.data.match(/(?:[\p{Script=Han}，。？！、；：「」『』（）《》〈〉])+|[^\p{Script=Han}，。？！、；：「」『』（）《》〈〉]+/gu)||[]){
    if(!han.test(run)){fragment.append(document.createTextNode(run));continue;}
    const span=document.createElement('span');
    span.className='imi-student-han';
    span.textContent=run;
    fragment.append(span);
   }
   text.replaceWith(fragment);
  }
 });

}
function schedule(){if(pending||!enabled)return;pending=true;queueMicrotask(()=>{pending=false;decorate();});}
new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,characterData:true});
async function load(script){
 const name=script==='simplified'?'IMIPDFSimplified':'IMIPDFTraditional';
 if(!cache.has(name)){const task=(async()=>{let timer;try{await Promise.race([document.fonts.load('400 64px '+name,'晚安準備好了嗎課老師学'),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),20000);})]).then(faces=>{if(!faces.length)throw Error('unregistered');});}finally{clearTimeout(timer);}})();cache.set(name,task);task.catch(()=>cache.delete(name));}
 return cache.get(name);
}
function prepareGreeting(script){
 const token=++epoch;
 enabled=false;
 root.dataset.imiScript=script;
 return load(script).then(()=>{
  if(token!==epoch)return;
  enabled=true;
  decorate();
 }).catch(()=>{ /* Keep the system font when the custom font is unavailable. */ });
}
function canvasFace(record) {
 const vocabulary=record?.vocabulary;
 const script=vocabulary?.length
  ? IMIChineseFont.detect(vocabulary.map(word=>({word:word.text})))
  : 'traditional';
 return script==='simplified'?'IMIPDFSimplified':'IMIPDFTraditional';
}
function canvasFamily(record) {
 return 'IMIPDFLatin, IMIPDFThai, '+canvasFace(record)+', serif';
}
async function loadCanvasFonts(record) {
 if(!document.fonts?.load)return;
 const requests=new Map([
  [canvasFace(record),canvasFace(record)==='IMIPDFSimplified'?'汉字':'漢字'],
  ['IMIPDFTraditional','漢字'],['IMIPDFLatin','zǎo quen biết rồi đã'],
  ['IMIPDFThai','ภาษาไทย'],['IMIExport','ㄓㄨㄣˇ']
 ]);
 await Promise.all([...requests].map(async ([face,sample])=>{
  const loaded=await document.fonts.load('400 32px '+face,sample);
  if(!loaded.length)throw Error('學生匯出字體未載入：'+face);
 }));

}
const originalInit=initGame;
initGame=function(){
 const script=IMIChineseFont.detect(validWords.map(w=>({word:w.str})));
 const fontReady=prepareGreeting(script);
 originalInit();
 return fontReady;
};
const originalMarquee=updateMarquee;
updateMarquee=function(){originalMarquee();decorate();};
window.IMIStudentTypography=Object.freeze({decorate,scale,prepareGreeting,canvasFamily,loadCanvasFonts});
})();
