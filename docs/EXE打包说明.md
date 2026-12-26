# 后续打包 Windows EXE 方案

当前网页版是纯静态站点（HTML/CSS/JS，数据内联），不依赖后端、不联网。打包成桌面 EXE 有三条路线，按推荐顺序列出。**本文件只给方案与最小骨架，未实际编译**；等你确认要出安装包时再执行。

## 资源体积与离线策略

- 运行必需：`index.html`、`css/`、`js/`（含 `search.js` 约 544 KB、`rules.js`/`combos.js` 等）、`wuxing/`（五行计分独立页面），合计约 1.1 MB。五行计分通过 iframe 加载 `wuxing/index.html`，其案例存档用 localStorage（键 `lswuxing_cases_v1`），Electron/Tauri 下随用户数据目录持久化。
- 可选：`原文/` 里的原始 PDF/Word/图片约 52 MB。检索用的是已提取文本（已内联进 `search.js`），因此**只打包运行必需文件即可离线检索**；若希望在软件内直接打开原始附件，再把 `原文/` 一并作为资源打包。
- 无外部 API、无网络请求，打包后可完全离线使用。

## 方案一：Electron（推荐，上手最快）

适合需要快速出 Windows 安装包、且接受约 80–150 MB 体积的情况。

在 `玄空风水系统/` 目录：

```bash
npm init -y
npm install --save-dev electron electron-builder
```

新增 `main.js`（窗口直接加载本地页面）：

```js
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 960,
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
```

`package.json` 增加：

```json
{
  "main": "main.js",
  "scripts": {
    "start": "electron .",
    "dist": "electron-builder --win"
  },
  "build": {
    "appId": "com.long.fengshui",
    "productName": "玄空风水排盘系统",
    "files": ["index.html", "css/**", "js/**", "wuxing/**", "docs/**"],
    "win": { "target": ["nsis"] },
    "nsis": { "oneClick": false, "allowToChangeInstallationDirectory": true }
  }
}
```

```bash
npm run dist
```

产物在 `dist/`（NSIS 安装包或免安装 exe）。注意：

- 若要把原始附件也打进安装包，在 `build.files` 加 `"原文/**"`，并在 `main.js` 用 `process.resourcesPath` 定位；当前页面没有直接读取二进制的逻辑，可暂不打包。
- 未做代码签名时，Windows 会有 SmartScreen 提示，属正常现象；正式分发建议购买代码签名证书。

## 方案二：Tauri（体积最小，约 10–20 MB）

需要 Rust 工具链（rustup）与 WebView2（Win10/11 通常自带）。

```bash
npm create tauri-app@latest
# 或在现有目录初始化：
cargo install tauri-cli
tauri init
```

把静态目录指向本项目，`tauri.conf.json` 中 `build.frontendDist` 设为 `.`（或本工程根），`beforeBuildCommand` 留空（无需构建前端），然后：

```bash
tauri build
```

优点是安装包小、内存占用低；代价是需要 Rust 环境，且配置比 Electron 多一步。

## 方案三：PyInstaller + pywebview（如果你希望用 Python 维护）

适合后续要在 Python 侧加计算/导出（如直接生成 Word/PDF 报告）的情况。

```bash
pip install pywebview pyinstaller
```

`app.py` 最小骨架：

```python
import webview, os, sys

def resource_dir():
    return getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))

if __name__ == "__main__":
    html = os.path.join(resource_dir(), "index.html")
    webview.create_window("玄空风水排盘系统", html, width=1440, height=960)
    webview.start()
```

打包（把静态资源一并加入）：

```bash
pyinstaller -F -w --add-data "index.html;." --add-data "css;css" --add-data "js;js" --add-data "wuxing;wuxing" app.py
```

> 注意：`--add-data` 在 Windows 用分号 `;` 分隔，macOS/Linux 用冒号 `:`。若后续要在 Python 里生成报告，可把 `window.__exportReport` 的打印逻辑替换为后端生成 PDF/Word。

## 打包前检查清单

1. 用 `python3 tools/build_data.py` 与 `python3 tools/build_search.py` 重新生成最新数据。
2. 浏览器打开确认十模块（含⑩五行计分 iframe 内计分、案例存档）、检索、报告导出正常（可跑 `node tools/ui_smoke.js`）。
3. 确认 `index.html` 内没有 `http://` 外链资源（当前无外部 CDN 依赖，图标为内联 SVG）。
4. 决定是否随包附带 `原文/` 原始附件；不附带时检索仍可用（文本已内联）。
5. 安装包在干净的 Windows 机器上验证：双击打开、排盘、检索、导出 PDF。
6. 版本号、更新日志、待确认口径说明随安装包一起提供（可放 `docs/`）。
