# 权益查询 Skill → Native Card 接入全链路复盘

> 2025-08-24 真实开发过程记录  
> 从 "Skill 有数据，但只出 Markdown" 到 "Native Card 渲染成功"

---

## 一、起点

### 已有资产

| 资产 | 状态 |
|------|------|
| `benefits-query` Skill | ✅ 已存在，正常运行，返回结构化 JSON |
| `render_benefits_list` Tool | ❌ 不存在 |
| `BenefitsListView` Renderer | ❌ 不存在 |
| Visual Presentation Plugin | ✅ 已有 product/order/benefit-eligibility 三套示例 |

### 用户行为

```
用户: "我有哪些权益"
  ↓
Agent 发现 benefits-query Skill
  ↓
Skill 执行 → 返回结构化数据 (benefits[] + display_info)
  ↓
Agent 输出 Markdown 列表  ← 没有卡片，因为 Skill 不知道卡片工具存在
```

---

## 二、完整开发链路（按时间顺序）

### Step 1 — 问题诊断

**现象：** 真实 Skill 有数据，但不出卡片。

**根因：** Skill 内容里没有指令调用任何 Presentation Tool。Agent 不知道有卡片工具，默认走 Markdown。

**对比 Mock Skill：**

```
Mock benefit-eligibility Skill:
  "CRITICAL: Call render_benefit_eligibility with the full JSON above."

真实 benefits-query Skill:
  "格式化输出：data.benefits 供大模型汇总，display_info 驱动前端卡片渲染"
  ← 没有指定具体 Tool 名称
```

**结论：Skill ↔ Renderer 之间没有自动桥接，必须显式指令。**

### Step 2 — 数据读取

加载 `benefits-query` Skill，读取完整内容：

```
关键发现:
  1. 返回的是 collection (benefits[])，不是 single item
  2. 已有 display_info（标题 + 内容 + 操作按钮）
  3. type 枚举: 服务券 / 商品券 / 门店券
  4. status 枚举: 可用 / 不可用
  5. 有 6 种输出场景（成功有数据、成功无数据、参数缺失、接口异常、鉴权失败、网络错误）
```

**与 Mock 数据的关键差异：**

| 维度 | Mock benefit-eligibility | 真实 benefits-query |
|------|--------------------------|---------------------|
| 数据量 | 单个资格判断 | 多项权益列表 |
| 分类维度 | outcome (ELIGIBLE/BIND_REQUIRED/...) | type (服务券/商品券/门店券) |
| 状态 | 四态 | 两态 (可用/不可用) |
| 按钮 | nextAction (单个) | actions (多个) |
| UI 提示 | 无 | 已有 display_info |

### Step 3 — 方案设计

给出四个方案，用户选择方案 A（定制 Renderer）。

**方案 A 核心决策：**
- 新写一个 `benefits-list` presentation type
- 数据结构直接对接收 `benefits[]` — 不转换，不妥协
- Tool 参数按真实数据 shape 设计
- UI 按 type/status 做差异化渲染

### Step 4 — 代码实现

**4 个新文件：**

| 文件 | 行数 | 内容 |
|------|------|------|
| `src/benefits-list/types.ts` | 56 | `BenefitItem`, `BenefitsListData`, `validateBenefitItem`, `validateBenefitsList` |
| `src/benefits-list/tool.ts` | 80 | `render_benefits_list` Tool（factory 方式） |
| `src/benefits-list/client.tsx` | 174 | `BenefitsListView` + `BenefitCard` React 组件 |
| `src/benefits-list/extension.ts` | 18 | `registerPresentationRenderer('benefits-list', ...)` |

**4 行组合根编辑：**

| 文件 | 改动 |
|------|------|
| `src/client.ts` | +1 side-effect import |
| `src/index.ts` | +1 re-export |
| `cordis.yml` | +1 service entry |
| `package.json` | +1 export entry |

**1 个 Skill 文件编辑：**

| 文件 | 改动 |
|------|------|
| `~/.agents/skills/benifit-skill/SKILL.md` | +新 Step 5: CRITICAL call render_benefits_list |

**23 个新测试** (`tests/benefits-list.spec.ts`)

### Step 5 — 测试通过

```
219/219 PASS (12 test files, 0 failures)
```

### Step 6 — 首次部署失败

**现象：** 前端报 "未知的块类型: benefits-list"

**根因：** 客户端 bundle (`lib/client.js`) 没有重新编译。`extension.ts` 是浏览器端代码，`registerPresentationRenderer` 在 bundle 里不生效。

**修复：**
```bash
tsdown --config tsdown.client.config.ts
# lib/client.js 从旧版本 → 49.83 KB（含 benefits-list/extension.ts）
```

