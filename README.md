# NovaChat

ChatGPT 风格的 Web 聊天前端，兼容任意 **OpenAI Compatible API**（Sub2API）。
纯前端，无 AI 后端，无 Python，仅需 Node.js。

## 技术栈

Next.js 15 · React 19 · TypeScript · Tailwind CSS · Zustand · react-markdown · KaTeX · Mermaid · highlight.js · pdf.js / mammoth / xlsx

## 功能

- 动态读取 `GET /v1/models`（不写死模型列表）
- 流式聊天 `POST /v1/chat/completions`（SSE）
- Markdown / 代码高亮 / LaTeX / Mermaid / 表格 / 引用 / 任务列表，代码块一键 Copy
- 图片上传（Vision，自动转 Base64 `image_url`）
- 文档上传浏览器端解析（pdf/txt/md/csv/docx/xlsx），拼接后发送
- 图片生成 `POST /v1/images/generations`（兼容 `url` 与 `b64_json`），支持下载/重新生成
- 图片编辑 `POST /v1/images/edits`（服务层已实现）
- 聊天历史保存在浏览器 LocalStorage，刷新不丢失
- 图片（上传图 + 生成/编辑图）持久化到浏览器 **IndexedDB**，刷新/重开浏览器不丢失；消息中仅存 `idb:` 轻量引用，删除聊天/消息时自动回收对应图片
- 设置：API Key / Base URL / 主题（Light/Dark/System）/ 字体（Small/Medium/Large）
- 响应式，移动端侧栏为 Drawer

## 开发

```bash
npm install
cp .env.example .env   # 可选：填写默认 Base URL / API Key
npm run dev            # http://localhost:3000
```

生产构建：

```bash
npm run build
npm start
```

## Docker 部署

```bash
docker build -t novachat .
docker run -p 3000:3000 novachat
```

> Base URL 与 API Key 也可在页面「设置」中填写，保存在浏览器本地。
> 切换后端只需修改 Base URL 与 API Key，无需改动代码。

## 配置

`.env`（或部署环境变量）：

```
NEXT_PUBLIC_OPENAI_BASE_URL=http://206.237.122.20:8080/v1
NEXT_PUBLIC_OPENAI_API_KEY=
```

这些只是前端默认值；用户在设置里填写的值优先并保存在 LocalStorage。
