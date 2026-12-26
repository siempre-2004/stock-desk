'use strict';
// Single-security CSV/TSV. Return ISO date, OHLC in fen, and volume in shares.
// No raw field, file name or input row is included in an error or in the result.
function parseDailyCSV(text, defaultUnit='shares'){
  if(!['shares','lots'].includes(defaultUnit))throw Error('请选择成交量单位（股或手）。');
  if(typeof text!=='string'||!text.trim())throw Error('请先选择或粘贴包含表头的日线数据。');
  if(text.length>4*1024*1024)throw Error('文本过长，请只保留一只股票的日线数据。');
  const fail=(line,message)=>{throw Error('第 '+line+' 行，'+message);};
  const source=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
  const first=source.findIndex(line=>line.trim());
  const separator=source[first].includes('\t')?'\t':',';
  // One physical line per trading day. Preserve empty cells and escaped quotes.
  function cells(line,number){
    const row=[];
    let i=0;
    for(;;){
      while(line[i]===' ')i++;
      let field='';
      if(line[i]==='"'){
        i++;
        for(;;){
          const end=line.indexOf('"',i);
          if(end<0)fail(number,'引号未闭合。请确保每个交易日只占一行。');
          field+=line.slice(i,end);
          i=end+1;
          if(line[i]!=='"')break;
          field+='"';
          i++;
        }
        while(line[i]===' ')i++;
        if(i<line.length&&line[i]!==separator)fail(number,'结束引号后应为分隔符。');
      }else{
        const start=i;
        while(i<line.length&&line[i]!==separator){
          if(line[i]==='"')fail(number,'引号应从单元格开头开始。');
          i++;
        }
        field=line.slice(start,i);
      }
      row.push(field.trim().normalize('NFKC'));
      if(i===line.length)return row;
      i++;
    }
  }
  const header=cells(source[first],first+1).map(s=>s.toLowerCase().replace(/[\s_()\[\]\/\-]/g,''));
  if(header.some(s=>/账户|帐户|账号|帐号|股东|密码|身份证|客户|开户|券商|交割|委托|合同号|流水号|成交编号|成交时间|成交日期|成交价格?|成交数量|买入|卖出|买卖|持仓|盈亏|手续费|资金余额|account|password|token|apikey|secret|orderid|tradeid|clientid|broker|position|quantity|commission/.test(s))){
    fail(first+1,'检测到可能的账户或交易字段。请只导入公开的日线行情，勿导入交割单。');
  }
  function column(label,aliases,required=true){
    const found=header.flatMap((s,i)=>aliases.includes(s)?[i]:[]);
    if(found.length>1)fail(first+1,label+'列重复，请只保留一列。');
    if(required&&!found.length)fail(first+1,'表头缺少'+label+'列，请与示例核对。');
    return found[0];
  }
  const day=column('日期',['日期','交易日期','交易日','时间','date','tradedate']);
  const prices=['开盘','最高','最低','收盘'].map((name,i)=>({
    name, index:column(name,[name,name+'价',name+'元',name+'价元',['open','high','low','close'][i]])
  }));
  const shares=['成交量股','成交股数','成交量shares','volumeshares','vol股','volume股','shares'];
  const lots=['vol','成交量手','成交手数','成交量lots','volumelots','vol手','volume手','lots'];
  const volume=column('成交量',['成交量','volume',...shares,...lots]);
  const unit=lots.includes(header[volume])?100:shares.includes(header[volume])?1:defaultUnit==='lots'?100:1;
  const code=column('代码',['代码','股票代码','证券代码','股票代号','symbol','tscode','code','stockcode','ticker'],false);
  const name=column('简称',['股票名称','股票简称','证券简称','证券名称','名称','简称','name','stockname'],false);
  const rows=[],dates=new Set();
  let instrument;
  function number(value,factor,line,label){
    if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(value))fail(line,label+'必须为正数。');
    const raw=Number(value.replaceAll(',',''))*factor;
    const integer=Math.round(raw);
    if(!Number.isSafeInteger(integer)||integer<=0||Math.abs(raw-integer)>1e-6){
      fail(line,label+(label==='成交量'?'需换算为正整数股，请核对单位。':'需为正数且精确到分，请使用不复权日线。'));
    }
    return integer;
  }
  for(let i=first+1;i<source.length;i++){
    if(!source[i].trim())continue;
    const line=i+1;
    if(rows.length>=3000)fail(line,'最多支持 3000 个交易日，请缩短区间。');
    const row=cells(source[i],line);
    if(row.length!==header.length)fail(line,'列数与表头不一致，请检查逗号或制表符。');
    if(code!==undefined||name!==undefined){
      let id=row[code]??row[name];
      if(code!==undefined){
        const m=id.toUpperCase().match(/^(?:(?:SH|SZ|BJ)\.?)?(\d{6})(?:\.(?:SH|SZ|BJ))?$/);
        if(!m)fail(line,'请保留完整的六位股票代码。');
        id=m[1];
      }
      if(!id)fail(line,'股票简称不能为空。');
      if(instrument!==undefined&&instrument!==id)fail(line,'检测到多只股票，请每次只导入一只。');
      instrument=id;
    }
    const match=row[day].match(/^(\d{4})(\d{2})(\d{2})$/)||
      row[day].match(/^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/)?.filter((_,j)=>j!==2);
    if(!match)fail(line,'日期格式应为 2026-01-05、20260105 或 2026/1/5。');
    const iso=match[1]+'-'+match[2].padStart(2,'0')+'-'+match[3].padStart(2,'0');
    const stamp=Date.parse(iso+'T00:00:00Z');
    if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==iso)fail(line,'日期不存在。');
    if(dates.has(iso))fail(line,'日期重复，每个交易日只能有一行。');
    dates.add(iso);
    const [o,h,l,c]=prices.map(({index,name})=>number(row[index],100,line,name+'价'));
    if(l>Math.min(o,c)||h<Math.max(o,c))fail(line,'开盘价和收盘价必须在最低价与最高价之间。');
    rows.push([iso,o,h,l,c,number(row[volume],unit,line,'成交量')]);
  }
  if(rows.length<21)throw Error('目前有 '+rows.length+' 根日线，至少需要 21 根才能比较前 20 个交易日。');
  return rows.sort((a,b)=>a[0]<b[0]?-1:1);
}
if(typeof module!=='undefined')module.exports=parseDailyCSV;
