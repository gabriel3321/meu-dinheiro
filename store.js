export const id = () => crypto.randomUUID();
export function validEntry(v) {
  if (!v || !['income','expense','goal'].includes(v.kind) || typeof v.name !== 'string' ||
      !v.name.trim() || v.name.length > 100 || !Number.isSafeInteger(v.cents) || v.cents < 1 || v.cents > 99999999999) return false;
  if (v.kind === 'goal') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) return false;
  const t = new Date(v.date + 'T12:00:00Z');
  return Number.isFinite(+t) && t.toISOString().slice(0,10) === v.date;
}
export const validKey = k => typeof k === 'string' && /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(k);
export function validChange(c) {
  return c && (c.key === 'goal' || validKey(c.key)) && (c.deleted === true ||
    validEntry(c.value) && (c.key === 'goal') === (c.value.kind === 'goal'));
}
let db;
export async function init() {
  db = await new Promise((ok,fail) => {
    const r = indexedDB.open('meu-dinheiro:'+new URL('.',location.href).pathname,1);
    r.onupgradeneeded = () => {
      for (const key of ['items','queue','meta']) r.result.createObjectStore(key);
    };
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
}
function tx(names, mode, action) {
  return new Promise((ok,fail) => {
    const t = db.transaction(names,mode);
    let result; action(t,v=>{result=v});
    t.oncomplete=()=>ok(result); t.onabort=()=>fail(t.error || Error('Gravação interrompida.'));
  });
}
export const read = (s,k) => tx([s],'readonly',(t,set)=>{
  const r=k===undefined?t.objectStore(s).getAll():t.objectStore(s).get(k);r.onsuccess=()=>set(r.result);
});
export const removeQueued = key => tx(['queue'],'readwrite',t=>t.objectStore('queue').delete(key));
export async function save(changes, {migration=false}={}) {
  if (!changes.every(validChange)) throw Error('Confira o valor, a descrição e a data.');
  await tx(['items','meta','queue'],'readwrite',t=>{
    const meta=t.objectStore('meta'), migrated=meta.get('legacy-v1');
    migrated.onsuccess=()=>{
      if(migration && migrated.result)return;
      if(migration)meta.put(true,'legacy-v1');
      const clock=meta.get('clock');
      clock.onsuccess=()=>{
      let time=Math.max(Date.now(),(clock.result||0)+1);
      for(const c of changes){
        const e={...c, stamp:String(time++).padStart(16,'0')+'_'+id()};
        t.objectStore('items').put(e,c.key); t.objectStore('queue').put(e,e.stamp);
      }
      meta.put(time-1,'clock');
      };
    };
  });
}
export async function legacyChanges(data){
  if(!Array.isArray(data?.transactions))throw Error('Backup antigo inválido.');
  const changes=await Promise.all(data.transactions.map(async tx=>{
    if(!tx || typeof tx.id!=='string'||!tx.id)throw Error('Registro antigo sem identificador.');
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('meu-dinheiro/v1/'+tx.id));
    const hex=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    const key=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20,32)].join('-');
    return {key,value:{kind:tx.type,name:tx.description,date:tx.date,cents:Math.round(tx.amount*100)}};
  }));
  if(data.goal)changes.push({key:'goal',value:{kind:'goal',name:data.goal.title,cents:Math.round(data.goal.targetAmount*100)}});
  if(!changes.every(validChange))throw Error('Há um registro antigo com dados inválidos.');
  return changes;
}
export const stampOK = s => typeof s==='string' && /^\d{16}_[a-f\d-]{36}$/i.test(s);
export function receive(events) {
  return tx(['items','meta'],'readwrite',t=>{
    const items=t.objectStore('items'), latest=new Map();
    for(const e of events) if (validChange(e) && stampOK(e.stamp) && (!latest.has(e.key)||latest.get(e.key).stamp<e.stamp)) latest.set(e.key,e);
    if(!latest.size)return;
    const meta=t.objectStore('meta'), clock=meta.get('clock');
    clock.onsuccess=()=>{
      let time=clock.result||0;
      for(const e of latest.values()){
        time=Math.max(time,Number(e.stamp.slice(0,16)));
        const r=items.get(e.key); r.onsuccess=()=>{if(!r.result||r.result.stamp<e.stamp)items.put(e,e.key)};
      }
      meta.put(time,'clock');
    };
  });
}

