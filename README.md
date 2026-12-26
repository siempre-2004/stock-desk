# Stock Desk · A 股信息台

[每日速览](https://siempre-2004.github.io/stock-desk/) ｜ [信息导航](https://siempre-2004.github.io/stock-desk/#directory) ｜ [新手学堂](https://siempre-2004.github.io/stock-desk/learn/) ｜ [工具区](https://siempre-2004.github.io/stock-desk/kit/) ｜ [资料夹](https://siempre-2004.github.io/stock-desk/#myFolder) ｜ [采集运行记录](https://github.com/siempre-2004/stock-desk/actions/workflows/briefing.yml)

## 如何使用

- 首页显示上证指数、深证成指、创业板指的收盘点位、当日涨跌幅和近 20 个交易日的走势。点开指数可切换 5、10、20 或 30 个交易日，在图上拖动或按左右键查价。指数日期与资讯更新时间分别显示。
- 「要闻」轮流展示财经新闻、政策宏观、上市公司公告和海外动态，同一天内优先展示带中文摘录和明确数字的条目。手机上横滑列表切换频道，点标题或摘要后横滑切换文章，点来源查看原文。
- 点右上角筛选按钮可改为按日期或按行业阅读。按行业分组时每组预览至多三条，点组标题旁的数量查看全部。勾选「只看中文摘要」可过滤纯标题、英文原题和只有索引的公告。
- 搜索支持代码、公司、来源和多个关键词。「关注」可以添加行业、代码、简称或关键词，最多 40 项，命中任一项即显示。搜索和关注只匹配本站已收录的资料。
- 信息导航可按网站名称或用途查找来源，也可以查询公告、个股数据和研究报告。在速览或信息导航点书签即可收藏，再点可编辑。资料夹支持搜索、分类、记笔记及导入导出。
- 新手学堂收录 14 只 A 股的 15 段历史行情，共 1,921 条日线。K 线入门保留原来的 50 日模拟数据，量价、回本、仓位与下跌情景使用假设数字。阅读清单列出教材、交易规则和投教资料的出处。

## 工具区

- [查一只股票](https://siempre-2004.github.io/stock-desk/kit/) 支持按代码、简称、拼音首字母查找。同花顺 F10、东方财富和巨潮资讯使用外部链接，点击后会向对应网站传递所选公开证券代码或机构 ID。切换新手学堂的个股后，可从顶部进入对应股票的工具页。
- 在工具区点「相关资讯」可以按代码筛选速览。有站内案例的股票还可以长按历史日线查价，再进入新手学堂分步练习。
- [接入教程](https://siempre-2004.github.io/stock-desk/kit/#guide) 演示如何核对行情和原始公告、用 AI 辅助阅读、从表格导入、使用 AKShare 或 Tushare 获取历史行情以及了解站点定时采集。AI 只提供提问模板。Python 脚本在本机运行，Tushare 需要自备凭证和权限，网页不接收密钥。
- [导入日线](https://siempre-2004.github.io/stock-desk/kit/#import) 可以直接练习或导入 21 至 3000 条单只股票不复权日线。支持 UTF-8 及常见 GB18030 CSV 文件和表格粘贴。日期、开盘、最高、最低、收盘和成交量为必填列。默认成交量按股，可切换为手，vol 列固定按手处理。导入内容只在当前页面内存中处理，刷新页面会清空。
- 巨潮证券简称和机构 ID 的静态索引由 `python3 tools/names.py --write` 共同生成。索引可能包含更名前的简称、历史代码或退市记录。外部网站可能调整入口、授权或数据口径，请以原站为准。

## 跟着真实日线练习

| 案例 | 样本区间 | 第一个问题 |
| --- | --- | --- |
| [贵州茅台 600519](https://siempre-2004.github.io/stock-desk/learn/#history/600519) | 2024-06-21 至 2024-10-25 | 9 月 25 日为什么收阴却上涨？ |
| [比亚迪 002594](https://siempre-2004.github.io/stock-desk/learn/#history/002594) | 2024-09-10 至 2025-03-05 | 2 月 6 日的成交量应该和哪天比？ |
| [宁德时代 300750](https://siempre-2004.github.io/stock-desk/learn/#history/300750) | 2025-01-24 至 2025-04-15 | 年报披露后首个交易日怎么走？ |
| [中芯国际 688981](https://siempre-2004.github.io/stock-desk/learn/#history/688981) | 2024-11-25 至 2025-04-30 | 长下影线能证明支撑有效吗？ |
| [湖北广电 000665](https://siempre-2004.github.io/stock-desk/learn/#history/000665) | 2024-08-20 至 2026-12-25 | 2025 与 2026 年的四次冲高，买入价与行情涨幅有何区别？ |
| [湖北广电 000665](https://siempre-2004.github.io/stock-desk/learn/#history/000665/candle/2022-01-21) | 2021-09-23 至 2022-07-25 | 股价一度到 13 元，当天看到的跌幅和账面亏损为何不同？ |
| [中国石油 601857](https://siempre-2004.github.io/stock-desk/learn/#history/601857/candle/2025-05-06) | 2025-02-05 至 2025-06-24 | 五一后第一个交易日的下影线有多长？ |
| [中国国航 601111](https://siempre-2004.github.io/stock-desk/learn/#history/601111/candle/2025-05-06) | 2025-02-05 至 2025-06-24 | 当天涨幅中有多少发生在开盘前后？ |
| [冰轮环境 000811](https://siempre-2004.github.io/stock-desk/learn/#history/000811/candle/2024-11-12) | 2024-09-02 至 2024-12-24 | 收阳当天买入也可能亏吗？ |
| [山东药玻 600529](https://siempre-2004.github.io/stock-desk/learn/#history/600529/candle/2024-12-20) | 2024-10-14 至 2025-02-11 | 放量越过前高，能否持续？ |
| [江山欧派 603208](https://siempre-2004.github.io/stock-desk/learn/#history/603208/candle/2025-01-14) | 2024-10-21 至 2025-03-05 | 成交量大，实体为什么很短？ |
| [伟星股份 002003](https://siempre-2004.github.io/stock-desk/learn/#history/002003/candle/2025-02-18) | 2024-11-15 至 2025-04-01 | 开收同价，盘中价格也不动吗？ |
| [中宠股份 002891](https://siempre-2004.github.io/stock-desk/learn/#history/002891/candle/2025-02-24) | 2024-11-26 至 2025-04-08 | 出现同样的十字线，后续走势相同吗？ |
| [浙江鼎力 603338](https://siempre-2004.github.io/stock-desk/learn/#history/603338/candle/2025-04-07) | 2025-01-02 至 2025-05-22 | 连续下跌两天，如何计算累计跌幅？ |
| [海汽集团 603069](https://siempre-2004.github.io/stock-desk/learn/#history/603069/candle/2025-04-07) | 2025-01-02 至 2025-05-22 | 什么时候回补了前一个缺口？ |

每段案例按读 K 线、看量、找位置、学指标、复盘五步展开。在同一天切换均线、MACD、KDJ、RSI 和布林线，或点另一根 K 线改变起点。复盘会隐藏后续行情，逐日揭晓或直接看五个交易日。选择日期后可以复制当前网址，分享同一个练习起点和指标。

[按买入价复盘](https://siempre-2004.github.io/stock-desk/learn/#history/000665/review) 可以比较最高价、开盘价、收盘价和自定价格下的账面盈亏。选择「第 5 天」后，试着改变股数，观察累计盈亏和回本涨幅。湖北广电的连续区间可按月定位高点，跳转到 [2025 年 3 月](https://siempre-2004.github.io/stock-desk/learn/#history/000665/candle/2025-03-13)、[2025 年 11 月](https://siempre-2004.github.io/stock-desk/learn/#history/000665/candle/2025-11-17)、[2026 年 1 月](https://siempre-2004.github.io/stock-desk/learn/#history/000665/candle/2026-01-14) 或 [2026 年 11 月](https://siempre-2004.github.io/stock-desk/learn/#history/000665/candle/2026-11-16)。公告随日期揭晓，当天披露的资料可能晚于交易时点。所有试算为假设情景，不含税费。

[查旧股票](https://siempre-2004.github.io/stock-desk/learn/#history/lookup) 通过巨潮资讯的 6,198 个 A 股代码索引查找证券简称，含部分旧代码和已退市记录。按曾用名搜索可能找不到股票，仅限回忆核对，不代表当前在市数量或交易历史。只复制六位代码列即可，不要输入个人账户信息。页面加载静态代码表后在本地匹配，不上传查询内容。

[读财报](https://siempre-2004.github.io/stock-desk/learn/#fundamentals) 对照宁德时代 2024 年报和上期数据，演示三张报表与静态 PE、PB。[产业链](https://siempre-2004.github.io/stock-desk/learn/#chains) 按 AI 算力、新能源车、核电三个主题匹配近期消息，示例公司只用于说明业务环节。[风险管理](https://siempre-2004.github.io/stock-desk/learn/#risk) 模拟仓位、止损价、跳空、未成交和回撤。

课程使用固定区间的历史样本，不随每日资讯滚动。新浪财经和腾讯行情逐日交叉核对。历史价格未复权，数据行依次是日期、开盘、最高、最低、收盘和成交股数，价格存为整数分。参考位取前 20 个交易日高低点，仅供练习，无预测保证。页面数据来源下有参数和起算说明。

用下面的命令重新比对行情来源和样本，并检验指标、边界及逐日回放没有使用未来数据。第一条需要联网，只校验，不写文件。

    python3 tools/verify_history.py
    python3 tools/names.py
    node tools/test_history.js
    node tools/test_csv.js

## 自动更新

GitHub Actions 按北京时间每天 08:17、12:17、16:17 和 22:17 计划采集，周末也运行。调度和发布可能延迟，以页面更新时间和运行记录为准。维护者也可以在上面的运行记录页面点击 Run workflow，选择 main 手动执行。

每日速览在前台打开时每 15 分钟检查一次已发布的数据，切回浏览器时也会检查。阅读途中收到新一期时可点提示更新。点首页的资讯更新时间可查看各类资料的采集情况并手动检查更新。

指数收盘数据由 collector/indices.py 从新浪财经与腾讯行情逐日交叉核对。北京时间 15:10 后才纳入当天收盘，最多保留 31 个交易日，包含计算区间涨跌所需的前一个收盘点位。数据不一致或获取失败时保留上次有效记录。无有效记录时隐藏指数，资讯仍可独立更新。

采集端使用 Python，从证券媒体、证监会、央行、交易所等机构的公开网页、东方财富公告列表（备用源为巨潮资讯）、海外机构及公司公开订阅源中抽取信息。按标题和链接去重，公告优先使用公司行业，其他内容结合关键词归类。网站仅加载已发布的 JSON，无需用户提供令牌。

- 采集范围是近 14 天的部分资料，新闻、政策、公告和海外动态分别最多保留 200、110、600、175 条。每轮筛选近期公告，并对其中最多 36 份尝试提取正文要点。未获取正文的公告标明「仅公告索引」。
- 日期以来源发布日期或公告披露日期为准。部分海外材料只提供中文主题和英文原题。行业和摘录可能有误，关键事实请查原文。本站不提供实时行情、个股买卖建议或交易功能。
- 部分采集失败时保留期限内的已有条目。四类都没有新采集到有效数据时，停止发布。采集任务仅有读权限，独立发布任务只提交 data/feed.json 并请求 Pages 构建。

## 存储与隐私

资料夹只写入当前浏览器的 localStorage。清除数据前请导出 JSON 备份。导入会在确认后替换原来的资料。同域名下的其他页面也可能读取这份数据，请勿保存账号、密码、访问令牌、私密财务信息或含登录凭证的链接。

关注列表单独保存在 localStorage，不随资料夹导出。工具区使用 sessionStorage 记录当前标签页最近主动选择的 8 个代码，可随时清空。速览筛选和学堂计算在浏览器内进行。从工具区进入相关资讯时，所选公开代码作为网址参数传给本站。使用信息导航的外部查询会把关键词或代码发送至对应网站。

## 本地预览与维护

GitHub Pages 从 main 分支根目录发布。显示层由 HTML、CSS 和 JavaScript 组成。直接使用已有数据预览时，在仓库根目录运行以下命令，打开 http://localhost:8000/ 。

    python3 -m http.server 8000

更新数据时建议在 Linux 和 Python 3.12 虚拟环境中执行以下命令。最后一步会访问公开信息源，并在校验成功后替换本地数据文件。

    python3 -m pip install -r collector/requirements.txt
    python3 -m unittest discover -s collector
    python3 collector/build.py

采集器位于 collector 目录，行业规则在 sectors.py。速览和指数图分别由 feed.js 和 market.js 维护。信息导航见 desk.js，资料夹见 library.js，学堂与工具分别在 learn 和 kit 目录。
