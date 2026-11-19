# 汴京 · 清明

> 《清明上河图》全 3D 水墨漫游 —— Aholo 全球 3D AI 黑客松参赛作品（空间设计应用奖 · 影视应用奖）

把张择端笔下的汴京重建成一个**可以走进去的 3D 世界**：郊野晨雾 → 汴河漕船 → 虹桥（船将撞未撞）→ 驼队与城楼 → 河岸说书 → 孙羊正店与医铺 → 拉高回望。场景里的桥、船、楼、人、牲畜、树，共 **25 件三维物体（成片与网页实际用到 22 件），全部由 Aholo Lux3D 用文字生成**；再用 three.js 组成场景，配上水墨风格渲染，既能在浏览器里实时漫游，也能逐帧渲染成 90 秒的 1080p 成片。

**在线查看**
- 成片、汇报 PPT 与**在线自由漫游**：<https://comp.huayanai.online/aholo/>（漫游入口 <https://comp.huayanai.online/aholo/play/>，需要电脑）
- 汇报 PPT 的 PDF 版：[`docs/汴京清明-路演汇报PPT.pdf`](docs/汴京清明-路演汇报PPT.pdf)

**团队成员：** 胡昊、siuser小伟

---

## 这个仓库里有什么，没有什么

有：场景代码、水墨渲染、逐帧渲染与质检脚本、音轨合成脚本、**生成这 25 件模型用的全部提示词和脚本**、设计与评审文档。

没有：
- **原始 3D 模型（GLB，约 230MB）。** 太大，不入库。仓库里放的是**成片与网页实际用到的 22 件压缩版**（`demos/bianjing3d/public/kit/`，约 22MB；丢掉了法线/金属度/粗糙度贴图、底色贴图缩小，画面几乎不变，所以克隆下来即可运行，但与原始版渲染的成片不会逐像素一致）。想从头生成，用自己的 Aholo API Key 运行 `pnpm kit:gen` 即可；AI 生成有随机性，结果与我们的模型不会完全一样。
- **音轨文件。** 由 `pnpm film:audio` 现场合成。

## 快速开始

