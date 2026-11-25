# aigameskills.com — 游戏开发 AI Skills 社区与统一多模态网关

`aigameskills.com` 是一个专为独立游戏开发者与 AI 游戏创作者打造的开源 `SKILL.md` 卡带仓库、CLI 同步工具与统一多模态 AI 代理平台（覆盖代码生成、像素精灵切帧、无缝地形、音效配乐、肉鸽地图、蒙特卡洛数值平衡与文字冒险防死锁架构）。

## 仓库架构（pnpm Monorepo）

- `apps/web`：基于 **TanStack Start + `@cloudflare/vite-plugin`** 的单 Cloudflare Worker 全栈应用：
  - **混合街机卡带像素风前台**（支持 `/` 英文默认与 `/zh` 简体中文双语切换 + 内嵌 CRT 在线演练场）；
  - **Kumo UI 管理后台（`/admin`）**：基于 `@cloudflare/kumo` 与 Cloudflare Zero Trust Access 双重身份核验，按路由独立拆包加载样式；
  - **双轨鉴权与商业闭环**：前台 C 端登录采用 Better Auth + D1，CLI 与代理采用 SHA-256 哈希 `ags_live_*` API Key，支付接入 Stripe Checkout（动态支付方式）+ Customer Portal + 幂等 Webhook；
  - **统一 AI API 代理（`/api/v1/*`）**：兼容 OpenAI Chat Completions 流式计费、精灵生图 R2 归档及音视频异步任务。
- `packages/skills-spec`：Skill 标准数据契约、`SKILL.md` 生成器与 `hosted` / `byok` 双模式打包编译器。
- `packages/db`：基于 Drizzle ORM + Cloudflare D1 的数据层、双池 Mana 账本（优先消耗周期订阅额度，自动溢出至永久加油包额度）及首批 15 个游戏开发细分赛道预置 Skills。
- `packages/ai-gateway`：上游模型路由（支持 `mui-api`、Cloudflare AI Gateway、Gemini、OpenAI、Anthropic、fal.ai）与多模态 SSE 流式用量提取算子。
- `packages/cli`：`@aigameskills/cli` 命令行工具（支持 `login`、`list`、`add` 自动探测 Claude Code / Antigravity / Cursor / Codex 目录与 `sync` 批量增量升级）。

## 本地快速启动

环境要求：`Node.js >= 24`、`pnpm >= 11`。

```bash
# 1. 安装依赖
pnpm install

# 2. 复制本地开发环境变量示例（默认开启本地沙盒预览与 localhost 后台调试门禁）
cp apps/web/.dev.vars.example apps/web/.dev.vars

# 3. 启动本地 Cloudflare Worker 开发服务器（首次访问自动初始化本地 D1 表结构并灌入 15 个预置游戏 Skills）
pnpm run dev
```

启动后可访问：

- 英文主站：`http://localhost:3000/`
- 中文站点：`http://localhost:3000/zh`
- 管理后台：`http://localhost:3000/admin`

## 常用脚本

- `pnpm run test`：执行全仓单元测试与集成测试（Vitest）
- `pnpm run typecheck`：执行全仓严格 TypeScript 类型检查
- `pnpm run format` / `pnpm run check`：使用 Biome 格式化与静态检查
- `pnpm run build`：构建生产环境 Worker 与前端静态资产包
