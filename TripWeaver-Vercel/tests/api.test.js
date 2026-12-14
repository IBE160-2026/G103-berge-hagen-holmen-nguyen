'use strict';
const {test,before,after}=require('node:test');const assert=require('node:assert/strict');const http=require('node:http');
const met=require('../server/providers/met');
const {handle}=require('../server/app');const store=require('../server/planner/store');
let server,base;
before(async()=>{server=http.createServer(handle);await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;});
after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));});
async function req(p,method='GET',body,headers={}){const r=await fetch(base+p,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...headers},...(body!==undefined?{body:typeof body==='string'?body:JSON.stringify(body)}:{})});const text=await r.text();return {status:r.status,headers:r.headers,text,json:r.headers.get('content-type')?.includes('application/json')?JSON.parse(text):null};}
async function error(p,status,method='GET',body){const r=await req(p,method,body);assert.equal(r.status,status);assert.equal(typeof r.json.error,'string');assert.ok(r.json.error.length>0);}
test('A01 health and built-in mode',async()=>{const r=await req('/api/health');assert.equal(r.status,200);assert.equal(r.json.version,require('../package.json').version);assert.equal(r.json.ok,true);assert.match(JSON.stringify(r.json.ai),/built.in/i);});
test('A02 desktop HTML',async()=>{const r=await req('/');assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/text\/html/);assert.match(r.text,/TripWeaver/);});
test('A03 mobile HTML differs from desktop',async()=>{const r=await req('/','GET',undefined,{'User-Agent':'iPhone Mobile'});const d=await req('/');assert.equal(r.status,200);assert.notEqual(r.text,d.text);});
test('A04 destinations contains Oslo',async()=>{const r=await req('/api/destinations');assert.equal(r.status,200);assert.ok(r.json.destinations.some(d=>d.id==='oslo'));});
test('A05 unknown destination',()=>error('/api/destinations/qa-unknown',404));
test('A06 weather missing coordinates',()=>error('/api/weather',400));
test('A07 empty planning input',()=>error('/api/plan',400,'POST',{text:''}));
test('A08 short planning input',()=>error('/api/plan',400,'POST',{text:'Oslo'}));
test('A09 malformed JSON',()=>error('/api/plan',400,'POST','{bad'));
test('A10 unknown API',()=>error('/api/qa-unknown',404));
test('A11 missing trip',()=>error('/api/trips/qa-not-found',404));
test('A12 empty refinement',()=>error('/api/trips/qa-not-found/refine',400,'POST',{message:' '}));
test('A13 transit missing endpoints',()=>error('/api/transit',400,'POST',{}));
test('A14 unknown settings service',()=>error('/api/settings/test',400,'POST',{service:'unknown'}));
test('A15 provider failure isolated; other endpoint still works',async()=>{const orig=met.forecast;met.forecast=async()=>{throw Object.assign(new Error('QA simulated MET outage'),{service:'MET Norway',status:503});};try{const r=await req('/api/weather?lat=59.9&lon=10.7');assert.equal(r.status,502);assert.equal(r.json.service,'MET Norway');assert.match(r.json.error,/simulated MET outage/);assert.equal((await req('/api/destinations')).status,200);}finally{met.forecast=orig;}});
test('A16 saved trip lifecycle using isolated fixture',async()=>{const id='qa-fixture';store.save({id,title:'QA fixture',spec:{startDate:'2027-01-10',endDate:'2027-01-10',days:1,travelers:1,destinations:[{id:'oslo'}]},days:[],stays:[],bookings:[]});const list=await req('/api/trips');assert.ok(list.json.trips.some(t=>t.id===id));const detail=await req('/api/trips/'+id);assert.equal(detail.json.id,id);assert.equal((await req('/api/trips/'+id,'DELETE')).json.deleted,true);await error('/api/trips/'+id,404);});
test('A17 hosted route rewrite works locally',async()=>{const r=await req('/api/index?path=health');assert.equal(r.status,200);assert.equal(r.json.ok,true);});
test('A18 full built-in planning through HTTP with simulated external services',async()=>{
  const U=require('../server/lib/util');const osm=require('../server/providers/osm');const om=require('../server/providers/openmeteo');const bank=require('../server/providers/norgesbank');
  const start=U.addDays(U.osloDate(),2);
  const changes=[[met,'forecast',async()=>{throw Object.assign(new Error('QA simulated weather outage'),{status:503,service:'MET Norway'});}],[om,'outlook',async()=>[]],[om,'climate',async()=>({tMax:5,tMin:0,wetChance:40,snowChance:20,sunnyChance:30,source:'QA climate fixture'})],[met,'sunRange',async(lat,lon,date,n)=>Array.from({length:n},(_,i)=>({date:U.addDays(date,i),solarNoon:720,daylightMin:420,segments:[{from:510,to:930,phase:'day'}],source:'QA daylight fixture'}))],[met,'alertsFor',async()=>[]],[osm,'places',async()=>[]],[osm,'namedPlace',async()=>null],[bank,'rates',async()=>({date:start,nokPer:{EUR:12}})]];
  const restore=changes.map(([o,k,f])=>{const old=o[k];o[k]=f;return()=>{o[k]=old;};});
  try{const r=await req('/api/plan','POST',{text:'Four days in Oslo for two people, budget 10000 NOK',form:{startDate:start,origin:'oslo'}});assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/ndjson/);const events=r.text.trim().split('\n').map(JSON.parse);const result=events.find(x=>x.type==='result');assert.ok(result,JSON.stringify(events.find(x=>x.type==='failed')||events.slice(-2)));const t=result.data.trip;assert.equal(t.days.length,4);assert.equal(t.spec.travelers,2);assert.equal(t.stays.reduce((s,x)=>s+x.nights,0),3);assert.ok(t.warnings.some(x=>x.label.includes('forecast')));assert.ok(t.days.every(x=>x.weather.confidence==='climate'));assert.ok(t.costs.total.min<=t.costs.total.max);assert.equal((await req('/api/trips/'+t.id)).status,200);assert.equal((await req('/api/trips/'+t.id,'DELETE')).json.deleted,true);}
  finally{restore.forEach(f=>f());}
});

test('A19 invalid plan form fields return HTTP 400',async()=>{for(const [field,value] of [['budget',-100],['budget',0],['days',0],['days',20],['startDate','2027-02-30'],['travelers',13]]){const r=await req('/api/plan','POST',{text:'Three days in Bergen',form:{[field]:value}});assert.equal(r.status,400,field);assert.ok(r.json.fields.some(e=>e.field===field),field);}});
