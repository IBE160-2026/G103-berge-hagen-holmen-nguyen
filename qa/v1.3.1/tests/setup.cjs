'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
for(const k of ['VERCEL','TW_MODE','TW_TIME_LIMIT','TRIPWEAVER_PASSWORD','KV_REST_API_URL','KV_REST_API_TOKEN','ANTHROPIC_API_KEY','OPENAI_API_KEY','XAI_API_KEY','LOCAL_LLM_API_KEY','GOOGLE_MAPS_API_KEY','SERPAPI_API_KEY','TAVILY_API_KEY','BRAVE_SEARCH_API_KEY','AI_MODEL','LOCAL_LLM_BASE_URL']) delete process.env[k];
process.env.AI_PROVIDER='none';
// Empty values prevent a local .env file from restoring paid credentials.
for(const k of ['ANTHROPIC_API_KEY','OPENAI_API_KEY','XAI_API_KEY','LOCAL_LLM_API_KEY','GOOGLE_MAPS_API_KEY','SERPAPI_API_KEY','TAVILY_API_KEY','BRAVE_SEARCH_API_KEY']) process.env[k]='';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tw-qa-'));process.env.TW_DATA_DIR=dir;
process.on('exit',()=>fs.rmSync(dir,{recursive:true,force:true}));
// All outgoing fetch calls blocked by default; API tests explicitly permit loopback only.
const realFetch=global.fetch;
global.fetch=(url,opts)=>{const u=new URL(url instanceof Request?url.url:String(url));if(u.hostname==='127.0.0.1')return realFetch(url,opts);return Promise.reject(new Error('QA: external network disabled'));};
