const fs=require('fs');
let s=fs.readFileSync(process.argv[2],'utf8');

// find object literals assigned to identifiers, with balanced brace scan
const maps=new Map(); // id -> Map(key->valueSrc)
const assignRe=/\b(_0x[0-9a-f]+)\s*=\s*\{/g;
let m;
while((m=assignRe.exec(s))){
  const id=m[1];
  let i=assignRe.lastIndex-1; // at '{'
  let depth=0,inStr=null,esc=false;
  let end=-1;
  for(;i<s.length;i++){
    const c=s[i];
    if(inStr){ if(esc){esc=false;} else if(c==='\\'){esc=true;} else if(c===inStr){inStr=null;} continue; }
    if(c==="'"||c==='"'||c==='`'){inStr=c;continue;}
    if(c==='{')depth++;
    else if(c==='}'){depth--;if(depth===0){end=i;break;}}
  }
  if(end<0)continue;
  const body=s.slice(assignRe.lastIndex,end);
  // parse top-level key:value entries
  const entries=new Map();
  let j=0;
  while(j<body.length){
    // skip whitespace and commas
    while(j<body.length&&/[\s,]/.test(body[j]))j++;
    if(j>=body.length)break;
    let key=null;
    if(body[j]==='"'||body[j]==="'"){
      const q=body[j++];let k='';while(j<body.length&&body[j]!==q){if(body[j]==='\\'){k+=body[j]+body[j+1];j+=2;}else{k+=body[j];j++;}}
      j++;key=k;
    } else {
      const km=/^([A-Za-z_$][\w$]*)/.exec(body.slice(j));
      if(!km)break;key=km[1];j+=km[0].length;
    }
    while(j<body.length&&/\s/.test(body[j]))j++;
    if(body[j]!==':'){ break; }
    j++;
    while(j<body.length&&/\s/.test(body[j]))j++;
    // capture value: string literal, function expression, or simple token
    let valStart=j,valEnd;
    if(body[j]==='"'||body[j]==="'"){
      const q=body[j++];while(j<body.length&&body[j]!==q){if(body[j]==='\\')j+=2;else j++;}j++;valEnd=j;
    } else if(body[j]==='{'){
      let d=0;for(;j<body.length;j++){if(body[j]==='{')d++;else if(body[j]==='}'){d--;if(d===0){j++;break;}}}
      valEnd=j;
    } else {
      // function or expression until top-level comma
      let d=0,paren=0;
      for(;j<body.length;j++){
        const c=body[j];
        if(c==='(')paren++;else if(c===')')paren--;
        else if(c==='{')d++;else if(c==='}')d--;
        else if(c===','&&d===0&&paren===0)break;
      }
      valEnd=j;
    }
    entries.set(key,body.slice(valStart,valEnd).trim());
  }
  if(!maps.has(id)||maps.get(id).size<entries.size)maps.set(id,entries);
}
console.error('Resolved object maps:',maps.size);

// Replace id["key"] and id['key'] with value source
let count=0;
const refRe=/\b(_0x[0-9a-f]+)\s*\[\s*(['"])(.*?)\2\s*\]/g;
s=s.replace(refRe,(full,id,q,key)=>{
  const mp=maps.get(id);
  if(!mp||!mp.has(key))return full;
  let v=mp.get(key);
  count++;
  // if function expression, wrap in parens
  if(/^function\b/.test(v)||/^\(/.test(v)||/=>/.test(v)) return '('+v+')';
  return v;
});
console.error('Replaced refs:',count);
fs.writeFileSync(process.argv[3],s);
