import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicCatalog } from '../catalog.mts';
import aliases from '../legacy-links.json' with {type:'json'};

const hub = publicCatalog().find(n=>n.url==='/topics/learning/').children.find(n=>n.url==='/topics/learning/ielts/');
const body = note => readFileSync(new URL('../'+note.relativePath,import.meta.url),'utf8');
const entries = hub.children.map(note=>[note, body(note)]);
const skills = ['listening','reading','writing','speaking'];

test('雅思资料加入原生目录，旧地址只负责跳转',()=>{
  assert.equal(aliases['/ielts'],hub.url);
  assert.equal(hub.title,'雅思资料库');
  for(const [note,md] of entries) {
    assert.ok(note.description && note.tags.includes('雅思'));
    assert.doesNotMatch(md,/\]\(\/ielts[/?)]|雅思练习室|knowledge\.ielts\.v1|ielts_reply/);
    assert.match(md,/\]\(\.\/index\.md\)/);
  }
});
test('四科按来源分别收录官方材料、题型示例和方法',()=>{
  for(const skill of skills) {
    const article = slug=>entries.find(([n])=>n.url===hub.url+skill+slug);
    assert.ok(article(''));
    const [n, source]=article('-sources');
    assert.ok(n.tags.includes('官方样题'));
    assert.match(source,/https:\/\/ielts\.org\//);
    const [example,md]=article('-examples');
    assert.ok(example.tags.includes('题型例解'));
    assert.equal((md.match(/^:::details\[/gm)||[]).length,6);
    assert.equal((md.match(/^:::$/gm)||[]).length,6);
  }
});
test('分册书目、评分原文和考官点评都可追溯',()=>{
  const get = slug=>entries.find(([n])=>n.url===hub.url+slug)[1];
  assert.match(get('books'),/https:\/\/assets\.cambridge\.org\/.*\.pdf/);
  assert.match(get('criteria'),/band-descriptors\.pdf/);
  assert.match(get('writing-sources'),/考官/);
  assert.match(get('listening-sources'),/transcript\.pdf/);
});

test('剑桥雅思 10–21 按原册套号和四科收录，导读内不嵌入第三方题库',()=>{
  const volumes = entries.filter(([n]) => n.tags.includes('分套导读'));
  assert.equal(volumes.length,12);
  for(let book=10;book<=21;book++) {
    const [,md]=volumes.find(([n])=>n.url===hub.url+'cambridge-'+book);
    assert.doesNotMatch(md,/https?:|<iframe|data:application|file:\/\//i);
    const pages = JSON.parse(md.match(/^pages: (.*)$/m)[1]);
    assert.equal(pages.length,7);
    assert.ok(pages.every((n,i)=>Number.isInteger(n)&&n>(pages[i-1]||0)));
    const parts=md.split(/^## Test /m).slice(1);
    assert.equal(parts.length,4);
    parts.forEach((part,i)=>{
      const num=i+(book===12?5:1);
      const [head,...units]=part.split(/^### Test /m);
      assert.equal(head.trim(),String(num));
      assert.equal(units.length,4);
      ['听力','口语','阅读','写作'].forEach((skill,j)=>{
        const unit=units[j];
        assert.equal(unit.split('\n')[0],num+' '+skill);
        assert.ok(md.includes('](#test-'+num+'-'+skill+')'));
        const notes=Array.from(unit.matchAll(/^:::details\[(.+)\]\n\n(.+)\n\n:::$/gm));
        assert.equal(notes.length,[4,3,3,2][j]);
        notes.forEach(([,title,text],k)=>{
          assert.ok(title.startsWith(['Part','Part','Passage','Task'][j]+' '+(k+1)+' · '));
          assert.ok(text.length>=20);
        });
      });
    });
  }
});
