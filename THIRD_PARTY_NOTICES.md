# 见字 · 第三方资源与许可声明

本文件明确列出「见字」使用的第三方字体、笔顺数据、开源库与开发工具。除下列资源外，页面布局、交互、图标、纸张纹理、PWA 图标生成脚本、评分与匹配算法、测试脚本和文档均为本作品原创实现。

**没有使用任何第三方网页模板、UI 组件库、图表库、远程图片、CDN 字体或在线字体服务。**

## 1. 展示字体（随站点发布）

十种字风的完整字体包只用于构建期提取，站点内 `src/assets/fonts/` 只打包覆盖练习字的极小 WOFF2 子集（每个约 4–9 KB）。字体名称、字形设计与版权归各自作者所有；子集化没有改动字形设计。每款字体的授权文本保存在 `public/licenses/`，构建后位于 `/licenses/`，并随站点一起分发。

| 展示名 | 英文名 | 构建期来源包 | 版本 | 授权 | 本地授权文件 | 项目来源 |
| --- | --- | --- | --- | --- | --- | --- |
| 霞鹜文楷（TC） | LXGW WenKai TC | `@expo-google-fonts/lxgw-wenkai-tc` | 0.4.3 | SIL Open Font License 1.1 | `public/licenses/lxgw-wenkai.txt` | https://github.com/lxgw/LxgwWenKaiTC |
| 马善政楷书 | Ma Shan Zheng | `@expo-google-fonts/ma-shan-zheng` | 0.4.3 | SIL Open Font License 1.1 | `public/licenses/ma-shan-zheng.txt` | https://fonts.google.com/specimen/Ma+Shan+Zheng |
| 龙藏体 | Long Cang | `@expo-google-fonts/long-cang` | 0.4.1 | SIL Open Font License 1.1 | `public/licenses/long-cang.txt` | https://fonts.google.com/specimen/Long+Cang |
| 志莽行书 | Zhi Mang Xing | `@expo-google-fonts/zhi-mang-xing` | 0.4.1 | SIL Open Font License 1.1 | `public/licenses/zhi-mang-xing.txt` | https://fonts.google.com/specimen/Zhi+Mang+Xing |
| 刘建毛草 | Liu Jian Mao Cao | `@expo-google-fonts/liu-jian-mao-cao` | 0.4.1 | SIL Open Font License 1.1 | `public/licenses/liu-jian-mao-cao.txt` | https://fonts.google.com/specimen/Liu+Jian+Mao+Cao |
| 站酷小薇体 | ZCOOL XiaoWei | `@expo-google-fonts/zcool-xiaowei` | 0.4.1 | SIL Open Font License 1.1 | `public/licenses/zcool-xiaowei.txt` | https://fonts.google.com/specimen/ZCOOL+XiaoWei |
| 思源宋体 | Noto Serif SC | `@expo-google-fonts/noto-serif-sc` | 0.4.4 | SIL Open Font License 1.1 | `public/licenses/noto-serif-sc.txt` | https://fonts.google.com/noto/specimen/Noto+Serif+SC |
| 站酷庆科黄油体 | ZCOOL QingKe HuangYou | `@expo-google-fonts/zcool-qingke-huangyou` | 0.4.1 | SIL Open Font License 1.1 | `public/licenses/zcool-qingke-huangyou.txt` | https://fonts.google.com/specimen/ZCOOL+QingKe+HuangYou |
| 站酷快乐体 | ZCOOL KuaiLe | `@expo-google-fonts/zcool-kuaile` | 0.4.2 | SIL Open Font License 1.1 | `public/licenses/zcool-kuaile.txt` | https://fonts.google.com/specimen/ZCOOL+KuaiLe |
| 思源黑体 | Noto Sans SC | `@expo-google-fonts/noto-sans-sc` | 0.4.4 | SIL Open Font License 1.1（声明保留字体名“Source”） | `public/licenses/noto-sans-sc.txt` | https://fonts.google.com/noto/specimen/Noto+Sans+SC |

**界面字体**：界面正文与标题使用 `Noto Serif SC` 的 regular 与 semibold 两个字重子集（`src/assets/fonts/jianzi-serif-regular.woff2`、`jianzi-serif-semibold.woff2`），由 `@expo-google-fonts/noto-serif-sc` 0.4.4 的字体文件子集化得到，授权同为 SIL Open Font License 1.1。其授权文本见 `public/licenses/noto-serif-sc-ui.txt`。

> 字体子集覆盖当前 40 个练习字、测字字、「见字如面」以及界面中使用的汉字；新增内容需要重新运行 `scripts/build_assets.py` 生成子集。所有字体的完整授权文本随站点一起发布，未删除版权声明。

## 2. 笔画与笔顺数据

