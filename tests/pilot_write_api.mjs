import test from 'node:test';import assert from 'node:assert/strict';
import {onRequestPost} from '../functions/api/gufud-pilot-import.js';
const part={day:'2026-12-09',people:[{id:'P001',rank:'PT',name:'Funcionario de prueba 001',status:'Formación'}]};
function fixture(){let calls=0;const rows=new Map();const db={prepare(q){return {bind(...args){return {q,args}}}},async batch([w,r]){calls++;const [day,payload]=w.args;const fresh=!rows.has(day);if(fresh)rows.set(day,payload);return [{meta:{changes:Number(fresh)}},{results:[{payload:rows.get(r.args[0])}]}]}};return {env:{GUFUD_PILOT_ENABLED:'true',GUFUD_PILOT_WRITE_ENABLED:'true',GUFUD_PILOT_WRITE_TOKEN:'fixture-write',GUFUD_PILOT_DB:db},calls:()=>calls};}
const req=(body=part,token='fixture-write',type='application/json')=>new Request('https://example.invalid/api/gufud-pilot-import',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':type},body:JSON.stringify(body)});
test('disabled and wrong token never write',async()=>{const f=fixture();assert.equal((await onRequestPost({request:req(),env:{...f.env,GUFUD_PILOT_WRITE_ENABLED:'false'}})).status,503);assert.equal((await onRequestPost({request:req(part,'fixture-read'),env:f.env})).status,401);assert.equal(f.calls(),0)});
test('invalid input and oversized body never write',async()=>{const f=fixture();for(const [request,status] of [[req(part,'fixture-write','text/plain'),415],[req({...part,day:'2026-02-30'}),400],[req({...part,people:[{...part.people[0],name:'invalid'}]}),400],[req({padding:'x'.repeat(33000)}),413]])assert.equal((await onRequestPost({request,env:f.env})).status,status);assert.equal(f.calls(),0)});
test('create, repeat and conflict',async()=>{const f=fixture();for(const [body,status,result] of [[part,201,'created'],[part,200,'unchanged'],[{...part,people:[{...part.people[0],status:'Servicio'}]},409,'conflict']]){const r=await onRequestPost({request:req(body),env:f.env});assert.equal(r.status,status);assert.equal((await r.json()).result,result);assert.equal(r.headers.get('Cache-Control'),'no-store')}});

import {onRequest as unitRequest} from '../functions/api/gufud-pilot-unit-part.js';
test('unit API denies cross-unit and read-only credentials before database access',async()=>{
 const read='r'.repeat(32),write='w'.repeat(32),other='s'.repeat(32);
 let calls=0;
 const env={GUFUD_PILOT_ENABLED:'true',GUFUD_PILOT_WRITE_ENABLED:'true',GUFUD_PILOT_UNIT_KEYS:JSON.stringify({gufud:{read,write},esval:{read:other}}),GUFUD_PILOT_DB:{prepare(){calls++;throw Error('Unexpected DB access')}}};
 const request=(unit,token,method='GET',day='2026-12-09')=>new Request('https://example.invalid/api/gufud-pilot-unit-part?unit='+unit+'&day='+day,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},...(method==='POST'?{body:JSON.stringify(part)}:{})});
 for(const [req,status] of [[request('esval',read),401],[request('gufud',read,'POST'),401],[request('gufud',write),401],[request('esval',other,'POST'),401],[request('gufud',read,'GET','2026-02-30'),400]])assert.equal((await unitRequest({request:req,env})).status,status);
 assert.equal(calls,0);
});

test('unit API stores independent daily parts, reads them and rejects overwrites',async()=>{
 const rows=new Map(),active=new Set(['gufud','esval']);
 const db={prepare(q){return {bind(...args){return {q,args,async first(){if(q.includes('FROM pilot_units'))return active.has(args[0])?{unit_id:args[0]}:null;const payload=rows.get(args.join('|'));return payload===undefined?null:{payload};}}}}},async batch([w,r]){const [unit,day,payload]=w.args,key=unit+'|'+day;const fresh=!rows.has(key)&&active.has(unit);if(fresh)rows.set(key,payload);return [{meta:{changes:Number(fresh)}},{results:rows.has(r.args.join('|'))?[{payload:rows.get(r.args.join('|'))}]:[]}]}};
 const keys={gufud:{read:'a'.repeat(32),write:'b'.repeat(32)},esval:{read:'c'.repeat(32),write:'d'.repeat(32)}};
 const env={GUFUD_PILOT_ENABLED:'true',GUFUD_PILOT_WRITE_ENABLED:'true',GUFUD_PILOT_UNIT_KEYS:JSON.stringify(keys),GUFUD_PILOT_DB:db};
 const call=(unit,body,day=part.day)=>unitRequest({env,request:new Request('https://example.invalid/api/gufud-pilot-unit-part?unit='+unit+'&day='+day,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+keys[unit][body?'write':'read'],'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})})});
 const other={...part,people:[{...part.people[0],status:'Servicio'}]};
 assert.equal((await call('gufud')).status,404);
 assert.equal((await call('gufud',part)).status,201);
 assert.equal((await call('gufud',part)).status,200);
 assert.equal((await call('gufud',other)).status,409);
 assert.equal((await call('esval',other)).status,201);
 assert.equal((await (await call('gufud')).json()).totals.fd,1);
 assert.equal((await (await call('esval')).json()).totals.fd,0);
 assert.equal((await (await call('esval')).json()).totals.service,1);
 assert.equal((await call('gufud',null,'2026-12-10')).status,404);
 active.delete('esval');assert.equal((await call('esval')).status,404);
 assert.equal(rows.size,2);
});

test('unit API fails closed on malformed or reused credential configuration',async()=>{
 const read='r'.repeat(32),write='w'.repeat(32);
 let calls=0;
 const env={GUFUD_PILOT_ENABLED:'true',GUFUD_PILOT_WRITE_ENABLED:'true',GUFUD_PILOT_DB:{prepare(){calls++;throw Error('Unexpected DB access')}}};
 const configs=['null','[]','{',JSON.stringify({gufud:null}),JSON.stringify({gufud:{write}}),JSON.stringify({gufud:{read,write:read}}),JSON.stringify({gufud:{read,write},esval:{read:write}}),JSON.stringify({gufud:{read:'short'}}),JSON.stringify({gufud:{read,admin:write}}),JSON.stringify({gufud:{read},invalid:{read:write}})];
 for(const config of configs){
  for(const method of ['GET','POST']){
   const request=new Request('https://example.invalid/api/gufud-pilot-unit-part?unit=gufud&day=2026-12-09',{method,headers:{Authorization:'Bearer '+read,'Content-Type':'application/json'},...(method==='POST'?{body:JSON.stringify(part)}:{})});
   const response=await unitRequest({request,env:{...env,GUFUD_PILOT_UNIT_KEYS:config}});
   assert.equal(response.status,503,config);
   assert.equal(response.headers.get('Cache-Control'),'no-store');
  }
 }
 assert.equal(calls,0);
});
