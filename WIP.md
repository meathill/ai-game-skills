# WIP — aigameskills.com 开发计划与执行清单

## 阶段拆解与 Todo

- [ ] **Phase 1: Monorepo 基础工程化初始化**
  - [ ] 创建 `pnpm-workspace.yaml`、根 `package.json`、`tsconfig.base.json`、`biome.json`、`.gitignore`
  - [ ] 提交初始基建与 `AGENTS.md`
- [ ] **Phase 2: `packages/skills-spec` — Skill 标准契约与编译器**
  - [ ] 定义严格 TypeScript 类型（分类、引擎、模态、能力值、双语内容、附属脚本）
  - [ ] 实现 `SKILL.md` Frontmatter 生成与 `hosted` / `byok` 双模式包编译器
  - [ ] 编写并通过 Vitest 单元测试
- [ ] **Phase 3: `packages/db` — D1 数据库 Schema、双池 Mana 账本与 15 个预置 Skills**
  - [ ] 实现 Drizzle D1 Schema（`auth`、`cms`、`billing`）与 SQL 迁移文件
  - [ ] 实现双池 Mana 账本事务（预冻结、优先扣减订阅池再扣加油包、多退少补、Stripe 事件幂等发放）
  - [ ] 编写 6 大赛道共 15 个中英双语游戏开发 AI Skills 种子数据与附属脚本模板
  - [ ] 编写并通过双池账本与 Seed 完整性单测（基于 `better-sqlite3` / Miniflare D1 兼容层）
- [ ] **Phase 4: `packages/ai-gateway` — 统一多模态 AI 代理与计费引擎**
  - [ ] 实现 LLM / 代码路由（兼容 Cloudflare AI Gateway 与 `mui-api` OpenAI 协议，分离网关鉴权头）
  - [ ] 实现图像与异步音视频生成适配器（对接 Gemini Image / fal.ai + R2 归档协议）
  - [ ] 实现 OpenAI / Anthropic / Gemini 同步与 SSE 流式 Token 提取及 Mana 换算器
  - [ ] 编写并通过计费与流式解析单测
- [ ] **Phase 5: `apps/web` — 服务端鉴权、API 路由与 Stripe 闭环**
  - [ ] 配置 TanStack Start + `@cloudflare/vite-plugin` + `wrangler.jsonc`（D1 + R2）
  - [ ] 实现 Cloudflare Zero Trust JWT 二次校验中间件（`jose`）及单测
  - [ ] 实现 Better Auth（C 端登录）与 `ags_live_*` SHA-256 API Key 鉴权
  - [ ] 实现 `/api/v1/*` AI 代理接口、Skill Bundle 下载接口与 Stripe Checkout / Portal / Webhook 路由及单测
- [ ] **Phase 6: `apps/web` — 混合街机卡带像素风前台（中英双语）**
  - [ ] 构建 `PRODUCT.md` / `DESIGN.md` 与独立 `pixel-theme.css`（OKLCH 令牌、方格纸纹理、CRT 框体、6 赛道卡带色）
  - [ ] 实现首页（含 `MysteryCartridgeLever` 随机抽卡机、热门 ROM 卡带网格、CLI 演示）
  - [ ] 实现多维目录页、Skill 详情页（说明书视图 + 内嵌 CRT 在线演练场）、定价补给站页与玩家控制台页
- [ ] **Phase 7: `apps/web` — `/admin` 管理后台（`@cloudflare/kumo`）**
  - [ ] 按路由拆包引入 `admin-kumo.css` 与 `@cloudflare/kumo` 组件，确保与前台样式零串扰
  - [ ] 实现运营看板、中英双语 Skill CMS 编辑器、用户 Mana 调整与 AI 调用日志页
- [ ] **Phase 8: `packages/cli` 与全链路回归验收**
  - [ ] 实现 `@aigameskills/cli`（`login` / `list` / `add` / `sync`）与单测
  - [ ] 本地 D1 迁移与 Seed 灌库，真实浏览器验收前台双语、演练场与 `/admin` 后台
  - [ ] 沉淀 `README.md`、`TESTING.md`、`DEPLOYMENT.md`、`DEV_NOTE.md`，清理 `WIP.md`
  - [ ] 全仓 `pnpm run format`、`pnpm run check`、`pnpm run typecheck`、`pnpm run test`、`pnpm run build` 全部通过
