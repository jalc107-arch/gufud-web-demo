// Isolated immutable daily snapshots. No migration of production tables.
export function snapshotStatements(db,part){
 const rows=[...part.people].sort((a,b)=>a.id.localeCompare(b.id));
 const payload=JSON.stringify(rows);
 return db.prepare("INSERT INTO pilot_import_snapshots(day,payload) VALUES (?,?) ON CONFLICT(day) DO NOTHING").bind(part.day,payload);
}
export async function saveSnapshot(db,part){
 const stmt=snapshotStatements(db,part);
 const payload=JSON.stringify([...part.people].sort((a,b)=>a.id.localeCompare(b.id)));
 const [write,read]=await db.batch([stmt,db.prepare("SELECT payload FROM pilot_import_snapshots WHERE day=?").bind(part.day)]);
 if(read.results?.[0]?.payload!==payload)return 'conflict';
 return write.meta?.changes===1?'created':'unchanged';
}
