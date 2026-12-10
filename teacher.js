/* IMI teacher upgrade 1.5.6. Student links are generated locally. */
(()=>{'use strict';const D=IMIVocabData,$=id=>document.getElementById(id),el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
let words=[],states=new Map,editing=null,pdfSerial=0,previewTimer=null,inputTimer=null,publishedData='',lexiconPromise=null,manualEdits=new Map,pdfBusy=false,pdfURL=null;
let publishingAwaitingAudit=false, materialLibrary;
let generatedMaterial=null, savedMaterialId=null, revisionMaterial=null, revisionLoad=0;
let linkRestoreDraft=null;
let unifiedDisplayMode='false', activityDisplayModes={};
const displayActivities = [
  ['pairing', 'tuPairing', '詞序配對'],
  ['typing', 'tuTyping', '打字練習'],
  ['listening', 'tuListening', '聽音辨字']
];
const say=t=>{$('tuStatus').textContent=t;},signature=w=>JSON.stringify(D.rows([w])),state=w=>states.get(w.id)?.signature===signature(w)&&states.get(w.id)?.confirmed===true;
function icon(name){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('stroke-width','2');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');for(const [tag,attrs]of IMIIcons[name]){const p=document.createElementNS(s.namespaceURI,tag);for(const [k,v]of Object.entries(attrs))if(k!=='key')p.setAttribute(k,v);s.append(p);}return s;}
function button(text,fn,primary=false){const b=el('button',text,'tu-button'+(primary?' tu-primary':''));b.type='button';if(fn)b.onclick=fn;return b;}
function action(name,label,kind,fn){const b=el('button',undefined,'tu-icon tu-'+kind);b.type='button';b.setAttribute('aria-label',label);b.dataset.tip=label;b.append(icon(name));b.onclick=fn;return b;}
// Keep the original select as the data source; only replace its teacher-facing UI.
function enhanceSelect(select, onSelect){
  const wrapper=el('span',undefined,'tu-select'),trigger=el('button',undefined,'styled-select tu-select-trigger'),list=el('div',undefined,'custom-dropdown tu-select-menu');
  const label=select.closest('label')||document.querySelector('label[for="'+select.id+'"]');
  if(label&&!label.id)label.id=select.id+'Label';
  trigger.type='button';trigger.id=select.id+'Trigger';trigger.setAttribute('role','combobox');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');
  if(label)trigger.setAttribute('aria-label',label.firstChild.textContent.trim());
  list.id=select.id+'List';list.setAttribute('role','listbox');list.setAttribute('aria-label',label?.firstChild?.textContent||'選項');list.hidden=true;
  trigger.setAttribute('aria-controls',list.id);
  select.before(wrapper);wrapper.append(select,trigger,list);select.hidden=true;
  if(label)label.htmlFor=trigger.id;
  let active=0,opened=false;
  const options=Array.from(select.options).map((option,i)=>{const item=el('div',option.textContent);item.id=select.id+'Option'+i;item.setAttribute('role','option');item.onclick=event=>{event.preventDefault();commit(i);};list.append(item);return item;});
  function sync(){trigger.textContent=select.selectedOptions[0]?.textContent||'';trigger.disabled=select.disabled;options.forEach((item,i)=>item.setAttribute('aria-selected',String(i===select.selectedIndex)));}
  function position(){if(!opened)return;const r=trigger.getBoundingClientRect(),vh=window.innerHeight,vw=document.documentElement.clientWidth||window.innerWidth;const below=vh-r.bottom-16,above=r.top-16,up=below<180&&above>below,height=Math.max(48,Math.min(280,up?above:below));list.style.width=Math.min(r.width,vw-16)+'px';list.style.left=Math.max(8,Math.min(r.left,vw-r.width-8))+'px';list.style.maxHeight=height+'px';list.style.top=up?'auto':(r.bottom+8)+'px';list.style.bottom=up?(vh-r.top+8)+'px':'auto';}
  function mark(){options.forEach((item,i)=>item.classList.toggle('tu-option-active',i===active));trigger.setAttribute('aria-activedescendant',options[active].id);options[active].scrollIntoView?.({block:'nearest'});}
  function close(){opened=false;list.hidden=true;list.classList.remove('show');trigger.setAttribute('aria-expanded','false');trigger.removeAttribute('aria-activedescendant');}
  function open(){if(trigger.disabled)return;document.dispatchEvent(new CustomEvent('imi-select-open',{detail:trigger.id}));sync();active=Math.max(0,select.selectedIndex);opened=true;list.hidden=false;list.classList.add('show');trigger.setAttribute('aria-expanded','true');position();mark();}
  function commit(i){
    close();
    trigger.focus({preventScroll:true});
    if (onSelect?.(select.options[i].value)) return;
    const changed=select.selectedIndex!==i;
    select.selectedIndex=i;
    sync();
    if(changed){select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}
  }
  trigger.onclick=()=>opened?close():open();
  trigger.onkeydown=event=>{const key=event.key;if(key==='Escape'&&opened){event.preventDefault();event.stopPropagation();close();return;}if(key==='Tab'){close();return;}if(['ArrowDown','ArrowUp','Home','End'].includes(key)){event.preventDefault();if(!opened){open();if(key==='Home')active=0;else if(key==='End')active=options.length-1;}else active=key==='Home'?0:key==='End'?options.length-1:Math.max(0,Math.min(options.length-1,active+(key==='ArrowDown'?1:-1)));mark();}else if(opened&&(key==='Enter'||key===' ')){event.preventDefault();commit(active);}};
  list.onpointerdown=event=>event.preventDefault();
  document.addEventListener('pointerdown',event=>{if(!wrapper.contains(event.target))close();});
  document.addEventListener('imi-select-open',event=>{if(event.detail!==trigger.id)close();});
  window.addEventListener('resize',position);window.addEventListener('scroll',position,true);
  select.closest('dialog')?.addEventListener('close',close);
  select.addEventListener('change',sync);select._tuSync=sync;sync();
}
function showTab(panel){
  const tabs=$('tuWorkTabs').querySelectorAll('[role="tab"]');
  for(const tab of tabs){
    const target=tab.getAttribute('aria-controls'),active=target===panel;
    tab.setAttribute('aria-selected',String(active));
    tab.tabIndex=active?0:-1;
    $(target).hidden=!active;
  }
  if(panel==='tuPDFPanel') schedulePDF();
  if(panel==='tuWordsPanel') scheduleRows();
  if(panel==='tuMaterialLibraryPanel') materialLibrary.open();
}
function compactBrand(header){
  const img=header.querySelector('.imi-logo-container img'),container=img?.parentElement;if(!img)return;
  // Measure transparency for display only. Keep the teacher's source image byte-for-byte.
  const fit=()=>{try{if(!img.naturalWidth||!img.naturalHeight)return;const c=document.createElement('canvas'),scale=Math.min(1,512/img.naturalWidth,512/img.naturalHeight);c.width=Math.ceil(img.naturalWidth*scale);c.height=Math.ceil(img.naturalHeight*scale);const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,c.width,c.height);const pixels=ctx.getImageData(0,0,c.width,c.height).data;let x0=c.width,y0=c.height,x1=-1,y1=-1;for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(pixels[(y*c.width+x)*4+3]){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}if(x1<0)return;x0=Math.max(0,x0-2);y0=Math.max(0,y0-2);x1=Math.min(c.width,x1+3);y1=Math.min(c.height,y1+3);const width=x1-x0,height=y1-y0;container.style.setProperty('--tu-logo-aspect',width/height);img.style.width=c.width/width*100+'%';img.style.height=c.height/height*100+'%';img.style.left=-x0/width*100+'%';img.style.top=-y0/height*100+'%';container.classList.add('tu-logo-fitted');}catch(_){/* Safe contain fallback for environments that cannot read image pixels. */}};
  if(img.complete)fit();else img.addEventListener('load',fit,{once:true});
}
let rowsFrame=0;
function fitWordRow(row){
  // Hidden panels have no layout. Never save their zero width as a usable measurement.
  if(!row.isConnected||!row.getClientRects().length||row.clientWidth<=0)return;
  const annotation=row.querySelector('.tu-annotated'),width=annotation?.scrollWidth||0;
  if(width<=6)return;
  const next=Math.min(620,width+6)+'px';
  if(row.style.getPropertyValue('--tu-info-width')!==next)row.style.setProperty('--tu-info-width',next);
  const available=row.clientWidth-28,actions=row.querySelector('.tu-actions').scrollWidth;
  row.classList.toggle('tu-word-stacked',available>0&&width+actions+160>available);
}
function scheduleRows(){
  if(rowsFrame)return;
  rowsFrame=requestAnimationFrame(()=>{rowsFrame=0;for(const row of $('auditDashboard').querySelectorAll('.tu-word'))fitWordRow(row);});
}
function mount(){document.body.classList.add('imi-teacher');const teacher=$('teacherPanel'),header=teacher.querySelector('.brand-header'),settings=teacher.querySelector('.settings-grid');const layout=el('div',undefined,'tu-layout'),side=el('aside',undefined,'tu-sidebar'),work=el('section',undefined,'tu-work');side.setAttribute('aria-label','教師控制區');
const material=el('section',undefined,'tu-sidebar-section');
const materialHeading=el('h2','蜂巢詞序活動');
materialHeading.append(el('span','-IMI原創','tu-material-credit'));
materialHeading.id='tuMaterialHeading';
material.setAttribute('aria-labelledby',materialHeading.id);
material.append(materialHeading,settings);
const displaySetting=settings.querySelector('#inputDisableTrans').closest('.setting-item');
const imports=el('section',undefined,'tu-sidebar-section');
imports.setAttribute('aria-labelledby','tuImportHeading');
const student=el('section',undefined,'tu-sidebar-section');
const studentHeading=el('h2','學生端設定');
studentHeading.id='tuStudentHeading';
student.setAttribute('aria-labelledby',studentHeading.id);
side.append(material,imports,student);for(const item of settings.querySelectorAll('.setting-item')){const l=item.querySelector('label'),i=item.querySelector('input,select');if(l&&i?.id)l.htmlFor=i.id;}
const importHeading=el('h2','詞彙資料');
importHeading.id='tuImportHeading';
imports.append(importHeading);
const build=el('div');
const mode=field(build,'tuMaterialMode','教材模式','select');
mode.className='styled-select';
for(const [value,label] of [['auto','自動生成拼注音'],['import','匯入 JSON 資料']]){
  const option=el('option',label);
  option.value=value;
  mode.append(option);
}
mode.value='import';
const auto=el('div'),manual=el('div');
const source=field(auto,'tuChineseWords','中文詞彙','textarea');
source.placeholder='一行一詞，或用頓號（、）或逗號（,，）隔開';
const generationStatus=el('p',undefined,'tu-status');
generationStatus.setAttribute('role','status');
auto.append(generationStatus);
build.append(auto,manual);
const head=el('div',undefined,'tu-importhead');
const translationHref=window.imiManagedAccess?.translationHref ?? window.imiTranslationHref;
if(translationHref){
  const link=el('a','開啟專屬詞彙工具 ↗');
  link.href=translationHref;link.target='_blank';link.rel='noopener noreferrer';
  head.append(link);manual.append(head);
}
const file=el('input');file.type='file';file.accept='.json,.txt,.csv,application/json,text/plain,text/csv';file.hidden=true;file.id='tuFile';file.onchange=importFile;
const imp=el('div',undefined,'tu-row');imp.append(button('匯入 JSON 檔案',()=>file.click()),file);
const toggle=button('收合資料',()=>{input.hidden=!input.hidden;toggle.textContent=input.hidden?'展開資料':'收合資料';});
imp.append(toggle);manual.append(imp);
const sourceInput=$('vocabInput'),input=sourceInput.cloneNode(true);
sourceInput.replaceWith(input);
const desktopTeacher = window.matchMedia('(min-width: 961px)');
const updateVocabPlaceholder = () => {
  input.placeholder = desktopTeacher.matches
    ? '請貼上專屬詞彙工具產生的 JSON'
    : '請貼上專屬詞彙工具產生的7欄／8欄資料';
};
desktopTeacher.addEventListener('change', updateVocabPlaceholder);
updateVocabPlaceholder();
input.setAttribute('aria-label','詞彙資料輸入區');
manual.append(input);
setupMaterialModes(mode,source,auto,manual,generationStatus,input);
const manage=el('div',undefined,'tu-row tu-vocab-tools');
const clearWords=button('清除詞彙',()=>{
  if(confirm('清除目前教材資料？已產生的學生連結不會被修改。'))clearMaterial();
});
clearWords.id='tuClearVocabulary';
clearWords.disabled=true;
manage.append(button('新增詞彙',()=>openWord(null)),clearWords);
setupVocabularyEntry(imports,build,manage,clearWords);
input.addEventListener('input',updateVocabularyTools);
source.addEventListener('input',updateVocabularyTools);
student.append(studentHeading,makeActivitySettings(),displaySetting);
const gen=$('generateStudentLinkBtn');
gen.textContent='學生HTML設定';
gen.className='tu-button tu-primary';
gen.onclick=openHTMLSettings;
gen.setAttribute('aria-haspopup','dialog');
gen.setAttribute('aria-controls','tuHTMLSettings');
const studentHTML=el('section',undefined,'tu-sidebar-section tu-html-entry');
studentHTML.setAttribute('aria-labelledby',gen.id);
studentHTML.append(gen);
side.append(studentHTML);
makeHTMLSettings();
StudentLinks.init();
gen.disabled=false;
gen.title='';
const tabs=el('div',undefined,'tu-tabs');
tabs.id='tuWorkTabs';
tabs.setAttribute('role','tablist');
tabs.setAttribute('aria-label','教師工作區');
const workTabs=[
  ['tuWordsTab','詞彙校正','tuWordsPanel'],
  ['tuPDFTab','PDF','tuPDFPanel'],
  ['tuMaterialLibraryTab','教材管理','tuMaterialLibraryPanel']
];
for(const [id,label,panel] of workTabs){
  const b=button(label,()=>showTab(panel));
  b.id=id;
  b.setAttribute('role','tab');
  b.setAttribute('aria-controls',panel);
  tabs.append(b);
}
tabs.addEventListener('keydown',event=>{
  const index=workTabs.findIndex(([id])=>id===event.target.id);
  const last=workTabs.length-1;
  const next={ArrowRight:(index+1)%workTabs.length,ArrowLeft:(index+last)%workTabs.length,Home:0,End:last}[event.key];
  if(index<0||next===undefined)return;
  event.preventDefault();
  const [id,,panel]=workTabs[next];
  showTab(panel);
  $(id).focus();
});
const wp=el('section');
wp.id='tuWordsPanel';
wp.setAttribute('role','tabpanel');
wp.setAttribute('aria-labelledby','tuWordsTab');
const summary=el('p',undefined,'tu-status');
summary.id='tuSummary';
const dash=$('auditDashboard');
dash.replaceChildren();
dash.style.display='block';
const revision=el('section',undefined,'tu-link-action');
revision.id='tuRevision';
revision.hidden=true;
revision.append(el('strong'),el('div',undefined,'tu-row'));
wp.append(revision,summary,dash);
materialLibrary=IMITeacherMaterialLibrary.mount({copyLink, makeQR:studentLinkQR, openUpdate:openSavedMaterialUpdate});
work.append(tabs,wp,makePDF(),materialLibrary.panel);
const firstTab=tabs.firstElementChild;
firstTab.setAttribute('aria-selected','true');
for(const tab of Array.from(tabs.children).slice(1)){
  tab.setAttribute('aria-selected','false');
  tab.tabIndex=-1;
}
const status=el('p',undefined,'tu-status');status.id='tuStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');work.append(status);layout.append(side,work);teacher.replaceChildren(header,layout);
compactBrand(header);makeDialogs();setupActivityDisplayModes();window.addEventListener('resize',scheduleRows);if(window.ResizeObserver)new ResizeObserver(scheduleRows).observe(work);document.fonts?.ready.then(scheduleRows);document.fonts?.addEventListener('loadingdone',scheduleRows);for(const id of ['tuPDFKind','tuPDFStyle','tuAtomTone'])enhanceSelect($(id));input.addEventListener('input',()=>{linkRestoreDraft=null;invalidatePublication();clearTimeout(inputTimer);inputTimer=setTimeout(()=>{inputTimer=null;scan(true);},100);});input.addEventListener('paste',()=>setTimeout(()=>{input.style.display='block';$('addVocabBar')?.remove();},120));
for(const id of ['inputMaterialName','inputClassName','inputTeacherName','inputDate','inputLanguage','inputAccent','inputDisableTrans'])$(id).addEventListener('change',()=>{if(id==='inputAccent'){states.clear();render();}stale();schedulePDF();});
for(const id of ['inputMaterialName','inputClassName','inputTeacherName','inputDate','inputLanguage'])$(id).addEventListener('input',()=>{stale();schedulePDF();});
window.IMICommonNames.mount($('inputClassName'));
// Original paste/input listeners remain installed; route their delayed calls to the new scanner.
window.scanVocabForAudit=scan;window.clearVocab=clearMaterial;window.generateLink=openHTMLSettings;window.openAddModal=()=>openWord(null);window.openEditorModal=id=>openWord(words.find(w=>w.id===id));window.toggleVocabInput=()=>{input.style.display='block';};
scan();}
function restoreVocabularyMode(){
  const mode=window.imiManagedAccess?.managedFeatures?.['restore-linked-material'];
  if(mode!==undefined)return mode;
  if(!window.imiFeatureAllowed||window.imiFeatureAllowed('library'))return 'open';
  return window.imiShowcaseAllowed?.('library')?'showcase':'hidden';
}
function setupVocabularyEntry(imports,build,tools,clearWords){
  const mode=restoreVocabularyMode();
  const allowed=mode==='open';
  const showcase=mode==='showcase';
  const content=el('div',undefined,'tu-vocab-content');
  content.append(build);
  if(!allowed&&!showcase){content.append(tools);imports.append(content);return;}
  const chooser=el('div',undefined,'tu-vocab-entry');
  const restore=el('section',undefined,'tu-vocab-restore');
  const create=button('建立教材',()=>select(false));
  const recover=button('復原連結教材',allowed?()=>select(true):null);
  create.classList.add('tu-vocab-create');
  recover.classList.add('tu-vocab-recover');
  build.id='tuVocabularyBuild';
  restore.id='tuVocabularyRestore';
  create.setAttribute('aria-controls',build.id);
  recover.setAttribute('aria-controls',restore.id);
  recover.disabled=!allowed;
  const input=field(restore,'tuRestoreUrl','貼上學生連結');
  input.type='url';
  input.placeholder='https://';
  input.autocomplete='off';
  input.disabled=!allowed;
  const message=el('p',undefined,'tu-status');
  message.id='tuRestoreStatus';
  message.setAttribute('role','status');
  let restoreAttempt=0;
  const run=button('復原教材',allowed?()=>{
    if(run.disabled)return;
    const attempt=++restoreAttempt;
    restoreVocabulary(input,run,message,()=>attempt===restoreAttempt);
  }:null,true);
  run.disabled=!allowed;
  const clearWordsOriginal=clearWords.onclick;
  function clearRestore(){
    if(restoreVocabularyMode()!=='open')return;
    restoreAttempt++;
    input.value='';
    input.disabled=false;
    run.disabled=false;
    run.textContent='復原教材';
    message.textContent='';
    clearLinkRestoreDraft();
    input.focus();
  }
  if(allowed){
    const actions=el('div',undefined,'tu-row tu-restore-actions');
    actions.append(run,button('清除連結',clearRestore));
    restore.append(actions,message);
    input.addEventListener('keydown',event=>{
      if(event.key==='Enter'){event.preventDefault();run.click();}
    });
  }else{
    restore.append(run,message);
    const contact=el('a','聯繫 IMI');
    contact.href=window.imiManagedAccess?.contactUrl||'https://imiteacherevelyn.wixsite.com/mandarin-hub';
    contact.target='_blank';
    contact.rel='noopener noreferrer';
    const notice=el('p','進階功能｜','tu-restore-notice');
    notice.append(contact);
    restore.classList.add('tu-restore-showcase');
    restore.prepend(notice);
  }
  function select(recovering){
    const active=allowed&&recovering;
    create.setAttribute('aria-pressed',String(!active));
    recover.setAttribute('aria-pressed',String(active));
    build.hidden=active;
    restore.hidden=allowed&&!active;
    content.dataset.entry=active?'restore':'build';
    clearWords.textContent=active?'清除連結':'清除詞彙';
    clearWords.onclick=active?clearRestore:clearWordsOriginal;
    updateVocabularyTools();
  }
  chooser.append(create,recover);
  content.append(restore,tools);
  imports.append(chooser,content);
  select(false);
}
function updateVocabularyTools(){
  const clear=$('tuClearVocabulary');
  if(clear)clear.disabled=clear.closest('[data-entry]')?.dataset.entry!=='restore'&&!($('vocabInput').value.trim()||$('tuChineseWords').value.trim());
}
let generatedSource='';
function setupMaterialModes(mode,source,auto,manual,status,input){
  let timer,revision=0;
  function update(){
    clearTimeout(timer);
    const request=++revision;
    const automatic=mode.value==='auto';
    auto.hidden=!automatic;
    manual.hidden=automatic;
    const value=source.value.trim();
    if(!automatic||value===generatedSource)return;
    if(!value){
      status.textContent='';
      generatedSource='';
      return;
    }
    status.textContent='正在生成拼音與注音…';
    const original=input.value;
    timer=setTimeout(async()=>{
      try{
        await loadMaterialPhonetics();
        if(request!==revision)return;
        if(input.value!==original){
          status.textContent='校正區已有變更。請確認後再修改左側詞彙以重新生成。';
          return;
        }
        const result=IMITeacherMaterialInput.generate(value,SortPhonetics);
        linkRestoreDraft=null;
        input.value=result.text;
        generatedSource=value;
        scan(true);
        status.textContent=result.unresolved.length
          ? '請到右側補上標音：'+result.unresolved.join('、')
          : '已帶入 '+result.count+' 組詞彙，請到右側校正。';
      }catch(error){
        if(request===revision)status.textContent=error.message;
      }
    },250);
  }
  source.addEventListener('input',event=>{if(!event.isComposing)update();});
  source.addEventListener('compositionend',update);
  mode.addEventListener('change',update);
  update();
}
let materialPhoneticsPromise;
function loadMaterialPhonetics(){
  if(!materialPhoneticsPromise)materialPhoneticsPromise=(async()=>{
    await Promise.all([
      loadLexicon(),
      loadImiScript('vendor/pinyin-pro.js'),
      loadImiScript('teacher-material-annotations.js')
    ]);
    // The same MOE headword readings, taken from the dictionary already used by this editor.
    window.IMI_MOE_DICTIONARY={words:Object.fromEntries(Object.entries(IMIToneLexicon.words).map(
      ([word,entries])=>[word,entries.flatMap(entry=>[entry.pinyin,entry.variantPinyin].filter(value=>value?.trim()))]
    ))};
    await loadImiScript('teacher-material-phonetics.js');
  })().catch(error=>{materialPhoneticsPromise=null;throw error;});
  return materialPhoneticsPromise;
}
function toggleLabel(){const b=[...document.querySelectorAll('.tu-sidebar button')].find(x=>['展開資料','收合資料'].includes(x.textContent));if(b)b.textContent=$('vocabInput').hidden?'展開資料':'收合資料';}
function invalidatePublication(){
  publishedData='';
  $('linkResult').replaceChildren();
  $('linkResult').hidden=true;
  const saved=materialLibrary?.savedMaterial(savedMaterialId);
  $('tuPublishLinks').textContent=saved?'更新本次學生連結':'產生學生連結';
  $('tuSaveMaterial').hidden=true;
  $('tuLinkAction').hidden=true;
  generatedMaterial=null;
}
function clearLinkRestoreDraft(){
  if(!linkRestoreDraft)return;
  const metadata=linkRestoreDraft;
  linkRestoreDraft=null;
  clearTimeout(inputTimer);
  inputTimer=null;
  $('vocabInput').value='';
  $('inputMaterialName').value='';
  for(const [id,{previous,loaded}] of Object.entries(metadata)){
    if($(id).value===loaded)$(id).value=previous;
  }
  setWordLanguages(['']);
  $('generatedUrl').value='';
  states.clear();
  manualEdits.clear();
  savedMaterialId=null;
  revisionMaterial=null;
  publishingAwaitingAudit=false;
  $('tuHTMLStatus').textContent='';
  StudentLinks.notice('');
  invalidatePublication();
  renderRevision();
  scan();
  say('');
}
function clearMaterial(){
  linkRestoreDraft=null;
  clearTimeout(inputTimer);
  inputTimer=null;
  $('vocabInput').value='';
  $('tuChineseWords').value='';
  $('tuChineseWords').dispatchEvent(new Event('input'));
  generatedSource='';
  $('inputMaterialName').value='';
  setWordLanguages(['']);
  $('generatedUrl').value='';
  states.clear();
  manualEdits.clear();
  savedMaterialId=null;
  revisionMaterial=null;
  revisionLoad++;
  const restoreStatus=$('tuRestoreStatus');
  if(restoreStatus)restoreStatus.textContent='';
  renderRevision();
  publishingAwaitingAudit=false;
  $('tuHTMLStatus').textContent='';
  StudentLinks.notice('');
  invalidatePublication();
  scan();
  say('');
}
function stale(){
  if (!publishedData) return;
  let same=false;
  try { same=JSON.stringify(payload())===publishedData; } catch (_) {}
  if (!same) invalidatePublication();
}

function setWordLanguages(languages){
  $('inputLanguage').value=languages.map(label=>label.trim()).filter(Boolean).join('／');
}
function wordLanguages(){
  const value=$('inputLanguage').value.trim();
  const parts=value.split(/\s*／\s*|\s+\/\s+/u).map(label=>label.trim());
  return parts.length===2&&parts.every(Boolean)?parts:[value];
}
function scan(refreshLanguages=false, importedLanguages){
  try{
    const imported=IMITeacherMaterialInput.importMaterial($('vocabInput').value);
    const old=new Map(words.map(w=>[w.id,w]));
    words=D.parse(imported.text).map(w=>{
      const previous=old.get(w.id);
      return previous&&JSON.stringify(previous)===JSON.stringify(w)?previous:w;
    });
    $('tuImportError')?.remove();
    if(refreshLanguages)setWordLanguages(importedLanguages??imported.languages??IMITeacherLanguage.detectLanguages(words));
  }catch(error){
    words=[];
    if(refreshLanguages)setWordLanguages(['']);
    $('tuImportError')?.remove();
    const message=el('p',error.message,'tu-error');
    message.id='tuImportError';
    message.setAttribute('role','alert');
    $('vocabInput').after(message);
  }
  render();stale();schedulePDF();
}
function render(){updateVocabularyTools();updatePDFWordList();const dash=$('auditDashboard'),existing=new Map([...dash.querySelectorAll('.tu-word')].map(row=>[row.dataset.wordId,row]));const zones=[];let confirmed=0;for(const risk of [true,false]){const group=words.filter(w=>D.isRisk(w)===risk),zone=el('section',undefined,'tu-zone '+(risk?'tu-red':'tu-green'));zone.setAttribute('aria-label',risk?'紅燈區':'綠燈區');const head=el('div',undefined,'tu-zonehead');head.append(el('h2',risk?'● 紅燈區 · 優先校正（輕聲、多音字）':'● 綠燈區 · 無多音義字（待確認）'));const controls=el('div',undefined,'tu-row');controls.append(button((risk?'紅燈':'綠燈')+'一鍵確認',()=>{let blocked=0;group.forEach(w=>{if(w.errors.length)blocked++;else states.set(w.id,{signature:signature(w),confirmed:true});});render();say(blocked?'已確認可用詞彙；'+blocked+'組錯誤須先修正。':'本區已確認。');}),button('全部解鎖',()=>{group.forEach(w=>states.delete(w.id));render();}));head.append(controls);zone.append(head);if(!group.length)zone.append(el('p','目前無詞彙','tu-status'));
for(const w of group){const cached=existing.get(w.id),key=JSON.stringify([signature(w),state(w),w.errors,w.warnings]);if(cached&&cached._tuWord===w&&cached._tuKey===key){zone.append(cached);if(state(w))confirmed++;continue;}const row=el('article',undefined,'tu-word'),info=el('div',undefined,'tu-info'),annotation=el('div',undefined,'tu-annotated');row.dataset.wordId=w.id;row._tuWord=w;row._tuKey=key;w.atoms.forEach((a,i)=>annotation.append(unit(a,()=>openAtom(w,i))));info.append(annotation);const meaning=el('div',w.meaning,'tu-meaning');const notices=el('div',undefined,'tu-notices');for(const error of w.errors)notices.append(el('div',error,'tu-error'));for(const warning of w.warnings)notices.append(el('div',warning,'tu-warning'));
const acts=el('div',undefined,'tu-actions');acts.append(action('volume-2','試聽','sound',()=>playAudio(D.speechPlan(w))),action('square-pen','編輯','edit',()=>openWord(w)));const ok=action(state(w)?'square-check':'square',state(w)?'取消確認':'確認','confirm',()=>{if(w.errors.length){say('請先修正此詞彙的資料錯誤。');return;}states.set(w.id,{signature:signature(w),confirmed:!state(w)});render();});ok.setAttribute('aria-pressed',String(state(w)));acts.append(ok,action('trash-2','刪除','delete',()=>{if(confirm('刪除「'+w.word+'」？')){words=words.filter(x=>x!==w);write();}}));row.append(info,meaning,acts);if(notices.children.length)row.append(notices);zone.append(row);if(state(w))confirmed++;}zones.push(zone);}dash.replaceChildren(...zones);
for(const row of dash.querySelectorAll('.tu-word'))fitWordRow(row);scheduleRows();
$('tuSummary').textContent='共'+words.length+'組 · 已確認'+confirmed+'組 · 待確認'+(words.length-confirmed)+'組';
if(publishingAwaitingAudit){
  const message=words.length?pendingConfirmationMessage():'';
  publishingAwaitingAudit=!!message;
  StudentLinks.notice(message,!!message);
}
}
function unit(a,fn){const u=el('span',undefined,'tu-unit'),b=el('button',a.char,'tu-char');b.type='button';b.setAttribute('aria-label','校正「'+a.char+'」字音');b.onclick=fn;u.append(b);if(a.zhuyin){const box=el('span',undefined,'tu-annotation'),column=el('span',undefined,'tu-bopo');Array.from(a.zhuyin).forEach(z=>column.append(el('span',z)));if(a.mark==='˙'){const dot=el('span',undefined,'tu-dot');dot.setAttribute('aria-label','輕聲');column.prepend(dot);}box.append(column);if(a.mark&&a.mark!=='˙')box.append(el('span',a.mark,'tu-mark'));u.append(box);}if(a.pinyin)u.append(el('span',a.pinyin,'tu-py'));return u;}
function write(){const text=D.encode(words);$('vocabInput').value=text;scan();}
async function importFile(event){
  const file=event.target.files[0];
  if(!file)return;
  const source=$('vocabInput'), previous=source.value, load=++revisionLoad;
  try{
    if(file.size>8*1024*1024)throw Error('檔案上限8MB');
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    const imported=IMITeacherMaterialInput.importMaterial(raw);
    D.parse(imported.text);
    if(load!==revisionLoad||source.value!==previous)return;
    if(previous.trim()&&!confirm('以匯入檔案取代目前詞彙？'))return;
    clearTimeout(inputTimer);
    inputTimer=null;
    linkRestoreDraft=null;
    source.value=imported.text;
    source.hidden=false;
    toggleLabel();
    states.clear();
    manualEdits.clear();
    scan(true,imported.languages);
    say('匯入完成，請核對右側詞彙。');
  }catch(error){if(load===revisionLoad)say('匯入失敗，原稿保留：'+error.message);}
  finally{event.target.value='';}
}
function dialog(id,title){const d=el('dialog',undefined,'tu-dialog');d.id=id;d.append(el('h2',title));document.body.append(d);return d;}
function field(parent,id,label,type='input'){const l=el('label',label),i=el(type);l.htmlFor=id;i.id=id;l.append(i);parent.append(l);return i;}
function makeDialogs(){
  const d=dialog('tuWordDialog','編輯詞彙');d.setAttribute('aria-labelledby','tuEditorTitle');d.querySelector('h2').id='tuEditorTitle';
  const fields=el('div',undefined,'tu-editorfields');field(fields,'tuWordZh','詞彙');field(fields,'tuWordMeaning','外語意思（選填）');d.append(fields);
  const card=el('div',undefined,'tu-editorcard'),chars=el('div',undefined,'tu-editorchars');chars.id='tuEditorChars';chars.setAttribute('aria-label','選擇要校正的字');const listen=action('volume-2','試聽完整詞彙','sound',previewDraft);listen.id='tuEditorListen';card.append(chars,listen);d.append(card);
  const reading=el('section',undefined,'tu-reading');const context=el('p');context.id='tuAtomContext';reading.append(context);const candidates=el('div',undefined,'tu-candidates');candidates.id='tuCandidates';reading.append(candidates);
  const tone=field(reading,'tuAtomTone','本次練習聲調','select');const empty=el('option','請選擇聲調');empty.value='';tone.append(empty);for(let i=1;i<=5;i++){const o=el('option',i+' '+['一聲','二聲','三聲','四聲','輕聲'][i-1]);o.value=i;tone.append(o);}
  const manual=el('details',undefined,'tu-manual');manual.id='tuManual';manual.append(el('summary','自行輸入／檢視標音'));const manualFields=el('div',undefined,'tu-editorfields');field(manualFields,'tuAtomPy','拼音（不帶聲調）');field(manualFields,'tuAtomZy','注音（不含調號）');manual.append(manualFields);reading.append(manual);d.append(reading);
  const speechState=el('p',undefined,'tu-status');speechState.id='tuSpeechStatus';speechState.setAttribute('role','status');d.append(speechState);
  const decision=el('div',undefined,'tu-row');decision.id='tuSpeechDecision';decision.setAttribute('role','group');decision.setAttribute('aria-label','人工朗讀修正處理');decision.hidden=true;const keep=button('保留人工修正',keepManual),regenerate=button('重新產生',regenerateSpeech);keep.id='tuKeepSpeech';regenerate.id='tuRegenerateSpeech';decision.append(keep,regenerate);d.append(decision);
  const auxiliary=el('details',undefined,'tu-auxiliary');auxiliary.id='tuSpeechDetails';auxiliary.append(el('summary','人工校正朗讀音'));const scopes=el('div',undefined,'tu-speech-scopes');scopes.id='tuSpeechScopes';scopes.setAttribute('role','group');scopes.setAttribute('aria-label','人工校正範圍');auxiliary.append(scopes);field(auxiliary,'tuWordSpeech','朗讀修正（選填，僅影響朗讀）');const isolation=el('label',undefined,'tu-isolation'),check=el('input');check.type='checkbox';check.id='tuSpeechIsolate';check.checked=true;isolation.append(check,document.createTextNode(' 分段朗讀，減少相鄰字影響'));isolation.id='tuIsolationLabel';auxiliary.append(isolation);const hint=el('p','選字後只輸入該字的同音替代內容；喇叭仍試聽完整詞彙。清空可恢復標音自動結果。','tu-status');auxiliary.append(hint);d.append(auxiliary);const effective=el('p',undefined,'tu-status tu-speech-effective');effective.id='tuSpeechEffective';d.append(effective);
  const err=el('p',undefined,'tu-error');err.id='tuWordError';err.setAttribute('role','alert');const feedback=el('p',undefined,'tu-status');feedback.id='tuAtomFeedback';feedback.setAttribute('role','status');d.append(err,feedback);
  const actions=el('div',undefined,'tu-row tu-editorfooter');actions.append(button('確認儲存',saveWord,true),button('取消',()=>d.close()));d.append(actions);
  const source=el('details',undefined,'tu-source');source.append(el('summary','讀音來源'));source.append(el('p','候選參考：教育部《國語辭典簡編本》2014_20260929，CC BY-ND 3.0 TW。教師指定標音另存，不改動辭典原文。中國口音與簡體教材請教師依教材標準核對。'));const link=el('a','來源與授權');link.href='vendor/MOE-usage.pdf';link.target='_blank';link.rel='noopener';source.append(link);d.append(source);
  $('tuWordZh').addEventListener('change',()=>{try{syncDraftText();renderEditor();}catch(e){editorError(e.message);}});
  for(const id of ['tuAtomPy','tuAtomZy'])$(id).addEventListener('input',()=>{if(!editing)return;try{flushAtom();renderEditorCard();highlightCandidates();updateSpeechStatus();$('tuWordError').textContent='';}catch(e){editorError(e.message);}});
  $('tuAtomTone').addEventListener('change',()=>{if(!editing)return;try{flushAtom();renderEditorCard();highlightCandidates();updateSpeechStatus();$('tuWordError').textContent='';}catch(e){editorError(e.message);}});
  $('tuWordSpeech').addEventListener('input',()=>{if(!editing)return;stopEditorAudio();try{const text=$('tuWordSpeech').value;if(editing.speechScope==='whole'){if(text.trim())D.setSpeech(editing.draft,text);else {if(editing.draft.speechWhole){editing.draft.speechWhole.text='';editing.draft.speechWhole.active=false;}requestSpeech(editing.index);}}else {const a=editing.draft.atoms[editing.index];if(!a)return;if(text.trim())D.setAtomSpeech(editing.draft,editing.index,text,$('tuSpeechIsolate').checked);else {a.tts=null;delete a.speech;delete a.speechMetaRaw;requestSpeech(editing.index);}}updateSpeechStatus(false);$('tuWordError').textContent='';}catch(e){editorError(e.message);}});
  $('tuSpeechIsolate').addEventListener('change',()=>{if(!editing)return;stopEditorAudio();const a=editing.draft.atoms[editing.index];if(a?.speech){a.speech.isolate=$('tuSpeechIsolate').checked;delete a.speechMetaRaw;}updateSpeechStatus();});
  d.addEventListener('close',()=>{if(!d.open){const focus=editing?.returnFocus;stopEditorAudio();editing=null;focus?.isConnected&&focus.focus({preventScroll:true});}});
  d.addEventListener('cancel',stopEditorAudio);
}
function editorError(text){$('tuWordError').textContent=text;}
function stopEditorAudio(){if(editing)editing.speechSerial=(editing.speechSerial||0)+1;if(window.IMISpeech)IMISpeech.stop();else if('speechSynthesis'in window)window.speechSynthesis.cancel();$('tuEditorListen')?.classList.remove('playing');}
function annotationKey(a){return JSON.stringify([a.char,a.pinyin,a.zhuyin,a.tone,a.mark]);}
function flushAtom(){
  if(!editing||editing.index<0)return;const a=editing.draft.atoms[editing.index],py=$('tuAtomPy').value.trim().toLowerCase(),zy=$('tuAtomZy').value.trim(),tone=Number($('tuAtomTone').value),snapshot=editing.fields;
  if(snapshot&&snapshot.py===py&&snapshot.zy===zy&&snapshot.tone===tone)return;
  if(!/^[1-5]$/.test(String(tone)))throw Error('請為「'+a.char+'」選擇1～5聲。');
  if(py&&!/^[a-züê]+$/u.test(py))throw Error('「'+a.char+'」請輸入不帶聲調拼音。');
  if(zy&&!/^[ㄅ-ㄩ]+$/u.test(zy))throw Error('「'+a.char+'」注音欄不含調號。');
  if(a.zhuyin&&!zy)throw Error('「'+a.char+'」原有注音，請補齊後再儲存，避免遺失。');
  if(!py&&!zy)throw Error('「'+a.char+'」請至少填入拼音或注音。');
  const previous=D.speechKey(a);a.pinyin=py?D.tonePinyin(py,tone):'';a.zhuyin=zy;a.tone=tone;a.mark=zy?D.marks[tone]:'';if(D.speechKey(a)!==previous){stopEditorAudio();requestSpeech(editing.index);}
  editing.fields={py,zy,tone};
}
function syncDraftText(){
  flushAtom();const text=$('tuWordZh').value.trim(),chars=Array.from(text);if(!chars.length||chars.some(c=>!/^\p{Script=Han}$/u.test(c)))throw Error('詞彙須為中文字，一字一個校正位置。');
  const draft=editing.draft;if(text===draft.word)return;
  const old=draft.atoms;const repeated=list=>new Set(list).size!==list.length;
  if(editing.word&&chars.length!==old.length&&(repeated(chars)||repeated(old.map(a=>a.char))))throw Error('含重複字且字數已變動，無法判定標音對應。請取消後新增詞彙，原詞資料保留供核對。');
  let prefix=0,suffix=0;
  while(prefix<old.length&&prefix<chars.length&&old[prefix].char===chars[prefix])prefix++;
  while(suffix<old.length-prefix&&suffix<chars.length-prefix&&old[old.length-1-suffix].char===chars[chars.length-1-suffix])suffix++;
  const next=chars.map((char,i)=>i<prefix?{...old[i]}:i>=chars.length-suffix?{...old[old.length-(chars.length-i)]}:{char,pinyin:'',zhuyin:'',tone:null,mark:'',meaning:$('tuWordMeaning').value,tts:null});
  // Unchanged prefix/suffix only; ambiguous middle positions never inherit old readings.
  draft.atoms=next;draft.word=text;editing.index=Math.max(0,Math.min(editing.index,chars.length-1));editing.fields=null;editing.textChanged=true;
  $('tuAtomFeedback').textContent='詞彙已變動；新字請逐字選擇標音。原資料在確認儲存前不會改動。';
}
function renderEditorCard(){
  const host=$('tuEditorChars');host.replaceChildren();if(!editing)return;
  editing.draft.atoms.forEach((a,i)=>{const u=unit(a,()=>selectEditorAtom(i));u.querySelector('button').setAttribute('aria-pressed',String(i===editing.index));host.append(u);});
  $('tuEditorListen').disabled=!editing.draft.atoms.length;
}
function selectEditorAtom(i){try{stopEditorAudio();syncDraftText();editing.index=i;renderEditor();$('tuWordError').textContent='';}catch(e){editorError(e.message);}}
function renderEditor(){
  if(!editing)return;renderEditorCard();const a=editing.draft.atoms[editing.index];const reading=$('tuWordDialog').querySelector('.tu-reading');reading.hidden=!a;
  if(!a){$('tuCandidates').replaceChildren();$('tuAtomPy').value='';$('tuAtomZy').value='';$('tuAtomTone').value='';$('tuAtomTone')._tuSync?.();updateSpeechStatus();return;}
  $('tuAtomContext').textContent='「'+a.char+'」的標音';$('tuAtomPy').value=D.bare(a.pinyin);$('tuAtomZy').value=a.zhuyin;$('tuAtomTone').value=a.tone||'';editing.fields={py:D.bare(a.pinyin),zy:a.zhuyin,tone:Number(a.tone)||0};$('tuAtomTone')._tuSync?.();
  $('tuManual').open=!a.pinyin&&!a.zhuyin;renderCandidates(editing.draft,editing.index);updateSpeechStatus();
}
function requestSpeech(i){if(i>=0&&!editing.requested.includes(i))editing.requested.push(i);}
function annotationEdited(){return editing.draft.atoms.some((a,i)=>D.speechKey(a)!==D.speechKey(editing.word?.atoms[i]||{}))||editing.textChanged||editing.requested.length>0;}
function setSpeechScope(scope,i=editing.index){stopEditorAudio();syncDraftText();editing.speechScope=scope;if(scope==='atom'){editing.index=i;if(editing.draft.speechWhole)editing.draft.speechWhole.active=false;}else if(editing.draft.speechWhole?.text.trim())editing.draft.speechWhole.active=true;renderEditor();}
function keepManual(){if(!editing)return;stopEditorAudio();updateSpeechStatus();}
async function regenerateSpeech(){if(!editing)return;const session=editing;stopEditorAudio();try{await loadLexicon();if(editing!==session||!$('tuWordDialog').open)return;syncDraftText();const a=editing.draft.atoms[editing.index];if(a){a.tts=null;delete a.speech;delete a.speechMetaRaw;}if(editing.draft.speechWhole)editing.draft.speechWhole.active=false;editing.speechScope='atom';requestSpeech(editing.index);updateSpeechStatus();}catch(e){editorError(e.message+'；原修正保留。');}}
function updateSpeechStatus(syncField=true){
 if(!editing)return;const w=editing.draft,a=w.atoms[editing.index],whole=!!w.speechWhole?.active;
 const requested=[...new Set(editing.requested)];
 if(!whole&&window.IMIToneLexicon){editing.autoReport=IMISpeechMap.apply(w,editing.word,IMIToneLexicon,false,requested);editing.requested=[];}
 D.refreshSpeech(w);const manual=whole||!!a&&D.manualAtom(a);
 const refreshable=!!a&&!manual&&!whole&&IMISpeechMap.needsAudibleReview(a);$('tuSpeechDecision').hidden=!manual&&!refreshable;$('tuKeepSpeech').hidden=!manual;$('tuKeepSpeech').setAttribute('aria-pressed','true');$('tuRegenerateSpeech').textContent=whole?'改用所選字的標音':'此字依標音重新產生';
 let message=whole?(annotationEdited()?'整詞人工修正仍啟用；新標音尚未套用朗讀。可選擇依標音重新產生，原人工草稿會保留。':'使用整詞人工修正；請試聽完整詞彙。'):manual?'所選字使用人工修正；其他字設定保留。':!window.IMIToneLexicon?(editing.lookupFailed?'讀音資料未載入；可使用人工修正。':'正在載入讀音資料…'):w.atoms.some(x=>x.speech?.unresolved)?'部分讀音查無對應字，請使用人工修正。':'已依目前標音準備朗讀；請試聽完整詞彙。';
 if(a&&D.manualAtom(a)&&a.speech?.key!==D.speechKey(a))message='此字標音已變；人工修正保留，可依新標音重新產生。';
 const review=w.atoms.filter(x=>!D.manualAtom(x)&&IMISpeechMap.needsAudibleReview(x));if(!whole&&review.length)message=review.map(x=>'「'+x.char+'」'+(x.char==='了'?'liǎo':'bú')+' 已有驗收對應，尚未套用此詞').join('；')+'。請選該字，依標音重新產生；其他字設定保留。';else if(!whole&&a&&!manual&&IMISpeechMap.verifiedRule(a))message='已套用驗收送讀字「'+a.tts+'」（美佳／臺灣0.8已通過）；請試聽完整詞彙。其他聲音仍需核對。';
 $('tuSpeechStatus').textContent=message;
 const scopes=$('tuSpeechScopes');scopes.replaceChildren();w.atoms.forEach((x,i)=>{const b=button(x.char,()=>setSpeechScope('atom',i));b.setAttribute('aria-label','人工校正第'+(i+1)+'字「'+x.char+'」');b.setAttribute('aria-pressed',String(editing.speechScope==='atom'&&editing.index===i));scopes.append(b);});const all=button('整個詞彙',()=>setSpeechScope('whole'));all.setAttribute('aria-pressed',String(editing.speechScope==='whole'));scopes.append(all);
 const field=$('tuWordSpeech');field.parentElement.firstChild.textContent=editing.speechScope==='whole'?'整個詞彙的朗讀修正（選填）':'「'+(a?.char||'')+'」的朗讀修正（選填）';
 if(syncField)field.value=editing.speechScope==='whole'?(w.speechWhole?.text||''):(a&&D.manualAtom(a)?a.tts:'');
 $('tuIsolationLabel').hidden=editing.speechScope==='whole';$('tuSpeechIsolate').checked=a?.speech?.isolate??true;
 const plan=D.speechPlan(w);$('tuSpeechEffective').textContent='本次試聽用字：'+plan.map(t=>t.replaceAll(' ','␠')).join(' ｜ ');
}
function openAtom(w,i){openWord(w,i);}
function openWord(w,index=0){
  const d=$('tuWordDialog');if(d.open)return;const draft=w?D.editSpeech(structuredClone(w)):{id:'w_'+Date.now(),word:'',meaning:'',atoms:[],errors:[],warnings:[]};
  editing={word:w,draft,index:draft.atoms.length?Math.min(index,draft.atoms.length-1):-1,returnFocus:document.activeElement,speechSerial:0,requested:[],textChanged:false,fields:null,source:D.encode(w?[w]:[]),sourceInput:$('vocabInput').value,lookupFailed:false,speechScope:draft.speechWhole?.active?'whole':'atom'};
  const session=editing;d.querySelector('h2').textContent=w?'編輯詞彙':'新增詞彙';$('tuWordZh').value=draft.word;$('tuWordMeaning').value=draft.meaning;$('tuWordSpeech').value='';$('tuSpeechDetails').open=false;$('tuWordError').textContent='';$('tuAtomFeedback').textContent='';renderEditor();d.showModal();
  if(draft.atoms.length)$('tuEditorChars').querySelectorAll('.tu-char')[editing.index]?.focus({preventScroll:true});
  loadLexicon().then(()=>{if(editing===session&&d.open&&editing.index>=0){renderCandidates(editing.draft,editing.index);updateSpeechStatus();}}).catch(e=>{if(editing===session&&d.open){editing.lookupFailed=true;$('tuAtomFeedback').textContent=e.message;updateSpeechStatus();}});
}
function prepareDraft(){
  syncDraftText();updateSpeechStatus();if(annotationEdited()&&!window.IMIToneLexicon&&!editing.draft.speechWhole?.active&&!D.manualAtom(editing.draft.atoms[editing.index]||{}))throw Error('讀音資料載入中，請稍候或使用人工修正。');const draft=structuredClone(editing.draft);if(draft.atoms.some(a=>!Number.isInteger(a.tone)||a.tone<1||a.tone>5))throw Error('請為每個新字選擇1～5聲。');
  const meaning=$('tuWordMeaning').value;draft.meaning=meaning;if(!editing.word||meaning!==editing.word.meaning)draft.atoms.forEach(a=>a.meaning=meaning);
  const verified=D.parse(D.encode([draft]))[0];if(verified.errors.length)throw Error(verified.errors.join('；'));return verified;
}
function previewDraft(){
  if(!editing)return;try{const draft=prepareDraft();stopEditorAudio();const session=editing,serial=editing.speechSerial;
    $('tuWordError').textContent='';$('tuAtomFeedback').textContent='正在試聽完整詞彙。';
    const current=()=>editing===session&&session.speechSerial===serial&&$('tuWordDialog').open;
    const done=()=>{if(!current())return;$('tuEditorListen').classList.remove('playing');$('tuAtomFeedback').textContent='試聽結束，請核對完整詞彙讀音。';};
    const utterance=playAudio(D.speechPlan(draft),{start(){if(current())$('tuEditorListen').classList.add('playing');},end:done,waiting(){if(current())$('tuAtomFeedback').textContent='正在載入聲音…';},info(info){if(current()&&info.defaultUnverified)$('tuAtomFeedback').textContent='未取得指定口音聲音，正嘗試預設朗讀。';},error(event){if(current()){$('tuEditorListen').classList.remove('playing');$('tuAtomFeedback').textContent=window.IMISpeech?IMISpeech.errorMessage(event?.error):'無法播放，請再試一次。';}}});
    if(!utterance)$('tuAtomFeedback').textContent='此環境無法播放語音。';
  }catch(e){editorError(e.message);}
}
function saveWord(){
  if(!editing)return;try{
    if($('vocabInput').value!==editing.sourceInput)throw Error('匯入資料已變動，請取消並重新開啟編輯，避免覆寫其他修改。');
    const draft=prepareDraft(),old=editing.word,same=old&&D.encode([draft])===editing.source;
    if(editing.textChanged&&old&&!confirm('詞彙文字已變動。請確認新字標音；被移除字位的原資料將在儲存後移除。'+(draft.speechWhole?.text?' 整詞人工草稿仍保留，請核對是否適用於新詞彙。':'')+' 確認儲存？'))return;
    if(same){$('tuWordDialog').close();return;}
    if(old){const at=words.findIndex(w=>w.id===old.id);if(at<0)throw Error('此詞已不存在，請取消後重新核對。');words[at]=draft;}else words.unshift(draft);
    const edits=new Map;draft.atoms.forEach((a,i)=>{if(annotationKey(a)!==annotationKey(old?.atoms[i]||{}))edits.set(i,annotationKey(a));});manualEdits.set(draft.id,edits);states.delete(draft.id);$('tuWordDialog').close();write();say('詞彙已儲存，請重新確認此詞。');
  }catch(e){editorError(e.message);}
}

function reverseZhuyin(py){const matches=IMIPhonetic.syllables.filter(s=>s.py===py),unique=[...new Set(matches.map(s=>s.zh))];if(unique.length===1)return unique[0];const zero={yi:'ㄧ',ya:'ㄧㄚ',yo:'ㄧㄛ',ye:'ㄧㄝ',yao:'ㄧㄠ',you:'ㄧㄡ',yan:'ㄧㄢ',yin:'ㄧㄣ',yang:'ㄧㄤ',ying:'ㄧㄥ',yong:'ㄩㄥ',wu:'ㄨ',wa:'ㄨㄚ',wo:'ㄨㄛ',wai:'ㄨㄞ',wei:'ㄨㄟ',wan:'ㄨㄢ',wen:'ㄨㄣ',wang:'ㄨㄤ',weng:'ㄨㄥ',yu:'ㄩ',yue:'ㄩㄝ',yuan:'ㄩㄢ',yun:'ㄩㄣ',zhi:'ㄓ',chi:'ㄔ',shi:'ㄕ',ri:'ㄖ',zi:'ㄗ',ci:'ㄘ',si:'ㄙ',a:'ㄚ',o:'ㄛ',e:'ㄜ',ê:'ㄝ',ai:'ㄞ',ei:'ㄟ',ao:'ㄠ',ou:'ㄡ',an:'ㄢ',en:'ㄣ',ang:'ㄤ',eng:'ㄥ',er:'ㄦ'};return zero[py]||null;}
function loadLexicon(){if(window.IMIToneLexicon)return Promise.resolve();if(lexiconPromise)return lexiconPromise;lexiconPromise=new Promise((resolve,reject)=>{const script=el('script');script.src='teacher-lexicon.js';script.onload=()=>window.IMIToneLexicon?resolve():reject(Error('讀音資料無法讀取'));script.onerror=()=>{script.remove();reject(Error('讀音資料未載入，可自行輸入。'));};document.head.append(script);}).catch(e=>{lexiconPromise=null;throw e;});return lexiconPromise;}
function readingChoices(w,i){const a=w.atoms[i],choices=new Map;const add=(py,tone,zhuyin,source)=>{if(!py&&!zhuyin)return;const key=py+'|'+tone;if(!choices.has(key))choices.set(key,{py,tone,zhuyin,source});};const lex=window.IMIToneLexicon?.words||{};const collect=(word,pos)=>{for(const r of lex[word]||[])for(const variant of [false,true]){const raw=variant?r.variantZhuyin:r.zhuyin,rawPy=variant?r.variantPinyin:r.pinyin;if(!raw||!rawPy)continue;const zs=raw.trim().split(/\s+/u),ps=rawPy.trim().split(/\s+/u);if(zs.length!==Array.from(word).length||ps.length!==zs.length)continue;const z=zs[pos],py=D.bare(ps[pos]);if(!/^[a-züê]+$/u.test(py))continue;const tone=z.includes('˙')?5:z.includes('ˊ')?2:z.includes('ˇ')?3:z.includes('ˋ')?4:1;add(py,tone,z.replace(/[˙ˊˇˋˉ]/g,''),'教育部參考');}};if($('tuMaterialMode').value==='auto'&&window.SortPhonetics){
  for(const value of SortPhonetics.candidates(a.char,a.pinyin,w.word,i)){
    const candidate=SortPhonetics.atom(a.char,value);
    if(candidate.tone&&candidate.zhuyin)add(D.bare(candidate.pinyin),candidate.tone,candidate.zhuyin,'標音參考');
  }
}collect(w.word,i);collect(a.char,0);for(const other of words.flatMap(x=>x.atoms).filter(x=>x.char===a.char))add(D.bare(other.pinyin),other.tone,other.zhuyin,'本課標音');return [...choices.values()];}
function highlightCandidates(){$('tuAtomTone')._tuSync?.();for(const b of $('tuCandidates').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.py===$('tuAtomPy').value&&Number(b.dataset.tone)===Number($('tuAtomTone').value)));}
function renderCandidates(w,i){const host=$('tuCandidates');host.replaceChildren();for(const c of readingChoices(w,i)){const b=button((c.py||c.zhuyin)+' · '+c.tone,()=>{if(!editing)return;const a=editing.draft.atoms[editing.index],previous=D.speechKey(a);a.pinyin=c.py?D.tonePinyin(c.py,c.tone):'';a.zhuyin=c.zhuyin;a.tone=c.tone;a.mark=c.zhuyin?D.marks[c.tone]:'';if(D.speechKey(a)!==previous){stopEditorAudio();requestSpeech(editing.index);}$('tuWordError').textContent='';renderEditor();});b.dataset.py=c.py;b.dataset.tone=c.tone;b.title=c.source;host.append(b);}highlightCandidates();}
function valid(){
  if(inputTimer!==null){
    clearTimeout(inputTimer);
    inputTimer=null;
    scan(true);
  }
  if($('tuMaterialMode').value==='auto'&&$('tuChineseWords').value.trim()&&$('tuChineseWords').value.trim()!==generatedSource)throw Error('請先完成標音生成，再使用目前教材。');
  scan();
  if(!words.length)throw Error('請先匯入有效詞彙。');
  const bad=words.find(w=>w.errors.length);
  if(bad)throw Error('「'+bad.word+'」資料錯誤：'+bad.errors.join('；'));
  return words;
}
function pendingConfirmationMessage(){
  const pending=new Set(words.filter(w=>!state(w)).map(w=>D.isRisk(w)?'紅燈一鍵確認':'綠燈一鍵確認'));
  if(!pending.size)return '';
  const buttons=['紅燈一鍵確認','綠燈一鍵確認'].filter(label=>pending.has(label));
  return '請先到「詞彙校正」，按下'+buttons.map(label=>'「'+label+'」').join('和')+'，再按「產生學生連結」。';
}
const invalidListeningMinutes='倒數時間請輸入大於 0 的分鐘數，或選擇不限時。';
function listeningMinutes(value){
  const raw=value.trim().replace(',', '.');
  if(!raw)return null;
  const minutes=Number(raw);
  if(!/^(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/.test(raw)||!IMIHiveListening.validDuration(minutes))throw Error(invalidListeningMinutes);
  return minutes;
}
function makeActivitySettings(){
  const activities=el('fieldset',undefined,'tu-activity-settings');
  activities.append(el('legend','練習活動（可複選）'));
  const pairRow=el('div',undefined,'tu-activity-row');
  const typingRow=el('div',undefined,'tu-activity-row');
  const pair=field(pairRow,'tuPairing','詞序配對');
  const typing=field(typingRow,'tuTyping','打字練習');
  pair.type=typing.type='checkbox';
  pair.checked=true;
  const listeningRow=el('div',undefined,'tu-activity-row');
  const listening=field(listeningRow,'tuListening','聽音辨字');
  listening.type='checkbox';
  const timerSettings=el('div',undefined,'setting-item tu-listening-time');
  const duration=field(timerSettings,'tuListeningMinutes','倒數時間（分鐘）');
  duration.type='text';
  duration.inputMode='decimal';
  duration.placeholder='不限時';
  const timeError=el('p',invalidListeningMinutes,'tu-error tu-listening-time-error');
  timeError.id='tuListeningMinutesError';
  timeError.setAttribute('role','status');
  duration.setAttribute('aria-describedby',timeError.id);
  const presets=el('div',undefined,'tu-row tu-listening-presets');
  for(const [value,label] of [['','不限時'],['3','3 分鐘'],['5','5 分鐘'],['10','10 分鐘']]){
    const preset=button(label,()=>{
      duration.value=value;
      duration.dispatchEvent(new Event('input',{bubbles:true}));
    });
    preset.dataset.minutes=value;
    presets.append(preset);
  }
  timerSettings.append(timeError,presets);
  timerSettings.hidden=true;
  listeningRow.append(timerSettings);
  activities.append(pairRow,typingRow,listeningRow);

  const speedSettings=el('div',undefined,'setting-item tu-typing-speed');
  const speed=field(speedSettings,'tuTypingSpeed','預設掉卡間隔（落定後）','select');
  speed.className='styled-select';
  for(const [label,values] of [['慢速',[['2500','2.5 秒'],['2000','2 秒'],['1500','1.5 秒']]],['正常速',[['1000','1 秒'],['800','0.8 秒']]]]){
    const group=el('optgroup');
    group.label=label;
    for(const [value,description] of values){
      const option=el('option',label+'（'+description+'）');
      option.value=value;
      group.append(option);
    }
    speed.append(group);
  }
  speed.value='1000';
  const allowSpeed=field(speedSettings,'tuAllowTypingSpeed','允許學生調整速度');
  allowSpeed.type='checkbox';
  allowSpeed.checked=true;
  speedSettings.hidden=true;
  typingRow.append(speedSettings);
  activities.addEventListener('change',()=>{
    speedSettings.hidden=!typing.checked;
    timerSettings.hidden=!listening.checked;
    stale();
  });
  function syncPresets(){
    let minutes;
    try{minutes=listeningMinutes(duration.value);}catch(_){minutes=undefined;}
    timeError.hidden=minutes!==undefined;
    duration.setAttribute('aria-invalid',String(minutes===undefined));
    for(const preset of presets.children){
      const value=preset.dataset.minutes;
      const selected=minutes===(value===''?null:Number(value));
      preset.setAttribute('aria-pressed',String(selected));
    }
  }
  duration.addEventListener('input',()=>{
    syncPresets();
    stale();
  });
  syncPresets();
  return activities;
}
function selectedDisplayActivities() {
  return displayActivities.filter(([, id]) => $(id).checked);
}

function setupActivityDisplayModes() {
  const select = $('inputDisableTrans');
  const options = [...select.options];
  const advanced = el('option', '進階個別設定');
  advanced.value = 'advanced';
  select.append(advanced);
  const dialog = el('dialog', undefined, 'tu-dialog tu-display-dialog');
  const title = el('h2', advanced.textContent);
  title.id = 'tuDisplayDialogTitle';
  dialog.setAttribute('aria-labelledby', title.id);
  const form = el('form');
  const groups = el('div');
  const actions = el('div', undefined, 'tu-row');
  const confirm = button('確定', null, true);
  confirm.type = 'submit';
  actions.append(button('取消', () => dialog.close()), confirm);
  form.append(groups, actions);
  dialog.append(title, form);
  document.body.append(dialog);

  function open() {
    const active = selectedDisplayActivities();
    groups.replaceChildren();
    confirm.disabled = !active.length;
    if (!active.length) groups.append(el('p', '請至少勾選一個練習活動。'));
    for (const [activity, , name] of active) {
      const group = el('fieldset', undefined, 'tu-activity-settings');
      group.append(el('legend', name));
      for (const option of options) {
        const label = el('label', undefined, 'tu-display-choice');
        const input = el('input');
        input.type = 'radio';
        input.name = activity;
        input.value = option.value;
        input.checked = (activityDisplayModes[activity] ?? unifiedDisplayMode) === option.value;
        const box = el('span', undefined, 'tu-display-check');
        box.setAttribute('aria-hidden', 'true');
        label.append(input, box, el('span', option.textContent));
        group.append(label);
      }
      groups.append(group);
    }
    dialog.showModal();
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (confirm.disabled) return;
    Object.assign(activityDisplayModes, Object.fromEntries(new FormData(form)));
    select.value = 'advanced';
    select.dispatchEvent(new Event('change', {bubbles:true}));
    dialog.close();
  });
  select.addEventListener('change', () => {
    if (select.value === 'advanced') return;
    unifiedDisplayMode = select.value;
    activityDisplayModes = {};
  });
  enhanceSelect(select, value => {
    if (value !== 'advanced') return false;
    open();
    return true;
  });
}

