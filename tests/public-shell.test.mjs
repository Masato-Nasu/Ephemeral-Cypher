import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
function setup(){
 const scope='https://example.test/ephemeral/',handlers={},stores=new Map([['unrelated',new Map()],['ephemeral-cypher-210',new Map([['sentinel','old']])]]);
 let online=true,fail=false,requests=[];
 const caches={open:async n=>{if(!stores.has(n))stores.set(n,new Map());const m=stores.get(n);return {put:async(k,v)=>m.set(k,v),match:async k=>m.get(k)?.clone()}},keys:async()=>[...stores.keys()],delete:async k=>stores.delete(k)};
 const fetch=async req=>{requests.push(req);if(!online||fail&&requests.length===2)throw Error('offline');return new Response(req.url===scope?'shell':'asset',{headers:{'content-type':req.url===scope?'text/html':'application/octet-stream'}})};
 vm.runInNewContext(read('sw.js'),{self:{registration:{scope},addEventListener:(n,f)=>handlers[n]=f},URL,Request,Response,Set,caches,fetch});
 const run=n=>{let p;handlers[n]({waitUntil:x=>p=x});return p};
 const request=(path,mode='cors',method='GET',headers=new Headers())=>{let p;handlers.fetch({request:{url:new URL(path,scope).href,method,mode,headers},respondWith:x=>p=x});return p};
 return {run,request,stores,requests,fail:()=>fail=true,offline:()=>online=false};
}
test('failed update does not remove previous cache',async()=>{
 const h=setup();h.fail();await assert.rejects(h.run('install'));
 assert.equal(h.stores.get('ephemeral-cypher-210').get('sentinel'),'old');
});
test('fixed public shell and unrelated cache preservation',async()=>{
 const h=setup();await h.run('install');await h.run('activate');
 assert.ok(h.stores.has('unrelated'));assert.equal(h.stores.size,2);assert.equal(h.requests.length,4);
 for(const r of h.requests){assert.equal(r.credentials,'omit');assert.equal(r.redirect,'error');assert.equal(r.referrerPolicy,'no-referrer')}
 for(const path of ['private','manifest.json?other=1','https://other.test/private']){
  assert.equal(h.request(path),undefined);assert.equal(h.request(path,'navigate'),undefined);
 }
 assert.equal(h.request('manifest.json','cors','GET',new Headers({Authorization:'fixture'})),undefined);
 assert.equal(h.request('manifest.json','cors','POST'),undefined);
 h.offline();assert.equal(await(await h.request('index.html?x=1','navigate')).text(),'shell');
 assert.equal(await(await h.request('manifest.json')).text(),'asset');
});
test('page documents reproducible key limits without forced reload',()=>{
 const html=read('index.html');assert.match(html,/Public pages and images are reproducible key material/);
 assert.doesNotMatch(html,/location\.reload\(\)/);assert.match(html,/EC2:|EC1:/);
 const script=html.match(/<script>\s*([\s\S]*?)<\/script>/);
 assert.ok(script);new vm.Script(script[1]);
});
