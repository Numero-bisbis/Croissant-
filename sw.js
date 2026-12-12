/* Croissant service worker: offline app shell + daily reminder notifications */
const V="croissant-v2.2.0";
const SHELL=["./","index.html","content.js","config.js","manifest.webmanifest","icons/icon.svg","icons/icon-192.png","icons/apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("croissant-v")&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  if(u.origin===location.origin){
    // network first for app files so updates arrive quickly; cache fallback offline
    e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r).then(m=>m||caches.match("index.html"))));
  }else if(/wikimedia\.org$|fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.open(V+"-x").then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==="opaque")c.put(r,res.clone());return res}))));
  }
});
const pad=n=>String(n).padStart(2,"0");
const dkey=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
self.addEventListener("push",e=>{
  e.waitUntil((async()=>{
    let title="Ta lecture du jour est prête ☕",body="5 minutes de français pour bien commencer la journée.";
    try{let data=null;try{data=e.data&&e.data.json()}catch(x){}
      const c=await caches.open("croissant-notif");const m=await c.match("./notif.json");
      if(m){const j=await m.json();const t=j.days&&j.days[dkey(new Date())];if(t){title=t.title;body=t.body}
        if(j.done&&j.done.includes(dkey(new Date()))){title="Bravo, lecture faite ✓";body="Envie de réviser tes mots ? Un jeu de 2 minutes t'attend."}}
      else if(data&&data.title){title=data.title;body=data.body||body}
    }catch(x){}
    await self.registration.showNotification(title,{body,icon:"icons/icon-192.png",badge:"icons/icon-192.png",tag:"croissant-daily",data:{url:"./"}});
  })());
});
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{for(const c of cs){if("focus"in c)return c.focus()}return self.clients.openWindow("./")}))});
