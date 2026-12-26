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
