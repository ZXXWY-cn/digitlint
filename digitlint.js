// Shared by the offline page and the Node CLI. No network, storage or dependencies.
const DigitLint = (() => {
  const scales = {
    '千': 3, '万': 4, '萬': 4, '十万': 5, '百万': 6, '百萬': 6,
    '千万': 7, '千萬': 7, '亿': 8, '億': 8, '十亿': 9, '十億': 9,
    '百亿': 10, '千亿': 11, '万亿': 12, '萬億': 12,
    thousand: 3, million: 6, billion: 9, trillion: 12, k: 3, mn: 6, bn: 9
  };
  const currencies = {cny:'CNY', rmb:'CNY', '人民币':'CNY', '元':'CNY', '人民币元':'CNY',
    '美元':'USD', 'us$':'USD', usd:'USD', '欧元':'EUR', eur:'EUR', '€':'EUR', '$':'$', '¥':'¥'};
  const units = {
    kg:['g',3], '千克':['g',3], '公斤':['g',3], g:['g',0], '克':['g',0], mg:['g',-3], '毫克':['g',-3],
    km:['m',3], '公里':['m',3], '千米':['m',3], m:['m',0], '米':['m',0],
    mm:['m',-3], '毫米':['m',-3], cm:['m',-2], '厘米':['m',-2],
    ml:['L',-3], '毫升':['L',-3], l:['L',0], '升':['L',0],
    '°c':['°C',0], '℃':['°C',0], '°f':['°F',0], '℉':['°F',0],
    '%':['%',0], '％':['%',0], percent:['%',0], 'per cent':['%',0],
    '个百分点':['pp',0], '個百分點':['pp',0], '百分点':['pp',0], pp:['pp',0],
    'percentage point':['pp',0], 'percentage points':['pp',0],
    '基点':['pp',-2], bps:['pp',-2], 'basis points':['pp',-2], 'basis point':['pp',-2],
    '秒':['s',0], s:['s',0], sec:['s',0], seconds:['s',0], second:['s',0],
    '毫秒':['s',-3], ms:['s',-3], milliseconds:['s',-3], millisecond:['s',-3]
  };
  const alternatives = obj => Object.keys(obj).sort((a,b) => b.length - a.length)
    .map(x => x.replaceAll('$','\\$') + (/[a-z]$/i.test(x) ? '(?![a-z])' : '')).join('|');
  const money = alternatives(currencies);
  const pattern = new RegExp([
    '(?:(<=|>=|[<>=≤≥≈~])\\s*)?', '(?:(' + money + ')\\s*)?',
    '([+−-]?(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:[.][0-9]+)?|[+−-]?[.][0-9]+)',
    '(?:\\s*(' + alternatives(scales) + '))?',
    '(?:\\s*(' + alternatives(units) + '|' + money + '))?'
  ].join(''), 'gi');

  // Shift the decimal point as text. Long IDs and small fractions retain their precision.
  function decimal(raw, shift) {
    const [whole, fraction=''] = raw.replace(/[,−+-]/g,'').split('.');
    const digits = whole + fraction, position = whole.length + shift;
    const left = digits.slice(0, Math.max(0,position)).padEnd(Math.max(0,position),'0');
    const right = '0'.repeat(Math.max(0,-position)) + digits.slice(Math.max(0,position));
    const value = (left.replace(/^0+/,'') || '0') + ('.' + right).replace(/0+$/,'').replace(/[.]$/,'');
    return /^[−-]/.test(raw) && value !== '0' ? '-' + value : value;
  }

  // Read citations before numbers so a year or DOI is not checked twice.
  const cite = /\[\s*\d+(?:\s*[,，–—-]\s*\d+)*\s*\]|\\cite[tp]?\{[^{}\n]+\}|10\.\d{4,9}\/[a-z0-9._;()\/:+-]+|[（(][A-Z][a-zA-Z'-]+(?: et al\.)?,?\s+(?:19|20)\d{2}[a-z]?[)）]/g;
  function extract(text) {
    const refs = [];
    const masked = text.replace(cite, (raw,start) => {
      const length=raw.length;
      if(raw.startsWith('10.')) raw=raw.replace(/[.;]+$/,'');
      refs.push({raw,start,end:start+raw.length,unit:'ref',op:'',
        value:raw.replace(/[\s,，]+/g,',').replace(/[–—]/g,'-').replace('（','(').replace('）',')')});
      return '#'.repeat(length);
    });
    const items = [];
    for (const m of masked.matchAll(pattern)) {
      const [, op='', prefix='', raw, scale='', suffix=''] = m;
      const tail = suffix.toLowerCase();
      const [unit, shift] = units[tail] || [currencies[tail] || currencies[prefix.toLowerCase()] || '', 0];
      items.push({
        raw:m[0], start:m.index, end:m.index+m[0].length, unit,
        op:({'≤':'<=','≥':'>=','~':'≈'})[op] || op,
        value:decimal(raw, (scales[scale.toLowerCase()] || 0) + shift)
      });
      if (items.length > 250) throw new RangeError('Too many expressions');
    }
    if (items.length+refs.length>250) throw new RangeError('Too many expressions');
    return items.concat(refs).sort((x,y)=>x.start-y.start);
  }
  function classify(a,b) {
    if (!a) return 'added';
    if (!b) return 'missing';
    if (a.unit === 'ref' && b.unit === 'ref') return a.value === b.value ? 'same' : 'citation';
    if (a.unit !== b.unit) return 'unit';
    if (a.op !== b.op) return 'operator';
    if (a.value !== b.value) return 'value';
    return 'same';
  }
  // Preserve order. Prefer exact anchors to lining up every number by position.
  function compare(source, rewrite) {
    const a = extract(source), b = extract(rewrite);
    const cost = Array.from({length:a.length+1}, (_,i) =>
      Array.from({length:b.length+1}, (_,j) => i+j));
    const price = (x,y) => classify(x,y) === 'same' ? 0 :
      (x.unit === 'ref' || y.unit === 'ref') && x.unit !== y.unit ? 3 : (x.unit === y.unit || x.value === y.value ? 1 : 1.5);
    for (let i=1;i<=a.length;i++) for (let j=1;j<=b.length;j++) {
      cost[i][j] = Math.min(cost[i-1][j]+1, cost[i][j-1]+1,
        cost[i-1][j-1]+price(a[i-1],b[j-1]));
    }
    let i=a.length, j=b.length;
    const rows = [];
    while (i || j) {
      let before=null, after=null;
      if (i && j && cost[i][j] === cost[i-1][j-1]+price(a[i-1],b[j-1])) {
        before=a[--i]; after=b[--j];
      } else if (i && cost[i][j] === cost[i-1][j]+1) before=a[--i];
      else after=b[--j];
      rows.push({before, after, kind:classify(before,after)});
    }
    return rows.reverse();
  }
  return {compare, extract};
})();
if (typeof module !== 'undefined') module.exports = DigitLint;
