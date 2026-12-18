const crypto=require('crypto');
const KEY='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
function kanoSign(method,path,t){
  const msg='minikano'+method.toUpperCase()+path+String(t);
  const hmac=crypto.createHmac('md5',KEY).update(msg,'utf8').digest(); //16 bytes
  const half=hmac.length/2;
  const a=crypto.createHash('sha256').update(hmac.slice(0,half)).digest();
  const b=crypto.createHash('sha256').update(hmac.slice(half)).digest();
  return crypto.createHash('sha256').update(Buffer.concat([a,b])).digest('hex');
}
const methods=['GET','POST'];
const paths=['/api/connInfo','/api/version_info','/api/baseDeviceInfo'];
(async()=>{
 for(const p of paths){
  const t=Date.now();
  const sign=kanoSign('GET',p,t);
  const url='http://192.168.0.1:2333'+p;
  const r=await fetch(url,{headers:{'kano-t':String(t),'kano-sign':sign,'Origin':'http://localhost:8080'}});
  let body=await r.text();
  console.log(p, r.status, sign.slice(0,12)+'...', body.slice(0,180));
 }
})();
