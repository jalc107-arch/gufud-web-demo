import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {saveSnapshot} from '../functions/pilot-snapshot.mjs';
test('immutable snapshots using SQLite',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 sql.exec(readFileSync('development/gufud-pilot-schema.sql','utf8'));
 const db={prepare(query){return {bind(...args){return {query,args}}}},async batch(stmts){sql.exec('BEGIN');try{const results=stmts.map(({query,args})=>query.startsWith('SELECT')?{results:sql.prepare(query).all(...args)}:{meta:{changes:Number(sql.prepare(query).run(...args).changes)}});sql.exec('COMMIT');return results;}catch(e){sql.exec('ROLLBACK');throw e;}}};
 const row=(id,status)=>({id,rank:'PT',name:'Funcionario de prueba '+id.slice(1),status});
 const part={day:'2026-12-09',people:[row('P001','Formación'),row('P002','Servicio')]};
 assert.equal(await saveSnapshot(db,part),'created');
 assert.equal(await saveSnapshot(db,{...part,people:[...part.people].reverse()}),'unchanged');
 assert.equal(await saveSnapshot(db,{...part,people:[row('P001','Servicio')]}),'conflict');
 assert.equal(await saveSnapshot(db,{...part,day:'2026-12-08'}),'created');
 assert.equal(sql.prepare('SELECT count(*) AS n FROM pilot_import_snapshots').get().n,2);
 assert.deepEqual(JSON.parse(sql.prepare('SELECT payload FROM pilot_import_snapshots WHERE day=?').get(part.day).payload),part.people);
 }finally{sql.close();}
});
