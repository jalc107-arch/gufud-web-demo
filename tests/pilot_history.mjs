import test from 'node:test';import assert from 'node:assert/strict';import {createPilotHistory} from '../app-web/gufud-pilot-history.mjs';
const row=(status)=>({id:'P001',rank:'PT',name:'Funcionario de prueba 001',status});
test('same date identical import is idempotent',()=>{const h=createPilotHistory();assert.equal(h.save('2026-12-09',[row('Formación')]),'created');assert.equal(h.save('2026-12-09',[row('Formación')]),'unchanged');assert.equal(h.list().length,1)});
test('changed part requires explicit replacement',()=>{const h=createPilotHistory();h.save('2026-12-09',[row('Formación')]);assert.throws(()=>h.save('2026-12-09',[row('Servicio')]));assert.equal(h.list()[0].fd,1);h.save('2026-12-09',[row('Servicio')],{replace:true});assert.equal(h.list()[0].service,1)});
test('separate days remain distinct',()=>{const h=createPilotHistory();h.save('2026-12-08',[row('Formación')]);h.save('2026-12-09',[row('Servicio')]);assert.deepEqual(h.list().map(x=>x.day),['2026-12-09','2026-12-08'])});
