# 风屿漫游 · 工程说明

源目录为 `src/wind`。用户直接打开 `output/WindIsles/index.html` 即可运行。源代码与四个运行时模型可独立打包成游戏。单机、无后端、无遥测、无远程素材。

## 构建和验证

在项目根目录运行。已用 Windows、Node 26、Three.js 0.180.0 和 esbuild 0.25.11 验证。

~~~powershell
npm.cmd --prefix src/wind ci
npm.cmd --prefix src/wind run build
npm.cmd --prefix src/wind test
npm.cmd --prefix src/wind run test:world
~~~

普通构建使用 `assets` 内的模型，输出到 `output/WindIsles`，不需要运行 Python 或 Blender。打包脚本会将 GLB 分别 gzip 压缩、内嵌到 HTML，并把 Three.js 的 MIT 许可写入页面。入口是 `game.js`。改完 JS、HTML 或 CSS 后重新构建即可。

测试使用 Playwright Core 和离线 Chromium。Windows 默认查找本地 Playwright 缓存。也可以设置 `CHROME_PATH` 指向 Chromium 内核的浏览器可执行文件。硬件测试用 D3D11，`node src/wind/verify.mjs --software` 可单独检查软件渲染。测试在临时浏览器环境中进行，不会修改玩家存档。

- `npm test` 检查发布版启动、飞行、面板、布置和不同视口，记录报错与外部请求。
- `npm run test:world` 在 `work/wind` 创建带测试接口的版本，检查六处驿站、三座风铃、四种动物、换装、钓鱼、星种、传送、拍照和读写存档。随后用飞行控制器连续飞完三条路线。测试日志与截图位于 `work/wind`。发行版在编译时移除测试接口。
- `node src/wind/preview-audio.mjs` 离线生成预览片配乐。先运行 `node src/wind/pack.mjs --dev`，再运行 `node src/wind/trailer.mjs --proof` 看分镜。去掉 `--proof` 会录制游戏画面，并用本地 FFmpeg 合成 30 秒预览。预览使用脚本安排的角色操作、机位和镜头切换。

## 设计和模块

游戏围绕三个随时能做的动作展开。看见远景就能飞过去，在喜欢的地方可以扎营、拍照或垂钓，回程时可以把沿途发现带进下一次旅行。旅行收藏只奖励外观和小故事，不锁住首玩时的移动能力。

| 位置 | 内容 |
| --- | --- |
| `world.js`、`flora.js`、`sky.js` | 固定种子地形、海岸水深图、草地分块更新、昼夜和极光 |
| `cast.js`、`motion.js`、`controls.js` | 机械关节、步态、伙伴动画、飞行和镜头避障 |
| `landmarks.js`、`chimes.js`、`life.js`、`critters.js` | 可动建筑、风铃、帆船、海鸥、蝴蝶和四种可观察的动物 |
| `signals.js`、`fishing.js`、`building.js`、`collection.js` | 星屑、光环、钓鱼、营地建造、旅行收藏和配色 |
| `shell.html`、`style.css`、`ui.js`、`atlas.js` | 中文界面、投影标记、小地图和海图 |
| `audio.js`、`save.js` | Web Audio 原声及音效、本地存档和 JSON 校验 |

游戏世界采用 Y 向上、米为单位。可活动区域为 X、Z 各 ±345 米，上限海拔 148 米。地表网格间距约一米，碰撞高度由地形高度图插值，建筑和树干用柱体近似。离开高差处由重力接管，搭配无限制主动飞行。昼夜一轮约 19 分 12 秒，可在暂停菜单锁定时刻。

## 重新处理原模型

只有需要根据原项目刷新 `assets` 时才运行 `npm.cmd --prefix src/wind run models`。它会写入四个经优化的游戏模型，保留原始工程。

- `pack-cast.mjs` 从项目的 `output/MICA-07.glb`、`output/KITE-04.glb`、`output/Mochi/Mochi.glb` 建立骨骼和关节，使用 meshoptimizer 简化和合批。保留猫咪的 Idle、Walk、Pet 动作。三个角色合计约 10.4 万三角面。
- `bead.py` 根据 `work/nanobead/web.npz` 重采样项目 KCC-1 的几何与遮蔽数据。使用原工程 `src/nanobead/exchange.py` 的 GLB 写入函数，需要原项目的 NumPy、SciPy、fast_simplification 和 embreex。游戏版星种保留 76,200 个三角面，新增发光材质与轨道装饰。

独立源码包随附游戏所需的四个处理后模型。原始 Blender 工程、上面的原始 GLB、NPZ 和预览视频均在主项目中另存。
