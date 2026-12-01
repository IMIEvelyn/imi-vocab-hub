const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c={window:{}};vm.createContext(c);vm.runInContext(fs.readFileSync('hive-typing.js','utf8'),c);const {missingTiles,openingQueue,chooseDrop}=c.window.IMIHiveTyping.dropRules;
const word=(str,id=str)=>({str,tiles:Array.from(str,zh=>({zh,wordId:id}))});
const words=['眼睛','學校','老師','朋友','咖啡店','謝謝','喜歡'].map(x=>word(x));
const cards=words.flatMap(w=>w.tiles.map(x=>({...x})));
const match=(w,b)=>{const pool=[...b],out=[];for(const t of w.tiles){const i=pool.findIndex(x=>x.zh===t.zh);if(i<0)return [];out.push(pool.splice(i,1)[0]);}return out};
for(let n=0;n<100;n++){
 const q=openingQueue(words,cards);assert.equal(q.length,cards.length);assert.equal(new Set(q).size,cards.length);
 const opening=q.slice(0,5),complete=words.filter(w=>match(w,opening).length),used=new Set(complete.flatMap(w=>match(w,opening)));
 assert(complete.length>=1&&complete.length<=2);assert(opening.some(x=>!used.has(x)));
}
const eye=word('眼睛'),other=word('老師');let q=[...other.tiles,...eye.tiles];
for(let count=0;count<7;count++)assert.equal(chooseDrop([eye,other],[eye.tiles[0]],q,count,null).index,0);
let choice=chooseDrop([eye,other],[eye.tiles[0]],q,7,null);assert.equal(q[choice.index].zh,'睛');assert.equal(choice.pending,null);
// Repeated characters require distinct physical cards, and each selection uses a fresh board.
const thanks=word('謝謝');assert.equal(missingTiles(thanks,[thanks.tiles[0]]).length,1);
choice=chooseDrop([thanks],[],thanks.tiles,7,null);assert.equal(choice.pending,thanks);
choice=chooseDrop([thanks],[thanks.tiles[0]],[thanks.tiles[1]],8,thanks);assert.equal(choice.pending,null);
const long=word('圖書館');let board=[],queue=[...long.tiles],pending=null;
for(let count=7;queue.length;count++){const r=chooseDrop([long],board,queue,count,pending);assert(r.index>=0);pending=r.pending;board.push(queue.splice(r.index,1)[0]);}
assert.equal(match(long,board).length,3);assert.equal(pending,null);
// A vanished foundation starts a fresh chain, never assumes a consumed character exists.
choice=chooseDrop([long],[],[...long.tiles],10,long);assert.equal(choice.pending,long);
assert.equal(chooseDrop([eye],eye.tiles,[{zh:'無'}],7,null).index,-1);
// Fast answers, no answers and delayed answers: every strict-phase non-completing
// card must belong to a necessary exception chain, and all words remain solvable.
for(const answerEvery of [1,2,4,100])for(let trial=0;trial<30;trial++){
 let remaining=[...words],queue=openingQueue(words,cards),board=[],count=0,pending=null;
 while(queue.length){const before=[...board],r=chooseDrop(remaining,board,queue,count,pending);pending=r.pending;
  if(r.index<0){const w=remaining.find(w=>match(w,board).length);assert(w);const gone=new Set(match(w,board));board=board.filter(x=>!gone.has(x));remaining=remaining.filter(x=>x!==w);continue;}
  const card=queue.splice(r.index,1)[0];board.push(card);
  if(count>=7&&!remaining.some(w=>missingTiles(w,before).length===1&&match(w,board).includes(card)))assert(pending,'nonmatching card must seed/continue an exception');
  count++;
  if(count%answerEvery===0){const w=remaining.find(w=>match(w,board).length);if(w){const gone=new Set(match(w,board));board=board.filter(x=>!gone.has(x));remaining=remaining.filter(x=>x!==w);}}
 }
 while(remaining.length){const w=remaining.find(w=>match(w,board).length);assert(w,'no stranded unfinished word');const gone=new Set(match(w,board));board=board.filter(x=>!gone.has(x));remaining=remaining.filter(x=>x!==w);}
 assert.equal(board.length,0);
}
console.log('PASS opening inventory, at most two complete groups plus spare, exact third post-opening round, immediate matching, repeated characters, empty-board chains, long words, and fast/delayed answer simulations.');
