const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),{JSDOM}=require(process.argv[2]||'jsdom');
const html=fs.readFileSync('index.html','utf8'),dom=new JSDOM(html,{url:'https://example.test',runScripts:'outside-only'}),w=dom.window;
const start=html.indexOf('function usesTypingResults('),end=html.indexOf('LearningRecord.init();',start);
w.eval(fs.readFileSync('student-language.js','utf8'));
w.guideCopy=w.IMIStudentLanguage.pair;
w.eval('function playAudio(){};function hideRescueUI(){};function syncAnnotationVisibility(){};let validWords=[],stars=0;'+html.slice(start,end)+';window.recordAPI=LearningRecord;');
const api=w.recordAPI,word={str:'眼睛',tiles:[{zh:'眼'},{zh:'睛'}]};
for(const activityName of ['詞序配對','打字練習','聽音辨字'])for(const incomplete of [false,true]){
 if(activityName==='詞序配對'&&incomplete)continue;
 api.setMetadata({mName:'第十一課詞彙',tName:'Teacher Evelyn'},activityName);api.begin([word],'驗收');if(!incomplete)api.completedWord(word,1);api.finish(incomplete?0:1,incomplete);
 assert.equal(w.document.querySelector('#resultMaterial small').textContent,'｜'+activityName);assert(w.document.querySelector('#resultActivity').hidden);
 api.setMetadata({mName:'另一課'},'不同活動');assert.equal(api.getLastCompleted().metadata.activityName,activityName);
 assert.equal(w.document.querySelector('#resultMaterial small').textContent,'｜'+activityName,'the result keeps its frozen activity');
 assert.equal(api.getConfirmedResult().studentName,'驗收');
 assert.equal(w.document.querySelector('#resultStudent').textContent,'驗收');
 assert.equal(w.document.querySelector('#editStudentName, #nameForm'),null);
}
const ctx={font:'',measureText:s=>({width:Array.from(s).length*20}),fillText(){}};
for(const title of ['第十一課詞彙','很長的教材名稱'.repeat(30)]){
 const rows=w.resultHeadingRuns(ctx,{metadata:{materialName:title,activityName:'打字練習'}},390,36);
 assert(rows.every(row=>row.width<=390));assert.equal(rows.flatMap(r=>r.runs).map(r=>r.text).join(''),title+' ｜打字練習');
 assert(rows.flatMap(r=>r.runs).filter(r=>!r.bold).every(r=>r.size===27));
}
dom.window.close();console.log('PASS frozen activity labels for pairing/typing/listening, incomplete result, confirmed name, 75% subtitle, long-title wrapping.');
