'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const c={window:null};c.window=c;vm.createContext(c);vm.runInContext(fs.readFileSync('vocab-data.js','utf8'),c);vm.runInContext(fs.readFileSync('teacher-language.js','utf8'),c);
vm.runInContext(fs.readFileSync('teacher-material-input.js','utf8'),c);
const detect=(...meaning)=>c.IMITeacherLanguage.detect(meaning.map(meaning=>({meaning})));
for(const [text,label]of [
 ['selamat dan semoga kaya raya','印尼文'],['berlimpah di awal tahun','印尼文'],['เปิด หนังสือ พัดลม','泰文'],['課本を開く','日文'],['교과서 선생님','韓文'],['សៀវភៅ','柬埔寨文'],['học sinh và giáo viên','越南文'],['open the textbook','英文'],['just now','英文'],['bonjour ouvrir le livre','法文'],['abrir el libro','西班牙文'],['ang guro sa paaralan','菲律賓文'],['otevřít učebnice','捷克文']])assert.equal(detect(text),label,text);
assert.equal(detect(''), '');assert.equal(detect('123 / 🙂'), '');assert.equal(detect('中文課本'), '');assert.equal(detect('xyzabc'), '');assert.equal(detect('bonjour','hello'),'');

const detectPair=(...meaning)=>Array.from(c.IMITeacherLanguage.detectLanguages(meaning.map(meaning=>({meaning}))));
assert.deepEqual(detectPair('bonjour le livre ／ open the textbook'),['法文','英文']);
assert.deepEqual(detectPair('open the textbook / bonjour le livre'),['英文','法文']);
assert.deepEqual(detectPair('xyzabc ／ bonjour le livre'),['','法文']);
assert.deepEqual(detectPair('xyzabc'),['']);
const rows=[['W1',1,'書','shū','ㄕㄨ','','open the textbook ／ bonjour le livre']];
const imported=c.IMITeacherMaterialInput.importMaterial(JSON.stringify({rows,translationLanguages:['自訂語種','法文']}));
assert.deepEqual(Array.from(imported.languages),['自訂語種','法文']);
assert.equal(imported.text,c.IMITeacherMaterialInput.importText(JSON.stringify(rows)));
console.log('PASS language suggestions, ordered and unknown slots, and seven-column import metadata.');
