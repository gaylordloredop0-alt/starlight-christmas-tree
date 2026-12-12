# 🎄 Starlight Christmas Tree · 3D 奇境手势圣诞树（三级火漆信封开场版）

> **在线直接体验（免下载、手机电脑直玩、无广告）**：  
> 👉 https://gaylordloredop0-alt.github.io/starlight-christmas-tree/
>
> **专属火漆来信定制示例（把链接发给对象/闺蜜拆箱）**：  
> 👉 https://gaylordloredop0-alt.github.io/starlight-christmas-tree/?to=小美&from=阿明&msg=今年也要一起看雪&theme=rose

---

## ✨ 核心功能亮点

1. **三级高奢仪式感开场**：
   - **一级界面 · 烫金火漆信封**：轻触 3D 绯红火漆印章，碎金火花绽放，信封盖缓慢 3D 翻开，烫金信笺缓缓抽出；
   - **二级界面 · 冬日邀约择色**：展开专属冬日祝福信笺，现场切换四大主题，背景星河与雪景实时变色；
   - **三级界面 · 星尘觉醒点亮**：轻触八芒星印记，双许愿流星冲向树顶绽放烟花，三千颗悬浮星尘聚合成完整 3D 圣诞树。
2. **立体冷杉画质 & 四大奇境皮肤**：
   - 程序化 256×256 松针纹理与凹凸贴图、竖棱浮雕金属球、施华洛世奇切面钻石、纵裂树皮实木主干、树底丝带礼盒与星光地台；
   - GLSL 自定义着色器驱动千颗四芒星闪烁灯串 + 八芒伯利恒水晶树顶星；
   - 一键切换 **皇家翠金 / 极光冰雪 / 玫瑰粉金 / 星河幻夜**，支持调节星光璀璨度与飘雪密度。
3. **隔空手势 + 3D 星环回忆馆 + 许愿流星**：
   - 接入 MediaPipe 手势识别（国内免翻墙本地模型）：`✊ 握拳聚树`、`🖐️ 张手炸星云并隔空转视角`、`🤏 捏合抓取/切换照片`；
   - 支持上传个人相册照片挂上树身，或进入 **3D 星环回忆馆** 环游浏览；
   - 内置 Web Audio 合成 **瑞士圣诞八音盒** 配乐、**双模式纯净录屏**（可选是否录入手势画中画）及 **高清圣诞海报导出**。

---

## 🚀 三种零基础使用方式

### 方式一：最省事（直接点开玩 / 发给 TA）
直接浏览器打开：https://gaylordloredop0-alt.github.io/starlight-christmas-tree/  
进入底部 **「💌 许愿卡」→「✉️ 定制专属来信」**，填上对方名字和祝福语，一键复制专属火漆来信链接发给 TA 即可！

### 方式二：离线单文件版（下载 1 个文件双击就跑）
直接下载本仓库中的 **`christmas-tree-mobile.html`**，用电脑浏览器双击即可离线运行（所有 Three.js 代码、贴图与圣诞八音盒均已内联，无需联网加载外部 CDN）。

### 方式三：本地二次开发 & 自己部署上线
```bash
# 1. 克隆仓库
git clone https://github.com/gaylordloredop0-alt/starlight-christmas-tree.git
cd starlight-christmas-tree

# 2. 安装构建依赖（esbuild + three + mediapipe）
cd _build
npm install

# 3. 修改 _build/src/ 下的源码后一键打包单文件与部署版
node build.mjs

# 4. 本地启动预览（支持手机局域网访问）
node serve.mjs
# 浏览器访问 http://localhost:8848/
```

---

## 📂 仓库目录结构

```text
.
├── index.html                  # GitHub Pages 线上运行入口（与单文件同步构建）
├── christmas-tree-mobile.html  # 独立离线单文件版（下载即用）
├── mediapipe/                  # 本地化手势识别模型与 WASM（国内高速直连）
├── images/manifest.json        # 可选本地预置照片清单
└── _build/                     # 完整可编辑工程源码
    ├── build.mjs               # esbuild 单文件打包脚本
    ├── serve.mjs               # 本地 HTTP/1.1 + Gzip 预览服务
    ├── package.json
    └── src/
        ├── main.js             # 应用入口、主题切换与动画主循环
        ├── config.js           # 四大奇境主题配色、画质档位与 URL 参数解析
        ├── scene.js            # Three.js 场景、极光星穹 Shader、动态高光灯与 Bloom
        ├── tree.js             # 立体冷杉枝簇、浮雕球、钻石、GLSL四芒星灯串与许愿烟花
        ├── particle.js         # 树形 / 星云 / 聚焦 / 3D星环回忆馆物理过渡
        ├── photos.js           # 照片上传、烫金默认卡与星环布局
        ├── snow.js             # 六角冰晶飘雪系统
        ├── gestures.js         # MediaPipe 隔空手势识别（含 iOS CPU 兼容）
        ├── audio.js            # Web Audio 瑞士圣诞八音盒与魔法交互音效
        ├── recorder.js         # 纯净画面 / 手势画中画双模式录屏
        ├── capture.js          # 高清定制标题海报导出
        ├── ui.js               # 三级火漆信封开场与多界面交互逻辑
        ├── utils.js            # 程序化松针/树皮/浮雕球/礼盒/雪花贴图生成器
        ├── template.html       # 页面结构模板
        └── style.css           # 3D 翻盖信封与高奢磨砂玻璃样式
```

---

## 💡 致谢与出品
- 原始创意灵感参考：[Timo8848/gesture-Christmas_tree-3d_with_photo](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo)
- 深度重构与教程分享：**每天用点AI**（欢迎 Star ⭐ 或 Fork 改写成属于你的圣诞惊喜！）
