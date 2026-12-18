const vm=require('vm'),fs=require('fs'),crypto=require('crypto');
const ctx={console};ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
vm.runInContext(fs.readFileSync('script_lib_crypto.js','utf8'),ctx);
const C=ctx.CryptoJS;
const t='1797562529181',path='/api/goform/goform_get_cmd_process';
const m='minikanoGET'+path+t;
const hex=C.HmacMD5(m,'minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd').toString();
const wa=C.enc.Hex.parse(hex);
const half=Math.floor(wa.sigBytes/2); // 8
const w1=C.lib.WordArray.create(wa.words.slice(0,half/4),half);
const w2=C.lib.WordArray.create(wa.words.slice(half/4),half);
console.log('w1 hex',w1.toString(C.enc.Hex)); // first 8 bytes
console.log('w2 hex',w2.toString(C.enc.Hex)); // last 8 bytes
const s1=C.SHA256(w1).toString(C.enc.Hex);
const s2=C.SHA256(w2).toString(C.enc.Hex);
console.log('s1',s1,'node',crypto.createHash('sha256').update(Buffer.from('a059e59a09af5bb7','hex')).digest('hex'));
const final=C.SHA256(C.enc.Hex.parse(s1).concat(C.enc.Hex.parse(s2))).toString(C.enc.Hex);
console.log('final CJS',final);
console.log('device   ','5b1b0c2320b4b159a6dda66ed67c388ebe0a5e188b6a4a1cfe15821907d5b6d6');
