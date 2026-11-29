import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import ts from 'typescript';
import {JSDOM,VirtualConsole} from 'jsdom';
import {analysisFixture} from './fixtures/analysis-months.mjs';
const snapshot=JSON.parse(await fs.readFile(new URL('../public/data/snapshot.json',import.meta.url),'utf8'));
const source=(await fs.readFile(new URL('../src/main.ts',import.meta.url),'utf8')).replace("import './style.css';",'').replace('import.meta.env.BASE_URL',"'./'");
const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
async function load({data=snapshot,fail=false}={}){const errors=[];const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',error=>errors.push(error));const dom=new JSDOM('<div id="app"></div>',{url:'http://localhost/',runScripts:'outside-only',virtualConsole});dom.errors=errors;dom.window.fetch=async()=>({ok:!fail,status:fail?503:200,json:async()=>data});dom.window.CSS={escape:s=>s.replaceAll(':','\\:')};dom.window.eval(js);await new Promise(r=>setImmediate(r));return dom;}
const select=(d,id,v)=>{const el=d.window.document.querySelector(id);el.value=v;el.dispatchEvent(new d.window.Event('change',{bubbles:true}));};
test('real snapshot renders the sample and caps the comparison at three',async()=>{
  const d=await load();
  const doc=d.window.document;
  const selected=Math.min(3,snapshot.repositories.filter(r=>r.platform==='github'&&r.metrics.openrank?.points.length).length)||1;
  assert.equal(doc.querySelectorAll('tbody tr').length,snapshot.repositories.length);
  assert.equal(doc.querySelectorAll('.legend-item').length,selected);
  assert.equal(doc.querySelectorAll('.chip:disabled').length,selected===3?snapshot.repositories.length-3:0);
  assert.deepEqual(d.errors,[]);
  d.window.close();
});
test('platform filtering reconciles selection and preserves nested GitLab names',async()=>{const d=await load();select(d,'#platform','gitlab');assert.equal(d.window.document.querySelectorAll('tbody tr').length,1);assert.match(d.window.document.querySelector('.legend').textContent,/gitlab-org\/modelops\/applied-ml/);d.window.close();});
test('fixture 404 evidence displays missing instead of invented zero and Escape dismisses',async()=>{const d=await load({data:analysisFixture});select(d,'#platform','gitlab');select(d,'#metric','stars');d.window.document.querySelector('.source-button').click();assert.match(d.window.document.querySelector('.drawer').textContent,/404/);assert.equal(d.window.document.querySelector('.evidence-value strong').textContent,'—');d.window.document.querySelector('.drawer').dispatchEvent(new d.window.KeyboardEvent('keydown',{key:'Escape'}));assert.equal(d.window.document.querySelector('.drawer'),null);d.window.close();});
test('fixed sparse series keeps a six-month window, a true zero, and gaps',async()=>{
  const d=await load({data:analysisFixture});
  const doc=d.window.document;
  select(d,'#range','6');
  assert.deepEqual([...doc.querySelectorAll('.chart text')].map(el=>el.textContent).filter(text=>/^\d{4}-/.test(text)),['2025-05','2025-08','2025-10']);
  assert.deepEqual([...doc.querySelectorAll('.chart circle title')].map(el=>el.textContent),[
    'example/sparse · 2025-05: 2','example/sparse · 2025-06: 0','example/sparse · 2025-10: 4',
  ]);
  assert.deepEqual([...doc.querySelectorAll('.chart path')].map(el=>(el.getAttribute('d').match(/L/g)||[]).length),[1,0]);
  // Assigning a retired option to a select produces an empty value.
  select(d,'#month','2023-10');
  assert.equal(doc.querySelector('#month').value,'2025-10');
  assert.ok(doc.querySelector('.chart'));
  assert.deepEqual(d.errors,[]);
  d.window.close();
});
test('no valid observation month shows an explicit empty state in both languages',async()=>{
  const data=structuredClone(analysisFixture);
  data.repositories[0].metrics.openrank.points=[{month:'2025-13',value:1,flags:[]}];
  const d=await load({data});
  const doc=d.window.document;
  assert.equal(doc.querySelector('#month').disabled,true);
  assert.equal(doc.querySelector('.chart'),null);
  assert.match(doc.querySelector('.trend').textContent,/暂无有效月度观测/);
  doc.querySelector('#language').click();
  assert.match(doc.querySelector('.trend').textContent,/No valid monthly observations/);
  assert.equal(doc.querySelector('.load-error'),null);
  assert.deepEqual(d.errors,[]);
  d.window.close();
});
test('search produces a real empty state',async()=>{const d=await load();const el=d.window.document.querySelector('#search');el.value='not-a-repository';el.dispatchEvent(new d.window.Event('input'));assert.equal(d.window.document.querySelectorAll('tbody tr').length,0);assert.match(d.window.document.querySelector('.ranking').textContent,/没有匹配/);d.window.close();});
test('evidence definitions, language and theme controls respond',async()=>{const d=await load();d.window.document.querySelector('[data-tab="evidence"]').click();assert.equal(d.window.document.querySelectorAll('.definitions article').length,6);d.window.document.querySelector('#language').click();assert.match(d.window.document.querySelector('h1').textContent,/Every signal/);d.window.document.querySelector('#theme').click();assert.ok(d.window.document.documentElement.classList.contains('light'));assert.equal(d.window.localStorage.getItem('opendipper-theme'),'light');d.window.close();});
test('failed snapshot retrieval reports error, no fallback fabricated data',async()=>{const d=await load({fail:true});assert.ok(d.window.document.querySelector('.load-error'));assert.match(d.window.document.body.textContent,/HTTP 503/);assert.equal(d.window.document.querySelectorAll('tbody tr').length,0);d.window.close();});
