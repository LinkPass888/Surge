# Surge 规则

> 所有规则文件均**不带策略**，在 `[Rule]` 里用 `RULE-SET` / `DOMAIN-SET` 引用并自行指定策略。
> 域名类规则在前、IP 类规则在后、`FINAL` 兜底——参考 [SukkaW/Surge](https://github.com/SukkaW/Surge) 的 domainset → non_ip → ip 顺序，以及 [Rabbit-Spec/Surge](https://github.com/Rabbit-Spec/Surge) 的手动维护 + 上游聚合方式。

## 推荐引用顺序（[Rule] 段）

```ini
[Rule]
# 1. 局域网 / 系统直连（放在最前，避免被后面的 IP 段抢先触发 DNS）
RULE-SET,LAN,DIRECT
RULE-SET,SYSTEM,DIRECT

# 2. 专用分流（域名类，按你的策略组替换右边的策略名）
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/AppleIntelligence.list,人工智能
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/AIGC.list,人工智能
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_APNs.list,苹果服务
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple.list,苹果服务
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Microsoft.list,微软服务
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Telegram.list,电报
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/TikTok.list,TikTok
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GitHub.list,节点选择
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Game.list,游戏平台
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/王者荣耀国际服.list,游戏平台
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia.list,国外媒体

# 3. 需要证书校验屏蔽的（需在 [MITM] hostname 中加入对应域名，一般配合越狱/侧载场景）
# RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple证书验证屏蔽.list,REJECT

# 4. 代理兜底（DOMAIN-SET，匹配自身与子域）
DOMAIN-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy.list,节点选择

# 5. 国内直连（域名 → IP）
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaCIDR.list,DIRECT,no-resolve

# 6. DNS 失败也走代理
FINAL,节点选择,dns-failed
```

## 规则说明

| 文件 | 类型 | 内容 | 备注 |
| --- | --- | --- | --- |
| `Apple.list` | RULE-SET | Apple 自有域名 + 防御性域名 + IP 段（含 17.0.0.0/8） | 剔除 547 条山寨 Beats 钓鱼域名，移除过宽关键词，补回 akadns.net / apple.news / applemusic.com |
| `AppleIntelligence.list` | RULE-SET | genai.apple.com、apple-relay.*、IP-CIDR 17.0.0.0/8 | 未改动 |
| `Apple_APNs.list` | RULE-SET | push.apple.com、push-apple.com.akadns.net、apple.com.edgekey.net + 推送 IP 段 | `akadns.net` 整体放行过宽，已收窄 |
| `Apple证书验证屏蔽.list` | RULE-SET | ocsp.apple.com 等 5 条 | 需配合 MITM，默认不引用 |
| `AIGC.list` | RULE-SET | OpenAI / Claude / Gemini / Grok / Perplexity / Cursor / Copilot / TRAE 等 + IP | 补充 Sukka AI 域名（openrouter.ai、jules.google.com、api.jetbrains.ai 等 18 条）；含 IP-ASN 14061/20473（共宿主 ASN，命中面较宽，介意可删） |
| `GitHub.list` | RULE-SET | github.com / githubusercontent.com / ghcr.io / npmjs 等 | 已移除 `DOMAIN-KEYWORD,github` |
| `Microsoft.list` | RULE-SET | microsoft.com / live.com / office.com / azure 等 | 已移除 `DOMAIN-KEYWORD,microsoft`，msn.cn 不在此列 |
| `Telegram.list` | RULE-SET | t.me / telegram.org / telegra.ph 等 + Telegram 官方 CIDR + 5 个 ASN | IP 段已按官方列表合并去冗余 |
| `TikTok.list` | RULE-SET | tiktok.com / tiktokcdn.com / capcut / bytedance 海外 | 移除 `DOMAIN-KEYWORD,musical.ly`，补 byteoversea.com |
| `Game.list` | RULE-SET | Steam / Epic / PlayStation / Nintendo / Xbox / 暴雪等 | 移除 appsflyersdk.com（通用 SDK） |
| `王者荣耀国际服.list` | RULE-SET | hok.intlgame.com / sgameglobal.com + 2 个 /32 | 原 `/16` 写法主机位非零，已修正为 `/32` |
| `GlobalMedia.list` | RULE-SET | Netflix / Disney+ / YouTube / Spotify / Prime Video / HBO 等 + IP | AI 域名剥离到 AIGC；`spotify`/`youtube`/`tiktokcdn` 泛关键词改为精确域名 |
| `Proxy.list` | **DOMAIN-SET** | Loyalsoldier proxy（gfwlist + Greatfire 等）约 2.3 万条 | 已补回 1password.com / unity3d.com / amazonaws.com 等被专用集过滤掉的域名 |
| `China.list` | RULE-SET | Sukka domestic（含 com.cn / mi.com / 163.com 等国内父域）+ 国产 AI | 补回 Sukka 被 `#` 注释过滤掉的 weixin.com / ocsp.digicert.cn / steamchina.com 等 10 条；新增 deepseek / moonshot / kimi / bigmodel / zhipuai / siliconflow / qwen / minimax / stepfun / yi / spark / xfyun 等国产 AI 直连 |
| `ChinaCIDR.list` | RULE-SET | Loyalsoldier cncidr（v4 6266 + v6 3493） | 已合并相邻网段；配合 `no-resolve` 使用 |
| `LAN.list` | RULE-SET | RFC1918 / loopback / link-local / 组播 + IPv6 本地段 | 与内置 `RULE-SET,LAN` 等价，可任选其一 |

## 引用注意事项

- `Proxy.list` 是 **DOMAIN-SET 格式**（每行 `.example.com`），必须用 `DOMAIN-SET` 引用；其余 `.list` 用 `RULE-SET`。
- 所有 IP 类规则都已带 `no-resolve`；`ChinaCIDR.list` 引用时再加一层 `no-resolve` 无害。
- 域名类 RULE-SET 放在 IP 类之前，可避免对被封域名发起本地 DNS 解析。
- `DOMAIN-SET` 的条目建议 `extended-matching`（可选），让按 IP 直连的请求也能通过 SNI 匹配。

## 更新

手动维护。上游来源：
- [blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)（Apple / GlobalMedia / Game / GitHub / TikTok 基础数据）
- [SukkaW/Surge](https://github.com/SukkaW/Surge)（domestic、Apple CN、AI 域名）
- [Rabbit-Spec/Surge](https://github.com/Rabbit-Spec/Surge)（AIGC、LAN、手动补充域名）
- [Loyalsoldier/surge-rules](https://github.com/Loyalsoldier/surge-rules)（proxy / cncidr）
- [MagicRule](https://github.com/magical404/MagicRule)

致谢：以上所有作者，以及 [LinkPass888](https://github.com/LinkPass888/Surge)。
