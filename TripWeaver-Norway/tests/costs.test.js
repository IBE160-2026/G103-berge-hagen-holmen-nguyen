'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const C=require('../server/planner/costs');const {byId}=require('../server/planner/destinations');
const days=[{index:0,date:'2027-01-11',destName:'Oslo',weekday:'Monday',items:[{kind:'activity',title:'Museum',cost:{min:100,max:200,per:'person'}}]},{index:1,date:'2027-01-12',destName:'Oslo',weekday:'Tuesday',items:[]}];
const stays=[{hotel:{name:'Fixture Hotel'},checkIn:'2027-01-11',checkOut:'2027-01-12',nights:1,rooms:1,price:{min:1000,max:1500,live:false}}];
function calc(budget,travelers=2,fx=null){return C.estimateCosts({spec:{travelers,budget,prefs:{transport:'public'}},transport:{inbound:null,transfers:[],outbound:null},fx},days,stays);}
test('C01 known fixture totals and line reconciliation',()=>{const c=calc(null);assert.deepEqual(c.total,{min:1880,max:3740});for(const k of ['min','max'])assert.equal(c.total[k],c.lines.reduce((s,l)=>s+l[k],0));});
test('C02 budget within',()=>assert.equal(calc({amount:4000,currency:'NOK'}).budget.status,'within'));
test('C03 budget tight',()=>assert.equal(calc({amount:3000,currency:'NOK'}).budget.status,'tight'));
test('C04 budget over',()=>assert.equal(calc({amount:1000,currency:'NOK'}).budget.status,'over'));
test('C05 FX converts to NOK using supplied fixture rate',()=>{const b=calc({amount:300,currency:'EUR'},2,{date:'2026-12-01',nokPer:{EUR:12}}).budget;assert.equal(b.nok,3600);assert.equal(b.status,'tight');});
test('C06 missing FX does not invent converted budget',()=>assert.equal(calc({amount:300,currency:'EUR'}).budget,null));
test('C07 rail group cost scales per traveler',()=>{const t={kind:'transit',legs:[{mode:'rail',km:100}]};assert.deepEqual(C.journeyCost(t,2),{min:120,max:700,per:'group',note:'2 × ticket'});});
test('C08 car cost independent of traveler count',()=>assert.deepEqual(C.journeyCost({kind:'drive',km:100},1),C.journeyCost({kind:'drive',km:100},4)));
test('C09 unknown journey not priced as confirmed',()=>assert.equal(C.journeyCost({kind:'unknown'},2),null));
test('C10 hotel budget tier cheaper than upscale',()=>{const b=C.hotelNightRange(byId.oslo,'budget','2027-06-01'),u=C.hotelNightRange(byId.oslo,'upscale','2027-06-01');assert.ok(b.min<b.max&&b.max<u.min&&u.min<u.max);});

test('C11 daily totals reconcile with full trip including transport and snacks',()=>{const c=calc(null);assert.equal(c.perDay.length,2);assert.deepEqual(c.perDay.map(x=>x.index),[0,1]);assert.deepEqual(c.perDay.map(x=>({min:x.min,max:x.max})),[{min:1540,max:2820},{min:340,max:920}]);for(const k of ['min','max'])assert.equal(c.perDay.reduce((s,d)=>s+d[k],0),c.total[k]);assert.equal(c.perDay.reduce((s,d)=>s+d.typical,0),Math.round((c.total.min+c.total.max)/2));});
