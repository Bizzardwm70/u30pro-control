const fs=require('fs'),vm=require('vm');
const store={};let captured=null;
const NativeURL=URL;
const ctx={console,setTimeout,clearTimeout,Date,Math,JSON,
  URL: function(a,b){ return new NativeURL(a,b||'http://192.168.0.1:2333'); },
  URLSearchParams,Headers,
  fetch:async(u,o)=>{const h=o&&o.headers;if(h&&h.get){captured={u,t:h.get('kano-t'),sign:h.get('kano-sign')};console.log('CAP',JSON.stringify(captured));}return new Response('',{status:200,headers:{'Content-Type':'application/json'}});},
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},
  document:{getElementById:()=>null,querySelector:()=>null,createElement:()=>({}),location:{origin:'http://192.168.0.1:2333'}},
  navigator:{userAgent:'node'},alert:()=>{},AbortController,Response};
ctx.window=ctx;ctx.globalThis=ctx;ctx.self=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync('script_lib_crypto.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('requests.export.js','utf8'),ctx);
(async()=>{ try{ const ld=await ctx.__api.getLD(); console.log('LD body:',JSON.stringify(ld)); }catch(e){ console.log('err',e.message); } })();
