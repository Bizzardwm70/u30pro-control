# ZTE U30Pro 高级后台控制中心

逆向 `192.168.0.1:2333` 上的 UFI-TOOLS 后台后，制作的多端控制 APP。可读取设备状态并执行重启、网络/SIM/频段/APN 设置、短信收发、Shell 等高级操作。

## 目录结构

| 目录 | 说明 |
|------|------|
| `web-app/` | 网页版：Node.js 本地代理 + 浏览器前端。运行 `node server.js`，打开 `http://127.0.0.1:7788` |
| `android-app/` | Android 版：原生 WebView + Java 实现签名与 API，APP 直连设备无需服务器。已编译 APK：`U30Pro-Control-v1.0.apk` |
| `research/` | 逆向分析过程脚本：JS 反混淆、签名算法推导、API 探测等 |

## 设备认证机制（核心）

- 所有 `/api/*` 请求需 `kano-t`（毫秒时间戳）、`kano-sign`、`authorization` 三个头
- `kano-sign`：HMAC-MD5("minikano"+METHOD+pathname+timestamp, 密钥) 取前 8 与后 8 字节分别 SHA256 后再 SHA256；签名只针对 pathname（不含 query）
- 密钥：`minikano_kOyXz0Ciz4V7wR0IeKmJFYFQ20jd`
- `authorization` = SHA256(后台密码)，默认 `admin`
- 设置类命令需 AD 令牌 = SHA256(SHA256(wa_inner_version+cr_version)+RD)

## 免责声明

本项目仅用于个人合法拥有的设备之管理与学习研究，请遵守当地法律法规及设备厂商条款。

> 详细使用说明见各子目录的 README.md。
