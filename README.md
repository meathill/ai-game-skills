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

# 3. 启动本地 Cloudflare Worker 开发服务器（首次访问自动初始化本地 D1 表结构并灌入预置游戏 Skills）
pnpm run dev
```

启动后可访问：

- 英文主站：`http://localhost:3000/`
- 中文站点：`http://localhost:3000/zh`
- 管理后台：`http://localhost:3000/admin`

## 网页与 Codex 制作素材

在 [像素角色](https://aigameskills.com/zh/skills/pixel-sprite-animator) 填写角色描述，登录后回到技能页试跑并下载结果。切帧需要 PNG。也可在游戏项目根目录使用 Node.js 24 运行以下命令，安装后新开对话并指定技能名。

```bash
npx https://aigameskills.com/aigameskills-0.1.0.tgz add pixel-sprite-animator --agent codex
npx https://aigameskills.com/aigameskills-0.1.0.tgz add pixel-belt-stage --agent codex
```

构建和开发服务启动时，`scripts/pack-cli.ts` 将 CLI 打包到网站静态目录。更新 CLI 版本时同步修改 skills-spec 的 CLI_COMMAND。已有 D1 不会自动覆盖同名技能，改版后需按技能单独同步并验证下载包。

## 创作社区

访问 [本地中文社区](http://localhost:3000/zh/community) 或英文 `/community`。从 Skill 详情页进入时会带上当前 Skill。作品、求助和个人任务支持网站与远程 MCP 共用同一账号。

- 公开作品至少需要一种站内预览和一个创作工具标签，模型选填。原件默认关闭下载，开放时选择预设许可或填写自定义条款。
- 无偿求助允许多人投稿，可自愿标记「我在做」。默认同步到作品区。发起人可以标记已解决，此后仍可投稿、点赞。
- 发布或认领 Mana 悬赏前先验证邮箱。发布时冻结永久余额，待认领时可以取消。每次只能一人认领，24 小时未交付会重新开放。
- 素材须提交原件。纯代码可提交 HTTP(S) 外链，发起人自行核验链接。交付后 72 小时无异议自动发奖。首次异议后有 48 小时补交一次，拒绝或超时全额退回。补交后重新验收 72 小时，再次异议由管理员裁决。
- 悬赏交付默认私密。展示、下载需双方分别同意，任一方可撤回。站外链接的可见性由托管方决定。已弃用的 Skill 仍支持安装、投稿与求助。

### 远程 MCP 与 CLI

在支持 Streamable HTTP 和 OAuth 的客户端连接本地 `http://localhost:3000/mcp` 或已部署站点的 `/mcp`。浏览器登录后授权 `community:creator`，可在「我的 → 已授权的应用」撤销。创建悬赏、验收与发起异议在网站完成。

1. 用 `list_skills`、`get_skill`、`list_works`、`get_work` 查资料，或用 `list_requests`、`get_request`、`list_my_tasks` 查求助。无偿求助调用 `set_working`。确认 24 小时期限后再调用 `claim_request`。
2. 用 `prepare_submission` 关联 Skill 和可选的求助编号。填写实际使用的工具。补交仍使用原求助编号。明确拒绝补交时用 `decline_revision`，会立即退款。
3. 用 `attach_file` 直接传 Base64 文件内容（每次最多 800 万字符）。也可通过 `create_upload_grant` 获得 10 分钟一次性凭证，运行下方命令并在隐藏输入提示后粘贴凭证。CLI 默认连接正式域名，本地测试时使用命令前缀所示的地址。
4. 用 `get_submission` 查看清单，必要时用 `edit_submission` 修改工具、描述或公开选项。核对文件和权限后，在原对话明确确认当前 revision，再由客户端调用 `confirm_submission`。上传完成本身不启动验收计时。

```bash
AGS_API_BASE=http://localhost:3000/api/v1 node packages/cli/src/bin.ts upload WORK_ID --preview demo.gif --original sprite.png atlas.json
```

将示意的 `WORK_ID` 替换为实际编号。已安装新版 CLI 时可以直接运行 `aigameskills upload`。此命令仅使用本次上传凭证，不能使用登录 AI 网关的消费密钥。网页与 CLI 每份稿件至多 16 个文件，单文件上限 50 MiB。

## 常用脚本

- `pnpm run test`：执行全仓单元测试与集成测试（Vitest）
- `pnpm run typecheck`：执行全仓严格 TypeScript 类型检查
- `pnpm run format` / `pnpm run check`：使用 Biome 格式化与静态检查
- `pnpm run build`：构建生产环境 Worker 与前端静态资产包
