const crypto=require('crypto');
const S='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
const sha=(x)=>crypto.createHash('sha256').update(x).digest('hex');
function sign(m,p,t){const h=crypto.createHmac('md5',S).update('minikano'+m+p+t).digest();const k=h.length/2;return crypto.createHash('sha256').update(Buffer.concat([crypto.createHash('sha256').update(h.slice(0,k)).digest(),crypto.createHash('sha256').update(h.slice(k)).digest()])).digest('hex');}
const AUTH=sha('admin').toLowerCase();
const BASE='http://192.168.0.1:2333';
let cookie='';
async function req(method,path,qs,body,extraH={}){
 const t=String(Date.now()); const h={'kano-t':t,'kano-sign':sign(method,path,t),'authorization':AUTH,'Content-Type':'application/x-www-form-urlencoded',...extraH};
 if(cookie) h['Cookie']=cookie;
 const r=await fetch(BASE+path+(qs||''),{method,headers:h,body:body?new URLSearchParams(body).toString():undefined});
 return {status:r.status, headers:r.headers, text:await r.text()};
}
(async()=>{
 let r=await req('GET','/api/goform/goform_get_cmd_process','?isTest=false&cmd=LD&_='+Date.now());
 const LD=JSON.parse(r.text).LD;
 const pwHash=sha(sha('admin')+LD);
 let body={goformId:'LOGIN_MULTI_USER',isTest:'false',password:pwHash,IP:'localhost',user:'admin'};
 r=await req('POST','/api/goform/goform_set_cmd_process','',body);
 console.log('LOGIN_MULTI_USER',r.status,r.text.slice(0,300));
 const kc=r.headers.get('kano-cookie');
 console.log('kano-cookie:',kc?kc.slice(0,100):'NONE');
 if(kc) cookie=kc.split(';')[0];
 // get version for AD
 r=await req('GET','/api/goform/goform_get_cmd_process','?isTest=false&cmd=wa_inner_version,cr_version&_='+Date.now());
 const ver=JSON.parse(r.text);console.log('ver',ver);
 r=await req('GET','/api/goform/goform_get_cmd_process','?isTest=false&cmd=RD&_='+Date.now(),null);
 const RD=JSON.parse(r.text).RD;console.log('RD',RD);
 const AD=sha(sha(ver.wa_inner_version+ver.cr_version)+RD);
 console.log('AD',AD);
 // test a harmless set command - SET_MSG_READ with dummy
 body={goformId:'WIFI_NFC_SET',isTest:'false',AD, wifi_enable:'0'};
 r=await req('POST','/api/goform/goform_set_cmd_process','',body);
 console.log('WIFI_NFC_SET',r.status,r.text.slice(0,300));
})();
