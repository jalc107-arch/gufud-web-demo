import {validatePilotRows} from './gufud-pilot-import.mjs';
// Session-only history. Explicit replacement; never merge partial daily parts.
export function createPilotHistory(){
 const days=new Map();
 return {
 save(day,rows,{replace=false}={}){
 const part=validatePilotRows(day,rows);
 const previous=days.get(day);
 if(previous){
 const canonical=p=>JSON.stringify([...p.people].sort((a,b)=>a.id.localeCompare(b.id)));
 if(canonical(previous)===canonical(part))return 'unchanged';
 if(!replace)throw Error('Ya existe un parte diferente para esta fecha');
 }
 days.set(day,part);return previous?'replaced':'created';
 },
 get(day){
 const part=days.get(day);
 return part?{day:part.day,people:part.people.map(p=>({...p})),totals:{...part.totals}}:null;
 },
 list(){return [...days.values()].sort((a,b)=>b.day.localeCompare(a.day)).map(p=>({day:p.day,...p.totals}));}
 };
}
