# WRAP LAB · Tesla Skin Studio

打开首页进入创意展台。可以拖动观察车身、用左右方向键换肤、双击复位。点击「自动演示」会从白车开始循环展示六款车衣，按 Esc 停止。主题链接可用 `#lab-lucky`、`#lab-tidal`、`#lab-apex`、`#lab-ridge`、`#lab-pulse` 和 `#lab-sakura`。

- 「上传图片创作」在本地提取主色，按徽章、竞速或波普版式合成。照片使用居中裁切。点「原图微调」可用原图单独定位，自动版式不随原图进入贴图工坊。
- 「生成海报」可编辑标题、切换取景并导出 1200 × 1600、1080 × 1920 或 1200 × 1200 PNG。支持分享文件的浏览器还会显示分享按钮。海报不包含编辑界面。图片仅保留在当前页面内存中，请在离开页面前下载。
- 「贴图工坊」保留透明贴纸和官方模板预览。「车漆展廊」保留原有 19 种预设和网格浏览。直接访问 `#custom-livery` 可打开编辑器。
- `src/collection.js` 生成原创图案、上传配色与版式，`src/showroom.js` 处理 3D 换肤和拍摄，`src/print.js` 排版海报，`src/lab.js` 连接交互。
- 按下方步骤生产构建后，在项目根目录运行 `python3 scripts/offline.py` 可生成 `dist/Wrap-Lab.html`，模型与贴图均内嵌，需启用 WebGL 2。网络版请继续使用 `dist/index.html`。
- 竖屏视频的独立渲染页位于 `scripts/film.html`。在开发服务器访问该页，使用支持 WebCodecs H.264 的浏览器，点击「导出视频流」。将生成的文件用下列命令封装，按渲染帧序写入 24 fps 时间戳。

```bash
ffmpeg -r 24 -i wrap-lab.h264 -vf 'settb=1/24,setpts=N' -r 24 -c:v libx264 -pix_fmt yuv420p -preset fast -crf 16 -movflags +faststart Wrap-Lab.mp4
```

这是独立概念演示，未获 Tesla 官方背书。车模作者及授权见下方。Model Y 模型仅限非商业使用。

## tesla.gallery — 3D 特斯拉车衣材质展廊

基于 Vanilla JS + Three.js + Vite 打造的 3D 特斯拉车衣与原厂漆面展示网页，支持 **2024 Model 3 Highland** 与 **2025 Model Y Juniper** 双车型一键切换，以及实时自定义涂装贴图工坊。

- **在线预览**：https://www.doooit.me/demo/tesla/

## 功能特性

- **双车型实时切换**：
  - **2024 Tesla Model 3 (Highland)**：179,692 三角面，真实尺寸归一化（4.72 m）与三角面级语义材质分件。
  - **2025 Tesla Model Y (Juniper)**：贯穿式前后灯带、独立刹车卡钳与真实尺寸归一化（4.794 m）。
- **6 大类别 / 20 款车漆与改色膜**：
  - **原厂车漆（OEM × 8）**：星空灰 Stealth Grey、珍珠白 Pearl White、星钻黑 Diamond Black、深海蓝 Deep Blue、快银 Quicksilver、烈焰红 Ultra Red、冰河蓝 Glacier Blue、午夜樱桃红 Midnight Cherry
  - **纯色亮光（Gloss × 3）**：Miami Blue 迈阿密蓝、British Racing Green 英国赛车绿、Chalk Ceramic 陶瓷水泥灰
  - **哑光缎面（Matte / Satin × 3）**：Satin Stealth Black 隐形黑武士、Matte Tactical Olive 哑光战术绿、Satin Nardo Grey 哑光纳多灰
  - **液态金属（Liquid Metal × 2）**：Liquid Champagne Gold 液态香槟金、Liquid Midnight Blue 液态午夜蓝
  - **变色龙（Chameleon × 3）**：Aurora Flip 极光紫青变色龙、Cyber Sunset 赛博日落变色龙、Prism Opal 激光白魅影（`iridescence` 薄膜干涉 + Fresnel 视角随角异色着色器）
  - **自定义彩绘工坊（Custom Studio × 1）**：支持上传任意图片或选用内置拉花预设，采用本地空间投影（侧面 / 顶面 / 三向投影），自由调节底漆、质感（亮面/哑光/液态金属/镭射）、缩放、偏移、旋转与透明度。
