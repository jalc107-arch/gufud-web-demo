import test from 'node:test';import assert from 'node:assert/strict';import {validatePilotRows as validate} from '../app-web/gufud-pilot-import.mjs';
const row=(id,status)=>({id,rank:'PT',name:'Funcionario de prueba '+id.slice(1),status});
test('FE FD and service separate',()=>assert.deepEqual(validate('2026-12-09',[row('P001','Formación'),row('P002','Servicio'),row('P003','Permiso')]).totals,{fe:3,fd:1,service:1,novelties:1}));
test('reject duplicate IDs',()=>assert.throws(()=>validate('2026-12-09',[row('P001','Formación'),row('P001','Servicio')])));
test('reject ambiguous legacy state',()=>assert.throws(()=>validate('2026-12-09',[row('P001','Disponible')])));
test('reject non-synthetic name',()=>assert.throws(()=>validate('2026-12-09',[{...row('P001','Servicio'),name:'Otro'}])));
test('reject invalid date',()=>assert.throws(()=>validate('2026-02-30',[row('P001','Servicio')])));
