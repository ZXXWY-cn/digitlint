// Import only the document body. Do not render markup or follow links.
const DigitFiles = (() => {
  const limit = 16 * 1024 * 1024;
  const decode = bytes => new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  const fail = message => { throw new Error(message); };

  // Read just word/document.xml using its ZIP central directory entry.
  async function documentXML(bytes) {
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const u16 = i=>view.getUint16(i,true), u32 = i=>view.getUint32(i,true);
    let end=bytes.length-22;
    const min=Math.max(0,end-65535);
    while(end>=min && (u32(end)!==0x06054b50 || end+22+u16(end+20)!==bytes.length)) end--;
    if(end<min) fail('Invalid DOCX');
    let offset=u32(end+16);
    for(let i=0;i<u16(end+10);i++){
      if(u32(offset)!==0x02014b50) fail('Bad directory');
      const nameLen=u16(offset+28);
      const name=decode(bytes.subarray(offset+46,offset+46+nameLen));
      if(name==='word/document.xml'){
        const method=u16(offset+10), length=u32(offset+20), expected=u32(offset+24);
        const local=u32(offset+42);
        if(u16(offset+8)&1 || u32(local)!==0x04034b50) fail('Invalid or encrypted DOCX');
        if(expected>limit) fail('Document body too large');
        const start=local+30+u16(local+26)+u16(local+28);
        if(start+length>end) fail('Truncated DOCX');
        const data=bytes.subarray(start,start+length);
        let xml;
        if(method===0) xml=data;
        else if(method!==8) fail('Unsupported ZIP method');
        else if(typeof module!=='undefined' && module.exports) {
          xml=require('node:zlib').inflateRawSync(data,{maxOutputLength:limit});
        } else {
          const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
          xml=new Uint8Array(expected);
          let n=0;
          while(true){
            const {done,value}=await reader.read();
            if(done)break;
            if(n+value.length>expected){await reader.cancel();fail('DOCX size mismatch')}
            xml.set(value,n);n+=value.length;
          }
          if(n!==expected) fail('Incomplete DOCX');
        }
        if(xml.length!==expected) fail('DOCX size mismatch');
        return decode(xml);
      }
      offset+=46+nameLen+u16(offset+30)+u16(offset+32);
    }
    fail('Missing Word body');
  }

  function word(xml){
    const body=xml.match(/<w:body\b[^>]*>([\s\S]*?)<\/w:body>/)?.[1];
    if(!body)fail('Missing Word body');
    const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
    const unescape=s=>s.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);/g,(_,k)=>
      entities[k]??String.fromCodePoint(Number(k.slice(1).replace(/^x/,'0x'))));
    const parts=[];
    const tags=/<(?:w|m):t\b[^>]*>([^<]*)<\/(?:w|m):t>|<w:(tab|br|cr)\b[^>]*>|<\/w:(p|tc)>/g;
    for(const m of body.replace(/<w:(del|moveFrom)\b(?![^>]*\/>)[^>]*>[\s\S]*?<\/w:\1>/g,'').matchAll(tags)){
      parts.push(m[1]!=null?unescape(m[1]):m[2]==='tab'||m[3]==='tc'?'\t':'\n');
    }
    return parts.join('');
  }

  function markdown(s){
    const out=[];
    let fence=null;
    for(const line of s.replace(/^---[ \t]*\n[\s\S]*?\n(?:---|\.\.\.)[ \t]*(?:\n|$)/,'').split('\n')){
      const mark=line.match(/^ {0,3}(```+|~~~+)/)?.[1];
      if(fence){if(mark?.startsWith(fence))fence=null;continue}
      if(mark){fence=mark;continue}
      out.push(line);
    }
    return out.join('\n')
      .replace(/<!--[\s\S]*?-->/g,' ')
      .replace(/`+[^\n`]*`+/g,' ')
      .replace(/^\s*\[[^\]\n]+\]:\s*\S+.*$/gm,'')
      .replace(/\[(@[\w:./-]+(?:\s*;\s*@[\w:./-]+)*)\]/g,(_,keys)=>
        '\\cite{'+keys.replaceAll('@','').replace(/\s*;\s*/g,',')+'}')
      .replace(/!?\[([^\]\n]*)\]\(([^)\n]*)\)/g,(_,label,url)=>
        /^(?:https?:\/\/)?(?:dx\.)?doi\.org\//i.test(url)&&!label.includes('10.')?label+' '+url: /^\d+$/.test(label)?'['+label+']':label)
      .replace(/<\/?[a-zA-Z][^<>\n]*>/g,'')
      .replace(/^ *(?:#{1,6}\s+|>\s*|\d+[.)]\s+|[-*+]\s+)/gm,'')
      .replace(/\*\*|__|~~/g,'').replace(/\*([^*\n]+)\*/g,'$1')
      .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ');
  }

  function latex(s){
    return s.replace(/(^|[^\\])(?:\\\\)*%.*$/gm,'$1')
      .replace(/^[\s\S]*?\\begin\{document\}/,'').split('\\end{document}')[0]
      .replace(/\\begin\{(verbatim|lstlisting|minted|comment)\}[\s\S]*?\\end\{\1\}/g,' ')
      .replace(/\\(?:includegraphics|label|pageref|eqref|ref|url|bibliography|input|include|vspace|hspace)\*?(?:\[[^\]]*\])?\{[^{}]*\}/g,' ')
      .replace(/\\href\{[^{}]*\}/g,'')
      .replace(/\\begin\{(?:tabular|array)\}\{[^{}]*\}/g,' ')
      .replace(/\\(?:begin|end)\{[^{}]*\}(?:\[[^\]]*\])?/g,' ')
      .replace(/\\(?:[a-zA-Z]*cite[tp]?|citeauthor|citeyear)\*?\s*(?:\[[^\]]*\]\s*){0,2}\{([^{}]*)\}/g,'\\cite{$1}')
      .replace(/\\(?:SI|qty)\{([^{}]*)\}\{([^{}]*)\}/g,'$1 $2')
      .replace(/\\(?:num|text\w*|mathrm|mathbf|emph|section|subsection|unit|si)\*?\{([^{}]*)\}/g,'$1')
      .replace(/\\milli\\second\b/g,'ms').replace(/\\percent\b/g,'%')
      .replace(/\\leq?\b/g,'≤').replace(/\\geq?\b/g,'≥').replace(/\\approx\b/g,'≈')
      .replace(/\\%/g,'%').replace(/\\[,;:! ]|~|\\(?:quad|qquad)\b/g,' ')
      .replace(/\\\$/g,'＄').replace(/\$|\\[()[\]]/g,'').replaceAll('＄','$').replace(/\\\\/g,'\n');
  }
  async function read(name,bytes){
    if(bytes.length>limit)fail('File too large');
    const ext=name.toLowerCase().split('.').pop();
    if(!['docx','txt','tex','latex','md','markdown'].includes(ext)) fail('Unsupported format');
    let text=ext==='docx'?word(await documentXML(bytes)):decode(bytes);
    text=text.replace(/\r\n?/g,'\n');
    if(['md','markdown'].includes(ext))text=markdown(text);
    if(['tex','latex'].includes(ext))text=latex(text);
    if(!text.trim()||text.includes('\0'))fail('No readable body');
    return text.trim();
  }
  return {read,limit};
})();
if(typeof module!=='undefined') module.exports=DigitFiles;
