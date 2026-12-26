# DEPLOYMENT.md — Cloudflare Workers 部署指南

`aigameskills.com` 采用单 Cloudflare Worker 架构（TanStack Start SSR + Workers Static Assets + D1 + R2）。

## 1. 已绑定的线上 Cloudflare 资源（`Meathill` 账户）

线上基础存储与访问控制资源已完成创建并写入 `apps/web/wrangler.jsonc`：

- **Account ID**：`fdc63eeea83ae8f5234357308b9a638b`
- **Custom Domains**：`aigameskills.com`、`www.aigameskills.com`
- **D1 Database**：`aigameskills-db`（`43b713e7-83f9-4ee0-a4c0-da2cf7708469`）
- **R2 Bucket**：`aigameskills-assets`
- **Cloudflare Zero Trust Access App**：`aigameskills`（保护 `aigameskills.com/admin` 与 `www.aigameskills.com/admin`，已关联可复用策略 `Meathill Zhai`，`AUD` 已写入 `wrangler.jsonc`）

后续如有新增 SQL 迁移，在 `apps/web` 下执行：

```bash
cd apps/web
pnpm wrangler d1 execute aigameskills-db --remote --yes --file=../../packages/db/migrations/<migration>.sql
```

## 2. 社区发布前核对

- 旧库按顺序应用 `0004_community.sql` 和 `0005_delivery_kind.sql`。先检查 `community_requests` 及其 `delivery` 字段，避免重复执行已应用的 ALTER。迁移后核查 Skill 数、`requests_claimant` 索引及 `PRAGMA foreign_key_check`。不清空钱包、流水或 Skill。
- 远程 MCP 需要 `OAUTH_KV` 绑定。发布前核对目标环境的 KV 及公开站点域名。授权入口为 `/authorize`，动态注册与令牌端点为 `/oauth/register` 和 `/oauth/token`。客户端使用 PKCE S256。
- 复用 `BUCKET` 的 `private-community/` 前缀。保持整个桶的 r2.dev 和自定义域名公开读取关闭。旧的公开资源接口禁止读取该前缀，社区下载接口逐次鉴权。
- 验证邮件和社区通知通过 [Cloudflare Email Sending](https://developers.cloudflare.com/email-service/configuration/send-bindings/) 的 `EMAIL` 绑定发送。发件人限定为 `AI Game Skills <support@mail.aigameskills.com>`，无需单独的邮件 API 密钥。用 `pnpm exec wrangler email sending list` 核对 `mail.aigameskills.com` 已启用，确认 `SITE_URL` 指向正确站点。若使用命名环境，须在该环境配置同样的 `send_email` 绑定。
- `/admin/disputes` 的邮件状态表示 Worker 是否有绑定。发布后还应通过获准的测试收件箱核对实际送达和验证链接回跳。
- 确认每分钟的 Cron 已绑定。通过 `/admin/disputes` 核对邮件积压、逾期任务、冻结额与不符单数。未完成配置或出现账目异常时，可将 `COMMUNITY_BOUNTIES_PAUSED` 设为 `true`，暂停新悬赏且不干扰已认领的交付、结算或无偿求助。
- 回退时先暂停新单，保留处理在途订单和私有存储权限的版本。不要将可读取任意 R2 键的旧版公开接口重新接入已有社区文件的桶。保留账本、冻结记录与交付材料。

## 3. 配置线上 Wrangler Secrets

切勿将任何密钥写入代码库或 `wrangler.jsonc`。使用 `wrangler secret put` 逐项配置：

```bash
cd apps/web

# 基础会话鉴权密钥（至少 32 位随机字符串）
pnpm wrangler secret put BETTER_AUTH_SECRET

# 可选：C 端第三方 OAuth 登录
pnpm wrangler secret put GITHUB_CLIENT_ID
pnpm wrangler secret put GITHUB_CLIENT_SECRET
pnpm wrangler secret put GOOGLE_CLIENT_ID
pnpm wrangler secret put GOOGLE_CLIENT_SECRET

# AI 代理上游凭证（配置 mui-api 或 Cloudflare AI Gateway + 各模型 Key）
pnpm wrangler secret put MUI_API_BASE_URL
pnpm wrangler secret put MUI_API_KEY
pnpm wrangler secret put CF_AIG_TOKEN
pnpm wrangler secret put GEMINI_API_KEY
pnpm wrangler secret put FAL_KEY

# Stripe 支付与订阅（强烈建议使用最小权限 Restricted Key: rk_live_...）
pnpm wrangler secret put STRIPE_RESTRICTED_KEY
pnpm wrangler secret put STRIPE_WEBHOOK_SECRET
pnpm wrangler secret put STRIPE_PRICE_PRO_MONTHLY
pnpm wrangler secret put STRIPE_PRICE_PRO_YEARLY
pnpm wrangler secret put STRIPE_PRICE_TOPUP_1000
pnpm wrangler secret put STRIPE_PRICE_TOPUP_4000
```

## 4. 配置 Stripe Webhook

在 Stripe Dashboard -> **Developers -> Webhooks** 新增生产端点：

- Endpoint URL：`https://aigameskills.com/api/webhooks/stripe`
- 监听事件：
  - `checkout.session.completed`
  - `checkout.session.async_payment_succeeded`（延迟支付的加油包到账，按 Checkout Session 去重）
  - `invoice.paid`
  - `customer.subscription.deleted`

## 5. 构建与发布

```bash
# 在仓库根目录先通过全量校验
pnpm run check && pnpm run typecheck && pnpm run test

# 构建并发布至 Cloudflare Workers
cd apps/web
pnpm run deploy
```

在 Cloudflare Dashboard -> **Workers & Pages -> aigameskills-web -> Settings -> Domains & Routes** 绑定自定义域名 `aigameskills.com` 即可正式对外提供服务。