需要：Node.js 20+、[pnpm](https://pnpm.io/)、Google Chrome、ffmpeg；合成音轨还需要 Python 3（`numpy`、`scipy`）和 macOS（叫卖声用到系统自带的 `say`）。

```bash
pnpm install

# 浏览器里看（模型已在仓库里，不需要 API Key）
pnpm film:dev                   # http://127.0.0.1:8620/

# 可选：自己重新生成模型（需要 Aholo API Key；会覆盖 kit/ 里的压缩版；约 25 积分，10–15 分钟）
cp .env.example .env            # 填入 AHOLO_API_KEY（在 https://labs.aholo3d.cn/api-keys 申请）
pnpm kit:gen                    # → demos/bianjing3d/public/kit/*.glb
```

打开页面后点击“入画”（有声）开始。

### 页面参数

| 参数 | 作用 |
|---|---|
| `?auto=1` | 免点击自动播放（无声） |
| `?walk=1` | **自由漫游**：WASD / 方向键行走（Shift 疾行）、鼠标环顾；自动上桥、不能下水、会被房屋船只行人挡住；`R` 回起点，`Esc` 释放鼠标（无声） |
| `?t=48` | 定在第 48 秒（用于截图） |
| `?cam=x,y,z,lx,ly,lz[,fov]` | 指定任意机位 |
| `?noink` | 关闭水墨后处理 |
| `?det=1` | 确定性模式：时间只由 `window.__step(t)` 驱动，渲染成片用 |

### 渲染成片与质检

```bash
pnpm film:audio                 # 合成 90 秒音轨 → demos/bianjing3d/public/audio/soundtrack.mp3
pnpm film:dev &                 # 先把预览服务起在 8620
pnpm film:render                # → out/qingming-v5-3d.mp4（1080p、30fps、含音轨，约 8 分钟）
pnpm film:qa                    # 碰撞审计：人 / 船 / 车 / 建筑之间应为 0 重叠
```

如果 Chrome 不在默认位置，设置环境变量 `CHROME_PATH`。

单帧截图请用 `node tools/frame-at.mjs 8620 <前缀> 20 50`（确定性模式）；页面刚加载时的第一张普通截图会偏暗，那是截图假象，不是画面。

### 部署成网页（可选）

仓库里已是压缩版。若你用 `pnpm kit:gen` 重新生成了原始模型（约 230MB），`pnpm kit:optimize` 可把它压到约 22MB（丢掉场景用不到的法线 / 金属度 / 粗糙度贴图，底色贴图缩小并转 WebP，几何用 meshopt 压缩；画面几乎不变，场景代码已内置 meshopt 解码）：

```bash
pnpm kit:optimize                         # demos/bianjing3d/public/kit → out/kit_opt（约 22MB）
pnpm film:build                           # → demos/bianjing3d/dist
cp -R out/kit_opt demos/bianjing3d/dist/kit
```

之后把 `dist/` 放到任意静态托管即可。我们的在线版是在构建时注入 `__FORCE_WALK__`，让页面只保留“自由漫游”模式（电脑用键盘鼠标；手机会提示改用电脑）。

## 目录

```
demos/bianjing3d/     场景：index.html + main.js（three.js、水墨后处理、步态、车道、自由漫游）
scripts/txt3d-kit.ts  25 件资产的 Lux3D 文生 3D 提示词与批量生成脚本（并发 5 路、可断点续跑）
server/aholo.ts       Aholo 开放平台的最小客户端（文生 3D 任务、轮询、下载）
tools/                逐帧渲染、碰撞审计、音轨合成、单帧截图、模型包压缩（optimize-kit.mjs）
docs/                 汇报 PPT 的 PDF、验收标准、v4/v5 设计、15 轮评审记录
```

## 技术要点

- **Lux3D 文生 3D：** G1-Turbo，每件 3 万面、PBR 贴图，输出 GLB；单件约 70–150 秒、1 积分。早期用原画裁切做图生 3D 的 10 次测试里，只有单体建筑可用，人群、船、桥整体、医铺和彩楼都失败，所以最终全部改用文生 3D。
- **场景：** 同类部件批量实例化渲染，静态物按区域分块；地面、桥面、船底用射线实测高度。
- **水墨风格：** 后处理按深度与明暗提取轮廓，带手绘抖动与断笔，叠加宣纸纤维、淡彩与薄雾。
- **人物动画：** 无骨骼，顶点着色器摆腿；每个人的步频、幅度、起步时间各不相同。
- **物理自洽：** 多车道同速行进、遇桥脚绕行；漕船按实测净空排队过桥；`pnpm film:qa` 逐帧核验 0 重叠。
- **确定性渲染：** `?det=1` 下由 `window.__step(t)` 逐帧推进，真 30fps，无掉帧。
- **声音：** 程序合成（风水、鸟鸣、古乐、驼铃、杯盏、48 秒处的鼓点与呼喊）+ 系统语音叫卖，未做专业混音。

## 已知不足

城门洞是实心的；水面偏平；近景里 8 种人物仍有重复感；建筑与桥的水墨感比人物、树木弱；叫卖声是合成语音；仓库内的是压缩版模型，与成片所用原始版有细微画质差别。

## 许可与声明

- **代码**：[MIT](LICENSE)。
- **文档与图片**（`docs/`）：[CC BY 4.0](docs/LICENSE.md)。
- **3D 模型**：由 Aholo Lux3D 根据本仓库 `scripts/txt3d-kit.ts` 中的提示词生成，使用与再分发需遵守 Aholo 的相关条款。
- **《清明上河图》**（北宋 张择端）为公有领域作品；成片未使用原画图像，仅作致敬。
- **AI 辅助开发：** 本项目的代码、脚本与文档在开发过程中使用了 Claude Code 等 AI 工具辅助编写，并由我们两人审阅与验收。
- **音轨：** 为程序合成与系统语音，无第三方音乐采样。
