// 导入过的谱包存在浏览器的 IndexedDB 里，下次打开还在。只存在这台设备上，不上传。
import {slot} from './edition.mjs';
const open=()=>new Promise((ok,no)=>{const r=indexedDB.open(slot('library'),1);r.onupgradeneeded=()=>r.result.createObjectStore('packs',{keyPath:'name'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
async function run(mode,f){const db=await open();try{return await new Promise((ok,no)=>{const t=db.transaction('packs',mode),q=f(t.objectStore('packs'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error);});}finally{db.close();}}
export const savePack=(name,data)=>run('readwrite',s=>s.put({name,data,at:Date.now()}));
export const loadPacks=async()=>(await run('readonly',s=>s.getAll())).sort((a,b)=>b.at-a.at);
export const clearPacks=()=>run('readwrite',s=>s.clear());
