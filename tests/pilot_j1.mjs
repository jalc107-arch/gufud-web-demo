import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../app-web/gufud-integral-piloto.html',import.meta.url),'utf8');
const source=html.match(/function renderJ1\(\)\{.*?\}\nfunction render\(\)/s)[0].split('\nfunction render()')[0];
const run=new Function('units','unit','people','table','el',source+';renderJ1();');
const p=(id,status,rank='PT')=>({id,status,rank});
for(const [name,x,y,expected] of [["deduplication",[{"id":"P001","status":"Formación","rank":"PT"}],[{"id":"P001","status":"Formación","rank":"PT"},{"id":"P002","status":"Servicio","rank":"PT"}],[2,1,1,0,0]],["conflict",[{"id":"P001","status":"Formación","rank":"PT"}],[{"id":"P001","status":"Servicio","rank":"PT"}],[1,0,0,0,1]],["empty",[],[],[0,0,0,0,0]]])test(name,()=>{let out;run(new Map([['gufud',{people:x}],['esval',{people:y}]]),'gufud',x,(_id,_h,rows)=>out=rows[0],()=>({}));assert.deepEqual(out,expected);});
