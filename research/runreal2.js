const fs=require('fs'),vm=require('vm');
const store={};
const ctx={
  console, setTimeout, clearTimeout, Date, Math, JSON, URL: class extends URL { constructor(a,b){ super(a,b||'http://192.168.0.1:2333'); } }, URLSearchParams, Headers,
  fetch:async(u,o)=>{ const uu=u.startsWith('http')?u:'http://192.168.0.1:2333'+u; console.log('FETCH', uu, 'HEADERS', JSON.stringify(o&&o.headers)); return fetch(uu,o); },
  localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]},
  document:{getElementById:()=>null,querySelector:()=>null,createElement:()=>({}),location:{origin:'http://192.168.0.1:2333'}},
  navigator:{userAgent:'node'}, alert:()=>{}, TextEncoder, TextDecoder, AbortController,
};
ctx.window=ctx; ctx.globalThis=ctx; ctx.self=ctx;
vm.createContext(ctx);
// crypto.js is UMD -> exports to module.exports since we have module? ensure not; use function context
vm.runInContext(fs.readFileSync('script_lib_crypto.js','utf8'),ctx);
console.log('CryptoJS:',typeof ctx.CryptoJS, Object.keys(ctx.CryptoJS||{}).slice(0,5));
vm.runInContext(fs.readFileSync('requests.export.js','utf8'),ctx);
console.log('getLD:',typeof ctx.__api.getLD,'login:',typeof ctx.__api.login,'SHA256:',typeof ctx.SHA256);
(async()=>{
 try{ const ld=await ctx.__api.getLD(); console.log('LD:',JSON.stringify(ld)); }catch(e){console.log('err',e.message);}
})();
