/* Croissant reminder service (Cloudflare Worker).
   - POST /subscribe   {sub, time:"HH:MM", tz}   saves a Web Push subscription
   - POST /unsubscribe {endpoint}
   - cron every minute: sends an empty push to each subscriber whose local time matches.
     The app's service worker turns it into a notification teasing the day's reading.
   - POST /backup/save {id, data}  /backup/load {id}  progress backup (one KV key per person, "b:<id>"),
     written only when the app's data changed, at most every 15 minutes.
   KV budget (free plan: 100k reads, 1k writes/lists per day): all subscriptions live in ONE key ("all"),
   so each cron run is a single read, and a write happens only when a reminder was actually sent. */
const CORS={"access-control-allow-origin":"*","access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type"};
const json=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{"content-type":"application/json",...CORS}});
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const enc=s=>new TextEncoder().encode(s);
async function sha(s){return b64u(await crypto.subtle.digest("SHA-256",enc(s))).slice(0,32)}
async function vapidAuth(endpoint,env){
  const aud=new URL(endpoint).origin;
  const header=b64u(enc(JSON.stringify({typ:"JWT",alg:"ES256"})));
  const payload=b64u(enc(JSON.stringify({aud,exp:Math.floor(Date.now()/1000)+12*3600,sub:env.VAPID_SUBJECT||"https://numero-bisbis.github.io/Croissant-/"})));
  const key=await crypto.subtle.importKey("jwk",JSON.parse(env.VAPID_PRIVATE_JWK),{name:"ECDSA",namedCurve:"P-256"},false,["sign"]);
  const sig=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},key,enc(header+"."+payload));
  return `vapid t=${header}.${payload}.${b64u(sig)}, k=${env.VAPID_PUBLIC}`;
}
async function sendPush(sub,env){
  const r=await fetch(sub.endpoint,{method:"POST",headers:{TTL:"3600",Urgency:"high","Content-Length":"0",Authorization:await vapidAuth(sub.endpoint,env)}});
  return r.status;
}
function localNow(tz){
  const p=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  return{date:`${p.year}-${p.month}-${p.day}`,mins:(+p.hour)*60+(+p.minute)};
}
const KEY="all";
/* the subscription list; migrates once from the old one-key-per-subscriber layout */
async function loadAll(env){const a=await env.SUBS.get(KEY,"json");if(a)return a;
  const out={};let cur;do{const l=await env.SUBS.list({cursor:cur});for(const k of l.keys){if(k.name===KEY||k.name.startsWith("b:"))continue;const v=await env.SUBS.get(k.name,"json");if(v)out[k.name]=v;await env.SUBS.delete(k.name)}cur=l.list_complete?null:l.cursor}while(cur);
  await env.SUBS.put(KEY,JSON.stringify(out));return out}
export default{
  async fetch(req,env){
    if(req.method==="OPTIONS")return new Response(null,{headers:CORS});
    const url=new URL(req.url);
    if(req.method==="GET"&&url.pathname==="/")return json({ok:true,service:"croissant-push"});
    if(req.method!=="POST")return json({error:"method"},405);
    let body;try{body=await req.json()}catch(e){return json({error:"json"},400)}
    if(url.pathname==="/subscribe"){
      const {sub,time,tz}=body||{};
      if(!sub||typeof sub.endpoint!=="string"||!/^https:\/\//.test(sub.endpoint)||!/^\d\d:\d\d$/.test(time||""))return json({error:"bad request"},400);
      try{new Intl.DateTimeFormat("en",{timeZone:tz})}catch(e){return json({error:"tz"},400)}
      const id=await sha(sub.endpoint);const all=await loadAll(env);const old=all[id];
      all[id]={sub:{endpoint:sub.endpoint},time,tz,last:old&&old.time===time?old.last:null};
      await env.SUBS.put(KEY,JSON.stringify(all));
      return json({ok:true});
    }
    if(url.pathname==="/backup/save"||url.pathname==="/backup/load"){
      const id=body&&body.id;if(typeof id!=="string"||!/^[A-Za-z0-9_-]{20,64}$/.test(id))return json({error:"id"},400);
      if(url.pathname==="/backup/load"){const v=await env.SUBS.get("b:"+id);return v?new Response(v,{headers:{"content-type":"application/json",...CORS}}):json({error:"none"},404)}
      const data=body.data;if(!data||typeof data!=="object")return json({error:"data"},400);
      const s=JSON.stringify({at:Date.now(),data});if(s.length>900000)return json({error:"too big"},413);
      await env.SUBS.put("b:"+id,s);return json({ok:true});
    }
    if(url.pathname==="/unsubscribe"){if(body&&body.endpoint){const all=await loadAll(env),id=await sha(body.endpoint);if(all[id]){delete all[id];await env.SUBS.put(KEY,JSON.stringify(all))}}return json({ok:true})}
    return json({error:"not found"},404);
  },
  async scheduled(ev,env,ctx){
    const all=await loadAll(env);let changed=false;
    for(const [id,s] of Object.entries(all)){
      const now=localNow(s.tz);const [h,m]=s.time.split(":").map(Number);const target=h*60+m;
      // send at the chosen minute (or up to 10 minutes late if a cron run was skipped), once per day
      if(s.last===now.date||now.mins<target||now.mins>target+10)continue;
      try{const st=await sendPush(s.sub,env);
        if(st===404||st===410){delete all[id];changed=true;continue}
        if(st<300){s.last=now.date;changed=true}
      }catch(e){}
    }
    if(changed)await env.SUBS.put(KEY,JSON.stringify(all));
  }
};
