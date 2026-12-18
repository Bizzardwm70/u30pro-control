const crypto = require('crypto');
const SECRET = 'minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd';
function sign(method, pathname, t) {
  const msg = 'minikano' + method + pathname + t;
  const h = crypto.createHmac('md5', SECRET).update(msg).digest(); // 16 bytes
  const half = h.length / 2; // 8
  const a = crypto.createHash('sha256').update(h.slice(0, half)).digest();
  const b = crypto.createHash('sha256').update(h.slice(half)).digest();
  return crypto.createHash('sha256').update(Buffer.concat([a,b])).digest('hex');
}
const t = Date.now();
const pathname = '/api/goform/goform_get_cmd_process';
console.log('t=',t,'sign=',sign('GET',pathname,t));
