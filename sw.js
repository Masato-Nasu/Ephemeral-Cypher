/* Ephemeral Cypher: public shell only. */
const CACHE = "ephemeral-cypher-210-security1";
const scope = new URL(self.registration.scope);
const root = scope.href;
const assets = ["./","./manifest.json","./icon-192.png","./icon-512.png"].map(path=>new URL(path,scope).href);
const allowed = new Set(assets);
self.addEventListener("install",event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 for(const url of assets){
  const response=await fetch(new Request(url,{cache:"reload",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer"}));
  if(!response.ok||response.redirected||((response.headers.get("content-type")||"").includes("text/html")!==(url===root)))throw Error("Public app asset unavailable");
  await cache.put(url,response);
 }
 // Let the new worker activate naturally; never force reload a working session.
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith("ephemeral-cypher-")&&key!==CACHE)await caches.delete(key);
})()));
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=="GET"||request.headers.has("Authorization")||url.origin!==scope.origin)return;
 if(request.mode==="navigate"){
  if(url.pathname!==scope.pathname&&url.pathname!==new URL("index.html",scope).pathname)return;
  event.respondWith((async()=>{try{return await fetch(request,{cache:"no-store"})}catch{return (await (await caches.open(CACHE)).match(root))||Response.error()}})());return;
 }
 if(!allowed.has(url.href))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(url.href))||fetch(request)})());
});
