# DeepSeek Harness Visual Presentation Plugin

> 为 DeepSeek Harness 提供 **Skill 结构化结果 → Native 可视化卡片** 的轻量展示层。
>
> Skill 返回的业务数据，不再只是 Markdown，而是结构化的 React 原生卡片。

---

## 它能做什么

```
用户: "推荐几款适合软件开发的笔记本，预算 5000-10000"
  ↓
Agent 调用 product-recommendation Skill
  ↓
Skill 返回匹配商品列表
  ↓
Agent 调用 render_product_recommendation 工具
  ↓
聊天窗口里出现 3 张原生 React 商品卡片（不是 Markdown 列表）
```

同样的机制支持：权益查询 → 权益卡片、订单物流 → 物流追踪卡片、资格校验 → 资格判断卡片。

---

## 三层展示体系

### 1. Markdown

Harness 原生能力。适用于解释、代码、简单列表等文本回复。

### 2. Native 卡片（核心能力）

通过 **Presentation Extension API** 注册。结构化数据 → 原生 React 组件。

**内置基础类型：**

| 类型 | 用途 |
|------|------|
| `summary` | 键值对摘要卡片，带状态指示 |
| `comparison` | 并排对比表格 |
| `timeline` | 时间线事件展示 |

**业务扩展（验证 Extension API 在不同数据形态下的表现）：**

| 扩展 | 数据形态 | 验证点 |
|------|----------|--------|
| `product-recommendation` | 集合（N 条商品） | 多卡片布局、图片 + 价格 + 标签 |
| `order-logistics` | 流程（状态 + 步骤） | 时间线 + 状态追踪 |
| `benefit-eligibility` | 多结果（4 种分支） | 按结果分支的条件渲染 |
| `benefits-list` | 集合（N 条权益） | 分类色标 + 状态 + 操作按钮 |

### 3. HTML 视图

自由格式兜底。在沙盒化 `<iframe>` 中渲染 Agent 生成的 HTML/CSS。不执行 JavaScript。适用于仪表盘、报告、富文本可视化等不适合结构化 Schema 的复杂页面。

**不是默认选择。** 数据有清晰 Schema 时优先使用 Native 卡片。

---

## 架构

```
用户
  ↓
Harness Agent
  ↓
Skill → 业务结果
  ↓
业务 Presentation Tool（render_xxx）
  ↓
defineVisualTool() 工厂
  ↓
Host Presentation Registry（服务端注册）
  ↓
appendVisualBlock()（事件发送）
  ↓
visual-view/block 事件
  ↓
Client Presentation Registry（客户端查表）
  ↓
原生 React 渲染器
  ↓
Harness 聊天窗口
```

### 核心边界

**Presentation Core 不包含任何业务逻辑。** Core 只负责：

- 展示类型注册（host registry）
- 渲染器分发（client registry）
- 事件封装（`visual-view/block`）
- `appendVisualBlock()` 辅助函数
- `defineVisualTool()` 工厂

**业务扩展在各自的 `src/<name>/` 目录内独立闭环**：Schema、校验器、渲染器、工具定义全部自包含。新增类型不需要修改 Core 任何代码。

详见 [PRESENTATION_CORE_BOUNDARY.md](PRESENTATION_CORE_BOUNDARY.md)。

---

## 快速开始

### 前置条件

- DeepSeek Harness 本地副本
- Node.js ≥ 18
- pnpm

### 初次设置

```sh
export DSH_HARNESS_ROOT=/path/to/deepseek-harness
bash setup.sh
```

这一步会生成 `tsconfig.json`、`tests/harness-aliases.json`，并构建客户端 bundle（`lib/client.js`）。

### 启动

```sh
cd $DSH_HARNESS_ROOT
DSH_HOME=$PLUGIN_ROOT/.dsh-home \
  node --import tsx/esm $PLUGIN_ROOT/integration-driver.mts --port 3083 --benefit-e2e
```

打开 `http://127.0.0.1:3083`，新建会话，选择 deepseek-v4-pro 模型。

### 运行测试

```sh
cd $DSH_HARNESS_ROOT
./node_modules/.bin/vitest run --configLoader runner \
  --config $PLUGIN_ROOT/vitest.config.ts
```

**219 个测试，0 失败。**

---

## 如何新增一个 Native 卡片类型

1. 定义数据契约 + 校验器（`src/<name>/types.ts`）
2. 实现 React 渲染组件（`src/<name>/client.ts`）
3. 注册渲染器（`src/<name>/extension.ts`）
4. 用工厂创建业务工具（`src/<name>/tool.ts`）
5. 接 4 行组合根（`src/client.ts`、`src/index.ts`、`cordis.yml`、`package.json`）

**不需要修改 Presentation Core 任何代码。**

完整步骤和代码示例：[PRESENTATION_EXTENSION_GUIDE.md](PRESENTATION_EXTENSION_GUIDE.md)

`test-notice` 扩展是最小合规示例，可作为新类型的起点模板。

---

## 文档

| 文档 | 内容 |
|------|------|
| [README.md](README.md) | 本文件 — 概述、架构、快速开始 |
| [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) | 已知限制与待解决问题 |
| [PRESENTATION_CORE_BOUNDARY.md](PRESENTATION_CORE_BOUNDARY.md) | Core 与 Extension 的边界规范 |
| [PRESENTATION_EXTENSION_GUIDE.md](PRESENTATION_EXTENSION_GUIDE.md) | 分步指南：新增一个 Native 卡片 |
| [PRESENTATION_TOOL_FACTORY.md](PRESENTATION_TOOL_FACTORY.md) | `defineVisualTool()` 工厂设计与 API |
| [BENEFITS_LIST_DEVLOG.md](BENEFITS_LIST_DEVLOG.md) | 真实 Skill 接入 Native 卡片全链路复盘 |

---

## 安全

- **HTML 视图**：沙盒化 `<iframe>`，严格 CSP。不执行 JavaScript，限制同源访问，禁止表单提交。
- **Native 卡片**：React 组件使用 Harness CSS 变量。不加载远程资源，不注入任意 HTML。
- **本地/单用户**：当前安全模型假设本地回环使用。未针对多用户部署加固。

---

## 未来方向

以下仅为可能性，**不是活跃路线图**。所有方向均需实际使用数据驱动：

- **交互** — 真实 CTA 回调（当前按钮仅视觉展示）
- **流式/更新** — 增量卡片渲染、卡片替换
- **Artifact 集成** — 如果 Harness 新增 Artifact 支持
- **标准兼容** — A2UI、MCP（仅在具体用例出现时评估）
- **Harness 兼容** — Cold Persistence、多模型支持

无版本号，无时间表。仅在真实使用产生具体需求时恢复开发。

---

## Harness Core 变更

**零。** 本插件从未修改 DeepSeek Harness 源码。所有功能通过 `--patch` 叠加机制交付。

---

## 关于命名

本项目最初名为 `@deepseek-ai/dsh-html-view`，仅支持 HTML 页面渲染。现已演进为通用 Visual Presentation Plugin，支持 Native React 卡片、Extension API 和 Tool Factory。

**包名暂未重命名。** 内部包名 `@deepseek-ai/dsh-html-view` 保留，因为重命名在 MVP 收尾阶段导致 Harness 插件解析异常。**项目名称**为 "DeepSeek Harness Visual Presentation Plugin"，**遗留包名**为 `@deepseek-ai/dsh-html-view`。