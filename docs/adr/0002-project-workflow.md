# ADR-0002: 项目状态管理策略

## 状态
Accepted

## 背景
项目有多处状态管理需求，需要统一管理方案。

## 决策
使用 OpenSpec 管理变更流程：
- 提案存储在 `openspec/changes/`
- 包含 proposal.md, specs/, design.md, tasks.md

使用 Matt Skills 管理日常任务：
- Issues 存储在 `.scratch/`
- 决策沉淀到 `docs/adr/`

## 后果
- 变更管理更规范
- 避免上下文丢失

---

_Last updated: 2026-07-31_
