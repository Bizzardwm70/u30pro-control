const crypto=require('crypto');
const SECRET='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
const sha=(x)=>crypto.createHash('sha256').update(x).digest('hex');
function sign(method,pathname,t){const m='minikano'+method+pathname+t;const h=crypto.createHmac('md5',SECRET).update(m).digest();const half=h.length/2;const a=crypto.createHash('sha256').update(h.slice(0,half)).digest();const b=crypto.createHash('sha256').update(h.slice(half)).digest();return crypto.createHash('sha256').update(Buffer.concat([a,b])).digest('hex');}
const AUTH=sha('admin').toLowerCase();
async function req(method,path,qs,body){
 const t=String(Date.now()); const s=sign(method,path,t);
 const headers={'kano-t':t,'kano-sign':s,'authorization':AUTH,'Content-Type':'application/x-www-form-urlencoded'};
 const url='http://192.168.0.1:2333'+path+(qs||'');
 const r=await fetch(url,{method,headers,body:body?new URLSearchParams(body).toString():undefined});
 return {status:r.status,headers:r.headers,text:await r.text()};
}
(async()=>{
 let r=await req('GET','/api/goform/goform_get_cmd_process','?isTest=false&cmd=LD&_='+Date.now());
 console.log('LD:',r.status,r.text);
 let r2=await req('GET','/api/goform/goform_get_cmd_process','?isTest=false&cmd=wa_inner_version,cr_version&_='+Date.now());
 console.log('VER:',r2.status,r2.text);
 let r3=await req('GET','/api/baseDeviceInfo','');
 console.log('baseDeviceInfo:',r3.status,r3.text.slice(0,300));
})();
