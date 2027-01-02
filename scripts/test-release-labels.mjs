import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
const start=source.indexOf('(function initReleaseInfo()');
const end=source.indexOf('// Детали iPhone',start);
const snippet=source.slice(start,end);
const an=(link,label)=>({dataset:{link},textContent:label});
async function render(assets){
  const badge={textContent:'АСОШ №2'}, apkMeta={textContent:''}, deskMeta={textContent:''};
  const anchors=[an('apk','Скачать APK'),an('win','Windows'),an('linuxDeb','Linux · .deb')];
  const document={querySelectorAll:s=>s==='[data-site-version]'?[badge]:anchors,getElementById:s=>s==='apk-meta'?apkMeta:deskMeta};
  const fetch=async()=>({ok:true,json:async()=>({version:'v17.32',assets})});
  vm.runInNewContext(snippet,{fetch,document,localStorage:{getItem:()=>null,setItem:()=>{}},console,Date});
  await new Promise(resolve=>setImmediate(resolve));
  return {badge:badge.textContent,apk:apkMeta.textContent,desktop:deskMeta.textContent,labels:anchors.map(x=>x.textContent)};
}
const common={size:10*1048576,at:'2026-12-31T12:00:00Z'};
const m=await render({'asosh-timer.apk':{...common,version:'v17.32'},'asosh-timer-win-x64.exe':common,'asosh-timer-linux-amd64.deb':{...common,version:'v17.31'}});
assert.match(m.badge,/веб.*v17\.32/iu);assert.match(m.apk,/v17\.32/);assert.match(m.labels[2],/v17\.31/);assert.doesNotMatch(m.desktop,/v17\.32/);assert.doesNotMatch(m.labels[1],/v17\.32/);
const unknown=await render({'asosh-timer.apk':common,'asosh-timer-win-x64.exe':common,'asosh-timer-linux-amd64.deb':common});
assert.doesNotMatch(unknown.apk,/v17\.32/);assert.doesNotMatch(unknown.desktop,/v17\.32/);assert.ok(unknown.labels.every(v=>!v.includes('v17.32')));
console.log('PASS: verified mixed and unknown versions are distinguished from web version.');
