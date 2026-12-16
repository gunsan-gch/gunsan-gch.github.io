// Only read local document parts. Never load links, run macros or play media.
export const all = (node,name) => node ? Array.from(node.getElementsByTagNameNS('*',name)) : [];
export const one = (node,name) => node?.getElementsByTagNameNS('*',name)[0];
export const child = (node,name) => node && Array.from(node.children).find(e=>e.localName===name);
export const attr = (node,key) => node?.getAttribute(key) ?? '';
export const relId = node => Array.from(node?.attributes || []).find(a=>a.localName==='id' && a.prefix)?.value;
export const txt = node => all(node,'t').map(n=>n.textContent).join('');
export const norm = s => String(s??'').normalize('NFC').replace(/[\s\u200b\u00ad]+/gu,'');
export const has = (s,part) => !!norm(part) && norm(s).includes(norm(part));
export const match = (a,b) => norm(a)===norm(b);
export const ratio = (items,fn) => items.length ? items.filter(fn).length/items.length : 0;
export const message = s => {throw new Error(s)};
const invalid=()=>message('파일 구조를 읽을 수 없어요. 암호를 해제하고 원래 프로그램에서 새 파일로 저장해 주세요.');
const dec=new TextDecoder();
export async function unpack(file){
  if(!file.size||file.size>125*1024*1024)message('0바이트보다 크고 125MB 이하인 파일을 선택해 주세요.');
  const end=new DataView(await file.slice(-65557).arrayBuffer());
  let z=end.byteLength-22;
  for(;z>=0;z--)if(end.getUint32(z,true)===0x06054b50 && z+22+end.getUint16(z+20,true)===end.byteLength)break;
  if(z<0)invalid();
  const count=end.getUint16(z+10,true),len=end.getUint32(z+12,true),pos=end.getUint32(z+16,true);
  if(!count || count>5000||len>4e6||pos+len>file.size)invalid();
  const cd=new DataView(await file.slice(pos,pos+len).arrayBuffer());
  const parts=new Map(),cache=new Map();
  let total=0;
  for(let n=0,i=0;n<count;n++){
    if(i+46>len||cd.getUint32(i,true)!==0x02014b50)invalid();
    const u=o=>cd.getUint16(i+o,true),d=o=>cd.getUint32(i+o,true);
    if(u(8)&1||i+46+u(28)>len)invalid();
    const name=dec.decode(new Uint8Array(cd.buffer,i+46,u(28)));
    if(parts.has(name))invalid();
    parts.set(name,{method:u(10),compressed:d(20),size:d(24),offset:d(42)});
    i+=46+u(28)+u(30)+u(32);
  }
  async function bytes(name){
    if(!parts.has(name))return null;
    const {method,compressed,size,offset}=parts.get(name);
    total+=size;
    if(size>5e6||compressed>6e6||total>26e6||cache.size>300)message('문서의 편집 정보가 너무 커요. 새 문서에 실습 내용만 복사해 저장하세요.');
    const head=new DataView(await file.slice(offset,offset+30).arrayBuffer());
    if(head.byteLength!==30||head.getUint32(0,true)!==0x04034b50)invalid();
    const start=offset+30+head.getUint16(26,true)+head.getUint16(28,true);
    if(start+compressed>pos||![0,8].includes(method))invalid();
    let stream=file.slice(start,start+compressed).stream();
    if(method===8){
      if(!window.DecompressionStream)message('최신 버전의 엣지 또는 크롬에서 열어 주세요.');
      stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
    }
    const reader=stream.getReader(),buf=new Uint8Array(size);
    let at=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      if(at+value.length>size){await reader.cancel();invalid()}
      buf.set(value,at);at+=value.length;
    }
    if(at!==size)invalid();
    return buf;
  }
  async function xml(name){
    if(cache.has(name))return cache.get(name);
    const buf=await bytes(name);
    if(!buf)return null;
    const source=buf[0]===255&&buf[1]===254?new TextDecoder('utf-16le').decode(buf):dec.decode(buf);
    if(/<!DOCTYPE|<!ENTITY/i.test(source))invalid();
    const doc=new DOMParser().parseFromString(source,'application/xml');
    if(one(doc,'parsererror'))invalid();
    cache.set(name,doc);
    return doc;
  }
  async function rels(path){
    const k=path.lastIndexOf('/')+1,dir=path.slice(0,k);
    const doc=await xml(dir+'_rels/'+path.slice(k)+'.rels');
    const map=new Map();
    for(const r of all(doc,'Relationship')){
      const target=attr(r,'Target');
      if(attr(r,'TargetMode')==='External'||!target||/^[a-z]+:|^\/\//i.test(target))continue;
      const resolved=new URL(target,'https://local.invalid/'+dir).pathname.slice(1);
      map.set(attr(r,'Id'),resolved);
    }
    return map;
  }
  return {xml,rels,bytes,names:[...parts.keys()],has:p=>parts.has(p)};
}
export function rubric(names){
  const groups=names.map(name=>({name,rows:[]}));
  const add=(group,title,max,value,hint='')=>{
    const manual=value==null;
    const score=manual?null:Math.min(value<1?max-1:max,Math.round(max*Number(value)));
    if(!manual&&(!Number.isFinite(score)||score<0||score>max))message('채점 항목을 확인하지 못했어요.');
    groups[group].rows.push({title,max,manual,score,hint});
  };
  const finish=()=>{
    if(groups.flatMap(g=>g.rows).reduce((a,r)=>a+r.max,0)!==500)message('채점표 배점을 확인하지 못했어요.');
    return {groups};
  };
  const check=(i,title,max,tests)=>{
    const issues=tests.filter(([ok])=>!ok).map(([,what])=>what);
    add(i,title,max,1-issues.length/tests.length,issues.length?'확인할 부분 · '+issues.join(' / '):'');
  };
  return {add,finish,check};
}

export const val=n=>attr(n,'val');
export const enabled=(n,key)=>/^(1|true|on)$/.test(attr(n,key));
export const chartValues=n=>all(n,'pt').sort((a,b)=>+attr(a,'idx')- +attr(b,'idx')).map(pt=>one(pt,'v')?.textContent);
export function seriesScore(chart,expected){
  if(!chart)return 0;
  const series=all(chart,'ser');
  return ratio(expected,([name,categories,numbers],i)=>{
    const actual=series[i],labels=chartValues(one(actual,'cat')),values=chartValues(one(actual,'val'));
    const numeric=x=>Number(norm(x).replace(/,/g,''));
    return match(one(one(actual,'tx'),'v')?.textContent,name[0])&&labels.length===categories.length&&values.length===numbers.length&&
      categories.every((v,j)=>match(labels[j],v)&&values[j]!=null&&Math.abs(numeric(values[j])-numeric(numbers[j]))<0.0001);
  });
}
