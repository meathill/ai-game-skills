# DEPLOYMENT.md — Cloudflare Workers 部署指南

`aigameskills.com` 采用单 Cloudflare Worker 架构（TanStack Start SSR + Workers Static Assets + D1 + R2）。

## 1. 创建线上 Cloudflare 资源

在仓库 `apps/web` 目录下使用 Wrangler 创建生产 D1 数据库与 R2 存储桶：

```bash
cd apps/web

# 创建 D1 数据库并将返回的 database_id 更新至 apps/web/wrangler.jsonc
pnpm wrangler d1 create aigameskills-db

# 应用生产环境 D1 数据库迁移
pnpm wrangler d1 execute aigameskills-db --remote --file=../../packages/db/migrations/0001_initial.sql

# 创建 R2 Bucket（存放生成的精灵贴图、音效与视频资产）
pnpm wrangler r2 bucket create aigameskills-assets
```

## 2. 配置 Cloudflare Zero Trust Access（保护 `/admin`）

1. 打开 Cloudflare Zero Trust 控制台 -> **Access** -> **Applications** -> **Add an application** -> 选择 **Self-hosted**。
2. 配置受保护路径：
   - Application domain: `aigameskills.com`，Path: `admin`（覆盖 `/admin` 及子路径）。
3. 绑定可复用 Access Policy（仅允许你的管理员邮箱或 GitHub 组织成员通过）。
4. 在应用 **Overview / Additional settings** 中复制 **Application Audience (AUD) Tag**，并在 **Settings -> Custom Pages / General** 查看你的 **Team Domain**（形如 `https://<team>.cloudflareaccess.com`）。
5. 将 `CF_ACCESS_TEAM_DOMAIN` 与 `CF_ACCESS_POLICY_AUD` 写入 `apps/web/wrangler.jsonc` 的 `vars` 或通过 Wrangler Secret 注入。
   - **安全红线**：生产环境严禁设置 `AGS_ALLOW_DEV_ADMIN` 或 `AGS_DEV_MOCK_AI`。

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