function activitySettings(){
  const pairing=$('tuPairing').checked,typing=$('tuTyping').checked,listening=$('tuListening').checked;
  if(!pairing&&!typing&&!listening)throw Error('請至少勾選一個練習活動。');
  const settings={};
  if(typing)settings.typing={
    pairing,
    dropInterval:Number($('tuTypingSpeed').value),
    allowSpeedChange:$('tuAllowTypingSpeed').checked
  };
  if(listening){
    settings.listening={pairing,durationMinutes:listeningMinutes($('tuListeningMinutes').value)};
  }
  return settings;
}

function payload(){
  for(const id of ['inputMaterialName','inputTeacherName','inputClassName','inputLanguage']){
    if(/[<>]/.test($(id).value))throw Error('教材資訊請使用純文字，不含HTML標記。');
  }
  const mode=$('inputDisableTrans').value;
  const languages=wordLanguages();
  const data={
    mName:$('inputMaterialName').value||'IMI_詞序配對練習',
    tName:$('inputTeacherName').value||'Evelyn 老師',
    cName:$('inputClassName').value,
    dStr:$('inputDate').value,
    lang:languages.filter(Boolean).join(' ／ ')||'外語',
    ...(languages.length===2?{translationLanguages:languages}:{}),
    accent:$('inputAccent').value,
    ...studentDisplayFlags(mode === 'advanced' ? unifiedDisplayMode : mode),
    vText:D.encode(words),
    ...activitySettings()
  };
  if (mode === 'advanced') {
    const active = selectedDisplayActivities();
    if (active.some(([activity]) => !activityDisplayModes[activity])) {
      throw Error('請開啟「進階個別設定」，確認新勾選活動的模式。');
    }
    data.activityDisplayModes = Object.fromEntries(active.map(([activity]) => [activity, activityDisplayModes[activity]]));
  }
  return data;
}
function makeHTMLSettings(){
  const panel=dialog('tuHTMLSettings','學生HTML設定');
  panel.classList.add('tu-html-dialog');
  const heading=panel.firstElementChild;
  heading.id='tuHTMLTitle';
  panel.setAttribute('aria-labelledby',heading.id);
  const header=el('header',undefined,'tu-html-header');
  const close=button('關閉',requestHTMLClose);
  close.classList.add('tu-html-close');
  header.append(heading,close);
  panel.append(header);

  const picker=el('details',undefined,'tu-html-languages');
  picker.open=true;
  const selected=el('span','請選擇輔助語言');
  const summary=el('summary');
  summary.append(selected);
  const choices=el('div',undefined,'tu-html-choices');
  const label=el('p','輔助語言（僅活動引導）','tu-html-label');
  label.id='tuHTMLLanguages';
  choices.setAttribute('role','group');
  choices.setAttribute('aria-labelledby',label.id);
  const detail=el('p','中文維持顯示。輔助語言用於操作提示、回饋與紀錄介面。');
  for(const [code,name] of Object.entries(IMIStudentLanguage.languages)){
    const option=el('label');
    const input=el('input');
    input.type='checkbox';
    input.value=code;
    option.append(input,document.createTextNode(name));
    choices.append(option);
  }
  function syncChoice(){
    const codes=selectedGuideLanguages();
    selected.textContent=codes.length>2?'已選 '+codes.length+' 種語言':
      codes.map(code=>IMIStudentLanguage.languages[code]).join('、')||'請選擇輔助語言';
  }
  picker.id='tuHTMLLanguagesPicker';
  choices.addEventListener('change',syncChoice);
  picker.append(summary,detail,choices);

  const actions=el('div',undefined,'tu-row');
  const produce=button('產生學生連結',generate,true);
  produce.id='tuPublishLinks';
  const saveMaterial=button('保存/加入教材管理區',()=>showMaterialSave(false));
  saveMaterial.id='tuSaveMaterial';
  saveMaterial.hidden=true;
  actions.append(produce,saveMaterial);
  const linkAction=el('section',undefined,'tu-link-action');
  linkAction.id='tuLinkAction';
  linkAction.hidden=true;
  const status=el('p',undefined,'tu-status');
  status.id='tuHTMLStatus';
  status.setAttribute('role','status');
  const result=$('linkResult');
  const legacyURL=$('generatedUrl');
  legacyURL.hidden=true;
  panel.append(legacyURL);
  result.replaceChildren();
  result.style.removeProperty('display');
  result.hidden=true;
  const settings=el('div');
  settings.id='tuHTMLControls';
  settings.append(label,picker,actions,linkAction,$('linkEnvironmentWarning'),$('linkNotice'),status,result);

  const preview=el('section',undefined,'tu-html-preview');
  preview.id='tuHTMLPreview';
  preview.hidden=true;
  const toolbar=el('div',undefined,'tu-html-preview-toolbar');
  const title=el('h3');
  title.id='tuHTMLPreviewTitle';
  preview.setAttribute('aria-labelledby',title.id);
  const back=button('返回',()=>closeHTMLPreview(true));
  back.id='tuHTMLPreviewBack';
  toolbar.append(title,back);
  const frame=el('iframe');
  frame.id='tuHTMLPreviewFrame';
  preview.append(toolbar,frame);
  panel.append(settings,preview);
  panel.addEventListener('cancel',event=>{
    event.preventDefault();
    if(preview.hidden) requestHTMLClose();
    else closeHTMLPreview(true);
  });
  panel.addEventListener('close',()=>{
    closeHTMLPreview(false);
    $('tuLinkAction').hidden=true;
  });
}
let previewPosition=0,previewOpener=null;
function openHTMLPreview(url,name,opener){
  const panel=$('tuHTMLSettings'), preview=$('tuHTMLPreview'), frame=$('tuHTMLPreviewFrame');
  previewPosition=panel.scrollTop;
  previewOpener=opener;
  $('tuHTMLPreviewTitle').textContent='預覽已發布版 · '+name;
  frame.title='學生版預覽 · '+name;
  frame.src=url;
  $('tuHTMLControls').hidden=true;
  preview.hidden=false;
  panel.scrollTop=0;
  $('tuHTMLPreviewBack').focus();
}
function closeHTMLPreview(restoreFocus){
  const preview=$('tuHTMLPreview');
  if(preview.hidden)return;
  preview.hidden=true;
  $('tuHTMLPreviewFrame').removeAttribute('src');
  $('tuHTMLControls').hidden=false;
  if(restoreFocus){
    $('tuHTMLSettings').scrollTop=previewPosition;
    previewOpener?.focus({preventScroll:true});
  }
  previewOpener=null;
}
function selectedGuideLanguages(){
  return [...$('tuHTMLLanguagesPicker').querySelectorAll('input:checked')].map(input=>input.value);
}
function openHTMLSettings(){
  if(revisionMaterial){
    showTab('tuWordsPanel');
    $('tuRevision').querySelector('button')?.focus();
    return;
  }
  stale();
  const panel=$('tuHTMLSettings');
  if(!panel.open)panel.showModal();
}
function linkActionPanel(title){
  const section=$('tuLinkAction');
  const heading=el('h3',title);
  heading.id='tuLinkActionTitle';
  heading.tabIndex=-1;
  section.replaceChildren(heading);
  section.setAttribute('aria-labelledby',heading.id);
  section.hidden=false;
  heading.focus();
  return section;
}
function hideLinkAction(){
  $('tuLinkAction').hidden=true;
  const save=$('tuSaveMaterial');
  (save.hidden?$('tuPublishLinks'):save).focus();
}
function requestHTMLClose(){
  const panel=$('tuHTMLSettings');
  if(!generatedMaterial || $('tuSaveMaterial').hidden){
    panel.close();
    return;
  }
  closeHTMLPreview(false);
  const section=linkActionPanel('加入教材管理');
  const actions=el('div',undefined,'tu-row');
  actions.append(button('保存/加入教材管理區',()=>showMaterialSave(true),true),button('直接關閉',()=>panel.close()));
  section.append(el('p','要把本次學生連結保存到教材管理嗎？'),actions);
}
function showMaterialSave(closeAfter){
  const draft=generatedMaterial;
  if(!draft)return;
  const section=linkActionPanel('保存/加入教材管理區');
  const form=el('form');
  const book=field(form,'tuSaveBook','書名','select');
  const blank=el('option','請選擇書籍');
  blank.value='';
  book.append(blank);
  const books=materialLibrary.books();
  for(const entry of books){
    const option=el('option',entry.name);
    option.value=entry.id;
    book.append(option);
  }
  book.required=true;
  const className=field(form,'tuSaveClass','班級分類');
  className.value=draft.className;
  const group=field(form,'tuSaveGroup','課次／主題');
  group.required=true;
  const error=el('p');
  error.setAttribute('role','alert');
  const submit=el('button','確認保存','tu-button tu-primary');
  submit.type='submit';
  submit.disabled=!books.length;
  if(!books.length)error.textContent='請先到教材管理新增書籍。';
  const controls=el('div',undefined,'tu-row');
  controls.append(button('取消',hideLinkAction),submit);
  form.append(error,controls);
  section.append(el('p',[draft.title,draft.date,draft.variants.map(item=>item.language).join('、')].filter(Boolean).join(' · ')),form);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(draft!==generatedMaterial)return;
    if(!group.value.trim()){
      error.textContent='請填寫課次或主題。';
      group.focus();
      return;
    }
    try{
      const saved=materialLibrary.saveLinks({...draft,bookId:book.value,group:group.value,className:className.value});
      savedMaterialId=saved.id;
      $('tuSaveMaterial').hidden=true;
      hideLinkAction();
      showSavedLocation(saved,'已保存');
      if(closeAfter)$('tuHTMLSettings').close();
    }catch(problem){error.textContent=problem.message;}
  });
}
function materialLocation(saved){
  return ['「'+saved.bookName+'」',saved.className,saved.group].filter(Boolean).join(' · ');
}
function showSavedLocation(saved, action){
  $('tuHTMLStatus').textContent=action+'至'+materialLocation(saved);
}
function copyLink(url,manual,label='複製連結'){
  let feedback,attempt=0;
  const reset=()=>{
    copy.textContent=label;
    copy.classList.remove('tu-copy-success');
  };
  const copy=button(label,async()=>{
    const current=++attempt;
    clearTimeout(feedback);
    reset();
    try{
      await navigator.clipboard.writeText(url);
      if(!copy.isConnected||current!==attempt)return;
      manual.hidden=true;
      copy.textContent='已複製連結';
      copy.classList.add('tu-copy-success');
      feedback=setTimeout(reset,2000);
    }catch(_){
      if(!copy.isConnected||current!==attempt)return;
      manual.hidden=false;
      manual.focus();
      manual.select();
    }
  });
  return copy;
}
function studentLinkQR(url,title,code,language){
  const qr=qrcode(0,'M');
  qr.addData(url);
  qr.make();
  const canvas=el('canvas');
  const ctx=canvas.getContext('2d');
  const size=qr.getModuleCount(),scale=4,pad=4;
  canvas.width=canvas.height=(size+pad*2)*scale;
  canvas.className='tu-qr';
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',language+' QR Code');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#30303d';
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    if(qr.isDark(y,x))ctx.fillRect((x+pad)*scale,(y+pad)*scale,scale,scale);
  }
  const download=button('下載 QR',()=>{
    const a=el('a');
    a.href=canvas.toDataURL('image/png');
    a.download=(title||'IMI').replace(/[^\p{L}\p{N} _-]/gu,'_')+'_'+code+'_QR.png';
    document.body.append(a);
    a.click();
    a.remove();
  });
  return {canvas,download};
}
function revisionLabel(saved){
  return [saved.className,saved.group||saved.title].filter(Boolean).join('｜');
}
function renderRevision(){
  const section=$('tuRevision');
  section.hidden=!revisionMaterial;
  const controls=section.querySelector('.tu-row');
  controls.replaceChildren();
  if(!revisionMaterial)return;
  section.querySelector('strong').textContent='正在修改：'+revisionLabel(revisionMaterial);
  controls.append(button('儲存'+(revisionMaterial.group||revisionMaterial.title)+'修正版',event=>saveRevision(event.currentTarget),true));
}

