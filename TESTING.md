# TESTING.md — 测试指南

本项目使用 **Vitest** 执行全仓自动化测试，数据库层利用 Node.js >= 24 内置的 `node:sqlite`（`DatabaseSync`）内存引擎模拟 Cloudflare D1 事务与唯一索引约束，无需外部守护进程即可毫秒级运行。

## 运行测试

```bash
# 运行全仓所有测试套件（单次执行）
pnpm run test

# 监听模式开发调试
pnpm run test:watch

# 配合类型检查与代码规范检查
pnpm run typecheck && pnpm run check
```

## 测试分层与核心覆盖面

1. **`packages/skills-spec/tests/compiler.test.ts`**
   - 校验 Skill 定义合法性检查（kebab-case slug、1-10 能力评分边界、中英双语必填项）；
   - 验证 `hosted` 模式（自动注入统一代理端点与 `AGS_API_KEY`）与 `byok` 模式的打包编译产物。
2. **`packages/db/tests/ledger-and-cms.test.ts`**
   - 验证首批 15 个游戏开发 AI Skills 的完整性与 D1 灌库读写；
   - 验证**双池 Mana 账本**核心不变量：优先消耗当期有效订阅额度、不足部分自动扣减永久加油包额度、过期订阅额度自动隔离、余额不足预冻结拦截（`ok: false`）、上游异常退回冻结额度，以及相同 `referenceId` 的 Stripe 事件幂等去重。
3. **`packages/ai-gateway/tests/usage-and-routing.test.ts`**
   - 验证 `mui-api` 优先路由与 Cloudflare AI Gateway 的 `cf-aig-authorization` / `Authorization` 请求头严格分离；
   - 验证 SSE 流式分片（如 Anthropic `message_start` + `message_delta`）的实时无缓冲 Token 提取与 Mana 折算；
   - 验证生图遇到上游 `429` 配额耗尽时显式抛出状态码与恢复等待秒数，绝不静默降级凑合。
4. **`apps/web/tests/backend.test.ts`**
   - 使用动态生成的 RSA 密钥对验证 Cloudflare Zero Trust Access JWT 签名、`iss`、`aud` 核验逻辑，以及 `localhost` 双重门禁防生产误开；
   - 验证 `ags_live_*` API Key 的 SHA-256 哈希鉴权、代理请求扣费闭环与吊销即时生效；
   - 验证 Stripe Checkout 与续费/加油包 Webhook 的状态流转与重放幂等。
5. **`packages/cli/tests/cli.test.ts`**
   - 验证 `@aigameskills/cli` 的配置持久化、目标 Agent 目录探测、`.aigameskills-lock.json` 生成及远端版本升级时的 `sync` 增量同步。

## 修 Bug 回归准则

修复任何计费、鉴权、打包或路由问题前，必须先在对应包的 `tests/` 下补充能够稳定复现该问题的单元测试，确认测试由红转绿后再提交。

## 社区验收

执行 `pnpm run test`。邮件测试模拟 Cloudflare 的 `EMAIL.send`，核对发件人、收件人、验证链接、HTML 转义、并发去重、失败重试和绑定缺失时的队列状态。

本地 `pnpm dev` 使用 [Cloudflare 本地邮件模拟](https://developers.cloudflare.com/email-service/observability/local-development/sending/)。保持 `send_email` 的远程绑定关闭。在社区「我的」触发验证，从开发服务器日志指向的本地文本或 HTML 文件打开验证链接，确认跳回社区。访问本地 `/cdn-cgi/handler/scheduled?cron=*+*+*+*+*` 可触发通知队列。验证链接含令牌，不要将邮件内容或令牌提交到仓库。

| 范围                  | 用例与证据                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| A01–05、A07–11、A16   | `packages/db/tests/community.test.ts` 覆盖邮箱、余额、并发认领与取消、超时重开、两次验收、竞争裁决、失败回滚和 AI 预留                         |
| A06、A12–13、A15、A17 | `apps/web/tests/works.test.ts` 覆盖素材与代码交付、双方授权与撤回、邮件重试、弃用提示，以及混合 Skill 按任务选择交付方式                       |
| A14 与升级            | `apps/web/tests/community-transport.test.ts` 用远程工具调用、真实 CLI 上传函数与模拟存储验证文件权限、一次性凭证、旧清单失效和不同版本旧库升级 |
| 账本与 CLI            | `apps/web/tests/backend.test.ts` 检查加油包延迟付款与会话去重，`packages/cli/tests/cli.test.ts` 检查版本不变仍提示弃用                         |

### 本地端到端验收

在隔离的本地 D1、R2 和 KV 上运行，使用本地管理员测试配置。先执行 `pnpm --filter @aigameskills/web run db:migrate:local`，启动 `pnpm dev` 后在另一个终端执行以下命令。

```bash
pnpm --filter @aigameskills/web exec node scripts/community-smoke.ts
```

脚本固定访问 localhost:3000，在本地创建三个测试账号、示例作品和测试订单，并只为新建的本地账号设置验证状态和余额。会留下本地测试记录。它会用官方 MCP SDK 完成 OAuth、客户端直传、CLI 上传、私密文件隔离、并发认领、代码外链验收、补交、冲突裁决和授权撤销。

浏览器复核中英文及移动端。覆盖登录后回到原表单、无偿求助解决后追加投稿、原帖与作品区点赞一致，以及切换语言后仍在同一条记录。真实邮件、第三方宿主兼容性和线上定时触发需在有对应配置的环境单独验收。
