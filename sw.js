/* Coffee Lingo (formerly Croissant) service worker: offline app shell + daily reminder notifications */
const V="croissant-v3.15.1";
const SHELL=["./","index.html","i18n.js","topics.js","content.js","content-it.js","content-pt.js","content-de.js","content-fi.js","content-da.js","content-eu.js","config.js","manifest.webmanifest","icons/icon.svg","icons/icon-192.png","icons/apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("croissant-v")&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  // voice clips: online, the browser loads them directly (media range requests).
  // Offline, today's clips come from the "croissant-audio" cache the app fills, answering range requests too.
  if(u.origin===location.origin&&/\/audio\/.+\.mp3$/.test(u.pathname)){
    if(self.navigator.onLine!==false)return;
    e.respondWith(caches.open("croissant-audio").then(c=>c.match(u.href)).then(m=>m?ranged(r,m):Response.error()));return}
  if(u.origin===location.origin){
    // network first for app files so updates arrive quickly; cache fallback offline
    e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res}).catch(()=>caches.match(r).then(m=>m||caches.match("index.html"))));
  }else if(/wikimedia\.org$|fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.open(V+"-x").then(c=>c.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok||res.type==="opaque")c.put(r,res.clone());return res}))));
  }
});
async function ranged(req,res){const rg=req.headers.get("range");if(!rg)return res;const buf=await res.arrayBuffer(),n=buf.byteLength;const m=/bytes=(\d*)-(\d*)/.exec(rg)||[];
  let a=m[1]?+m[1]:0,b=m[2]?+m[2]:n-1;if(!m[1]&&m[2]){a=Math.max(0,n-+m[2]);b=n-1}b=Math.min(b,n-1);
  return new Response(buf.slice(a,b+1),{status:206,headers:{"content-type":"audio/mpeg","content-range":`bytes ${a}-${b}/${n}`,"content-length":String(b-a+1),"accept-ranges":"bytes"}})}
const pad=n=>String(n).padStart(2,"0");
const dkey=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
self.addEventListener("push",e=>{
  e.waitUntil((async()=>{
    let title="Coffee Lingo ☕",body="5 min · 📖";
    try{let data=null;try{data=e.data&&e.data.json()}catch(x){}
      const c=await caches.open("croissant-notif");const m=await c.match("./notif.json");
      if(m){const j=await m.json();const t=j.days&&j.days[dkey(new Date())];if(t){title=t.title;body=t.body}
        if(j.streakTpl&&j.done){const set=new Set(j.done),d=new Date();d.setDate(d.getDate()-1);let n=0;while(set.has(dkey(d))){n++;d.setDate(d.getDate()-1)}
          body+="\n"+(n>0?j.streakTpl.replace("{n}",n):j.freshTpl||"")}
        if(j.done&&j.done.includes(dkey(new Date()))){title=j.doneTitle||"Bravo ✓";body=j.doneBody||"🎉"}}
      else if(data&&data.title){title=data.title;body=data.body||body}
    }catch(x){}
    await self.registration.showNotification(title,{body,icon:"icons/icon-192.png",badge:"icons/icon-192.png",tag:"croissant-daily",data:{url:"./"}});
  })());
});
self.addEventListener("notificationclick",e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{for(const c of cs){if("focus"in c)return c.focus()}return self.clients.openWindow("./")}))});
