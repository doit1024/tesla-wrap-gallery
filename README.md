# tesla.gallery — 3D 特斯拉车衣材质展廊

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
