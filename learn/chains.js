(() => {
  'use strict';
  const root = document.getElementById('chainLab');
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = 'true';

  // These are business examples, never a graph of customer/supplier contracts.
  // Each anchor opens the cited section of a company disclosure on CNINFO.
  const themes = [
    {
      label: 'AI 算力',
      question: '服务器订单增加，设备厂也能多赚钱吗？',
      context: '服务器要用计算芯片，芯片生产要用设备。中间还隔着晶圆制造、封装和测试，需求传回设备厂需要时间。',
      trace: [
        '先找合同里的交付物。出租算力、卖服务器和卖芯片是三种生意，不能把同一笔金额算三次。',
        '从订单追到交付和验收，再看对应产品的收入、毛利率和应收账款。应收账款是客户还欠公司的钱。',
        '如果数据中心用现有机器就能交付服务，新增算力合同未必带来新机器，更不一定带来设备扩产。'
      ],
      demo: {
        base: '假设一台服务器售价 10 万元，成本 9 万元。原来卖 100 台，毛利是 100 万元。现在卖 120 台。',
        options: [
          ['售价不变', '每台仍赚 1 万元毛利。120 ×（10 − 9）= 120 万元，毛利增加 20 万元。'],
          ['每台降价 5 千元', '每台只剩 0.5 万元毛利。120 ×（9.5 − 9）= 60 万元，多卖了 20 台，毛利反而少了 40 万元。']
        ]
      },
      stages: [
        {
          role: '制造设备', name: '京仪装备', code: '688652', icon: 'wafer',
          report: '2026-03-31/1225056304.PDF#page=12',
          desc: '制造温控设备，控制晶圆生产时的工艺温度。',
          keys: /半导体.{0,6}设备|晶圆厂|晶圆制造|晶圓廠|光刻机|刻蚀设备|半导体专用温控|半導體設備|wafer fab|semiconductor equipment/i,
          trace: [
            '先分清谁在投资。设备厂自建产线，说明它准备花钱。晶圆厂向它采购，才可能给它带来订单。',
            '到年报里搜“温控设备”“存货”和“收入确认”。核对设备发出后，合同约定何时验收、何时记入收入。',
            '如果设备已经发出，但还在等客户验收，存货可能先增加。不能把项目投资额当作当期销售额。'
          ]
        },
        {
          role: '芯片设计', name: '寒武纪', code: '688256', icon: 'chip',
          report: '2026-03-13/1225007336.PDF#page=12',
          desc: '设计人工智能芯片，产品包括云端芯片和板卡。',
          keys: /算力芯片|智能芯片|AI\s*芯片|图形处理器|图形芯片|高带宽内存|高頻寬記憶體|算力卡|加速卡|\b(?:GPU|HBM\d*[a-z]?|AI chips?)\b/i,
          trace: [
            '先读产品名。算力芯片负责计算，高带宽内存（HBM）负责快速提供数据。一款存储产品发布，不能证明某款计算芯片已卖出。',
            '在年报里查“云端产品”“研发费用”。对比产品收入与毛利，再看研发开支，理解两者如何影响利润。',
            '新芯片发布后还要适配软件、通过客户测试。技术指标提高时，当期销量可能仍很小。'
          ]
        },
        {
          role: '整机集成', name: '浪潮信息', code: '000977', icon: 'server',
          report: '2026-04-11/1225096638.PDF#page=10',
          desc: '把芯片、内存等做成服务器，提供计算和存储系统。',
          keys: /算力|智算中心|AI\s*服务器|数据中心.{0,8}(?:扩建|采购|投资|机柜)|AI\s*伺服器|AI servers?|compute cluster/i,
          trace: [
            '核对买方要的是整机还是一段时间的计算服务。服务提供商可能已经有足够的服务器。',
            '在财报里找产品收入和营业成本。两者相减得到毛利，再对比客户回款与经营活动现金流。',
            '如果拿订单靠降价，或者芯片采购变贵，即使服务器卖得更多，毛利也可能更少。'
          ]
        }
      ]
    },
    {
      label: '新能源车',
      question: '碳酸锂降价，谁的成本先降？',
      context: '电池级锂盐可以用来生产正极材料，电芯再组合成电池包，装到车上。原料报价、工厂采购价和车价变动的时间可能不同。',
      trace: [
        '先看报价对应哪一种锂盐，区分当天现货价和企业按合同结算的价格。',
        '沿着锂盐、电池和整车，分别查销售单价、单位成本和毛利率。优先比较同类产品、相同时间段。',
        '上游降价时，电池厂可能还在消耗高价库存。等成本降下来，车企又可能要求电池厂降价。'
      ],
      demo: {
        base: '假设一套电池包售价 5 万元，成本 4 万元。现在每套成本降到 3.6 万元，看看售价对毛利的影响。',
        options: [
          ['售价仍为 5 万', '5 − 3.6 = 1.4 万元。每套毛利从 1 万元增加到 1.4 万元。'],
          ['售价降到 4.5 万', '4.5 − 3.6 = 0.9 万元。成本省了 4 千元，售价少了 5 千元，每套毛利反而少了 1 千元。']
        ]
      },
      stages: [
        {
          role: '锂盐生产', name: '赣锋锂业', code: '002460', icon: 'rock',
          report: '2026-03-31/1225059952.PDF#page=2', abstract: true,
          desc: '开发锂资源，生产电池级碳酸锂和氢氧化锂。',
          keys: /碳酸锂|氢氧化锂|锂盐|锂矿|锂精矿|锂辉石|提锂|锂价|碳酸鋰|lithium (?:price|carbonate|min)/i,
          trace: [
            '核对价格是期货、现货还是公司真实成交价。记下品级和单位，例如电池级碳酸锂每吨多少钱。',
            '在年报原文里查“锂化合物”和“销量”。同一产品的销售收入除以销量，才能粗估平均售价。',
            '原料来源不同，成本变化也不同。锂价下降时，外购矿石变便宜可能抵消部分售价下跌。'
          ]
        },
        {
          role: '动力电池', name: '宁德时代', code: '300750', icon: 'battery',
          report: '2026-03-10/1225002214.PDF#page=21',
          desc: '开发和生产动力电池，供车辆储存和输出电能。',
          keys: /动力电池|电芯|锂离子电池|电池装机|正极材料|磷酸铁锂|固态电池|三元电池|锂电池|動力電池|EV batter|battery cell/i,
          trace: [
            '先看说的是电池厂卖出的电池，还是已经装上车的电池。两者常常跨月，统计范围也可能不同。',
            '在年报里查“动力电池系统”和“毛利率”，再看销量。别把储能电池收入也算进去。',
            '电池销量增加的同时，如果客户要求的降价幅度大于成本降幅，每套电池的毛利就会减少。'
          ]
        },
        {
          role: '整车制造', name: '比亚迪', code: '002594', icon: 'car',
          report: '2026-03-27/1225046995.PDF#page=14',
          desc: '生产和销售新能源汽车，也经营电池等其他业务。',
          keys: /新能源汽车|新能源车|电动汽车|纯电动车|电动乘用车|插混|新能源乘用车|电动车销量|電動車|electric vehicles?|EV sales/i,
          trace: [
            '先分清产量、批发量和终端交付量。生产出来、交给经销商和最终卖给用户，可能发生在不同月份。',
            '把月度产销公告与年报汽车业务毛利率对照。留意车型结构、折扣和海外销售占比。',
            '如果车企把成本节省让给消费者，销量可能上升，但每辆车的利润未必增加。'
          ]
        }
      ]
    },
    {
      label: '核电',
      question: '一座核电站获批，什么时候才有售电收入？',
      context: '从项目核准到设备采购、工程施工，再到商业运行，往往跨越多个财报期。设备厂、工程公司和电站的收入节奏各有不同。',
      trace: [
        '先圈出公告里的动词。核准、开工、首次并网和投入商业运行，对应不同进度。',
        '设备厂查交付和验收，工程公司查履约进度，运营商查上网电量和结算价格。不要把整个项目投资算给一家企业。',
        '项目获批时还没有新机组投入商业运行。其他机组如果检修，运营商当年的总发电量甚至可能下降。'
      ],
      demo: {
        base: '只算售电收入。假设电站原来上网 10 亿度，每度结算 0.4 元，收入 4 亿元。现在上网 11 亿度。',
        options: [
          ['电价不变', '11 亿度 × 0.4 元 = 4.4 亿元。收入增加 4 千万元，还要扣除燃料、折旧等成本才能算利润。'],
          ['每度降 5 分', '11 亿度 × 0.35 元 = 3.85 亿元。多卖了 1 亿度电，收入却少了 1,500 万元。']
        ]
      },
      stages: [
        {
          role: '核电设备', name: '江苏神通', code: '002438', icon: 'valve',
          report: '2026-04-14/1225098098.PDF#page=19',
          desc: '制造核电工程用阀门，产品包括核级蝶阀和球阀。',
          keys: /核级阀|核电阀|核电设备|核级设备|蒸汽发生器|核岛设备|核电.{0,6}招标|nuclear equipment/i,
          trace: [
            '核实招标的是哪一类阀门。项目总投资里还有土建、其他设备等费用，不能都算给阀门厂。',
            '对照中标公告、合同交货期和年报核电业务收入，确认订单有没有进入交付阶段。',
            '同一项目可能由多家企业分别供货。即使中标，分批交付也可能让收入分散在不同年份。'
          ]
        },
        {
          role: '工程建设', name: '中国核建', code: '601611', icon: 'crane',
          report: '2026-04-25/1225187216.PDF#page=9',
          desc: '承担核电工程建设，同时从事工业和民用工程。',
          keys: /核电.{0,10}(?:获批|核准|施工|建设|开工|工程|浇筑)|核岛.{0,5}(?:开工|安装)|核电站|反应堆建设|nuclear construction/i,
          trace: [
            '从合同里找实际承建单位、合同金额和建设周期，先分清计划投资与正式签约。',
            '在年报里查“履约进度”“合同资产”和“经营活动现金流量净额”。对比完成的工程和实际收到的钱。',
            '如果施工成本增加、工程款结算变慢，新增合同额增长时，毛利和现金流仍可能承压。'
          ]
        },
        {
          role: '发电运营', name: '中国核电', code: '601985', icon: 'power',
          report: '2026-04-30/1225257680.PDF#page=12',
          desc: '运营核电机组，披露发电量和实际送入电网的上网电量。',
          keys: /核电|核能|核電|核能發電|nuclear (?:power|capacity|energy|plant)/i,
          trace: [
            '查机组是否已商运，再区分发电量和上网电量。电站自身也用电，发出的电不会全部卖出去。',
            '先用上网电量乘以平均结算电价粗估售电收入，再查年报里的折旧、燃料成本和检修情况。',
            '装机容量增加，实际售出的电量不一定同步增加。投产月份晚、机组检修或电价下调都会影响结果。'
          ]
        }
      ]
    }
  ];

  // Only the fixed templates below use HTML. Feed fields, query text and all
  // descriptions are inserted via textContent. No remote scripts or HTML.
  root.innerHTML = `
    <style>
      #chainLab{container-type:inline-size;grid-column:1/-1;width:100%;max-width:1260px;min-width:0;margin-inline:auto;--cl-soft:#50675e;--cl-accent:#185d4c;color:var(--ink);font-size:14px;line-height:1.6;overflow-wrap:anywhere}
      #chainLab .cl-panel{border:1px solid var(--line);border-radius:16px;background:var(--card);padding:21px 24px;min-width:0}
      #chainLab .cl-bar,#chainLab .cl-tools,#chainLab .cl-tabs,#chainLab .cl-info,#chainLab .cl-pick,#chainLab .cl-options{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      #chainLab .cl-bar,#chainLab .cl-info{justify-content:space-between}
      #chainLab h2,#chainLab h3,#chainLab p{margin:0;line-height:1.65}
      #chainLab h2{font-size:21px;letter-spacing:0}
      #chainLab h3{font-size:17px}
      #chainLab p{color:#43584f}
      #chainLab .cl-intro{font-size:15px;margin-top:3px}
      #chainLab .cl-title{font-size:17px;font-weight:650}
      #chainLab button,#chainLab select{cursor:pointer}
      #chainLab a{color:var(--brand);font-weight:550}
      #chainLab a:hover{text-decoration:underline;text-underline-offset:3px}
      #chainLab .cl-tabs{padding:4px;gap:2px;flex-wrap:nowrap;background:var(--bg);border-radius:10px}
      #chainLab .cl-tabs button,#chainLab .cl-options button,#chainLab .cl-extra{border-radius:8px;min-height:36px;font-weight:560;font-size:14px;padding:6px 15px;color:var(--cl-soft)}
      #chainLab .cl-tabs button:hover,#chainLab .cl-options button:hover,#chainLab .cl-extra:hover{background:var(--tint)}
      #chainLab .cl-tabs button[aria-pressed=true]{color:white;background:var(--brand)}
      #chainLab .cl-ask{margin:14px 0 16px}
      #chainLab .cl-stages{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
      #chainLab .cl-node{position:relative;display:flex;flex-direction:column;border:1px solid var(--line);border-radius:12px;background:#fafbf9;min-width:0}
      #chainLab .cl-node:not(:last-child)::after{content:"";position:absolute;top:50%;width:20px;right:-21px;border-top:1px dashed #99b7aa}
      #chainLab .cl-node:hover{border-color:#9bb8ab}
      #chainLab .cl-node.cl-active{border-color:var(--brand);background:#edf6f1;box-shadow:0 0 0 1px var(--brand) inset}
      #chainLab .cl-node button{width:100%;display:flex;flex-direction:column;align-items:flex-start;flex:1;padding:15px 16px 9px;text-align:left;border-radius:11px}
      #chainLab .cl-pick{gap:10px;flex-wrap:nowrap}
      #chainLab .cl-mark{width:40px;height:40px;display:grid;place-items:center;flex:none;color:var(--brand);background:var(--tint);border-radius:12px}
      #chainLab .cl-mark svg{width:26px;height:26px;stroke:currentColor;fill:none;stroke-width:1.45;stroke-linecap:round;stroke-linejoin:round}
      #chainLab .cl-node:nth-child(2) .cl-mark{color:#80571f;background:#f8eedc}
      #chainLab .cl-node:nth-child(3) .cl-mark{color:#3f5980;background:#e8eef7}
      #chainLab .cl-pick b{font-size:16px;display:block}
      #chainLab .cl-pick small{display:block;color:var(--cl-soft);font-size:12px;line-height:1.15}
      #chainLab .cl-company{display:flex;gap:8px;align-items:baseline;margin:12px 0 3px;color:var(--ink);font-size:15px;font-weight:600}
      #chainLab .cl-company small{font-size:13px;font-weight:400;font-variant-numeric:tabular-nums;color:var(--cl-soft)}
      #chainLab .cl-desc{display:block;font-size:14px;color:var(--cl-soft)}
      #chainLab .cl-report{align-self:flex-start;text-underline-offset:3px;font-size:13px;margin:0 16px 12px}
      #chainLab .cl-help{font-size:13px;color:var(--muted);margin:12px 0 0}
      #chainLab .cl-detail{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-top:18px;align-items:start}
      #chainLab .cl-note{display:grid;grid-template-columns:66px minmax(0,1fr);gap:12px;margin:14px 0;align-items:start}
      #chainLab .cl-note b{font-size:13px;line-height:1.6;color:var(--brand);background:var(--tint);border-radius:6px;padding:3px 4px;text-align:center}
      #chainLab .cl-note:last-child b{color:#86500c;background:#fff2db}
      #chainLab .cl-note p{font-size:15px;line-height:1.75}
      #chainLab .cl-reset,#chainLab .cl-jump{color:var(--brand);font-size:13px;font-weight:600;padding:5px 0;min-height:32px}
      #chainLab .cl-reset:hover,#chainLab .cl-jump:hover{text-decoration:underline}
      #chainLab .cl-jump{display:none}
      #chainLab .cl-exercise{margin-top:19px;border-top:1px solid var(--line);padding-top:16px}
      #chainLab .cl-exercise small{font-size:12px;color:var(--muted);font-weight:400;margin-left:9px}
      #chainLab .cl-exercise p{margin-top:7px;line-height:1.75}
      #chainLab .cl-options{margin-top:12px}
      #chainLab .cl-options button,#chainLab .cl-extra{flex:1;border:1px solid var(--line);background:var(--card);padding:9px 10px;color:var(--brand)}
      #chainLab .cl-options [aria-pressed=true]{border-color:#54907e;background:var(--tint);color:var(--brand)}
      #chainLab .cl-result:not(:empty){border-radius:9px;background:var(--bg);padding:11px 13px;color:var(--ink)}
      #chainLab .cl-method{margin-top:13px;font-size:13px}
      #chainLab .cl-method summary{cursor:pointer;color:var(--brand);font-weight:550}
      #chainLab .cl-method a{display:inline-block;margin:7px 14px 0 0}
      #chainLab .cl-stamp,#chainLab .cl-info,#chainLab .cl-counter{font-size:12px;color:var(--muted)}
      #chainLab .cl-tools{margin:12px 0 8px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px}
      #chainLab input,#chainLab select{border:1px solid var(--line);background:var(--card);padding:7px 10px;min-height:37px;border-radius:8px;min-width:0;font:inherit;color:inherit;width:100%}
      #chainLab .cl-story{padding:13px 0;min-width:0}
      #chainLab .cl-story+.cl-story{border-top:1px solid var(--line)}
      #chainLab .cl-story:last-child{padding-bottom:1px}
      #chainLab .cl-info{justify-content:start;gap:5px 9px}
      #chainLab .cl-badge{border-radius:5px;padding:1px 6px;background:#e6f4ed;color:#15634a;font-weight:560}
      #chainLab [data-channel="notice"]{background:#e9f1fb;color:#2e5b92}
      #chainLab [data-channel="world"]{background:#f3ecfa;color:#785392}
      #chainLab [data-channel="policy"]{background:#fbefdf;color:#8f571f}
      #chainLab .cl-info a{margin-left:auto;font-size:13px}
      #chainLab .cl-story h4{margin:4px 0 3px;font-size:15px;line-height:1.6;font-weight:620}
      #chainLab .cl-story h4 a{color:var(--ink);font-weight:620}
      #chainLab .cl-story h4 a:hover{color:var(--brand)}
      #chainLab .cl-story p{font-size:14px}
      #chainLab .cl-extra{width:100%;margin-top:10px}
      #chainLab .cl-empty{background:var(--bg);padding:15px;border-radius:10px;margin-top:12px}
      #chainLab .cl-empty button,#chainLab .cl-empty a{margin:7px 14px 0 0;display:inline-block}
      #chainLab .cl-scope{font-weight:500;font-size:13px;color:var(--cl-soft);margin-left:7px}
      @container(max-width:850px){
        #chainLab .cl-detail{grid-template-columns:1fr;gap:13px;margin-top:13px}
        #chainLab .cl-panel{padding:17px}
        #chainLab .cl-stages{gap:11px}
        #chainLab .cl-node:not(:last-child)::after{width:11px;right:-12px}
        #chainLab .cl-node button{padding:12px 11px 6px}
        #chainLab .cl-report{margin:0 11px 11px}
        #chainLab .cl-jump{display:inline-block}
        #chainLab .cl-sources{scroll-margin-top:12px}
      }
      @container(max-width:620px){
        #chainLab .cl-panel{padding:14px 12px}
        #chainLab .cl-top{display:block}
        #chainLab .cl-title{display:none}
        #chainLab .cl-tabs button{flex:1;white-space:nowrap;padding:7px 3px;font-size:14px}
        #chainLab h2{font-size:18px}
        #chainLab h3{font-size:16px}
        #chainLab .cl-intro,#chainLab .cl-note p{font-size:14px}
        #chainLab .cl-ask{margin:12px 0}
        #chainLab .cl-stages{gap:6px}
        #chainLab .cl-node:not(:last-child)::after{display:none}
        #chainLab .cl-node button{align-items:center;text-align:center;padding:11px 2px 3px}
        #chainLab .cl-node{border-radius:9px}
        #chainLab .cl-pick,#chainLab .cl-company{display:block}
        #chainLab .cl-pick b,#chainLab .cl-company{font-size:14px}
        #chainLab .cl-company{margin:6px 0 0;font-weight:500}
        #chainLab .cl-company small{font-size:12px;display:block}
        #chainLab .cl-mark{margin:0 auto 7px;width:33px;height:33px;border-radius:9px}
        #chainLab .cl-mark svg{width:23px;height:23px}
        #chainLab .cl-pick small{margin:0 0 3px}
        #chainLab .cl-desc,#chainLab .cl-report span{display:none}
        #chainLab .cl-report{margin:0 auto;padding:5px 1px 8px;font-size:12px}
        #chainLab .cl-help{font-size:12px;margin-top:8px}
        #chainLab .cl-note{gap:8px;grid-template-columns:60px minmax(0,1fr);margin:12px 0}
        #chainLab .cl-note b{font-size:12px}
        #chainLab .cl-options button{padding:9px 4px;font-size:13px}
        #chainLab input{font-size:16px}
        #chainLab input::placeholder{font-size:13px}
        #chainLab select{font-size:13px}
        #chainLab .cl-tools{gap:6px}
      }
      @container(max-width:350px){
        #chainLab .cl-panel{padding:12px 10px}
        #chainLab .cl-stages{gap:4px}
        #chainLab .cl-pick b,#chainLab .cl-tabs button,#chainLab .cl-company{font-size:13px}
        #chainLab .cl-exercise small{display:block;margin-left:0}
        #chainLab input,#chainLab select{padding-inline:6px}
      }
    </style>
    <div class="cl-panel">
      <div class="cl-bar cl-top"><span class="cl-title">选一条产业链</span><div class="cl-tabs" role="group" aria-label="产业链主题"></div></div>
      <div class="cl-ask"><h2></h2><p class="cl-intro"></p></div>
      <div class="cl-stages" role="group" aria-label="按业务环节筛选，再点一次可看整条产业链"></div>
      <p class="cl-help">点选环节，查看对应的财报线索和消息。列出的公司各举一项业务，彼此是否直接供货需另查合同。资料来自各公司 2025 年报或摘要。</p>
    </div>
    <div class="cl-detail">
      <div class="cl-panel">
        <div class="cl-bar">
          <h3 class="cl-guide"></h3>
          <div class="cl-bar"><button type="button" class="cl-reset cl-whole">看整条链</button><button type="button" class="cl-jump">看相关资料 ↓</button></div>
        </div>
        <div class="cl-steps"></div>
        <div class="cl-exercise">
          <h3>换个条件算一算<small>虚构案例，金额不含税</small></h3>
          <p class="cl-base"></p>
          <div class="cl-options" role="group" aria-label="选择测算条件"></div>
          <p class="cl-result" role="status"></p>
          <details class="cl-method">
            <summary>签约、收入和毛利有什么区别？</summary>
            <p>签约时先看双方约定。销售商品通常要等客户取得控制权才能确认收入，符合条件的工程合同可以按履约进度确认。收入减去对应的营业成本是毛利，毛利除以收入才是毛利率。算净利润还要考虑费用和税费等项目。</p>
            <a href="https://m.mof.gov.cn/zcfb/201707/P020170719328747835611.pdf#page=2" target="_blank" rel="noopener noreferrer">财政部 · 收入准则 ↗</a>
            <a href="https://edu.sse.com.cn/attention/c/10607961/files/e6cc8a42c360489ab441306b48028843.pdf#page=134" target="_blank" rel="noopener noreferrer">上交所投教 · 销售毛利率 ↗</a>
          </details>
        </div>
      </div>
      <div class="cl-panel cl-sources">
        <div class="cl-bar">
          <h3 tabindex="-1">相关资料<span class="cl-scope"></span></h3>
          <span class="cl-stamp"></span>
        </div>
        <div class="cl-tools">
          <input type="search" autocomplete="off" placeholder="搜本主题的关键词或代码" aria-label="在本主题的资料中搜索" maxlength="64">
          <select aria-label="选择消息来源类型"><option value="">全部类型</option><option value="news">财经新闻</option><option value="notice">公司公告</option><option value="world">海外动态</option><option value="policy">政策文件</option></select>
        </div>
        <div class="cl-counter" role="status"></div>
        <div class="cl-feed"></div>
        <button type="button" class="cl-extra" hidden></button>
      </div>
    </div>`;

  const icons = {
    wafer: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20M6 4v16M12 2v20M18 4v16M4 6h16M2 12h20M4 18h16',
    chip: 'M5 5h14v14H5zM9 9h6v6H9zM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3M19 8h3m-3 4h3m-3 4h3',
    server: 'M3 4h18v7H3zM3 14h18v7H3zM6 7.5h1m3 0h1m4 0h3M6 17.5h1m3 0h1m4 0h3',
    rock: 'M2 15 7 6l8-3 7 8-4 9H8zM7 6l4 5 4-8M2 15l9-4 11 0M11 11l-3 9m3-9 7 9',
    battery: 'M5 5h14v17H5zM9 5V2h6v3m-2 3-4 6h6l-4 5',
    car: 'M4 11l2-6h12l2 6 2 2v5H2v-5l2-2h16M4 18v2h3v-2m10 0v2h3v-2M5 14h3m8 0h3',
    valve: 'M4 8l16 11V8L4 19zM12 13V4M7 4h10M1 13h3m16 0h3',
    crane: 'M4 22h7M6 22V5l3-3v20M2 5h20v3H2zM9 2l10 3M6 10l3 3-3 3 3 3M19 8v7c4 5-5 5-3 1',
    power: 'M9 2h6l4 20m-10-20L5 22M4 7h16M2 13h20M8 22l9-9-9-6M16 22l-9-9 9-6'
  };
  const names = {news:'财经新闻',notice:'公司公告',world:'海外动态',policy:'政策文件'};
  const positions = ['上游','中游','下游'];
  const $ = sel => root.querySelector(sel);
  const el = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value != null) node.textContent = value;
    return node;
  };
  const button = (text, action, cls='') => {
    const b = el('button',cls,text);
    b.type = 'button';
    b.onclick = action;
    return b;
  };
  function link(label, url, cls='') {
    const a = el('a', cls, label);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  function pressed(group, choice) {
    group.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===choice)));
  }
  let topic=0, step=-1, count=3, rows=[], phase='pending', stamp='';
  const search = $('.cl-tools input');
  const select = $('.cl-tools select');
  const feed = $('.cl-feed');
  const more = $('.cl-extra');
  const address = new URL('../data/feed.json',document.currentScript?.src || location.href);

  function pickTopic(i) {
    topic=i;
    const t = themes[i];
    pressed($('.cl-tabs'),i);
    $('.cl-ask h2').textContent=t.question;
    $('.cl-intro').textContent=t.context;
    $('.cl-stages').replaceChildren(...t.stages.map((s,j)=>{
      const node=el('div','cl-node');
      const b=button('',()=>pickStage(step===j?-1:j));
      const intro=el('span','cl-pick');
      const mark=el('span','cl-mark');
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');
      svg.setAttribute('aria-hidden','true');
      const path=document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d',icons[s.icon]);
      svg.append(path);
      mark.append(svg);
      const role=el('span');
      role.append(el('small','',positions[j]),el('b','',s.role));
      intro.append(mark,role);
      const company=el('span','cl-company',s.name);
      company.append(el('small','',s.code));
      b.append(intro,company,el('span','cl-desc',s.desc));
      const report=link('', 'https://static.cninfo.com.cn/finalpage/'+s.report,'cl-report');
      const label=s.abstract?'年报摘要':'年报';
      report.append(el('span','','2025 '),label+' ↗');
      report.setAttribute('aria-label',s.name+' 2025 '+label+'，在新窗口打开 PDF');
      node.append(b,report);
      return node;
    }));
    $('.cl-base').textContent=t.demo.base;
    $('.cl-result').textContent='';
    const choices=$('.cl-options');
    choices.replaceChildren(...t.demo.options.map(([label,answer],j)=>button(label,()=>{
      pressed(choices,j);
      $('.cl-result').textContent=answer;
    })));
    pressed(choices,-1);
    pickStage(-1);
  }
  function pickStage(i) {
    step=i;
    const t=themes[topic], stage=t.stages[step];
    pressed($('.cl-stages'),step);
    root.querySelectorAll('.cl-node').forEach((node,j)=>node.classList.toggle('cl-active',j===step));
    $('.cl-guide').textContent=stage?stage.name+'怎么查？':'从消息查到财报';
    $('.cl-whole').hidden=!stage;
    $('.cl-scope').textContent=stage?stage.role:t.label;
    const instructions=stage?stage.trace:t.trace;
    $('.cl-steps').replaceChildren(...instructions.map((line,j)=>{
      const note=el('div','cl-note');
      note.append(el('b','',['看消息','查财报','找反例'][j]),el('p','',line));
      return note;
    }));
    if(stage) $('.cl-steps').prepend(el('p','cl-intro',stage.desc));
    resetQuery();
  }

  // Match a named company or an industry-specific phrase. Broad sector labels
  // alone (e.g. "科技电子") are deliberately insufficient evidence.
  const norm = s => String(s||'').normalize('NFKC').toLowerCase().trim();
  const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai'});
  function validRow(r) {
    if (!r || !Object.hasOwn(names,r.kind) || typeof r.title!=='string' || !r.title.trim()
      || typeof r.source!=='string' || typeof r.url!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return false;
    try {
      const u=new URL(r.url);
      const age = Date.parse(day.format(new Date())) - Date.parse(r.date);
      return ['https:','http:'].includes(u.protocol) && !u.username && !u.password &&
        !/[\s<>\\]/.test(r.url) && age>=0 && age<14*86400000;
    } catch { return false; }
  }
  function prepare(r) {
    let snippet = typeof r.summary==='string'?r.summary.trim():'';
    if (r.kind==='notice') {
      snippet = snippet.startsWith('正文摘录')?snippet.replace(/^正文摘录\s*·?\s*/,'').split(/(?:沪市|深市|北交所)\s*\d{6}\s*·/)[0].trim():'';
    }
    const content=norm([r.title,snippet,r.company,r.code].join(' '));
    return {...r,snippet,content,searchable:norm([content,r.source].join(' '))};
  }
  function relevant(r,stage) {
    const company = r.code===stage.code || r.company===stage.name || r.title.includes(stage.name);
    const mentions = stage.keys.test(r.content);
    if (!company && !mentions) return false;
    if (r.kind==='notice' && !mentions && !/合同|签订|中标|业绩|产销|交付|收入|财务报告|季度报告|年度报告|半年报|投产|扩产|投资建设|项目延期|建设项目|技术进展|研发/.test(r.title)) return false;
    return true;
  }
  function story(r) {
    const item=el('div','cl-story');
    const info=el('div','cl-info');
    const badge=el('span','cl-badge',names[r.kind]);
    badge.dataset.channel=r.kind;
    const date=el('time','',r.date);
    date.dateTime=r.date;
    const original=link('原文 ↗',r.url);
    original.setAttribute('aria-label','查看原文 '+r.title);
    info.append(badge,date,el('span','',r.source),original);
    const heading=el('h4');
    heading.append(link(r.title,r.url));
    item.append(info,heading);
    if (r.snippet) {
      const prefix=r.kind==='world' && !/[一-龥]/.test(r.snippet)?'英文原题 · ':'';
      item.append(el('p','',prefix+r.snippet));
    } else info.insertBefore(el('span','',r.kind==='notice'?'仅公告索引':'仅标题'),original);
    return item;
  }
  function resetQuery() {
    search.value='';
    select.value='';
    count=3;
    renderFeed();
  }
  function renderFeed() {
    const t=themes[topic], stages=step<0?t.stages:[t.stages[step]];
    const tokens=norm(search.value).split(/\s+/).filter(Boolean);
    feed.replaceChildren();
    more.hidden=true;
    const ready=phase==='loaded';
    search.disabled=select.disabled=!ready;
    $('.cl-stamp').textContent=stamp;
    const counter=$('.cl-counter');
    counter.textContent='';
    if(!ready) {
      if(phase==='pending'){counter.textContent='正在读取每日速览…';return;}
      const box=el('div','cl-empty');
      box.append(el('p','','暂时无法读取每日速览。仍可打开各公司年报，按提示核对业务和财务数据。'),
        button('重新读取',loadFeed,'cl-reset'));
      feed.append(box);
      return;
    }
    const hits=rows.filter(r=>stages.some(s=>relevant(r,s))
      && (!select.value || select.value===r.kind) && tokens.every(term=>r.searchable.includes(term)));
    const filtered=select.value||tokens.length;
    counter.textContent='近 14 天 · 关键词匹配 '+hits.length+' 条，不代表示例公司参与。';
    if(!hits.length) {
      const box=el('div','cl-empty');
      const help=filtered?'换个关键词或清除条件试试。':step<0?
        '本站近期收录的资料暂未匹配该主题。可以先读上面的年报，或用公司代码到巨潮资讯查最新公告。':
        '暂未匹配这个环节。可以查看整条产业链，或打开该公司的年报。';
      box.append(el('p','',help));
      if(filtered) box.append(button('清空筛选',resetQuery,'cl-reset'));
      if(step>=0) box.append(button('看整条链',()=>pickStage(-1),'cl-reset'));
      box.append(link('巨潮资讯 ↗','https://www.cninfo.com.cn/'));
      feed.append(box);
      return;
    }
    // Surface one item per channel before filling the balance with recent items.
    const first=[], rest=[], seen=new Set();
    for(const row of hits) {
      if(seen.has(row.kind)) rest.push(row);
      else {first.push(row);seen.add(row.kind);}
    }
    const ordered=first.concat(rest);
    const shown=ordered.slice(0,Math.max(first.length,count));
    feed.append(...shown.map(story));
    const remaining=hits.length-shown.length;
    more.hidden=remaining===0;
    more.textContent='再看 '+Math.min(4,remaining)+' 条';
    more.onclick=()=>{ count=shown.length+4; renderFeed(); };
  }
  async function loadFeed() {
    phase='pending';
    renderFeed();
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),12000);
    try {
      const response=await fetch(address,{cache:'no-cache',signal:controller.signal});
      if(!response.ok) throw new Error('feed');
      const data=await response.json();
      if(!Array.isArray(data.items)) throw new Error('format');
      const seen=new Set();
      rows=data.items.filter(validRow).filter(row=>{
        if(seen.has(row.url)) return false;
        seen.add(row.url);
        return true;
      }).map(prepare).sort((a,b)=>b.date.localeCompare(a.date)||Number(!!b.snippet)-Number(!!a.snippet));
      stamp=typeof data.updated==='string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(data.updated)
        ?'速览更新于 '+data.updated.slice(5,16).replace('T',' '):'';
      phase='loaded';
    } catch { phase='error'; }
    finally { clearTimeout(timer); renderFeed(); }
  }

  $('.cl-tabs').append(...themes.map((t,i)=>button(t.label,()=>pickTopic(i))));
  $('.cl-whole').onclick=()=>pickStage(-1);
  $('.cl-jump').onclick=()=>{
    $('.cl-sources h3').focus({preventScroll:true});
    $('.cl-sources').scrollIntoView({block:'start'});
  };
  search.oninput=select.onchange=()=>{ count=3;renderFeed(); };
  pickTopic(0);
  loadFeed();
})();
