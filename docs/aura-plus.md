# Aura+ 商业化方案

## 定位

AuraRecall 的护城河是“情绪的私人档案”：用户写得越久，档案越有价值，离开的成本越高。商业化遵循三条原则：

1. **写作永远免费**：每日仪式、本地存档、导出数据、危机支持永不收费——这是信任和习惯的基础。
2. **为“更深的理解”和“昂贵的生成”付费**：AI 图像、AI 伴侣、预测、跨设备加密同步。
3. **免费层留“尝鲜”**：每个付费功能都让免费用户先尝到一点（3 次提问、每周 3 张图、1 个时间胶囊、1 个灵魂共鸣）。

价格：**Aura+ $5.99/月 或 $47.99/年（省 33%），7 天免费试用**。

## 功能矩阵

| #   | 功能                                     | Free                   | Aura+           | 实现位置                             |
| --- | ---------------------------------------- | ---------------------- | --------------- | ------------------------------------ |
| 0   | 会员与计量底座（Stripe / mock / off）    | —                      | —               | `features/billing`, `server/billing` |
| 1   | Sanctuary 每日主页（重新设计的导航中心） | ✓                      | ✓               | `features/sanctuary/components`      |
| 2   | 连续记录 + 宽限日 + 情绪日历             | 连续记录、日历         | 每月 2 个宽限日 | `lib/streak.ts`                      |
| 3   | 每日写作提示卡组                         | 1 套                   | 7 套            | `lib/prompts.ts`                     |
| 4   | 洞察透镜 + 月相报告                      | 本地洞察，报告 1 次/月 | 报告 20 次/月   | `lib/insights.ts`                    |
| 5   | 内在天气预报（预测明日情绪）             | 锁定预览               | ✓               | `lib/forecast.ts`                    |
| 6   | 问问你的档案（AI 伴侣 + 本地检索）       | 终身 3 次              | 200 次/月       | `lib/retrieval.ts`, `/api/companion` |
| 7   | 时间胶囊（写给未来的信）                 | 1 个                   | 无限            | `lib/capsules.ts`                    |
| 8   | 语音日记（转写）                         | 锁定                   | 120 次/月       | `/api/transcribe`                    |
| 9   | 端到端加密云保险库                       | 可恢复                 | 可备份          | `lib/vaultCrypto.ts`, `/api/vault`   |
| 10  | 灵魂共鸣（pgvector 相似回声匹配）        | 1 个                   | 8 个            | `/api/kindred`                       |
| 11  | 回声之书（可打印年鉴）+ JSON 导出导入    | 导出导入               | 回声之书        | `/book`, `lib/archiveTransfer.ts`    |
| 12  | 主题皮肤                                 | Washi                  | 5 套            | `lib/themes.ts`                      |
| 13  | 温柔提醒（日历 .ics）                    | ✓                      | ✓               | `lib/reminder.ts`                    |
| 14  | 安全港湾（危机语言识别 + 求助资源）      | ✓ 永久免费             | ✓               | `lib/safety.ts`                      |
| 15  | 视觉回声计量（超额降级为纯文字回声）     | 3 张/周                | 60 张/月        | `/api/generate-echo`                 |

## 架构要点

- **一处定义所有权益**：`features/billing/plans.ts` 是客户端和服务端共享的唯一事实来源。`limit: 0` 表示锁定，`null` 表示无限。
- **原子计量**：`usage_counters` 用一条 `INSERT … ON CONFLICT DO UPDATE … WHERE used < limit RETURNING` 同时完成检查和扣减，并发下不会超卖；AI 调用失败时退还额度。
- **计费模式**：`BILLING_MODE` 未设置时，有 `STRIPE_SECRET_KEY` 就用 `stripe`，非生产环境用 `mock`（一键升级，方便测试），生产环境没有密钥时用 `off`（显示“即将开放”）。`ADMIN` 角色的用户始终是 Aura+。
- **Stripe 不引入 SDK**：结账和客户门户直接调用 REST；Webhook 用 HMAC-SHA256 校验签名，并通过 `billing_events` 保证幂等。
- **隐私不倒退**：日记正文仍然只在本地。AI 伴侣只发送本地检索出的最多 8 段摘录；保险库在浏览器内用 PBKDF2 + AES-GCM 加密，服务端只存密文。
- **本地优先**：连续记录、日历、洞察、预测、提示、胶囊都是纯函数，在浏览器里计算，零服务器成本。

## 测试方案

| 功能        | 测试                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------ |
| 0 计量底座  | 周期键（日/ISO 周/月/终身）、重置时间；PGlite 集成：扣到上限后拒绝、退还、管理员与订阅解析 |
| 0 Stripe    | 签名：有效、被篡改、过期、多个 v1；事件映射；Webhook 幂等与订阅升降级（PGlite）            |
| 1 主页      | 构建 + Puppeteer 截图冒烟（注入本地数据）                                                  |
| 2 连续记录  | 空数据、仅今天、昨天未断、断档、宽限日桥接、最长连续、日历格子                             |
| 3 提示      | 同一天结果确定、锁定卡组不出现、换一个不重复                                               |
| 4 洞察      | hsl/hex 颜色分类、占比合计为 1、星期节律、中英文分词                                       |
| 5 预测      | 数据不足返回 null；“周一低落”的合成数据下，周一预测比周三更暗                              |
| 6 AI 伴侣   | BM25 排序（中英文）、无命中回退最近条目、请求契约上限、路由：额度耗尽返回 402              |
| 7 胶囊      | 封存/可开启/已开启状态、免费上限                                                           |
| 8 语音      | 路由：免费用户 402、非音频 415、超大 413、mock 转写成功                                    |
| 9 保险库    | 加解密往返、错误口令失败、密文篡改失败；路由：免费不能备份但能恢复、体积上限               |
| 10 共鸣     | PGlite + 真实向量：按相似度排序、排除自己、按套餐限制条数                                  |
| 11 导出     | 导出再导入往返、按 id 去重合并、非法文件拒绝                                               |
| 12 主题     | 免费用户回退到默认主题                                                                     |
| 13 提醒     | ICS：CRLF、RRULE、时间格式、转义                                                           |
| 14 安全     | 中英文危机语句命中，日常夸张用语不误报                                                     |
| 15 视觉计量 | 路由：额度内含图、超额降级为文字并返回计量信息、生成失败退还额度                           |

全部纳入 `npm test`（数据库测试使用进程内 PGlite + pgvector，不需要 Docker）。界面冒烟测试：`npm run build && npx next start`，然后运行 `node scripts/smoke-screens.mjs http://localhost:3000`，它会注入本地日记数据、截取 8 个页面在桌面和手机尺寸下的截图，并在页面报错时失败。

## 上线清单

1. `npm run db:migrate` 应用 `004_aura_plus.sql`（只新增表，不改动现有表）。
2. 在 Vercel 配置 `STRIPE_SECRET_KEY`、`STRIPE_WEBHOOK_SECRET`、`STRIPE_PRICE_PLUS_MONTHLY`、`STRIPE_PRICE_PLUS_YEARLY`。
3. 在 Stripe 后台添加 Webhook `https://<域名>/api/webhooks/stripe`，事件：`checkout.session.completed`、`customer.subscription.created|updated|deleted`。
4. 没有配置 Stripe 之前，生产环境处于 `off` 模式：所有人按免费层计量，升级按钮显示“即将开放”。
