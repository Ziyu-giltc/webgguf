# webgguf

在浏览器里本地运行 GGUF 大语言模型的聊天应用。模型文件、聊天记录和设置全部保存在当前浏览器（IndexedDB），推理通过 WebAssembly 在本机完成，对话内容不会上传到服务器。

## 在线 Demo

<https://webgguf.vercel.app>

![webgguf 界面截图：左侧聊天记录，右侧对话区与底部模型选择和生成参数](docs/demo.jpeg)

## 功能

- **纯本地推理**：基于 [`@wllama/wllama`](https://github.com/ngxson/wllama)（llama.cpp 的 WebAssembly 构建），在浏览器内载入 GGUF 权重并流式生成回复。
- **模型管理**：导入 `.gguf` 文件（自动校验 GGUF 文件头）、保存到 IndexedDB、查看存储配额、设置上下文长度（2048 / 4096 / 8192 / 16384）、载入 / 卸载 / 删除模型，并记住上次使用的模型。
- **对话体验**：流式输出、随时停止、编辑用户消息并重新生成后续回复、重新生成回复、删除消息或对话、复制内容，回复显示生成速度（tokens/s）。
- **Markdown 渲染**：助手回复支持 GFM（表格、任务列表、删除线）、带复制按钮的代码块，以及 KaTeX 渲染的 LaTeX 公式。用户消息默认按纯文本显示，可在「设置」中开启 Markdown 渲染。
- **聊天记录**：自动保存在浏览器本地，侧边栏按更新时间排序，可新建、切换、删除对话。
- **导出**：当前对话导出为 Markdown，全部对话导出为 JSON。
- **生成参数**：可调节温度与最长回复长度（tokens）。

## 快速开始

需要 Node.js 20+ 和 pnpm。

```bash
pnpm install
pnpm dev
```

然后在浏览器打开 <http://localhost:3000>。

生产构建：

```bash
pnpm build
pnpm start
```

## 使用说明

1. **导入模型**：点击「导入 GGUF 模型」，或把 `.gguf` 文件直接拖进窗口。导入时会请求持久化存储权限，降低浏览器在空间紧张时清理模型文件的风险。模型文件只保存在这台设备的浏览器里。
2. **选择并载入模型**：在输入框左下角的模型选择器中选择模型，等待载入完成（会显示当前阶段）。模型管理里可以调整上下文长度。
3. **开始对话**：输入消息后按 Enter 发送，Shift+Enter 换行（使用中文输入法时，按 Enter 确认候选词不会发送消息）。
4. **调整设置**：顶部「设置」里可以开关「用 Markdown 渲染用户消息」。开启后，你发送的消息会以标题、列表、代码块、表格、公式等排版显示；该选项只影响显示，不会改动已保存的消息内容或导出结果，并且会保存在当前浏览器中。
5. **导出记录**：顶部「导出 Markdown」导出当前对话，侧边栏底部「导出全部记录（JSON）」导出全部对话。

## 浏览器支持

- 需要支持 WebAssembly SIMD 的现代浏览器（近几年的 Chrome、Edge、Firefox、Safari）。
- **多线程推理**依赖 `SharedArrayBuffer`，需要跨源隔离（COOP/COEP）。`next.config.mjs` 已为所有路由设置 `Cross-Origin-Opener-Policy: same-origin` 和 `Cross-Origin-Embedder-Policy: credentialless`；部署到其他环境时请保留这些响应头。缺少跨源隔离时会自动回退为单线程，功能不受影响。
- 不支持 JSPI 或 relaxed SIMD 的浏览器（如 Safari 和部分移动端浏览器）会自动切换到兼容版 WASM（`public/wllama/wllama-compat.wasm`）。
- 建议使用桌面版 Chrome / Edge；移动端可以运行，但受设备内存限制。

## 数据与隐私

所有数据都保存在浏览器的 IndexedDB 数据库 `webgguf` 中，包含四个对象仓库：

| 仓库 | 内容 |
| --- | --- |
| `models` | 模型元信息（名称、大小、量化类型、参数量等） |
| `files` | GGUF 模型文件本体（Blob） |
| `conversations` | 聊天记录 |
| `settings` | 本地设置（上次使用的模型、用户消息 Markdown 渲染开关等） |

- 模型权重和聊天内容不会离开设备，也没有任何后端接口。
- 清除站点数据会同时删除模型文件和聊天记录；换浏览器或换设备不会同步。
- 生产环境会加载 Vercel Analytics 统计脚本，它只收集页面访问数据，不接触聊天内容或模型文件。

## 技术栈

- [Next.js 16](https://nextjs.org/)（App Router）+ React 19 + TypeScript
- [Tailwind CSS v4](https://tailwindcss.com/)
- [`@wllama/wllama`](https://github.com/ngxson/wllama)：llama.cpp 的 WebAssembly 绑定
- 原生 IndexedDB（无第三方封装）
- `react-markdown` + `remark-gfm` + `remark-breaks` + `remark-math` + `rehype-katex`
- `lucide-react` 图标

## 项目结构

```
app/                页面入口、全局样式、字体与元数据
components/
  webgguf-app.tsx   应用状态：模型、对话、生成、设置
  chat-panel.tsx    对话区、输入框、生成参数
  chat-message.tsx  消息气泡与复制 / 编辑 / 重新生成 / 删除操作
  chat-sidebar.tsx  聊天记录侧边栏
  model-manager.tsx 模型管理对话框
  model-library.tsx 模型列表、导入与配额
  model-picker.tsx  输入框里的模型选择器
  settings-dialog.tsx 设置对话框
  markdown-content.tsx Markdown / GFM / 公式渲染与代码块
  engine-loader.tsx 模型载入进度
lib/
  engine.ts         封装 wllama：载入、生成、卸载，兼容版 WASM 回退
  model-store.ts    模型与模型文件的 IndexedDB 读写、配额与持久化
  chat-store.ts     聊天记录的 IndexedDB 读写
  settings-store.ts 本地设置读写
  export.ts         Markdown / JSON 导出
  markdown-math.ts  公式定界符与货币符号预处理
  chat.ts           消息与对话类型、历史轮次整理
  format.ts / errors.ts / clipboard.ts / db.ts / utils.ts
public/wllama/      wllama 的 WASM 二进制（标准版与兼容版）
```

## 脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动开发服务器 |
| `pnpm build` | 生产构建 |
| `pnpm start` | 启动生产服务器 |

## 已知限制

- 推理速度取决于设备 CPU（WebAssembly），明显慢于原生 llama.cpp；支持多线程的浏览器会快很多。
- 模型权重需要常驻内存，大模型在内存较小的设备上可能载入失败或导致页面变慢。
- 模型文件和聊天记录仅保存在当前浏览器/设备，不会跨设备同步。
- 仅支持文本对话的 GGUF 模型，不支持多模态（图像 / 音频）模型。

## 许可证

本项目基于 [MIT 许可证](LICENSE) 开源。
