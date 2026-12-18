const crypto=require('crypto');
const SECRET='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
const H=(x,alg='md5',key)=>crypto.createHmac(alg,key).update(x).digest();
const S=(x)=>crypto.createHash('sha256').update(x).digest();
function variants(method,pathWithQuery,t){
  const paths=[pathWithQuery.split('?')[0], pathWithQuery, pathWithQuery.replace('/api','')];
  const methods=[method, method.toLowerCase()];
  const out=[];
  for(const p of paths)for(const mth of methods){
    const msg='minikano'+mth+p+t;
    const h=H(msg,'md5',SECRET);
    const half=h.length/2;
    // variant A: SHA256(sha(a)+sha(b)) ; B: SHA256(a+b)
    const A=S(Buffer.concat([S(h.slice(0,half)),S(h.slice(half))])).toString('hex');
    const B=S(Buffer.concat([h.slice(0,half),h.slice(half)])).toString('hex');
    out.push({desc:`msg=${JSON.stringify(msg)} A`,sign:A});
    out.push({desc:`msg=${JSON.stringify(msg)} B`,sign:B});
    // HMAC secret order swapped
    const h2=H(msg,'md5',''); // placeholder
  }
  return out;
}
const path='/api/goform/goform_get_cmd_process';
(async()=>{
 const t=String(Date.now());
 const u=path+'?isTest=false&cmd=LD&_='+t;
 for(const v of variants('GET',path,t)){
   const r=await fetch('http://192.168.0.1:2333'+u,{headers:{'kano-t':t,'kano-sign':v.sign}});
   const b=await r.text();
   console.log(r.status, v.desc, v.sign.slice(0,10), b.slice(0,60));
   if(r.status===200) break;
 }
})();
