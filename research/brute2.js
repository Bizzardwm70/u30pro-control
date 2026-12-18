const crypto=require('crypto');
const SECRET='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
const H=(msg,key)=>crypto.createHmac('md5',key).update(msg).digest();
const S=(x)=>crypto.createHash('sha256').update(x).digest('hex');
const p='/api/goform/goform_get_cmd_process', m='GET';
(async()=>{
 const t=String(Date.now());
 const u=p+'?isTest=false&cmd=LD&_='+t;
 const msgs=['minikano'+m+p+t, 'minikano'+p+m+t, m+p+'minikano'+t, 'minikano'+m+p];
 const keys=[SECRET,'minikano',''];
 for(const msg of msgs)for(const key of keys){
   const h=H(msg,key), half=8;
   const a=h.slice(0,half), b=h.slice(half);
   const sigs=[S(Buffer.from(S(a)+S(b),'hex')), S(Buffer.concat([a,b])), S(a+b).toString?S(Buffer.from(S(a)+S(b))):''];
   for(const [i,s] of sigs.entries()){
     const r=await fetch('http://192.168.0.1:2333'+u,{headers:{'kano-t':t,'kano-sign':s}});
     const body=await r.text();
     if(r.status===200){console.log('SUCCESS',JSON.stringify({msg,key,i,s}),body.slice(0,100));return;}
   }
 }
 console.log('no success');
})();
