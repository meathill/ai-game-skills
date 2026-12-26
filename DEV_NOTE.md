# DEV_NOTE.md — 架构决策与长期工程备忘

## 1. 单 Worker 下的前后台双设计系统隔离

- **背景**：前台需要强趣味性的「方格纸 + 深色 CRT 演练场 + 分色 ROM 卡带」像素视觉，而 `/admin` 后台采用 `@cloudflare/kumo`。
- **决策**：
  - 前台所有自定义像素样式收敛在 `apps/web/src/styles/pixel-theme.css` 并通过 `.ags-storefront` / `.ags-crt-bezel` / `.ags-cartridge` 作用域隔离；其中内嵌深色 CRT 框显式声明 `color-scheme: only dark` 并重设继承色值，确保内部原生滚动条与表单控件同步深色且不被外层 `light-dark()` 计算值污染。
  - `/admin` 路由通过 TanStack Router 的 `head.links` 按需挂载 `@cloudflare/kumo/styles/standalone`，使前台访客完全不下载 Kumo 样式表，保护首屏 LCP。
  - 中文字体绝不引入数 MB 的全量像素点阵字库，统一使用 `font-size-adjust: from-font` 搭配系统无衬线字体栈，消除字体切换引发的 CLS。

## 2. TanStack Start 单 Worker 中 `/admin` 的纵深鉴权

- **踩坑预警**：TanStack Start 的 `createServerFn` 请求走统一内部 RPC 端点，不在 `/admin/*` URL 路径下。如果只依赖 Cloudflare 边缘路由拦截 `/admin*`，后台写接口存在被直接绕过调用的风险。
- **决策**：采用双保险——边缘入口 `src/server.ts` 拦截 `/admin*` 页面请求，同时 `admin-fns.ts` 内每个 Server Function 强制调用 `requireZeroTrustAdmin()`，用 `jose` 校验 `Cf-Access-Jwt-Assertion` 的签名、`iss` 与 `aud`。本地开发免密开关 `AGS_ALLOW_DEV_ADMIN` 同时校验 `hostname === 'localhost' || '127.0.0.1'`，杜绝线上环境变量误配导致鉴权穿透。

## 3. 双池 Mana 账本（Dual-Bucket Credit Ledger）并发与幂等设计

- **扣费优先级**：先消耗存在周期有效期的 `sub_credits`，不足部分自动无缝扣减永不过期的 `topup_credits`。
- **防并发超刷**：`reserveMana` 采用单条带条件 `WHERE available >= ?` 的 SQLite `UPDATE` 原子预冻结，流式响应在 `TransformStream.flush` 中通过 `ctx.waitUntil(settleMana(...))` 结算真实消耗并多退少补；上游报错则调用 `releaseReservedMana` 全额解冻。
- **防重复发币**：`credit_ledger.reference_id` 建立唯一索引，配合 `stripe_webhook_events` 表保证 Stripe 重试投递 100% 幂等。

## 4. AI 网关头语义与生图 429 铁律

- 通过 Cloudflare AI Gateway 转发时，`cf-aig-authorization`（网关自身鉴权）与 `Authorization`（上游模型鉴权）严格分离，避免互相覆盖。
- 当生图或音视频上游返回 `429` 配额耗尽时，立即释放冻结的 Mana 并向客户端原样透传 `429` 与预计恢复秒数，严禁静默降级为简陋占位图。

## 5. TanStack Router 可选多语言段语法

- 当前 `@tanstack/react-router`（v1.170+）文件路由的可选参数目录语法为 `{-$locale}`（而非旧式 `($locale)`），使 `/`（默认英文）与 `/zh` 共用同一套组件树且静态路由 `/admin` 拥有更高匹配优先级。

## 社区数据与状态

- 已发布 Skill 由 `skill_deprecations` 单独标注弃用。保持原 slug、发布状态和 Skill ID。社区作品不能挂到会被后台重建的 `skill_files`。
- 冻结从可用永久余额转入 `bounty_holds`，AI 预留仍使用 `reserved_credits`。优先校验总可用额和永久可用额，避免重复计算。D1 批次中的条件写入未命中不等于语句失败，因此紧随关键写入检查 `changes()` 并用约束让整个批次回滚。
- 每次认领使用新的 claim_id。截止时间以服务端为准，定时处理和用户操作共用版本检查。首次异议与补交后重新计时，过期操作无法覆盖新的交付版本。
- `gallery` 和 `downloads` 分别记录两方同意。1 代表作者，2 代表发起人，3 表示条件满足。无偿投稿不勾选同步时仍可从原帖访问。私密交付不经过作品区授权路径。
- 站内预览和原件使用不同对象。未确认的待提交文件 7 天后清理。补交保留两次记录。外链只记录地址和时间，无法证明可变链接的历史内容。
- 邮件由 Worker 的 `EMAIL.send` 发送。社区通知以 D1 唯一约束及发送前的条件更新避免并发重复发送。`X-AGS-Notice-ID` 用于关联重试记录。如果邮件已被受理但回写 D1 失败，重试仍有重复投递的可能。
