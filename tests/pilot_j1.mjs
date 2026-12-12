import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPilotHistory} from '../app-web/gufud-pilot-history.mjs';
const html=readFileSync(new URL('../app-web/gufud-integral-piloto.html',import.meta.url),'utf8');
const script=html.match(/function renderJ1\(\)\{.*?\}\nfunction render\(\)/s)[0].split('\nfunction render()')[0];
const render=new Function('units','table','el',script+';renderJ1();');
const a='2026-12-20', b='2026-12-21';
const p=(id,status,rank='PT')=>({id,status,rank,name:'Funcionario de prueba '+id.slice(1)});
function fixture(){
 const ids=['gufud','esval'];
 const units=new Map(ids.map(id=>[id,{localHistory:createPilotHistory(),people:[p('P099','Formación')]}]));
 const save=(id,day,...rows)=>units.get(id).localHistory.save(day,rows);
 const view=day=>{
  const elements={'j1-day':{value:day},unit:{options:[{value:'gufud',textContent:'GUFUD'},{value:'esval',textContent:'Estación Valledupar'}]},'j1-summary':{replaceChildren(){}},'j1-coverage':{},'j1-warning':{}};
  let totals;
  render(units,(id,_headers,rows)=>{assert.equal(id,'j1-summary');totals=rows[0];},id=>elements[id]);
  return {totals,coverage:elements['j1-coverage'].textContent,warning:elements['j1-warning'].textContent};
 };
 return {save,view};
}
test('different dates never create a false conflict and list missing units',()=>{
 const {save,view}=fixture();
 save('gufud',a,p('P001','Formación'));
 save('esval',b,p('P001','Servicio'));
 const first=view(a);
 assert.deepEqual(first.totals,[1,1,0,0,0]);
 assert.equal(first.coverage,'Con parte (1/2): GUFUD. Sin parte: Estación Valledupar.');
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
 assert.match(view(a).coverage,/Sin parte: ninguna/);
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
 assert.match(view(a).coverage,/Con parte \(0\/2\)/);
 assert.match(view(a).warning,/no significa que la fuerza sea cero/);
});