async function readSavedVocabulary(saved){
  const variant=saved.variants.find(item=>materialLibrary.studentUrl(item.url));
  if(!variant)throw Error('找不到這份教材可讀取的學生連結。');
  return readVocabularyLink(new URL(variant.url));
}
async function readVocabularyLink(url){
  if(url.searchParams.has('data'))return StudentLinks.decode(url.searchParams.get('data'));
  if(window.imiManagedRead)return window.imiManagedRead(url);
  throw Error('請從原來發布這份教材的教師入口開啟。');
}

async function openSavedMaterialUpdate(id){
  const saved=materialLibrary.savedMaterial(id);
  if(!saved)return;
  const load=++revisionLoad;
  const currentSource=$('vocabInput').value;
  try{
    const data=await readSavedVocabulary(saved);
    if(load!==revisionLoad || currentSource!==$('vocabInput').value)return;
    loadPublishedDraft(data,saved.variants.map(item=>item.code),saved);
    linkRestoreDraft=null;
    say('');
    $('tuRevision').querySelector('button').focus();
  }catch(error){
    if(load===revisionLoad)say('載回失敗，原稿保留：'+error.message);
  }
}

function loadPublishedDraft(data,codes,saved=null){
  const restored=D.parse(data.vText);
  if(!restored.length)throw Error('連結中沒有可讀取的詞彙。');
  if(codes.some(code=>!Object.hasOwn(IMIStudentLanguage.languages,code)))throw Error('教材包含無法識別的活動指引語言。');
  if(data.translationLanguages!=null&&(!Array.isArray(data.translationLanguages)||
    data.translationLanguages.length!==2||!data.translationLanguages.every(label=>typeof label==='string'))){
    throw Error('連結中的外語標記格式不正確。');
  }
  const savedLanguage=data.lang==='外語'?'':data.lang||'';
  const storedPair=savedLanguage.split(/\s*／\s*|\s+\/\s+/u);
  const detected=saved?IMITeacherLanguage.detectLanguages(restored):[];
  const languages=data.translationLanguages??(storedPair.length===2?storedPair:
    detected.length===2?[savedLanguage||detected[0],detected[1]]:[savedLanguage]);
  const pairingSelected=data.typing?.pairing??data.listening?.pairing??true;
  const baseDisplayMode=data.testMode?'test':data.disableTrans==='true'?'true':'false';
  const displayMode=data.activityDisplayModes?'advanced':baseDisplayMode;
  const activeModes=[['honeycomb',pairingSelected],['typing',data.typing],['listening',data.listening]];
  if(window.imiActivityAllowed && activeModes.some(([mode,enabled])=>enabled&&!window.imiActivityAllowed(mode))){
    throw Error('目前的教師入口無法使用這份教材原有的活動。');
  }
  if(window.imiDisplayAllowed && !window.imiDisplayAllowed(displayMode)){
    throw Error('目前的教師入口無法使用這份教材原有的顯示模式。');
  }
  clearTimeout(inputTimer);
  inputTimer=null;
  states.clear();
  manualEdits.clear();
  for(const word of restored){
    if(!word.errors.length)states.set(word.id,{signature:signature(word),confirmed:true});
  }
  revisionMaterial=saved;
  savedMaterialId=null;
  publishingAwaitingAudit=false;
  StudentLinks.notice('');
  invalidatePublication();
  $('tuChineseWords').value='';
  $('tuChineseWords').dispatchEvent(new Event('input'));
  $('tuMaterialMode').value='import';
  $('tuMaterialMode').dispatchEvent(new Event('change'));
  $('vocabInput').value=data.vText;
  $('vocabInput').hidden=false;
  toggleLabel();
  for(const [id,value] of Object.entries({
    inputMaterialName:data.mName??saved?.title??'', inputTeacherName:data.tName??'',
    inputClassName:data.cName??saved?.className??'', inputDate:data.dStr??saved?.date??'',
    inputAccent:data.accent??(saved?'zh-TW':'')
  })){
    $(id).value=value;
    $(id)._tuSync?.();
  }
  const pairing=$('tuPairing'),typing=$('tuTyping'),listening=$('tuListening');
  pairing.checked=pairingSelected;
  typing.checked=!!data.typing;
  listening.checked=!!data.listening;
  $('tuTypingSpeed').value=String(data.typing?.dropInterval??1000);
  $('tuTypingSpeed')._tuSync?.();
  $('tuAllowTypingSpeed').checked=data.typing?.allowSpeedChange??true;
  $('tuListeningMinutes').value=data.listening?.durationMinutes??'';
  $('tuListeningMinutes').dispatchEvent(new Event('input'));
  pairing.dispatchEvent(new Event('change',{bubbles:true}));
  unifiedDisplayMode=baseDisplayMode;
  activityDisplayModes={...data.activityDisplayModes};
  const display=$('inputDisableTrans');
  display.value=displayMode;
  display._tuSync?.();
  const picker=$('tuHTMLLanguagesPicker');
  for(const choice of picker.querySelectorAll('input'))choice.checked=codes.includes(choice.value);
  picker.querySelector('.tu-html-choices').dispatchEvent(new Event('change'));
  words=restored;
  setWordLanguages(languages);
  scan();
  renderRevision();
  showTab('tuWordsPanel');
}

