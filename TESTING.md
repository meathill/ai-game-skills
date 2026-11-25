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
