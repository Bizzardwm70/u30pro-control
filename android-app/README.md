# U30Pro 控制中心 (Android)

通过 ZTE U30Pro 高级后台（`192.168.0.1:2333` UFI-TOOLS）控制设备的 Android APP。

## 特点
- 原生 Java 实现设备的 kano 签名与鉴权，APP 直连设备，无需电脑/本地服务器
- 完整功能：状态监控、设备控制、频段锁定、APN、短信、Shell、自定义请求头、原始命令
- 可在「高级工具 → 设备连接设置」中修改设备 IP / 端口 / 管理密码

## 编译
本项目通过 GitHub Actions 云端编译 APK。推送到 `main` 分支后，在 Actions 页面下载
`U30Pro-Control-APK` 产物即可安装。也可用 Android Studio / 本地 Gradle：
```
./gradlew assembleDebug
```
输出：`app/build/outputs/apk/debug/app-debug.apk`

## 使用
1. 手机连接 U30Pro 的 WiFi（或同一网络）
2. 打开 APP，默认连接 `192.168.0.1:2333`，密码 `admin`
3. 如不一致，进入「高级工具 → 设备连接设置」修改后保存
