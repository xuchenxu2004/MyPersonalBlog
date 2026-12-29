import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import bank from '../src/ielts/questions.json' with { type: 'json' };
import { filterBank, grade, readEntry } from '../src/ielts/model.mjs';

test('四科练习组均可独立定位，听力机考链接、答案和原文属于官方域名', () => {
  assert.equal(new Set(bank.map(q=>q.id)).size,24);
  for(const skill of ['listening','reading','writing','speaking']) {
    const rows=filterBank(bank,{},skill,'','');
    assert.equal(rows.length,6);
    rows.forEach(q=>{
      assert.match(q.id,/^[LRWS]0[1-6]$/);
      for (const field of ['title','prompt','answer','why','again']) assert.ok(q[field].trim());
      if (q.skill==='listening') {
        assert.equal(new URL(q.audio.url).origin,'https://ielts.inspera.com');
        for(const doc of [q.audio.key,q.audio.script]) assert.equal(new URL(doc).origin,'https://ielts.org');
      }
    });
  }
});
test('所有阅读答案可通过核对，空白与错误分开，支持大小写、空格和备选答案', () => {
  const parts=bank.flatMap(q=>q.parts || []);
  assert.equal(parts.length,12);
  for(const p of parts){
    for(const key of p.valid){
      assert.ok(!p.choices || p.choices.includes(key));
      assert.deepEqual(grade([p],[' '+key.toUpperCase()+' ']),[true]);
    }
    assert.deepEqual(grade([p],['']),[null]);
    assert.deepEqual(grade([p],['?']),[false]);
  }
});
test('错题复习、掌握与搜索独立生效', () => {
  const state={R01:{review:'wrong'},W04:{review:'mastered'}};
  assert.deepEqual(filterBank(bank,state,'mistakes','wrong','').map(q=>q.id),['R01']);
  assert.deepEqual(filterBank(bank,state,'mistakes','mastered','w04').map(q=>q.id),['W04']);
  assert.deepEqual(filterBank(bank,state,'reading','','DRILLS').map(q=>q.id),['R01']);
  assert.equal(filterBank(bank,{},'mistakes','wrong','').length,0);
  assert.deepEqual(readEntry(null),{answers:[],note:'',review:'',done:false});
  assert.equal(readEntry('{"review":"x"}').review,'');
});
test('公开题库不含个人记录，答题代码不上传、不把输入带入网址', () => {
  for(const q of bank) {
    assert.ok(Object.keys(q).every(k=>['id','skill','title','prompt','answer','why','again','parts','audio'].includes(k)));
  }
  const source = readFileSync(new URL('../src/ielts/practice.ts',import.meta.url),'utf8');
  assert.doesNotMatch(source,/\b(fetch|sendBeacon|XMLHttpRequest|WebSocket|innerHTML)\b/);
  assert.match(source,/localStorage\.setItem/);
  for (const m of source.matchAll(/searchParams.set\(([^)]+)\)/g)) assert.match(m[1],/^'(skill|id)',(view|active)$/);
});
