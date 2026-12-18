const crypto=require('crypto');
const S='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
const sha=(x)=>crypto.createHash('sha256').update(x).digest('hex');
function sign(m,p,t){const h=crypto.createHmac('md5',S).update('minikano'+m+p+t).digest();const k=h.length/2;return crypto.createHash('sha256').update(Buffer.concat([crypto.createHash('sha256').update(h.slice(0,k)).digest(),crypto.createHash('sha256').update(h.slice(k)).digest()])).digest('hex');}
const AUTH=sha('admin').toLowerCase();
const BASE='http://192.168.0.1:2333';
let cookie='';
async function req(method,path,qs,body,useCookie=true){
 const t=String(Date.now()); const h={'kano-t':t,'kano-sign':sign(method,path,t),'authorization':AUTH,'Content-Type':'application/x-www-form-urlencoded'};
 if(useCookie&&cookie) h['cookie']=cookie;
 const r=await fetch(BASE+path+(qs||''),{method,headers:h,body:body?new URLSearchParams(body).toString():undefined});
 return {status:r.status, headers:r.headers, text:await r.text()};
}
(async()=>{
 // 1. LD
 let r=await req('GET','/api/goform/goform_get_cmd_process','?isTest=false&cmd=LD&_='+Date.now(),null,false);
 const LD=JSON.parse(r.text).LD; console.log('LD',LD);
 // 2. login
 const pwHash=sha(sha('admin')+LD);
 let body={goformId:'LOGIN',isTest:'false',password:pwHash,user:'admin'};
 r=await req('POST','/api/goform/goform_set_cmd_process','',body,false);
 console.log('LOGIN',r.status,r.text.slice(0,300));
 const kc=r.headers.get('kano-cookie'); console.log('kano-cookie header:',kc?kc.slice(0,120):'NONE');
 if(kc) cookie=kc.split(';')[0];
 // 3. get RD & version for AD
 r=await req('GET','/api/goform/goform_get_cmd_process','?isTest=false&cmd=RD&_='+Date.now(),null,false);
 console.log('RD',r.status,r.text.slice(0,200));
})();
