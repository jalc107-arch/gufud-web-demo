import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validatePilotRows} from '../app-web/gufud-pilot-import.mjs';
import {createPilotHistory} from '../app-web/gufud-pilot-history.mjs';
const html=readFileSync(new URL('../app-web/gufud-integral-piloto.html',import.meta.url),'utf8');
const slice=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const script=slice('const confirmedParts=new Map();','\nfunction render(){');
const handlers=slice("el('save-part').onclick","el('history-load').onclick");
const boot=new Function('units','table','el','fetch','validatePilotRows','unit','applied',script+handlers+';return {renderJ1,confirmPart};');
const a='2026-12-20', b='2026-12-21';
const p=(id,status,rank='PT')=>({id,status,rank,name:'Funcionario de prueba '+id.slice(1)});
function fixture({draft,saveStatus=409,storedStatus=200,storedDay=a,storedPeople=[p('P001','Servicio')],storedUnit='gufud'}={}){
 const ids=['gufud','esval'];
 const units=new Map(ids.map(id=>[id,{localHistory:createPilotHistory(),people:[p('P099','Formación')]}]));
 const elements=Object.fromEntries(['j1-summary','j1-coverage','j1-warning','save-part','save-status','save-token','stored-load','stored-status','stored-day','stored-token','stored-rows'].map(id=>[id,{value:'',dataset:{},replaceChildren(){if(id==='j1-summary')totals=undefined;}}]));
 Object.assign(elements,{'j1-day':{value:''},unit:{options:[{value:'gufud',textContent:'GUFUD'},{value:'esval',textContent:'Estación Valledupar'}]}});
 let totals;
 const reply=(status,body)=>({status,ok:status>=200&&status<300,json:async()=>body});
 const fetch=async(url,options)=>{
  assert.match(url,/unit=gufud&day=2026-12-20$/);
  if(options.method==='POST')return reply(saveStatus,{mode:'synthetic-pilot',unit:'gufud',day:a,result:saveStatus===201?'created':'unchanged'});
  return reply(storedStatus,{mode:'synthetic-pilot',unit:storedUnit,day:storedDay,people:storedPeople});
 };
 if(draft)units.get('gufud').localHistory.save(a,draft);
 const control=boot(units,(id,_headers,rows)=>{if(id==='j1-summary')totals=rows[0];},id=>elements[id],fetch,validatePilotRows,'gufud',draft&&validatePilotRows(a,draft));
 const save=(id,day,...rows)=>control.confirmPart(id,validatePilotRows(day,rows));
 const view=day=>{
  elements['j1-day'].value=day;
  control.renderJ1();
  return {totals,coverage:elements['j1-coverage'].textContent,warning:elements['j1-warning'].textContent};
 };
 const post=async()=>{elements['save-token'].value='test-write';await elements['save-part'].onclick();assert.equal(elements['save-token'].value,'');return elements['save-status'].textContent;};
 const read=async()=>{elements['stored-day'].value=a;elements['stored-token'].value='test-read';await elements['stored-load'].onclick();assert.equal(elements['stored-token'].value,'');return elements['stored-status'].textContent;};
 return {save,view,post,read};
}
test('different dates never create a false conflict and list missing units',()=>{
 const {save,view}=fixture();
 save('gufud',a,p('P001','Formación'));
 save('esval',b,p('P001','Servicio'));
 const first=view(a);
 assert.deepEqual(first.totals,[1,1,0,0,0]);
 assert.match(first.coverage,/Confirmadas \(1\/2\): GUFUD.*Sin parte confirmado ni borrador: Estación Valledupar/);
 assert.match(first.warning,/^Consolidado parcial/);
 assert.deepEqual(view(b).totals,[1,0,1,0,0]);
});
test('an older part remains selectable after importing a newer part in the same unit',()=>{
 const {save,view}=fixture();
 save('gufud',a,p('P001','Formación'));
 save('gufud',b,p('P001','Servicio'));
 assert.deepEqual(view(a).totals,[1,1,0,0,0]);
 assert.deepEqual(view(b).totals,[1,0,1,0,0]);
});
test('same-day duplicates are counted once; service does not count as FD',()=>{
 const {save,view}=fixture();
 save('gufud',a,p('P001','Formación'));
 save('esval',a,p('P001','Formación'),p('P002','Servicio'),p('P003','Franquicia'));
 assert.deepEqual(view(a).totals,[3,1,1,1,0]);
 assert.match(view(a).coverage,/Sin parte confirmado ni borrador: ninguna/);
});
test('same-day status and rank conflicts are detected but counted once in FE',()=>{
 const {save,view}=fixture();
 save('gufud',a,p('P001','Formación'),p('P002','Servicio'));
 save('esval',a,p('P001','Servicio'),p('P002','Servicio','SI'));
 assert.deepEqual(view(a).totals,[2,0,0,0,2]);
 assert.match(view(a).warning,/registros incompatibles/);
});
test('no date or no part is never shown as zero force; undated demo rows are ignored',()=>{
 const {view}=fixture();
 assert.equal(view('').totals,undefined);
 assert.match(view('').warning,/Seleccione una fecha/);
 assert.equal(view(a).totals,undefined);
 assert.match(view(a).coverage,/Confirmadas \(0\/2\)/);
 assert.match(view(a).warning,/no significa que la fuerza sea cero/);
});

test('409 never counts the draft; lookup counts the stored part and flags the difference',async()=>{
 const f=fixture({draft:[p('P001','Formación')]});
 assert.match(await f.post(),/no se sobrescribió/);
 assert.equal(f.view(a).totals,undefined);
 assert.match(f.view(a).coverage,/Solo borrador \(no incluido\): GUFUD/);
 assert.match(await f.read(),/FD 0 \| Servicio 1/);
 assert.deepEqual(f.view(a).totals,[1,0,1,0,0]);
 assert.match(f.view(a).coverage,/distinto del borrador, en: GUFUD/);
});
test('fresh lookup supplies a confirmed part without an Excel import',async()=>{
 const f=fixture();
 assert.equal(f.view(a).totals,undefined);
 await f.read();
 assert.deepEqual(f.view(a).totals,[1,0,1,0,0]);
 assert.equal(f.view(b).totals,undefined);
});
test('only a valid save or matching validated lookup confirms a part',async()=>{
 const f=fixture({draft:[p('P001','Formación')],saveStatus:201,storedUnit:'esval'});
 assert.match(await f.post(),/Guardado confirmado/);
 assert.deepEqual(f.view(a).totals,[1,1,0,0,0]);
 assert.match(await f.read(),/Respuesta inválida/);
 assert.deepEqual(f.view(a).totals,[1,1,0,0,0]);
 const unavailable=fixture({storedStatus:503});
 assert.match(await unavailable.read(),/503/);
 assert.equal(unavailable.view(a).totals,undefined);
});
