/* Test version of Coffee Lingo. App files are served from ./public (built by tools/build-test.sh).
   Anything not found there arrives here: voice clips are read from the live site, the rest is a 404. */
const LIVE="https://numero-bisbis.github.io/Croissant-";
export default{
  async fetch(req){
    const u=new URL(req.url);
    if((req.method!=="GET"&&req.method!=="HEAD")||!u.pathname.startsWith("/audio/"))return new Response("Not found",{status:404});
    const range=req.headers.get("range");
    return fetch(LIVE+u.pathname,{method:req.method,headers:range?{range}:{}});
  }
};
