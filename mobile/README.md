# Stock Desk 移动工程

仓库保留 Capacitor 配置、依赖锁和资源打包脚本。Android Studio 和 Xcode 工程按需生成，不提交签名、证书、生成目录或设备数据。

## 首次构建

在安装 Node.js 24 或更新版本的电脑上，从仓库根目录进入 mobile 目录并安装锁定依赖。

    cd mobile
    npm ci
    npm run build

Android 使用 Android Studio 和 Android SDK。

    npx cap add android
    npm run android

iOS 使用 macOS 和 Xcode。

    npx cap add ios
    npm run ios

后续网页内容或依赖变化时，回到 mobile 目录运行 npm run sync，再在对应平台调试。两个平台可以只生成需要的一个。签名前需要核对应用标识、团队、图标和隐私配置。

## 数据和限制

- prepare.mjs 只复制站点的公开网页、行情和历史档案，重建时会覆盖 mobile/www。应用内禁用网页离线注册和网页安装提示。
- mobile-feed.js 仅为每日快照优先请求 GitHub Pages 上的公开数据，不附登录凭证。失败时读取打包时的副本，先看页面上的行情和资讯日期。更新财报、静态日历和回测档案需要重新打包。
- 自选、模拟记录和资料夹保存在当前应用内，无法自动读取 Safari 或其他设备上的记录。下载、外链、剪贴板和日历导入仍需真机验收。
- 已在命令行生成并同步两个原生工程。尚未完成真机编译、签名、通知服务和商店发布。当前可以直接使用网页的主屏幕模式。
