import {validatePilotRows} from '../../app-web/gufud-pilot-import.mjs';
import {saveSnapshot} from '../pilot-snapshot.mjs';
export async function onRequestPost({request,env}){
 const reply=(data,status)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(env.GUFUD_PILOT_ENABLED!=='true'||env.GUFUD_PILOT_WRITE_ENABLED!=='true'||!env.GUFUD_PILOT_DB||!env.GUFUD_PILOT_WRITE_TOKEN)return reply({error:'Escritura piloto deshabilitada'},503);
 const enc=new TextEncoder();
 const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(request.headers.get('Authorization')||'')),crypto.subtle.digest('SHA-256',enc.encode('Bearer '+env.GUFUD_PILOT_WRITE_TOKEN))]);
 let diff=0;for(let i=0;i<32;i++)diff|=new Uint8Array(a)[i]^new Uint8Array(b)[i];
 if(diff)return reply({error:'No autorizado'},401);
 if(request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json')return reply({error:'Formato inválido'},415);
 let part;
 try{
 const reader=request.body?.getReader();if(!reader)throw Error();
 const decoder=new TextDecoder();let size=0,raw='';
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>32768){await reader.cancel();return reply({error:'Parte demasiado grande'},413);}raw+=decoder.decode(value,{stream:true});}
 raw+=decoder.decode();const data=JSON.parse(raw);part=validatePilotRows(data.day,data.people);
 }catch{return reply({error:'Parte ficticio inválido'},400);}
 try{const result=await saveSnapshot(env.GUFUD_PILOT_DB,part);return reply({mode:'synthetic-pilot',result,day:part.day},result==='conflict'?409:result==='created'?201:200);}
 catch{return reply({error:'Base de pruebas no disponible'},503);}
}

export async function onRequestGet({request,env}){
 const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 if(env.GUFUD_PILOT_ENABLED!=='true'||!env.GUFUD_PILOT_DB||!env.GUFUD_PILOT_TOKEN)return reply({error:'Piloto deshabilitado'},503);
 const enc=new TextEncoder();const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(request.headers.get('Authorization')||'')),crypto.subtle.digest('SHA-256',enc.encode('Bearer '+env.GUFUD_PILOT_TOKEN))]);let diff=0;for(let i=0;i<32;i++)diff|=new Uint8Array(a)[i]^new Uint8Array(b)[i];if(diff)return reply({error:'No autorizado'},401);
 const day=new URL(request.url).searchParams.get('day');
 if(!day||!/^20\d{2}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)return reply({error:'Fecha inválida'},400);
 try{const row=await env.GUFUD_PILOT_DB.prepare('SELECT payload FROM pilot_import_snapshots WHERE day=?').bind(day).first();if(!row)return reply({error:'Parte no encontrado'},404);return reply({mode:'synthetic-pilot',...validatePilotRows(day,JSON.parse(row.payload))});}catch{return reply({error:'Base de pruebas no disponible'},503);}
}
