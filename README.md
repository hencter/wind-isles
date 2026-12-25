# 风屿漫游 · Wind Isles

与 MICA-07、KITE-04 和小猫 Mochi 一起旅行。从初晴坡按 F 起飞，在海面滑行，或在绯樱茶庭扎营。游戏没有固定的任务顺序，进度保存在自己的浏览器里。

**[在线游玩](https://wind-isles.pages.dev/)** · [GitHub Pages 备用入口](https://hencter.github.io/wind-isles/) · [下载单文件离线版](https://github.com/hencter/wind-isles/raw/refs/heads/main/output/WindIsles/index.html) · [旅行手册](output/WindIsles/README.md) · [开发说明](src/wind/README.md)

![风屿漫游实机画面](output/WindIsles/封面.jpg)

## 开始游戏

打开在线入口即可游玩，无需注册。也可以下载 `index.html` 后用支持 WebGL 2 的新版 Edge 或 Chrome 打开，或下载整个仓库并双击 `Play-WindIsles.cmd`。游戏可离线运行，首次点击或按键后播放声音。建议在电脑上使用键盘和鼠标。主站、备用站和本地文件的存档分开保存，可从暂停菜单导出和导入。

| 按键 | 操作 |
| --- | --- |
| WASD、Shift | 移动、加速 |
| 拖动鼠标、滚轮 | 环绕视角、变焦 |
| F、空格、C | 切换飞行、跳跃或上升、下降 |
| M、Q、E | 海图、扫描、互动 |
| B、G、P | 布置营地、海面垂钓、拍照 |
| N、J | 旅行收藏与涂装、海鱼图鉴 |
| F1、Esc | 操作手册、暂停或返回 |

## 本地构建

已包含游戏所需的四个优化模型，构建无需 Blender。安装 Node.js 和 npm，在仓库根目录运行以下命令。

```sh
npm --prefix src/wind ci
npm --prefix src/wind run build
node web/prepare.mjs
```

构建输出 `output/WindIsles/index.html`。最后一步生成仅含网页和展示素材的 `dist/`，可作为 Cloudflare Pages 的静态目录。发布前将环境变量 `SITE_URL` 设为目标站点的完整网址，方便社交平台读取封面。运行 `node web/check.mjs` 可以本地测试发布目录，也可以传入完整网址进行访客测试。

## 更新线上版本

本项目使用 Cloudflare Pages 直接上传。提交源码后，使用具有 Pages 权限的账号在仓库根目录执行以下 PowerShell 命令。提交到 `main` 不会自动更新站点。

```powershell
$env:SITE_URL = 'https://wind-isles.pages.dev/'
npm.cmd --prefix src/wind run build
node.exe web/prepare.mjs
npx.cmd wrangler pages deploy dist --project-name wind-isles --branch main
node.exe web/check.mjs $env:SITE_URL
```

GitHub Pages 从 `gh-pages` 分支发布。更新备用站时，将 `SITE_URL` 改成 `https://hencter.github.io/wind-isles/` 后再运行 `node web/prepare.mjs`，把生成的 HTML、封面、图标和许可文件复制到该分支根目录，保留 `.nojekyll`。原始 Blender 工程、制作缓存、个人存档和授权文件均未包含在仓库中。

项目使用 Three.js r180，许可见 [Three-LICENSE.txt](output/WindIsles/Three-LICENSE.txt)。
