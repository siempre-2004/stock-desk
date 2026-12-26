// Stock Desk · Scriptable. Codes stay in the widget. The network request contains no watchlist.
const defaults = ["000665","601857","601111"];
const base = "https://siempre-2004.github.io/stock-desk/";
const ids = (args.widgetParameter || "").match(/\b[0-9]{6}\b/g);
const codes = [...new Set(ids || defaults)].slice(0,config.widgetFamily === "large" ? 8 : 3);
const small = config.widgetFamily === "small";
const w = new ListWidget();
w.backgroundColor = new Color("#0D1422");
w.setPadding(12,14,12,14);
w.url = base + "market/#watch";
function label(stack,s,size,color) {
  const t = stack.addText(s);
  t.font = Font.semiboldSystemFont(size);
  t.textColor = new Color(color);
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.72;
}
let market;
try {
  const req = new Request(base + "data/feed.json");
  req.timeoutInterval = 15;
  const data = await req.loadJSON();
  if (data.market && data.market.names && data.market.quotes) market = data.market;
} catch (e) {}
const head = w.addStack();
label(head,small ? "A 股" : "Stock Desk",15,"#FFFFFF");
head.addSpacer();
label(head,market ? (small ? market.day.slice(5) : market.day)+" 收盘" : "待更新",11,"#B0C0D8");
if (market) {
  for (const code of codes) {
    w.addSpacer();
    const r = w.addStack();
    r.url = base+"stock/#"+code;
    const q = market.quotes[code];
    label(r,market.names[code] || code,14,"#FFFFFF");
    r.addSpacer();
    if(q && !small) { label(r,(q[0]/100).toFixed(2),14,"#DEE7F6"); r.addSpacer(15); }
    label(r,q ? (q[1]>0?"+":"")+q[1].toFixed(2)+"%" : "—",14,!q||!q[1]?"#BCC6D3":q[1]>0?"#FF7979":"#39DEAE");
  }
} else { w.addSpacer();label(w,"轻点查看网站",14,"#DEE7F6"); }
w.refreshAfterDate = new Date(Date.now()+60*60*1000);
if (!config.runsInWidget) await w.presentMedium();
Script.setWidget(w);
Script.complete();
