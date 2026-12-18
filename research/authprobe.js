const crypto=require('crypto');
const SECRET='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
function sign(method,pathname,t){const m='minikano'+method+pathname+t;const h=crypto.createHmac('md5',SECRET).update(m).digest();const half=h.length/2;const a=crypto.createHash('sha256').update(h.slice(0,half)).digest();const b=crypto.createHash('sha256').update(h.slice(half)).digest();return crypto.createHash('sha256').update(Buffer.concat([a,b])).digest('hex');}
const path='/api/connInfo';
(async()=>{
 const t=String(Date.now()); const s=sign('GET',path,t);
 const auths=['null','', 'minikano', crypto.createHash('sha256').update('admin').digest('hex').toLowerCase()];
 for(const a of auths){
   const h={'kano-t':t,'kano-sign':s};
   if(a!=='__skip') h['authorization']=a;
   const r=await fetch('http://192.168.0.1:2333'+path,{headers:h});
   console.log('auth='+JSON.stringify(a),'=>',r.status,(await r.text()).slice(0,120));
 }
})();
