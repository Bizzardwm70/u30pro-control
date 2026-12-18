const fs=require('fs');
// minimal browser stubs
global.window = global;
global.localStorage = { getItem(){return null;}, setItem(){}, removeItem(){} };
global.document = { getElementById(){return null;}, querySelector(){return null;}, createElement(){return {};}, location:{origin:'http://192.168.0.1:2333'} };
global.location = global.document.location;
global.alert=()=>{};
global.navigator={userAgent:'node'};
// load crypto.js then requests.js
eval(fs.readFileSync('script_lib_crypto.js','utf8'));
console.log('CryptoJS loaded?', typeof CryptoJS);
eval(fs.readFileSync('requests.clean.js','utf8'));
console.log('getLD?', typeof getLD, 'SHA256?', typeof SHA256, 'login?', typeof login);
(async()=>{
  try{
    const ld=await getLD();
    console.log('LD response:', JSON.stringify(ld));
  }catch(e){console.error('getLD err',e.message);}
})();
