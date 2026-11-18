# v4「汴京三维」：Lux3D 文生 3D 资产 + three.js 场景

我们看完 v3（原画深度视差）的成片，觉得“没有体现 3D”，于是改为重建全 3D 汴京。

## 做法
- `scripts/txt3d-kit.ts`：用 Lux3D **文生 3D** 生成 16 个宋代资产（虹桥、漕船、城楼、彩楼欢门、店铺、酒楼、民居、亭、城墙块、柳、松、骆驼、驴、牛车、挑夫、书生）。每个约 70–150 秒、1 积分，GLB 8–12MB，并发上限 5。GLB 在 `demos/scroll3d/public/kit/`（git 忽略，用脚本重新生成）。
- `demos/bianjing3d/`：three.js 场景。资产实例化（按 x 分块以便视锥裁剪）；统一"丝绢调色"补丁（去饱和 + 暖色）；河岸地形 + 水面流动着色器；雾 + 天空由冷晨到暖金；漕船、驼队、挑夫、围观人群有动画；90s 镜头路径与 v3 同一套字幕、音轨时间轴。
- 运行：`npx vite demos/bianjing3d --port 8620`；`?auto=1` 免点击，`?t=秒` 定帧，`?cam=x,y,z,lx,ly,lz[,fov]` 任意机位调试。
- 成片：`python3 tools/record.mjs <dir>`（需把 vite 起在 8620）→ `python3 tools/mux-preview.py <dir> out/qingming-v4-preview.mp4`。

## 实测
- 1080p 全程 60fps（Chrome headless，M 系列）。
- Lux3D 文生 3D 对宋代建筑质量很好（有真实的檐、斗拱、布幔、船篷、桅索）；比图生 3D（原画裁切）稳定得多。

## 已知问题
- 资产未压缩（16 × ~9MB），部署需 meshopt/WebP 压缩；运行时贴图已缩到 1024。
- 柳树资产偏枯（早春意象可接受）；地面较素；人物为静态姿势只做起伏摇摆。
- 未经独立评审、音轨沿用 v3（时间轴一致）。
