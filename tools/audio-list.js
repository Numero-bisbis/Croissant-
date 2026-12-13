/* Lists every sentence and tappable word that should have a recorded voice clip.
   Usage: node tools/audio-list.js > /tmp/audio-list.json
   Output: {"<lang>":{"voice":"fr-FR-DeniseNeural","items":[["<key>","<text>"],...]}}
   The key must match clipKey() in index.html (same cyrb53 hash of the cleaned text). */
const fs=require("fs"),vm=require("vm"),path=require("path");
const root=path.join(__dirname,"..");
const cyrb53=(str,seed=0)=>{let h1=0xdeadbeef^seed,h2=0x41c6ce57^seed;for(let i=0;i<str.length;i++){const ch=str.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507);h1^=Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507);h2^=Math.imul(h1^(h1>>>13),3266489909);return 4294967296*(2097151&h2)+(h1>>>0)};
const clean=t=>String(t).normalize("NFC").replace(/\s+/g," ").trim();
const clipKey=t=>cyrb53(clean(t)).toString(36);
const norm=s=>s.toLowerCase().replace(/[’‘]/g,"'");
const parseG=s=>{const o={};for(const kv of s.split("|")){const i=kv.indexOf("=");if(i>0)o[kv.slice(0,i).toLowerCase()]=kv.slice(i+1)}return o};
const load=(file,ctx)=>vm.runInContext(fs.readFileSync(path.join(root,file),"utf8").replace(/^(\s*)(const|let) /gm,"$1var "),ctx);
const base={localStorage:{getItem:()=>null},document:{write(){}},navigator:{},window:{}};
const i18n=vm.createContext(Object.assign({},base));load("i18n.js",i18n);
const out={};
for(const [code,L] of Object.entries(i18n.LANGS)){
  const c=vm.createContext(Object.assign({},base));load(L.file,c);
  const COMMON=parseG(c.COMMON_STR||"");
  const WRE=L.elide?/[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ0-9]+(?:['’-][A-Za-zÀ-ÖØ-öø-ÿœŒæÆ0-9]+)*['’]?/g:/[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ0-9]+(?:-[A-Za-zÀ-ÖØ-öø-ÿœŒæÆ0-9]+)*/g;
  const items=new Map();const add=t=>{t=clean(t);if(t&&!/^\d+$/.test(t))items.set(clipKey(t),t)};
  for(const p of c.PIECES){const gloss=parseG(p.g||"");
    for(const para of p.p)for(const s of para){add(s[0]);
      for(const tok of s[0].match(WRE)||[]){const w=norm(tok),m=L.elide&&w.match(L.elide);let k=m?m[2]:w;
        const tries=[w];if(m)tries.push(m[2]);for(const x of tries)if(gloss[x]||COMMON[x]){k=x;break}
        add(k);if(w.includes("-"))for(const x of w.split("-"))if(gloss[x])add(x)}}
    for(const k of Object.keys(gloss))add(k)}
  for(const k of Object.keys(COMMON))add(k);
  const U=i18n.UI[code]||{};for(const k of ["testPhrase","ratePhrase","voicePhrase"])if(U[k])add(U[k]);
  out[code]={voice:L.nv,items:[...items]};
}
process.stdout.write(JSON.stringify(out));
