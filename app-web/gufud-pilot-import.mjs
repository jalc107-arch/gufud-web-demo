// Pure synthetic pilot import validation; no storage or network.
export function validatePilotRows(day,rows){
 if(!/^20\d{2}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)throw Error('Fecha inválida');
 if(!Array.isArray(rows)||rows.length<1||rows.length>60)throw Error('Cantidad inválida');
 const ranks=['CR','TC','MY','CT','TE','ST','CM','SC','IJ','IT','SI','PT','PP','AXP'];
 const states=['Formación','Servicio','Franquicia','Vacaciones','Permiso','Incapacidad','Comisión','Otra novedad'];
 const seen=new Set();
 const people=rows.map(p=>{
 if(!p||!/^P\d{3}$/.test(p.id)||seen.has(p.id)||p.name!=='Funcionario de prueba '+p.id.slice(1)||!ranks.includes(p.rank)||!states.includes(p.status))throw Error('Registro ficticio inválido o duplicado; Disponible requiere clasificación explícita');
 seen.add(p.id);return {id:p.id,rank:p.rank,name:p.name,status:p.status};
 });
 const fd=people.filter(p=>p.status==='Formación').length,service=people.filter(p=>p.status==='Servicio').length;
 return {day,people,totals:{fe:people.length,fd,service,novelties:people.length-fd-service}};
}
