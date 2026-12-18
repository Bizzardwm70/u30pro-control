const fs=require('fs'),vm=require('vm');
const store={};let captured=null;
const realFetch=(u,o)=>fetch(u.startsWith('http')?u:'http://192.168.0.1:2333'+u,o);
const ctx={console,setTimeout,clearTimeout,Date,Math,JSON,URL:class extends URL{constructor(a,b){super(a,b||'http://192.168.0.1:2333')}},URLSearchParams,Headers,
  fetch:async(u,o)=>{const h=o&&o.headers;if(h&&h.get){captured={u,t:h.get('kano-t'),sign:h.get('kano-sign')};}return realFetch(u,o);},
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},
  document:{getElementById:()=>null,querySelector:()=>null,createElement:()=>({}),location:{origin:'http://192.168.0.1:2333'}},
  navigator:{userAgent:'node'},alert:()=>{},AbortController};
ctx.window=ctx;ctx.globalThis=ctx;ctx.self=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync('script_lib_crypto.js','utf8'),ctx);
vm.runInContext(fs.readFileSync('requests.export.js','utf8'),ctx);
(async()=>{
  try{ await ctx.__api.getLD(); }catch(e){}
  if(!captured){console.log('no capture');return;}
  console.log('replaying',captured);
  const r=await realFetch(captured.u,{headers:{'kano-t':captured.t,'kano-sign':captured.sign}});
  console.log('status',r.status,'body',(await r.text()).slice(0,200));
})();
