"""Coarse website topics. These labels do not claim to be index constituents."""
import re

RULES = {
    '科技电子': r'半导体|晶圆|光刻|芯片|光模块|PCB|集成电路|电子|光学光电|传感器|英伟达|英特尔|台积电|存储器|存储涨价|算力|显卡|华为|消费级硬件|NVIDIA|TSMC|semiconductor|microchip|\\bGPU\\b|\\bAMD\\b',
    '新能源': r'光伏|风电|风能|风力发电|储能|氢能|锂电|电池|充电桩|新能源(?!汽车|车)|硅料|太阳能|锂矿|硅片|photovoltaic|solar|battery|renewable|offshore wind',
    '汽车出行': r'汽车|新能源车|智能驾驶|自动驾驶|乘用车|商用车|整车|摩托车|车企|造车|车市|比亚迪|特斯拉|蔚来|小鹏|automo(?:bile|tive)|Tesla|electric vehicles?',
    '医药健康': r'医药|制药|生物科技|医疗|药品|新药|中药|化学药|生物制品|医保|医院|创新药|疫苗|药业|医疗器械|药店|CXO|pharma|medicin|biotech|healthcare',
    '软件通信': r'软件|计算机|通信|通讯|电信|互联网|网络安全|网络服务|数字经济|数字化|云计算|人工智能|大模型|大数据|数据中心|数据要素|运营商|信息服务|信息技术|AI应用|AI模型|ChatGPT|OpenAI|Microsoft|Google|\\bAI\\b|artificial intelligence|telecom|software',
    '能源电力': r'煤炭|煤化工|燃气|天然气|石油|中石化|中石油|原油|油价|成品油|油气|油服|核能|核电|水电|电网|电价|电力|供电|输变电|公用事业|能源|electricity|energy|crude|oil prices?|natural gas|nuclear|coal',
    '工业制造': r'先进制造|工业母机|机器[人]|自动化|专用设备|通用设备|工程机械|机械设备|轨交设备|轨道交通|电机|电气设备|电气自动化|机械|仪器仪表|国防|军工|航空装备|商业航天|卫星|机床|装备制造|船舶|低空经济|无人机|制造业|robotics|manufacturing|aerospace',
    '原料化工': r'化工|化学|农化|有色|金属|钢铁|钢材|特钢|铜价|铜矿|黄金|金价|白银|稀土|采矿|矿业|锂价|建材|水泥|建筑材料|水务|环保|橡胶|塑料|包装印刷|玻璃|造纸|非金属|新材料|钨|钴|aluminium|copper|metals?|gold prices?|steel|mining',
    '农业食品': r'农业|棉花|小麦|农林|种业|种植|粮食|种子|畜牧|农产品|农牧|养殖|饲料|生猪|猪肉|食品|乳业|乳品|饮料|肉制品|白酒|啤酒|酿酒|茅台|大豆|玉米|粮价|wheat|agriculture|food prices?|soybean',
    '消费零售': r'家电|家用电器|消费品|消费市场|消费券|消费主题|消费股|零售|电商|超市|百货|商业百货|贸易行业|服装|纺织|服饰|家居|美容|美妆|珠宝|日用|化妆品|轻工|跨境电商|家用轻工|retail|consumer goods',
    '交通物流': r'交通运输|航运|航空机场|航空公司|民航|港口|机场|高速公路|公路铁路|铁路运输|快递|货运|集装箱|仓储|物流|空运|航线|海运|航港|shipping|airlines?|freight|logistics',
    '传媒文旅': r'文化旅游|文旅|旅游|酒店|景区|餐饮|游戏|网络游戏|娱乐|传媒|影视|电影|出版|广告营销|教育|体育|票房|短剧|动漫|gaming|tourism',
    '金融地产': r'券商|证券公司|证券业|银行业|商业银行|银行股|保险|金融服务|多元金融|信托|互联金融|房地产|地产开发|住宅|住房|楼市|楼盘|物业|建筑工程|基建|工程建设|房贷|借贷|融资租赁|投行|mortgage|property market|real estate',
    '宏观市场': r'证监局|经济|利率|货币|汇率|央行|人民银行|金融市场|资本市场|监管|外汇|人民币|美联储|财政|通胀|美债|贸易|政策|关税|进口|出口|资金面|证监会|指数|证券交易|沪深|股市|市场|大盘|A股|基金|IPO|ETF|国债|PMI|CPI|PPI|GDP|employment|interest rate|central bank|monetary|inflation|economy|economic|tariffs?',
}
SECTORS = [*RULES, '综合']
PATTERNS = [(sector, re.compile(pattern, re.I)) for sector, pattern in RULES.items()]
BOARDS = {
    '电视广播':'传媒文旅','化学制药':'医药健康','水务及水治理':'能源电力','环境治理':'能源电力',
    '厨卫电器':'消费零售','白色家电':'消费零售','黑色家电':'消费零售','饰品':'消费零售',
    '小家电':'消费零售','互联网电商':'消费零售','非白酒':'农业食品','基础建设':'工业制造',
    '炼化及贸易':'能源电力','冶钢原料':'原料化工','普钢':'原料化工','化学纤维':'原料化工',
    '航空机场':'交通物流','电子化学品':'原料化工','电子化学品Ⅱ':'原料化工',
    '电力行业':'能源电力','农化制品':'原料化工','纺织制造':'消费零售','家电零部件':'消费零售',
    '银行':'金融地产','证券':'金融地产','证券业':'金融地产','非银金融':'金融地产','资本市场服务':'金融地产',
    '电网设备':'能源电力','电力设备':'能源电力','电源设备':'能源电力','其他电源设备':'能源电力',
    '电池':'新能源','光伏设备':'新能源','风电设备':'新能源','光学光电':'科技电子','元件':'科技电子',
    'IT服务':'软件通信','计算机设备':'软件通信','装修装饰':'金融地产','建筑装饰':'金融地产',
    '工程咨询服务':'工业制造','专业服务':'工业制造','仪表仪器':'工业制造','运输设备':'工业制造',
    '航天航空':'工业制造','航空航天':'工业制造','交运设备':'工业制造','航天装备':'工业制造',
    '铁路公路':'交通物流','物流业':'交通物流','铁路公路运输':'交通物流','航运港口':'交通物流',
    '商业贸易':'消费零售','商贸零售':'消费零售','贸易':'消费零售','贸易行业':'消费零售',
    '装修建材':'原料化工','非金属材料':'原料化工','小金属':'原料化工','化纤行业':'原料化工',
    '养殖业':'农业食品','调味发酵品':'农业食品','休闲食品':'农业食品','农林牧渔':'农业食品',
    '专业连锁':'消费零售','互联网服务':'软件通信','广告营销':'传媒文旅','生物制品':'医药健康',
    '医药商业':'医药健康','社会服务':'传媒文旅','综合':'综合',
}


def classify(item):
    industry = item.get('industry','').rstrip('ⅠⅡⅢI ')
    if industry in SECTORS:
        return industry
    if industry in BOARDS:
        return BOARDS[industry]
    for field in [industry, item.get('company',''), item['title'], item['summary']]:
        if not field:
            continue
        if field in (industry,item.get('company','')) and re.search('银行|证券$',field):
            return '金融地产'
        options = [(len(matches), -matches[0].start(), name) for name, rx in PATTERNS
                   if (matches:=list(rx.finditer(field)))]
        if options:
            best=max(options)
            # A broad market reference alone is less informative than a specific topic.
            specifics=[x for x in options if x[2]!='宏观市场']
            if specifics and best[2]=='宏观市场' and best[0]<3:
                return max(specifics)[2]
            return best[2]
    return '宏观市场' if item['kind']=='policy' else '综合'