**刷新浏览器 → 卡片渲染成功。**

---

## 三、耗时分析

| 步骤 | 耗时（估计） | 性质 |
|------|-------------|------|
| 问题诊断 | 2 min | 分析 |
| 读 Skill 数据 | 1 min | 分析 |
| 方案设计 + 决策 | 5 min | 决策 |
| 写 types.ts | 3 min | 模板化 |
| 写 tool.ts | 5 min | 模板化 |
| 写 client.tsx | 10 min | 定制（手写 React） |
| 写 extension.ts | 1 min | 模板化 |
| 4 行组合根 | 2 min | 模板化 |
| 写测试 | 5 min | 模板化 |
| 改 Skill 文件 | 2 min | 简单 |
| Debug client bundle | 3 min | 踩坑 |
| **总计** | **~40 min** | |

**其中真正需要"理解业务"的只有 10 min（写 React 组件）。其余 30 min 是模板化操作。**

---

## 四、关键发现

### 发现 1：Skill 创建 ≠ Renderer 存在

```
Skill 创建完成 ────── gap ──────→ Native Card 可用
                  ↑
         这段 gap 需要人工填：
         1. 读 Skill 数据结构
         2. 决定 UI 映射
         3. 写 React 组件
         4. 注册 + 接线
```

### 发现 2：Skill 已经有 UI 声明，但未被消费

```json
"display_info": [
  {
    "title": "服务券：lzk门店测试使用1",
    "content": "状态：可用\n有效期：...",
    "click_list_info": [
      { "text": "立即使用", "action": "use_benefit" }
    ]
  }
]
```

`display_info` 本质上就是 Skill 在声明 UI。只是没有一个通用 Renderer 来消费它。

### 发现 3：80% 的工作是模板化的

- types.ts → 定义 interface + validator，照搬模板
- tool.ts → 填 `defineVisualTool` 配置，改名字和参数
- extension.ts → 改两个字符串
- 组合根 → 复制粘贴 4 行

**只有 React 组件是真正需要人（或 AI）做的。**

### 发现 4：client bundle 需要手动 rebuild

新增 extension 后，`lib/client.js` 不会自动更新。必须手动执行 `tsdown`。这是开发流程里的一个坑。

---

## 五、架构启示

### 当前架构的"最后一公里"问题

```
数据流:
  Skill 返回数据 → Agent 输出 Markdown  ✅ 自动

期望流:
  Skill 返回数据 → Agent 调用 Tool → Native Card

gap:
  Skill 不知道 Tool 存在 → 需要人工在 Skill 里加指令
  Tool 不存在 → 需要人工写 Tool + Renderer
  Renderer 不存在 → 需要人工写 React 组件
```

### 两条补 gap 的路

| | 路 A：定制 Renderer | 路 B：通用 Renderer |
|---|---|---|
| 机制 | 每个 Skill 配专属 React 组件 | 一个通用 Renderer 消费 `display_info` |
| Skill 改动 | 加指令 "call render_xxx" | 加指令 "call render_display_card" |
| 开发成本 | 写 React 组件（~150 行） | 0 行（一次性写完通用组件） |
| UI 精细度 | 高（完全定制） | 中（通用卡片模板） |
| 新 Skill 接入速度 | 慢（需要写代码→build→部署） | 快（Skill 自带 display_info 即可） |
| 适合 | 高频、品牌敏感、复杂布局 | 快速接入、验证、低频 Skill |

**建议：两条路共存。** 通用 `render_display_card` 作为兜底——任何 Skill 只要输出 `display_info` 就能出卡片。定制 Renderer 作为升级路径。

---

## 六、后续开发流程建议

### 如果要让 Skill 创建者自己就能出卡片

```
Skill 创建时:
  1. 定义数据 schema
  2. 生成 display_info（标题 + 内容 + 按钮）
  3. 在 Skill 末尾加: CRITICAL call render_display_card
  ↓
  无需等 Renderer 开发 → 直接出卡片 ✅
```

### 如果通用卡片不够好

```
  1. 开发者读 Skill 数据
  2. 写定制 React 组件
  3. 注册 + 接线（4 文件 + 4 行）
  4. build client bundle
  5. 替换 Skill 里的指令: render_display_card → render_xxx
```

### 需要改进的工具链

| 问题 | 建议 |
|------|------|
| client bundle 需手动 rebuild | 加到 dev workflow 或 CI |
| 新 extension 注册是纯机械操作 | 可以写一个 scaffold 脚本 |
| Skill 改指令后需重启 Harness | 这是 Harness 层面的限制 |
| 没有 display_info 的通用 Renderer | 建议实现 `render_display_card` |