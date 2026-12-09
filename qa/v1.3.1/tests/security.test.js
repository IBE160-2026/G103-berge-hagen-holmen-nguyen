'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),path=require('node:path');
const root=process.argv[2]||process.env.TW_QA_ROOT||process.cwd();
const load=p=>require(path.join(root,'server',p));
let assertPublic;
let server,base;const token='qa-synthetic-test-key-not-real';const access='qa-synthetic-access-code';
before(async()=>{process.env.TW_MODE='hosted';process.env.TRIPWEAVER_PASSWORD=access;process.env.OPENAI_API_KEY=token;({assertPublic}=load('ai/fetcher'));const {handle}=load('app');server=http.createServer(handle);await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;});
after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));});
async function get(url,code){const r=await fetch(base+url,{headers:code?{'x-tw-client':Buffer.from(JSON.stringify({access:code})).toString('base64url')}: {}});return {status:r.status,body:await r.json()};}
test('SEC01 locked health does not expose AI or keys',async()=>{const r=await get('/api/health');assert.equal(r.status,200);assert.equal(r.body.locked,true);assert.equal(r.body.unlocked,false);assert.equal(r.body.ai,undefined);assert.ok(!JSON.stringify(r.body).includes(token));});
test('SEC02 anonymous settings denied',async()=>assert.equal((await get('/api/settings')).status,401));
test('SEC03 wrong access code denied',async()=>assert.equal((await get('/api/destinations','wrong')).status,401));
test('SEC04 valid access code allows destinations',async()=>assert.equal((await get('/api/destinations',access)).status,200));
test('SEC05 settings mask synthetic secret',async()=>{const r=await get('/api/settings',access);assert.equal(r.status,200);assert.equal(r.body.keys.openai.set,true);assert.ok(r.body.keys.openai.masked.includes('••••'));assert.ok(!JSON.stringify(r.body).includes(token));});
for(const [i,url] of ['http://localhost/','http://127.0.0.1/','http://10.0.0.1/','http://192.168.0.1/','http://169.254.169.254/','http://[::1]/','ftp://example.com/','https://test:pass@example.com/','https://example.com:8443/'].entries())test('SEC'+String(i+6).padStart(2,'0')+' fetch guard rejects '+url,async()=>assert.rejects(assertPublic(new URL(url))));
