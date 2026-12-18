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
async function get(path, qs){
  const t=Date.now().toString();
  const s=sign('GET',path,t);
  const url='http://192.168.0.1:2333'+path+(qs||'');
  const r=await fetch(url,{headers:{'kano-t':t,'kano-sign':s,'Origin':'http://192.168.0.1:2333'}});
  const body=await r.text();
  console.log(path+qs,'=>',r.status,body.slice(0,300));
  return {r,body};
}
(async()=>{
  const t=Date.now();
  await get('/api/goform/goform_get_cmd_process','?isTest=false&cmd=LD&_='+t);
  await get('/api/goform/goform_get_cmd_process','?isTest=false&cmd=wa_inner_version,cr_version&_='+t);
  await get('/api/connInfo','');
})();
