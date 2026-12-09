// Isolated read-only pilot API. Never bind the production database.
export async function onRequestGet({request,env}) {
 const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
 if(env.GUFUD_PILOT_ENABLED!=="true" || !env.GUFUD_PILOT_DB || !env.GUFUD_PILOT_TOKEN) return reply({error:"Piloto deshabilitado"},503);
 const supplied=request.headers.get("Authorization")||"";
 const enc=new TextEncoder();
 const [a,b]=await Promise.all([crypto.subtle.digest("SHA-256",enc.encode(supplied)),crypto.subtle.digest("SHA-256",enc.encode("Bearer "+env.GUFUD_PILOT_TOKEN))]);
 let diff=0;for(let i=0;i<32;i++)diff|=new Uint8Array(a)[i]^new Uint8Array(b)[i];
 if(diff)return reply({error:"No autorizado"},401);
 const day=new URL(request.url).searchParams.get("day");
 if(!day||!/^20\d{2}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)return reply({error:"Fecha inválida"},400);
 try{
 const db=env.GUFUD_PILOT_DB;
 const [totals,people,assets,services,events,history]=await db.batch([
 db.prepare("SELECT * FROM pilot_daily_totals WHERE day=?").bind(day),
 db.prepare("SELECT p.id,p.rank,p.display_name,d.status FROM pilot_daily d JOIN pilot_people p ON p.id=d.person_id WHERE d.day=? ORDER BY p.id").bind(day),
 db.prepare("SELECT id,kind,label,state FROM pilot_assets ORDER BY id"),
 db.prepare("SELECT s.*,a.person_id FROM pilot_services s LEFT JOIN pilot_assignments a ON a.service_id=s.id WHERE s.day=? ORDER BY s.starts_at").bind(day),
 db.prepare("SELECT e.service_id,e.person_id,e.kind,e.occurred_at FROM pilot_events e JOIN pilot_services s ON s.id=e.service_id WHERE s.day=? ORDER BY e.occurred_at").bind(day),
 db.prepare("SELECT day,fe,fd,service,novelties FROM pilot_daily_totals WHERE day<=? ORDER BY day DESC LIMIT 30").bind(day)
 ]);
 return reply({mode:"synthetic-pilot",day,totals:totals.results[0]||{fe:0,fd:0,service:0,novelties:0},people:people.results,assets:assets.results,services:services.results,events:events.results,history:history.results});
 }catch{return reply({error:"Base de pruebas no disponible"},503)}
}
