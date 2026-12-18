const fs=require('fs');
let src=fs.readFileSync(process.argv[2],'utf8');

const first=src.match(/^const (_0x[0-9a-f]+)=(_0x[0-9a-f]+);/);
const mainAlias=first[1], decFnName=first[2];
// decoder: find array function name and offset number
const decStart=src.indexOf('function '+decFnName+'(');
const decChunk=src.slice(decStart,decStart+400);
const arrFnName=decChunk.match(/=(\w+)\(\)/)[1];
const offsetMatch=decChunk.match(/-\s*(0x[0-9a-f]+|\d+)\s*;/);
const offset=parseInt(offsetMatch[1],0);
// IIFE target
const iife=src.match(/\}\((_0x[0-9a-f]+),(0x[0-9a-f]+)\)\);/);
const target=parseInt(iife[2],16);
// IIFE arithmetic expression: from 'const X=-parseInt' to 'if(X===target)'
const pre='try{const ';
const varStart=src.indexOf(pre)+pre.length;
const constVar=src.slice(varStart, src.indexOf('=',varStart));
const exprStart=src.indexOf('try{const '+constVar+'=')+('try{const '+constVar+'=').length;
const condIdx=src.indexOf(';if(',exprStart)+1;
let expr=src.slice(exprStart, condIdx).trim().replace(/[_$a-zA-Z][\w$]*\(0x/g,'dec(0x');
if(expr.endsWith(')')) expr=expr.slice(0,-1);
// array
const arrRe=new RegExp('function '+arrFnName+'\\(\\)\\{const \\w+=(\\[[\\s\\S]*?\\]);');
const am=src.match(arrRe);
const arr0=eval(am[1]);

function compute(arr){
  const prev=new Map();
  function dec(i){ return arr[i-offset]; }
  // whitelist parseInt
  const f=new Function('dec','parseInt', 'return '+expr);
  return f(dec,parseInt);
}
let arr=arr0.slice();
let guard=0;
while(compute(arr)!==target && guard++<5000){ arr.push(arr.shift()); }
console.error('decoder',decFnName,'arrFn',arrFnName,'offset',offset,'target',target.toString(16),'rot',guard,'len',arr.length);
function decode(i){return arr[i-offset];}

const aliases=new Set([decFnName,mainAlias]);
let prev;do{prev=aliases.size;const re=/(?:const|let|var)?\s*([_$a-zA-Z][\w$]*)\s*=\s*(_0x[0-9a-f]+|[_$a-zA-Z][\w$]*)/g;let m;while((m=re.exec(src))){if(aliases.has(m[2])&&/^_0x[0-9a-f]+$/.test(m[1]))aliases.add(m[1]);}}while(aliases.size!==prev);
const aliasRegex=new RegExp('\\b('+[...aliases].join('|')+')\\((0x[0-9a-f]+)\\)','g');
src=src.replace(aliasRegex,(full,a,h)=>{const v=decode(parseInt(h,16));return v===undefined?full:JSON.stringify(v);});
fs.writeFileSync(process.argv[3],src);
console.error('wrote',process.argv[3]);
