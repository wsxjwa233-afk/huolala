# Skills 使用指南

> AI Agent 应根据用户自然语言意图，自动调用合适的 skill。

---

## 1. OpenSpec vs Matt-Skills 核心区别

| 维度 | OpenSpec | Matt-Skills |
|------|----------|-------------|
| **作用域** | 项目级（整个功能模块） | 任务级（单个操作） |
| **输出物** | proposal.md, specs/, design.md, tasks.md | 代码片段、决策建议 |
| **触发词** | "我想做一个..."、"规划..."、"设计..." | "帮我TDD"、"诊断这个bug"、"审查代码" |
| **生命周期** | 持续追踪，有完整的变更历史 | 一次性使用，用完即走 |
| **适用场景** | 需要详细设计、多人协作、长期追踪 | 方法论指导、代码生成、问题排查 |

---

## 2. 自动调用规则

### 使用 OpenSpec 当：

| 用户意图关键词 | OpenSpec 命令 | 说明 |
|---------------|---------------|------|
| "我想做..."、"我要开发..."、"规划一个新功能" | `/opsx:propose` | 创建完整的功能提案 |
| "继续之前的变更..."、"实现这个设计" | `/opsx:apply` | 执行已规划的任务 |
| "探索下..."、"调研这个方案" | `/opsx:explore` | 深入分析技术可行性 |
| "同步下规格..."、"更新规范" | `/opsx:sync-specs` | 同步规格文档 |

### 使用 Matt-Skills 当：

| 用户意图关键词 | Skill 名称 | 说明 |
|---------------|------------|------|
| "TDD"、"红绿重构"、"测试先行" | `engineering/tdd` | 测试驱动开发 |
| "诊断bug"、"debug"、"排查问题" | `engineering/diagnosing-bugs` | 系统性调试流程 |
| "代码审查"、"review"、"检查代码" | `engineering/code-review` | 代码审查最佳实践 |
| "设计类图"、"建模"、"DDD" | `engineering/domain-modeling` | 领域建模 |
| "改善架构"、"重构" | `engineering/improve-codebase-architecture` | 架构改进 |
| "研究下..."、"调研技术" | `engineering/research` | 技术调研方法 |

---

## 3. 决策流程

```
用户输入 → 检测意图关键词 → 选择工具

意图是 "创建/规划新功能"？
  ├── 是 → OpenSpec (/opsx:propose)
  │        └── 生成: proposal.md → specs/ → design.md → tasks.md
  │
  ├── 否，但涉及方法论？
  │   ├── "bug/报错/失败" → diagnosing-bugs
  │   ├── "TDD/测试" → tdd
  │   ├── "review/审查" → code-review
  │   ├── "设计/模型" → domain-modeling
  │   ├── "重构/改进" → improve-codebase-architecture
  │   └── "调研/研究" → research
  │
  └── 否则 → 直接执行或使用默认方法
```

---

## 4. 组合使用示例

```
场景：用户说 "我想做一个订单评价功能，用TDD方式开发"

1. OpenSpec: /opsx:propose "订单评价功能"
   → 生成 proposal.md, specs/order-evaluation/spec.md, design.md, tasks.md

2. Matt-Skills: 读取 engineering/tdd
   → 在实现 tasks 时遵循 TDD 流程

3. 实现过程中：
   → 代码审查用 code-review
   → 遇到 bug 用 diagnosing-bugs
```

---

## 5. 读取 Skill 的方式

当需要使用特定 skill 时，Agent 应：

1. 读取对应 skill 的 SKILL.md 文件
2. 按照 skill 中的规则和流程执行
3. 关键约束和规则只在对话中遵循，不写入输出文件

---

## 6. 可用 Skills 列表

### 6.1 OpenSpec Skills (项目级)

| Skill | 用途 | 位置 |
|-------|------|------|
| openspec-propose | 创建新功能提案 | `.cursor/skills/` |
| openspec-apply | 执行已规划的任务 | `.cursor/skills/` |
| openspec-explore | 探索技术方案 | `.cursor/skills/` |
| openspec-sync-specs | 同步规格文档 | `.cursor/skills/` |
| openspec-update-change | 更新变更 | `.cursor/skills/` |
| openspec-archive-change | 归档变更 | `.cursor/skills/` |

### 6.2 Matt-Skills (任务级)

#### Engineering

| Skill | 用途 | 位置 |
|-------|------|------|
| tdd | 测试驱动开发 | `C:\Users\QA\.claude\skills\engineering\tdd` |
| diagnosing-bugs | 调试流程 | `C:\Users\QA\.claude\skills\engineering\diagnosing-bugs` |
| code-review | 代码审查 | `C:\Users\QA\.claude\skills\engineering\code-review` |
| domain-modeling | 领域建模 | `C:\Users\QA\.claude\skills\engineering\domain-modeling` |
| improve-codebase-architecture | 架构改进 | `C:\Users\QA\.claude\skills\engineering\improve-codebase-architecture` |
| research | 技术调研 | `C:\Users\QA\.claude\skills\engineering\research` |
| to-tickets | 任务转工单 | `C:\Users\QA\.claude\skills\engineering\to-tickets` |

#### Productivity

| Skill | 用途 |
|-------|------|
| writing-great-skills | 编写高质量 Skills |
| teach | 教学技巧 |
| handoff | 交接协作 |
| grilling | 代码评审技巧 |

### 6.3 项目特定 Skills

| Skill | 用途 | 位置 |
|-------|------|------|
| wechat-miniprogram-fullstack | 小程序全栈开发 | `.cursor/skills/` |
| wechat-tabbar-icons | tabBar 图标生成 | `.cursor/skills/` |
| html-to-wechat-miniprogram | Web 转小程序 | `.cursor/skills/` |

---

**文档版本**: 1.0
**更新日期**: 2026-07-31
