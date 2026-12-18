const crypto=require('crypto');
const SECRET='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
function sign(method,pathname,t){
  const m='minikano'+method+pathname+t;
  const h=crypto.createHmac('md5',SECRET).update(m).digest();
  const half=h.length/2;
  const a=crypto.createHash('sha256').update(h.slice(0,half)).digest();
  const b=crypto.createHash('sha256').update(h.slice(half)).digest();
  return crypto.createHash('sha256').update(Buffer.concat([a,b])).digest('hex');
}
async function get(path,qs){
  const t=Date.now().toString();
  const s=sign('GET',path,t);
  const url='http://192.168.0.1:2333'+path+qs;
  const headers={
    'kano-t':t,'kano-sign':s,
    'referer':'/api/index.html','host':'/api','origin':'/api',
    'authorization':'null',
    'Origin':'http://192.168.0.1:2333'
  };
  const r=await fetch(url,{headers});
  console.log(path+qs,'=>',r.status,(await r.text()).slice(0,300));
}
(async()=>{
  const t=Date.now();
  await get('/api/goform/goform_get_cmd_process','?isTest=false&cmd=LD&_='+t);
  await get('/api/connInfo','');
})();
