'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const context = vm.createContext({});
context.window = context;
function load(file) { vm.runInContext(fs.readFileSync(file, 'utf8'), context, {filename: file}); }
for (const file of ['vocab-data.js', 'teacher-material-input.js', 'teacher-lexicon.js', 'vendor/pinyin-pro.js', 'teacher-material-annotations.js']) load(file);
context.IMI_MOE_DICTIONARY = {words: Object.fromEntries(Object.entries(context.IMIToneLexicon.words).map(
  ([word, entries]) => [word, entries.flatMap(entry => [entry.pinyin, entry.variantPinyin].filter(value => value?.trim()))]
))};
load('teacher-material-phonetics.js');
const input = context.IMITeacherMaterialInput, data = context.IMIVocabData;
const result = input.generate('銀行，行走\n一個,學校', context.SortPhonetics);
const parsed = data.parse(result.text);
assert.equal(JSON.stringify(parsed.map(word => [word.word, word.pinyin, word.meaning, word.errors.length])),
  JSON.stringify([['銀行', 'yín háng', '', 0], ['行走', 'xíng zǒu', '', 0], ['一個', 'yí ge', '', 0], ['學校', 'xué xiào', '', 0]]));
assert.equal(result.unresolved.length, 0);
const mixed = input.generate('銀行、行走､一個,學校，，　、　早安　\r\n晚上、', context.SortPhonetics);
assert.equal(mixed.count, 6);
assert.equal(JSON.stringify(data.parse(mixed.text).map(word => word.word)),
  JSON.stringify(['銀行', '行走', '一個', '學校', '早安', '晚上']));
assert.equal(input.generate('、､，,\r\n', context.SortPhonetics).count, 0);
assert.equal(input.generate('𠮷', context.SortPhonetics).unresolved[0], '𠮷');
assert.throws(() => input.generate('School', context.SortPhonetics), /非中文/);
const legacy = 'W1,1,書,shū,ㄕㄨ,,book';
assert.equal(input.importText(legacy), legacy);
assert.equal(data.parse(input.importText(JSON.stringify({rows: [['W1', 1, '書', 'shū', 'ㄕㄨ', '', 'book']]})))[0].meaning, 'book');
assert.equal(data.parse(input.importText(JSON.stringify({words: [{id:'W1',meaning:'重複',atoms:[{char:'重',tone:2,pinyin:'chóng',zhuyin:'ㄔㄨㄥ'}]}]})))[0].errors.length, 0);
assert.equal(data.parse(input.importText(JSON.stringify({words: [{atoms:[{char:'重',tone:2,pinyin:'chóng'}]}]})))[0].errors.length, 0);
assert.throws(() => input.importText('{bad'), /JSON 格式/);
console.log('PASS contextual reading, separators, blank translation, unknown readings, JSON, and legacy import.');