async function restoreVocabulary(input,run,message,isCurrent){
  if(restoreVocabularyMode()!=='open'||run.disabled)return;
  const link=IMITeacherMaterialLibrary.studentUrl(input.value.trim());
  if(!link){
    message.textContent='無法讀取';
    input.focus({preventScroll:true});
    return;
  }
  const draft=['vocabInput','tuChineseWords','inputMaterialName','inputTeacherName','inputClassName',
    'inputDate','inputLanguage','inputAccent','inputDisableTrans','tuMaterialMode',
    'tuPairing','tuTyping','tuTypingSpeed','tuAllowTypingSpeed','tuListening','tuListeningMinutes'];
  const snapshot=()=>JSON.stringify([draft.map(id=>[$(id).value,$(id).checked]),
    activityDisplayModes,[...$('tuHTMLLanguagesPicker').querySelectorAll('input:checked')].map(choice=>choice.value)]);
  const title=$('inputMaterialName');
  const customTitle=title.value.trim();
  if(($('vocabInput').value.trim()||$('tuChineseWords').value.trim()||(customTitle&&customTitle!==title.defaultValue))&&
    !confirm('目前有編輯中的教材。要用學生連結的內容取代原稿嗎？')){
    message.textContent='';
    return;
  }
  const before=snapshot(),load=++revisionLoad;
  run.disabled=true;
  input.disabled=true;
  run.textContent='復原中…';
  message.textContent='';
  let restored=false;
  try{
    const url=new URL(link);
    const access=await window.imiManagedRestore?.(url);
    const data=access&&!url.searchParams.has('data')?access.lesson:await readVocabularyLink(url);
    if(!isCurrent())return;
    if(restoreVocabularyMode()!=='open'||load!==revisionLoad||snapshot()!==before)throw Error('目前教材或權限已變更。');
    const code=url.searchParams.get('lang')??'en';
    const metadata=['inputTeacherName','inputClassName','inputDate'];
    const previous=metadata.map(id=>linkRestoreDraft?.[id]?.previous??$(id).value);
    loadPublishedDraft(data,Object.hasOwn(IMIStudentLanguage.languages,code)?[code]:[]);
    linkRestoreDraft=Object.fromEntries(metadata.map((id,i)=>[id,{previous:previous[i],loaded:$(id).value}]));
    restored=true;
    message.textContent='成功';
    say('');
  }catch{
    if(isCurrent())message.textContent='無法讀取';
  }finally{
    if(isCurrent()){
      const allowed=restoreVocabularyMode()==='open';
      run.disabled=!allowed;
      input.disabled=!allowed;
      run.textContent='復原教材';
    }
  }
  if(!isCurrent())return;
  if(restored){
    title.closest('.tu-sidebar-section').scrollIntoView({block:'start',behavior:'instant'});
    title.focus({preventScroll:true});
    title.setSelectionRange(title.value.length,title.value.length);
  }else if(!input.disabled){
    input.focus({preventScroll:true});
  }
}