- 资源：`hanzi-writer-data` **2.0.1**（来源：https://github.com/chanind/hanzi-writer-data；上游：https://github.com/skishore/makemeahanzi）。
- 使用范围：仅提取并内置 40 个练习字（一 二 三 十 人 大 木 山 水 火 明 林 心 思 国 同 和 字 秋 永，以及天地上下中文子女日月风雨云电雷雪花草叶星）的标准笔画中线与字形轮廓，用于笔顺演示、笔画完整度、笔顺评分和字风比对中的参考字形。
- 授权：**Arphic Public License**（Arphic Technology Co., Ltd., 1999）。原文见 `public/licenses/arphic-public-license.txt`，也随站点发布。
- 项目没有把完整的 `hanzi-writer-data` 数据集或 Make Me a Hanzi 字体作为站点资源发布。

## 3. 运行时软件

| 组件 | 版本 | 授权 | 用途 |
| --- | --- | --- | --- |
| React | 19.3.1 | MIT | 组件与状态管理 |
| React DOM | 19.3.1 | MIT | Web 渲染 |
| Workbox Window（`vite-plugin-pwa` 生成的服务端与客户端运行时） | 7.4.1 | MIT | Service Worker 注册与离线预缓存 |

运行时不需要 Node.js、后端框架、数据库或第三方 API。页面中的 Canvas 2D、Pointer Events、IndexedDB、Web App Manifest 均为浏览器原生能力。

## 4. 构建期、测试期工具

以下工具不随站点的静态运行时代码一起发布（除 Vite 生成的构建产物和 Workbox 运行时）。完整传递依赖及其许可见 `package-lock.json` 与 `node_modules/` 中的各包 LICENSE。

| 组件 | 版本 | 授权 | 用途 |
| --- | --- | --- | --- |
| Vite | 7.3.8 | MIT | 开发服务器与生产构建 |
| `@vitejs/plugin-react` | 5.2.0 | MIT | React 的 Vite 插件 |
| TypeScript | 5.9.3 | Apache-2.0 | 类型检查与编译 |
| `vite-plugin-pwa` | 1.3.0 | MIT | 生成 PWA 清单与 Service Worker |
| ESLint | 9.39.4 | MIT | 代码规范检查 |
| `@eslint/js` | 9.39.5 | MIT | ESLint 推荐规则 |
| `typescript-eslint` | 8.77.0 | MIT | TypeScript ESLint 支持 |
| `eslint-plugin-react-hooks` | 7.1.1 | MIT | React Hooks 规则 |
| `eslint-plugin-react-refresh` | 0.4.26 | MIT | React Refresh 规则 |
| `globals` | 16.5.0 | MIT | ESLint 全局变量定义 |
| Vitest | 4.1.12 | MIT | 单元测试 |
| Playwright Core | 1.66.1 | Apache-2.0 | 本地端到端验收脚本（仅开发使用） |
| `@expo-google-fonts/*`（见上表） | 0.4.x | MIT（包代码）；OFL 1.1（字体本身） | 仅构建期提取字体文件 |
| `hanzi-writer-data` | 2.0.1 | Arphic Public License（数据） | 仅提取 40 个字的笔顺数据 |
| `fonttools` | 构建期安装 | MIT | 字体子集化 |
| `brotli`（Python） | 构建期安装 | MIT | WOFF2 压缩 |
| Pillow | 构建期安装 | HPND | 生成 PWA 图标与 favicon |
| `@types/react` / `@types/react-dom` | 19.3.x | MIT | TypeScript 类型声明 |

## 5. 原创与生成内容说明

- **界面与图形**：配色、版式、图标（内联 SVG）、纸张纹理（内联 SVG 噪点滤镜）、字帖田字格、评分环、字风卡片、今日墨章、弹窗与 Toast 均为原创 CSS / Canvas / SVG 实现。
- **PWA 图标与 favicon**：由 `scripts/build_icons.py` 使用本地 `Noto Serif SC` 字形渲染生成；字形的授权见上表，图标设计为原创。
- **截图**：`docs/assets/` 中的界面截图由本项目页面在本地渲染后截取，用于课程文档，不属于第三方素材。
- **原始设计文档**：项目初始需求与交互思路来自小组提供的《网页字帖练习与智能评分系统_设计文档.docx》；站点的取舍与调整记录见 `docs/见字_设计与开发文档.docx` 第 1 章与第 3 章。
- **AI 生成内容**：见 `docs/AI使用声明.md` 与设计文档第 15 节（AI 使用说明）。

## 6. 合规提示

- 如需将本项目公开部署，请保留 `public/licenses/` 下的全部授权文本；MIT 与 Apache-2.0 等许可还要求保留其版权与许可声明。
- 新增字体前请先确认许可与保留字体名条款；不要直接打包方正、汉仪等未授权的商业字库。
- 如修改了某个 OFL 字体的字形，请遵循该字体版权声明中的保留字体名要求并重新生成相应子集。
- 本作品是教学工具：评分与字风匹配为启发式算法，不应被表述为专业书法评价或客观人格分析。
