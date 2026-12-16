// Read the HWP 5.0 record types used in this practice set. Embedded objects
// are never opened in an application. Only OOXMLChartContents is interpreted.
import {one,message} from './cbt-core.js?v=2';
const utf16=new TextDecoder('utf-16le'),ascii=new TextDecoder();
const fail=()=>message('한글 파일의 편집 정보를 읽지 못했어요. 한글에서 암호를 풀고 한글 표준 문서(.hwpx)로 다시 저장하세요.');
const check=ok=>{if(!ok)fail()};
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const u=(b,i)=>view(b).getUint16(i,true),d=(b,i)=>view(b).getUint32(i,true);
const sig=[208,207,17,224,161,177,26,225];
const compound=b=>sig.every((x,i)=>x===b[i]);
export async function isHwp(f){return compound(new Uint8Array(await f.slice(0,8).arrayBuffer()))}
function storage(data){
  check(compound(data)&&data.length>=512);
  const width=2**u(data,30),small=2**u(data,32);
  check([512,4096].includes(width)&&small===64);
  const count=Math.floor(data.length/width)-1;
  function sector(n){
    check(n<count);
    return data.subarray((n+1)*width,(n+2)*width);
  }
  const entries=[];
  const readIds=page=>{for(let i=0;i<page.length;i+=4)if(d(page,i)<count)entries.push(d(page,i))};
  readIds(data.subarray(76,512));
  let page=d(data,68);
  const visited=new Set();
  for(let j=0;j<d(data,72);j++){
    check(j<400&&!visited.has(page));visited.add(page);
    const b=sector(page);
    readIds(b.subarray(0,width-4));page=d(b,width-4);
  }
  check(d(data,44)<=entries.length&&d(data,44)<=Math.ceil(count*4/width)+16);
  const fat=entries.slice(0,d(data,44)).map(sector);
  let miniFat,miniRoot;
  function chain(first,size,mini=false){
    const step=mini?small:width;
    check(size<=32*1024*1024||size===-1);
    const pieces=[],seen=new Set();
    let id=first;
    while(id!==0xfffffffe&&(size<0||pieces.length*step<size)){
      check(!seen.has(id)&&pieces.length*step<Math.max(size,1024*1024));
      seen.add(id);
      if(mini){
        check(id*step<miniRoot.length&&id*4<miniFat.length);
        pieces.push(miniRoot.subarray(id*step,id*step+step));id=d(miniFat,id*4);
      }else{
        pieces.push(sector(id));
        const block=fat[Math.floor(id*4/width)];
        check(block);id=d(block,id*4%width);
      }
    }
    check(size<0||pieces.length*step>=size);
    const bytes=new Uint8Array(pieces.length*step);
    pieces.forEach((p,i)=>bytes.set(p,i*step));
    return size<0?bytes:bytes.subarray(0,size);
  }
  const dir=chain(d(data,48),-1),files=new Map();
  let root;
  for(let i=0;i+128<=dir.length;i+=128){
    const len=u(dir,i+64),type=dir[i+66];
    if(!len||len>64)continue;
    const name=utf16.decode(dir.subarray(i,i+len-2)),ref=[d(dir,i+116),d(dir,i+120)];
    if(type===5)root=ref;
    if(type===2)files.set(name,ref);
  }
  let budget=40*1024*1024;
  function get(name){
    const ref=files.get(name);if(!ref)return null;
    const [first,size]=ref;
    budget-=size;check(budget>=0);
    const mini=size<d(data,56);
    if(mini&&!miniFat){
      check(root);miniFat=chain(d(data,60),d(data,64)*width);miniRoot=chain(...root);
    }
    return chain(first,size,mini);
  }
  return {get,names:[...files.keys()]};
}
export function embeddedChart(buf){
  try{
    const bytes=storage(compound(buf)?buf:buf.subarray(4)).get('OOXMLChartContents');
    if(!bytes||bytes.length>2e6)return null;
    const s=ascii.decode(bytes);
    if(/<!DOCTYPE|<!ENTITY/i.test(s))return null;
    const doc=new DOMParser().parseFromString(s,'application/xml');
    return one(doc,'chartSpace')&&!one(doc,'parsererror')?doc:null;
  }catch{return null}
}
function records(bytes){
  const rows=[],stack=[];
  for(let i=0;i<bytes.length;){
    const h=d(bytes,i);i+=4;
    let size=h>>>20;
    if(size===4095){size=d(bytes,i);i+=4}
    const level=h>>>10&1023;
    check(i+size<=bytes.length&&level<64&&rows.length<45000);
    const node={top:level===0,tag:h&1023,b:bytes.subarray(i,i+size),children:[]};
    if(level)stack[level-1]?.children.push(node);
    stack[level]=node;stack.length=level+1;
    rows.push(node);i+=size;
  }
  return rows;
}
const str=(b,i)=>utf16.decode(b.subarray(i+2,i+2+2*u(b,i)));
const after=(b,i)=>i+2+u(b,i)*2;
const rgb=(b,i)=>'#'+Array.from(b.subarray(i,i+3),a=>a.toString(16).padStart(2,'0')).join('').toUpperCase();
const doc=()=>document.implementation.createDocument('','part');
function add(parent,tag,attrs={},text){
  const n=(parent.ownerDocument||parent).createElementNS(null,tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  if(text!==undefined)n.textContent=text;
  parent.append(n);return n;
}
function header(bytes){
  const root=doc(),list=records(bytes),of=t=>list.filter(o=>o.tag===t).map(o=>o.b);
  const counts=of(17)[0],fonts=of(19);
  let offset=0;
  for(const [i,lang] of ['HANGUL','LATIN'].entries()){
    const n=d(counts,4*(i+1)),group=add(root.documentElement,'fontface',{lang});
    fonts.slice(offset,offset+n).forEach((b,id)=>add(group,'font',{id,face:str(b,1)}));
    offset+=n;
  }
  of(20).forEach((b,i)=>{
    const n=add(root.documentElement,'borderFill',{id:i+1});
    ['left','right','top','bottom'].forEach((name,j)=>add(n,name+'Border',{type:b[2+j*6]===8?'DOUBLE_SLIM':b[2+j*6]?'SOLID':'NONE'}));
    if(u(b,0)&0x1f8)add(n,'slash',{type:'CENTER'});
    if(b.length>=40&&d(b,32)&1)add(n,'winBrush',{faceColor:rgb(b,36)});
    if(b.length>=65&&d(b,32)&4){
      const g=add(n,'gradation',{type:b[36]===1?'LINEAR':'OTHER',angle:d(b,37)});
      add(g,'color',{value:rgb(b,57)});add(g,'color',{value:rgb(b,61)});
    }
  });
  of(21).forEach((b,id)=>{
    const n=add(root.documentElement,'charPr',{id,height:d(b,42),textColor:rgb(b,52),shadeColor:rgb(b,60),symMark:d(b,46)>>>21&15?'MARK':'NONE'});
    add(n,'fontRef',{hangul:u(b,0),latin:u(b,2)});
    add(n,'ratio',{hangul:b[14],latin:b[15]});
    add(n,'spacing',{hangul:b[21],latin:b[22]});
    if(b[46]&1)add(n,'italic');if(b[46]&2)add(n,'bold');
  });
  of(25).forEach((b,id)=>{
    const n=add(root.documentElement,'paraPr',{id}),margin=add(n,'margin');
    add(margin,'left',{value:d(b,4)/2});add(margin,'next',{value:d(b,20)/2});
    add(n,'align',{horizontal:['JUSTIFY','LEFT','RIGHT','CENTER'][b[0]>>>2&7]||'OTHER'});
  });
  of(26).forEach((b,id)=>{
    const k=after(b,after(b,0))+4;
    add(root.documentElement,'style',{id,name:str(b,0),paraPrIDRef:u(b,k),charPrIDRef:u(b,k+2)});
  });
  return root;
}

function body(bytes){
  const root=doc(),list=records(bytes);
  const sub=(n,t)=>n?.children.find(c=>c.tag===t)?.b;
  let tbl=null,cell=null,host=root.documentElement;
  for(const node of list){
    const {tag,b}=node;
    if(tag===66){
      if(node.top){host=root.documentElement;cell=null;tbl=null}
      const p=add(cell||host,'p',{paraPrIDRef:u(b,8),styleIDRef:b[10]});
      const text=sub(node,67),style=sub(node,68);
      if(text){
        const s=utf16.decode(text),runs=[];
        if(style)for(let i=0;i+8<=style.length;i+=8)runs.push([d(style,i),d(style,i+4)]);
        if(!runs.length)runs.push([0,0]);
        for(let j=0;j<runs.length;j++){
          const span=s.slice(runs[j][0],runs[j+1]?.[0]).replace(/[\x01-\x09\x0b\x0c\x0e-\x17][\s\S]{7}|[\x00-\x1f]/g,'');
          if(span)add(add(p,'run',{charPrIDRef:runs[j][1]}),'t',{},span);
        }
      }
    }
    if(tag===71){
      const type=ascii.decode(b.subarray(0,4)),component=sub(node,76);
      if(type===' lbt'){
        const t=sub(node,77);
        if(t){tbl=add(root.documentElement,'tbl',{rowCnt:u(t,4),colCnt:u(t,6)});cell=null;host=tbl}
      }else if(type==='umf%'){add(cell||host,'fieldBegin',{type:'FORMULA'})}
      else if(type==='deqe'&&sub(node,88))add(add(root.documentElement,'equation'),'script',{},str(sub(node,88),4));
      else if(type==='mkob'&&sub(node,87))add(root.documentElement,'bookmark',{name:str(sub(node,87),10)});
      else if(type==='tudt'){
        const n=add(root.documentElement,'dutmal');add(n,'mainText',{},str(b,4));add(n,'subText',{},str(b,after(b,4)));
      }else if(type==='daeh'||type==='  nf'){
        cell=null;host=add(root.documentElement,type==='daeh'?'header':'footNote');
      }else if(type==='onwn')add(root.documentElement,'newNum',{numType:(u(b,4)&15)===0?'PAGE':'OTHER',num:u(b,8)});
      else if(type==='pngp')add(root.documentElement,'pageNum',{pos:(b[5]&15)===6?'BOTTOM_RIGHT':'OTHER',formatType:({4:'LATIN_CAPITAL',1:'CIRCLE_DIGIT',8:'DIGIT'})[b[4]]||'OTHER'});
      else if(type===' osg'&&component){
        const k=ascii.decode(component.subarray(0,4));
        const name=({'cer$':'rect','lle$':'ellipse','cip$':'pic','tat$':'textart','elo$':'ole','noc$':'container'})[k];
        if(!name)continue;
        cell=null;host=add(root.documentElement,name);
        add(host,'sz',{width:d(b,16),height:d(b,20)});
        add(host,'pos',{horzOffset:d(b,12),vertOffset:d(b,8)});
        const props=node.children.find(n=>n.tag===76);
        if(name==='pic'){
          const img=sub(props,85);
          if(img)add(host,'img',{effect:img[70]===1?'GRAY_SCALE':'OTHER',binaryItemIDRef:u(img,71)});
          const link=sub(node,87)||sub(props,87);
          if(link&&link.length>=24)host.setAttribute('href',str(link,20));
        }else if(name==='textart'&&sub(props,90)){
          const art=sub(props,90);
          host.setAttribute('text',str(art,32));host.setAttribute('fontName',str(art,after(art,32)));
        }
        if(component.length>=217&&['rect','ellipse','textart'].includes(name)){
          if(d(component,209)&1)add(host,'winBrush',{faceColor:rgb(component,213)});
          add(host,'lineShape',{style:[2,3,4].includes(component[204]&63)?'DASH':'OTHER'});
        }
      }
    }else if(tag===72&&tbl&&host===tbl){
      if(b.length<34)cell=add(tbl,'caption');
      else {
        cell=add(tbl,'tc',{borderFillIDRef:u(b,32)});
        add(cell,'cellAddr',{colAddr:u(b,8),rowAddr:u(b,10)});
        add(cell,'cellSpan',{colSpan:u(b,12),rowSpan:u(b,14)});
      }
    }else if(tag===73){
      add(add(root.documentElement,'pagePr',{width:d(b,0),height:d(b,4)}),'margin',{left:d(b,8),right:d(b,12),top:d(b,16),bottom:d(b,20),header:d(b,24),footer:d(b,28)});
    }
  }
  return root;
}
export async function parseHwp(file){
  if(file.size>64*1024*1024)message('HWP는 64MB 이하로 저장하거나 한글 표준 문서(.hwpx)로 저장하세요.');
  const store=storage(new Uint8Array(await file.arrayBuffer()));
  const headerPart=store.get('FileHeader');
  check(headerPart&&ascii.decode(headerPart.subarray(0,17))==='HWP Document File'&&!(d(headerPart,36)&6));
  let budget=20*1024*1024;
  const load=async name=>{
    const raw=store.get(name);check(raw);
    if(!(d(headerPart,36)&1)){budget-=raw.length;check(budget>=0);return raw}
    // Hancom writes the CRC32 and uncompressed length but omits the gzip header.
    const trailer=raw.length>8&&d(raw,raw.length-4)<=20*1024*1024;
    const gzipHeader=new Uint8Array([31,139,8,0,0,0,0,0,0,255]);
    const reader=new Blob(trailer?[gzipHeader,raw]:[raw]).stream().pipeThrough(new DecompressionStream(trailer?'gzip':'deflate-raw')).getReader();
    const chunks=[];let len=0;
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      budget-=value.length;
      if(budget<0){await reader.cancel();fail()}
      chunks.push(value);len+=value.length;
    }
    const out=new Uint8Array(len);let at=0;
    for(const part of chunks){out.set(part,at);at+=part.length}
    return out;
  };
  const names=store.names.filter(n=>/^Section\d+$/.test(n)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  check(names.length&&names.length<=40);
  const parts=new Map([['Contents/header.xml',header(await load('DocInfo'))]]);
  for(const [i,n] of names.entries())parts.set('Contents/section'+i+'.xml',body(await load(n)));
  for(const n of store.names.filter(n=>/^BIN[0-9A-F]+\.OLE$/i.test(n)).slice(0,5)){
    const chart=embeddedChart(await load(n));
    if(chart){parts.set('Chart/chart1.xml',chart);break}
  }
  return {names:[...parts.keys()],xml:async n=>parts.get(n),legacy:true};
}