async function saveRevision(save){
  const target=revisionMaterial;
  if(!target)return;
  save.disabled=true;
  try{
    valid();
    const message=pendingConfirmationMessage();
    if(message)throw Error(message.replace('再按「產生學生連結」','再儲存修正版'));
    if(window.imiOwnerSession && !(await window.imiOwnerSession()))return;
    if(target!==revisionMaterial)return;
    if(!StudentLinks.guard())throw Error('請從正式教師入口儲存學生連結。');
    const codes=target.variants.map(item=>item.code);
    const data=payload();
    const token=StudentLinks.encode(data).token;
    let variants;
    if(window.imiManagedPublish){
      if(!window.imiFeatureAllowed('publish'))throw Error('目前沒有發布學生連結的授權。');
      window.imiManagedExpiry();
      variants=await window.imiManagedPublish(data,codes);
    }else{
      variants=codes.map(code=>({code,language:IMIStudentLanguage.languages[code],
        url:SCRIPT_URL+'?data='+token+(code==='en'?'':'&lang='+code)}));
    }
    if(target!==revisionMaterial)return;
    if(JSON.stringify(data)!==JSON.stringify(payload())||words.some(word=>!state(word)))throw Error('教材已變動，請確認後重新儲存。');
    if(variants.length!==codes.length||codes.some(code=>!variants.some(item=>item.code===code)))throw Error('新版連結未保留全部原有的指引語言。');
    revisionMaterial=materialLibrary.saveLinks({id:target.id,title:data.mName,variants});
    renderRevision();
    const result=$('tuRevision').querySelector('.tu-row');
    for(const {language,url} of variants){
      const row=el('div',undefined,'tu-row');
      const manual=el('input');
      manual.readOnly=true;
      manual.hidden=true;
      manual.value=url;
      manual.setAttribute('aria-label',language+'新版連結');
      row.append(el('span',language),copyLink(url,manual,'複製新版連結'),manual);
      result.append(row);
    }
    say('已儲存'+revisionLabel(revisionMaterial)+'修正版。');
  }catch(error){
    if(target===revisionMaterial)say(error.message);
  }finally{
    save.disabled=false;
  }
}
function publicationRow(code,url,materialTitle){
  const row=el('section',undefined,'tu-published-language');
  row.dataset.language=code;
  const wording=el('div');
  const title=el('h3',IMIStudentLanguage.languages[code]);
  const links=el('div',undefined,'tu-row');
  const short=el('a','縮短網址 ↗','tu-button');
  short.href='https://reurl.cc/main/tw';
  short.target='_blank';
  short.rel='noopener noreferrer';
  const view=button('預覽已發布版',()=>openHTMLPreview(url,title.textContent,view));
  const manual=el('input');
  manual.readOnly=true;
  manual.hidden=true;
  manual.value=url;
  manual.setAttribute('aria-label',title.textContent+'學生連結');
  links.append(copyLink(url,manual),short,view);
  wording.append(title,links,manual);
  row.append(wording);
  try {
    const {canvas,download}=studentLinkQR(url,materialTitle,code,title.textContent);
    const figure=el('figure');
    figure.append(canvas,download);
    row.append(figure);
  }catch(_){
    wording.append(el('p','連結太長，請使用複製連結分享。','tu-status'));
  }
  return row;
}
function generate(){
  publishingAwaitingAudit=false;
  const status=$('tuHTMLStatus');
  status.textContent='';
  StudentLinks.notice('');
  try{
    valid();
    const message=pendingConfirmationMessage();
    if(message){
      publishingAwaitingAudit=true;
      StudentLinks.notice(message,true);
      return;
    }
    if(!StudentLinks.guard())return;
    const selected=selectedGuideLanguages();
    if(!selected.length){
      status.textContent='請先選擇至少一種輔助語言。';
      $('tuHTMLLanguagesPicker').open=true;
      return;
    }
    const data=payload(),token=StudentLinks.encode(data).token;
    const draft={
      title:data.mName,date:data.dStr,className:data.cName.trim(),
      variants:selected.map(code=>({
        code,language:IMIStudentLanguage.languages[code],
        url:SCRIPT_URL+'?data='+token+(code==='en'?'':'&lang='+code)
      }))
    };
    const saved=materialLibrary.savedMaterial(savedMaterialId);
    const showResults=target=>{
      invalidatePublication();
      savedMaterialId=target?.id ?? null;
      generatedMaterial=draft;
      publishedData=JSON.stringify(data);
      const result=$('linkResult');
      result.append(el('p','每種語言的學生連結已產生，請複製保存。'),
        ...draft.variants.map(item=>publicationRow(item.code,item.url,draft.title)));
      result.hidden=false;
      $('tuHTMLLanguagesPicker').open=false;
      $('tuPublishLinks').textContent='更新本次學生連結';
      $('tuSaveMaterial').hidden=!!target;
      if(target)showSavedLocation(target,'已同步更新');
    };
    if(!saved){
      showResults(null);
      return;
    }
    const section=linkActionPanel('更新教材管理');
    const error=el('p');
    error.setAttribute('role','alert');
    const update=button('確認同步更新',()=>{
      try{
        const updated=materialLibrary.saveLinks({...draft,id:saved.id});
        showResults(updated);
        $('tuPublishLinks').focus();
      }catch(problem){error.textContent=problem.message;}
    },true);
    const newMaterial=button('另存新教材',()=>{
      showResults(null);
      showMaterialSave(false);
    });
    const actions=el('div',undefined,'tu-row');
    actions.append(button('取消',hideLinkAction),newMaterial,update);
    section.append(el('p','將更新'+materialLocation(saved)+' · '+saved.title+'。'),
      el('p','更新後的指引版本：'+draft.variants.map(item=>item.language).join('、')),error,actions);
  }catch(error){StudentLinks.notice(error.message,true);}
}
function makePDF(){const p=el('section');p.id='tuPDFPanel';p.hidden=true;p.setAttribute('role','tabpanel');p.setAttribute('aria-labelledby','tuPDFTab');const controls=el('div',undefined,'tu-pdfcontrols');const options=[['tuPDFKind','輸出內容',[['both','字卡＋詞彙'],['cards','只下載字卡'],['table','只下載詞彙表']]],['tuPDFStyle','文字樣式',[['combined','中文＋已填寫的拼音／注音'],['chinese','純中文'],['pinyin','純拼音'],['zhuyin','純注音'],['hanpy','中文＋拼音'],['hanzh','中文＋注音'],['pyzh','拼音＋注音']]]];for(const [id,title,choices]of options){const l=el('label',title),s=el('select');s.id=id;choices.forEach(([value,text])=>{const o=el('option',text);o.value=value;s.append(o);});s.onchange=schedulePDF;l.append(s);controls.append(l);}const l=el('label',undefined,'tu-full'),c=el('input');c.id='tuPDFMeaning';c.type='checkbox';c.checked=true;c.onchange=schedulePDF;l.append(c,document.createTextNode(' 顯示外語意思'));const actions=el('div',undefined,'tu-row tu-full'),download=button('下載 PDF',downloadPDF,true);download.id='tuDownloadPDF';const status=el('span','設定僅影響教師PDF','tu-status');status.id='tuPDFStatus';const fallback=el('a','儲存 PDF','tu-button');fallback.id='tuPDFFallback';fallback.hidden=true;actions.append(download,fallback,status);controls.append(l,actions);const pages=el('div',undefined,'tu-pages');pages.id='tuPDFPages';p.append(controls);if(pdfWordListAllowed())p.append(makePDFWordList());p.append(pages);return p;}
function pdfWordListAllowed(){
  return (!window.imiFeatureAllowed||window.imiFeatureAllowed('pdf'))&&restoreVocabularyMode()==='open';
}
let pdfWordCopyTimer, pdfWordCopyAttempt=0;
function makePDFWordList(){
  const section=el('section',undefined,'tu-pdf-wordlist');
  const heading=el('h2','詞彙清單');
  heading.id='tuPDFWordListHeading';
  section.setAttribute('aria-labelledby',heading.id);
  const body=el('p','目前無詞彙','tu-pdf-wordlist-text');
  body.id='tuPDFWordListText';
  const actions=el('div',undefined,'tu-pdf-wordlist-actions');
  const status=el('span','', 'tu-status');
  status.id='tuPDFWordCopyStatus';
  status.setAttribute('role','status');
  const copy=button('複製',async()=>{
    const text=body.dataset.copyText;
    if(!text||!pdfWordListAllowed())return;
    const attempt=++pdfWordCopyAttempt;
    resetPDFWordCopy();
    try{
      await navigator.clipboard.writeText(text);
      if(attempt!==pdfWordCopyAttempt)return;
      copy.textContent='已複製';
      copy.classList.add('tu-copy-success');
      status.textContent='詞彙清單已複製';
      pdfWordCopyTimer=setTimeout(resetPDFWordCopy,1800);
    }catch(_){
      if(attempt!==pdfWordCopyAttempt)return;
      const selection=window.getSelection();
      if(selection){
        const range=document.createRange();
        range.selectNodeContents(body);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent=selection?'無法自動複製，請手動複製已選取的詞彙。':'無法自動複製，請手動選取詞彙。';
      copy.classList.add('tu-copy-unavailable');
    }
  });
  copy.id='tuPDFWordCopy';
  copy.disabled=true;
  actions.append(heading,copy);
  section.append(actions,body,status);
  return section;
}
function resetPDFWordCopy(){
  clearTimeout(pdfWordCopyTimer);
  const copy=$('tuPDFWordCopy');
  copy.textContent='複製';
  copy.classList.remove('tu-copy-success','tu-copy-unavailable');
  $('tuPDFWordCopyStatus').textContent='';
}
function updatePDFWordList(){
  const body=$('tuPDFWordListText');
  if(!body)return;
  const text=words.map(record=>record.word).join(', ');
  if(text===body.dataset.copyText)return;
  body.dataset.copyText=text;
  body.textContent=text||'目前無詞彙';
  $('tuPDFWordCopy').disabled=!text;
  pdfWordCopyAttempt++;
  resetPDFWordCopy();
}
function pdfRecords(){return words.map(w=>({...w,atoms:w.atoms.map(a=>({...a}))}));}
function presentation(){const config=IMIVocabExport.presentation($('tuPDFStyle').value,$('tuPDFMeaning').checked);config.chineseFont=IMIVocabExport.detectChineseFont(words);config.title=$('inputMaterialName').value||'IMI 華語詞序配對';config.header={date:$('inputDate').value,className:$('inputClassName').value,language:wordLanguages().filter(Boolean).join(' ／ '),teacherName:$('inputTeacherName').value};return config;}
function checkPDF(config){IMIVocabExport.validateGlyphs(pdfRecords(),config);for(const w of words){if(w.errors.length)throw Error('請先修正「'+w.word+'」的資料錯誤');for(const a of w.atoms){if(config.style!=='combined'&&config.py&&!a.pinyin)throw Error('「'+w.word+'」缺少完整拼音，請補齊或改選已填寫標音。');if(config.style!=='combined'&&config.zh&&!a.zhuyin)throw Error('「'+w.word+'」缺少完整注音，請補齊或改選其他樣式。');}}}
function schedulePDF(){pdfSerial++;if($('tuPDFFallback'))$('tuPDFFallback').hidden=true;if($('tuPDFPanel')?.hidden||pdfBusy)return;clearTimeout(previewTimer);previewTimer=setTimeout(renderPDF,200);}
async function renderPDF(){if(pdfBusy)return;const serial=++pdfSerial;const host=$('tuPDFPages');host.replaceChildren();if(!words.length){$('tuPDFStatus').textContent='請先匯入有效詞彙';return;}try{const config=presentation();checkPDF(config);$('tuPDFStatus').textContent='正在製作預覽…';await IMIVocabExport.loadFonts(config);if(serial!==pdfSerial)return;const records=pdfRecords(),canvas=el('canvas'),ctx=canvas.getContext('2d'),kind=$('tuPDFKind').value,plans=IMIVocabExport.plan(records,ctx,config).filter(x=>kind==='both'||x.type===kind);for(let i=0;i<plans.length;i++){if(serial!==pdfSerial)return;const c=el('canvas');c.className='tu-pdfpage';c.setAttribute('role','img');c.setAttribute('aria-label','PDF第'+(i+1)+'頁預覽');IMIVocabExport.render(plans[i],c,i,plans.length);host.append(c);await new Promise(r=>setTimeout(r,0));}$('tuPDFStatus').textContent=plans.length+'頁 · '+words.length+'組詞彙'+(IMIVocabExport.fontNotice()?' · '+IMIVocabExport.fontNotice():'');}catch(e){if(serial===pdfSerial){host.replaceChildren();$('tuPDFStatus').textContent=e.message;}}}
async function downloadPDF(){if(pdfBusy)return;let downloadEpoch;try{valid();const config=presentation();checkPDF(config);if(words.some(w=>!state(w))&&!confirm('尚有未確認詞彙，仍要下載目前標音的PDF？'))return;const records=pdfRecords(),kind=$('tuPDFKind').value;pdfBusy=true;pdfSerial++;downloadEpoch=pdfSerial;clearTimeout(previewTimer);$('tuDownloadPDF').disabled=true;await IMIVocabExport.loadFonts(config);const result=await IMIVocabExport.build(records,{presentation:config,type:kind==='both'?null:kind,onProgress:(n,total)=>$('tuPDFStatus').textContent='製作 '+n+'/'+total+'頁…',yieldPage:()=>new Promise(r=>setTimeout(r,0))});const url=URL.createObjectURL(new Blob([result.bytes],{type:'application/pdf'})),a=el('a');a.href=url;a.download=IMIVocabExport.downloadFilename(config,kind);if(pdfURL)URL.revokeObjectURL(pdfURL);pdfURL=url;const fallback=$('tuPDFFallback');fallback.href=url;fallback.download=a.download;fallback.hidden=false;document.body.append(a);a.click();a.remove();$('tuPDFStatus').textContent='已製作 '+result.pages+'頁；若未自動下載，可點儲存 PDF。'+(IMIVocabExport.fontNotice()?' '+IMIVocabExport.fontNotice():'');}catch(e){$('tuPDFStatus').textContent=e.message;}finally{pdfBusy=false;$('tuDownloadPDF').disabled=false;if(downloadEpoch!==undefined&&pdfSerial!==downloadEpoch)schedulePDF();}}
window.IMITeacher={mount,getWords:()=>structuredClone(words),scan,reverseZhuyin,renderPDF};
})();
