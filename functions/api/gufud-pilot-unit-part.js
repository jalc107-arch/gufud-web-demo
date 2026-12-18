// Isolated unit-scoped API. Credentials are provisioned externally, never in source.
import {validatePilotRows} from '../../app-web/gufud-pilot-import.mjs';
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function authorize(request,env,unit,write){
 if(env.GUFUD_PILOT_ENABLED!=='true'||!env.GUFUD_PILOT_DB)return 503;
 if(write&&env.GUFUD_PILOT_WRITE_ENABLED!=='true')return 503;
 let keys;try{keys=JSON.parse(env.GUFUD_PILOT_UNIT_KEYS||'{}')}catch{return 503}
 // Fail closed on malformed configuration or reused credentials (including across roles).
 if(!keys||typeof keys!=='object'||Array.isArray(keys))return 503;
 const seen=new Set();
 for(const [id,entry] of Object.entries(keys)){
  if(!/^(gufud|esval|demo-[a-z0-9-]{1,26})$/.test(id)||!entry||typeof entry!=='object'||Array.isArray(entry))return 503;
  if(!Object.hasOwn(entry,'read'))return 503;
  for(const [role,key] of Object.entries(entry)){
   if(!['read','write'].includes(role)||typeof key!=='string'||key.length<32||seen.has(key))return 503;
   seen.add(key);
  }
 }
 const entry=Object.hasOwn(keys,unit)?keys[unit]:null;
 const token=entry?.[write?'write':'read'];
 if(typeof token!=='string'||token.length<32)return 401;
 const enc=new TextEncoder();const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(request.headers.get('Authorization')||'')),crypto.subtle.digest('SHA-256',enc.encode('Bearer '+token))]);let diff=0;for(let i=0;i<32;i++)diff|=new Uint8Array(a)[i]^new Uint8Array(b)[i];return diff?401:200;
}
export async function onRequest({request,env}){
 const write=request.method==='POST';if(!write&&request.method!=='GET')return reply({error:'Método inválido'},405);
 const {searchParams}=new URL(request.url),unit=searchParams.get('unit'),day=searchParams.get('day');
 if(!unit||! /^(gufud|esval|demo-[a-z0-9-]{1,26})$/.test(unit)||!day||!/^20\d{2}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)return reply({error:'Unidad o fecha inválida'},400);
 const auth=await authorize(request,env,unit,write);if(auth!==200)return reply({error:'Acceso no disponible'},auth);
 const db=env.GUFUD_PILOT_DB;
 try{
 const active=await db.prepare('SELECT unit_id FROM pilot_units WHERE unit_id=? AND active=1').bind(unit).first();if(!active)return reply({error:'Unidad no disponible'},404);
 if(!write){const row=await db.prepare('SELECT payload FROM pilot_unit_parts WHERE unit_id=? AND day=?').bind(unit,day).first();if(!row)return reply({error:'Parte no encontrado'},404);return reply({mode:'synthetic-pilot',unit,...validatePilotRows(day,JSON.parse(row.payload))});}
 if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return reply({error:'Formato inválido'},415);
 let part;try{const reader=request.body.getReader(),decoder=new TextDecoder();let raw='',size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>32768){await reader.cancel();return reply({error:'Parte demasiado grande'},413)}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();const input=JSON.parse(raw);if(input.day!==day)throw Error('Fecha incompatible');part=validatePilotRows(day,input.people);}catch{return reply({error:'Parte ficticio inválido'},400)}
 const payload=JSON.stringify([...part.people].sort((a,b)=>a.id.localeCompare(b.id)));
 const [w,r]=await db.batch([db.prepare('INSERT INTO pilot_unit_parts(unit_id,day,payload) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM pilot_units WHERE unit_id=? AND active=1) ON CONFLICT(unit_id,day) DO NOTHING').bind(unit,day,payload,unit),db.prepare('SELECT payload FROM pilot_unit_parts WHERE unit_id=? AND day=?').bind(unit,day)]);
 if(r.results?.[0]?.payload!==payload)return reply({error:'Conflicto de parte'},409);
 return reply({mode:'synthetic-pilot',unit,day,result:w.meta?.changes===1?'created':'unchanged'},w.meta?.changes===1?201:200);
 }catch{return reply({error:'Base piloto no disponible'},503)}
}
