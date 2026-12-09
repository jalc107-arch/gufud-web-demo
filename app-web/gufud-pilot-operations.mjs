// Pure synthetic logistics and event simulation; no network.
export function summarizeAssets(assets){
 const types=['Motocicleta','Automóvil','Camioneta','Camión','Radio','PDA','Otro'];
 const states=['Disponible','Asignado','Mantenimiento','Fuera de servicio'];
 const seen=new Set();
 for(const a of assets){if(!Array.isArray(a)||!/^([VM])\d{3}$/.test(a[0])||seen.has(a[0])||!types.includes(a[1])||!states.includes(a[2]))throw Error('Medio inválido o duplicado');seen.add(a[0]);}
 return types.map(type=>({type,total:assets.filter(a=>a[1]===type).length,...Object.fromEntries(states.map(s=>[s,assets.filter(a=>a[1]===type&&a[2]===s).length]))}));
}
export function nextServiceState(state,event){
 if(state==='Programado'&&event==='5-41')return 'En ejecución';
 if(state==='En ejecución'&&event==='Novedad ficticia')return state;
 if(state==='En ejecución'&&event==='5-42')return 'Finalizado';
 throw Error('Evento rechazado: estado incompatible o duplicado.');
}
