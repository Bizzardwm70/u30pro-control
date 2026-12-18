const realFetch=(u,o)=>fetch('http://192.168.0.1:2333'+u,o);
const crypto=require('crypto');
const SECRET='minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
function sign(method,pathname,t){const m='minikano'+method+pathname+t;const h=crypto.createHmac('md5',SECRET).update(m).digest();const half=h.length/2;const a=crypto.createHash('sha256').update(h.slice(0,half)).digest();const b=crypto.createHash('sha256').update(h.slice(half)).digest();return crypto.createHash('sha256').update(Buffer.concat([a,b])).digest('hex');}
const path='/api/goform/goform_get_cmd_process';
const t=String(Date.now());
const s=sign('GET',path,t);
const u=path+'?isTest=false&cmd=LD&_='+t;
const variants=[
  {name:'kano only', h:{'kano-t':t,'kano-sign':s}},
  {name:'+origin device', h:{'kano-t':t,'kano-sign':s,'Origin':'http://192.168.0.1:2333','Referer':'http://192.168.0.1:2333/api/index.html'}},
  {name:'+common headers', h:{'kano-t':t,'kano-sign':s,'referer':'/api/index.html','host':'/api','origin':'/api','authorization':'null'}},
  {name:'+user-agent', h:{'kano-t':t,'kano-sign':s,'User-Agent':'Mozilla/5.0'}},
  {name:'no headers', h:{}},
];
(async()=>{for(const v of variants){const r=await realFetch(u,{headers:v.h});console.log(v.name,'=>',r.status,(await r.text()).slice(0,80));}})();