- **双视图无缝切换**：
  - **聚焦轮播态**：上下滚轮 / 触摸板阻尼步进翻页，左右拖拽独立 360° 旋转居中车辆，双击复位。
  - **全局等轴测网格态**：右上角一键切换 4×5 / 5×4 全景网格，`FOV 24° → 8°` 长焦透视压缩 + 离屏实例化柔焦接触阴影。
- **光学电影级后处理 & 棚拍环境**：
  - 自定义物理薄透镜 Bokeh 景深（16 采样斐波那契光圈）+ ACES Filmic 色调映射 + 径向 RGB 色散 + 纯净 `#fafafa` 白底保护。
  - 程序化烘焙汽车摄影棚柔光灯带 PMREM 环境贴图，零外部 HDRI 请求，静止自动停帧。

## 本地运行与构建

```bash
bun install
bun run dev
```

生产构建：

```bash
bun run build
```

部署配置位于 `cloudflare.config.ts` 与 `src/worker.js`（Cloudflare Workers Static Assets）。

## 模型来源与许可

- **2024 Tesla Model 3 Highland**（`public/models/highland/model.glb`）：开源高精度模型，CC BY 4.0 协议，原作者 RBLXSupercars / brandonleong28，经 `aditano/tesla-studio` 整理。
- **2025 Tesla Model Y Juniper**（`public/models/juniper/model.glb`）：原作者 [BloxBloger](https://sketchfab.com/BloxBloger)（Sketchfab），CC BY-NC 4.0 协议（非商业用途），详见 `public/models/juniper/CREDITS.md`。

## 贴图与位置校准

进入「自定义贴图」，可在浏览器本地加载图片。

- **普通图案**会按原比例缩放。默认放在前门，宽幅拉花会向两扇门的中间移动。「车身侧面」可选择仅左侧、左右两侧或仅右侧。选「机盖顶面」可从车头方向查看图案。
- **点选位置**适用于未平铺的普通图片。按下按钮后点车门或机盖即可移动图案中心，点玻璃和车轮不会穿透到背面。拖动用于旋转观察。图片边缘超出目标面板会被裁切，可减小缩放或调整位置。
- **Tesla 展开图**支持 [Tesla 官方模板](https://github.com/teslamotors/custom-wraps) 中的 2024+ Model 3 标准 / 高级版、性能版，以及 2025+ Model Y 高级版、标准版。方形 PNG 会根据分区和留白尝试识别版本并切换车型。纯黑、局部绘制、满底或修改过留白的图片可能识别不准，可手动选择「Tesla 展开图」和对应版本。车身几何仍采用本项目的两款模型。分区映射仅用于近似预览，无法保证与车机逐像素一致，尤其是轮拱、保险杠、后视镜和跨面板图案。
- **整车满铺**适合重复纹理。几何迷彩和锻造碳纤维预设会使用这一模式。

模型载入时从两侧、顶部及前后方绘制一次深度图，限制车身投影的可见范围。车门和机盖的定位参数见 `src/liveryProjection.js`，Tesla 模板分区映射见 `src/teslaTemplate.js`。

安装依赖后运行 `node --test tests/*.test.js`，核对两个车型的贴图定位和无效点击过滤，并用 Model Y 原始模型检查前灯、灯腔和贯穿灯带的遮挡。浏览器验收时建议使用透明文字图检查左右方向，用 Tesla 的 Divide 和 Vintage Stripes 示例检查前门、机盖、跨门接缝，再切换车型检查不匹配提示。
