# Surge 规则使用说明

以下按你的策略组给出**默认推荐配置**。每类默认只启用文中指定的规则；目录里保留的其他版本是上游兼容/备用变体，不要一起加载。

## 默认选择原则

- 优先用不触发额外域名解析的版本：`*_No_Resolve.list`，或普通 `.list`（上游文件中的 IP 规则带 `no-resolve`）。这通常能减少为判断 IP 规则而产生的 DNS 查询开销。只有确实需要让域名解析得到的 IP 也命中 IP 规则时，才改用 `_Resolve.list`；同一规则不要同时启用两种变体。
- Surge **5.21.0(2952) 及以上**优先用上游整合的 `*_All_No_Resolve.list`，单独使用。旧版 Surge 才用下文列出的 `RULE-SET + DOMAIN-SET` 配对；不要把整合版和旧版拆分文件叠加。
- `RULE-SET` 用于混合规则（域名、IP、进程、UA 等）；`DOMAIN-SET` 只用于纯域名列表。

## 按你的清单配置

### 1. 苹果推送修复 / APNs

上游 blackmatrix7 没有独立 APNs 规则。你给的 APNs 文件包含 `DOMAIN-SUFFIX`、`DOMAIN-KEYWORD`、`IP-CIDR` 和 `IP-CIDR6`，是混合规则，使用 `RULE-SET`。按你的要求，它要放在 Apple 全量规则之前：

```ini
RULE-SET,https://rule2-ze9.pages.dev/data/_shared/artifacts/Apple_APNs_rules_d2564762cb4af336.list,国际代理
```

这是你现有的外部规则链接，不是本仓库下载的 blackmatrix7 文件。来源：[APNs 规则文件](https://rule2-ze9.pages.dev/data/_shared/artifacts/Apple_APNs_rules_d2564762cb4af336.list)。

### 2. Telegram

默认用 `Telegram.list`，单独作为 `RULE-SET`；它含 `no-resolve` IP 规则，避免额外 DNS 解析。**不要同时用** `Telegram_Resolve.list`。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Telegram.list,国际代理
```

来源：[Telegram README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Telegram/README.md)。主规则已含 TelegramNL、TelegramSG、TelegramUS，通常不必再加这些子规则。

### 3. TikTok

只有一份推荐规则：`TikTok.list`，单独作为 `RULE-SET` 使用。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/TikTok.list,日本节点
```

来源：[TikTok README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/TikTok/README.md)。

### 4. AIGC / AI 综合服务

blackmatrix7 没有 AIGC 综合规则，因此本目录没有对应文件。不要把 OpenAI、Gemini、Claude 等单项规则误当成覆盖完整的 AIGC 规则；如需 AIGC 综合分流，继续使用你原来选定的规则源，或按具体服务另选规则。

### 5. 游戏服务

默认用 `Game.list`，单独作为 `RULE-SET`；**不要同时用** `Game_Resolve.list`。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Game.list,游戏服务
```

来源：[Game README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Game/README.md)。主规则已包含多个游戏平台子规则，通常不用再重复添加。

### 6. Apple / 苹果全量服务

- Surge 5.21.0(2952) 及以上：默认只用 `Apple_All_No_Resolve.list`，作为 `RULE-SET`。保留你原来使用的 `extended-matching`。
- 旧版 Surge：用 `Apple.list`（`RULE-SET`）+ `Apple_Domain.list`（`DOMAIN-SET`）。不要再叠加 `Apple_All*`。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All_No_Resolve.list,苹果服务,extended-matching
```

来源：[Apple README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Apple/README.md)。Apple 全量规则已含多个 Apple 子规则；通常不要再重复引用子规则。APNs 规则按上文要求放在这条之前。

### 7. GlobalMedia / 国际流媒体

- Surge 5.21.0(2952) 及以上：默认只用 `GlobalMedia_All_No_Resolve.list`，作为 `RULE-SET`。
- 旧版 Surge：用 `GlobalMedia.list`（`RULE-SET`）+ `GlobalMedia_Domain.list`（`DOMAIN-SET`）。不要再叠加整合版。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_All_No_Resolve.list,国际媒体
```

来源：[GlobalMedia README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/GlobalMedia/README.md)。主规则已含 YouTube/YouTubeMusic，通常不必重复添加；README 提到的 MITM 模块不是常规规则文件，不需要为了这条规则一并启用。

### 8. GitHub

默认只用 `GitHub.list`，作为 `RULE-SET`：

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GitHub.list,国际代理
```

来源：[GitHub README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/GitHub/README.md)。

### 9. Microsoft

默认只用 `Microsoft.list`，作为 `RULE-SET`：

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Microsoft.list,国际代理
```

来源：[Microsoft README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Microsoft/README.md)。它已包含 MicrosoftEdge、OneDrive、Teams，通常不用重复添加。

### 10. Proxy / 国际代理综合

- Surge 5.21.0(2952) 及以上：默认只用 `Proxy_All_No_Resolve.list`，作为 `RULE-SET`。
- 旧版 Surge：用 `Proxy.list`（`RULE-SET`）+ `Proxy_Domain.list`（`DOMAIN-SET`）。不要同时用 `Proxy_Resolve.list` 或整合版。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_All_No_Resolve.list,国际代理
```

来源：[Proxy README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Proxy/README.md)。与它的数据来源规则重复加载可能造成重复命中。

### 11. China / 大陆直连

- Surge 5.21.0(2952) 及以上：默认只用 `China_All_No_Resolve.list`，作为 `RULE-SET`。
- 旧版 Surge：用 `China.list`（`RULE-SET`）+ `China_Domain.list`（`DOMAIN-SET`）。不要同时叠加整合版。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_All_No_Resolve.list,DIRECT
```

来源：[China README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/China/README.md)。这条是常规国内分流的默认规则；不要再加 ChinaMax 等更大的国内合集。

### 12–13. ChinaASN 与 ChinaCIDR / 大陆 IP 段

blackmatrix7 没有同名 `ChinaCIDR` 文件；对应的近似 IP 段规则是 `ChinaIPs.list`。为保留你清单中的 IP 段覆盖，**推荐用 `ChinaIPs.list` 作为一个 `RULE-SET`，不要再单独加载 `ChinaASN.list`**：上游 README 说明 ChinaIPs 已包含 ChinaASN，分开加载会重复。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaIPs.list,DIRECT
```

`ChinaIPs.list` 覆盖 IPv4/IPv6；仅 IPv4 网络才改用 `ChinaIPs_No_IPv6.list`。如果你不需要额外 IP 段覆盖，只用上节的 `China_All_No_Resolve.list` 即可；若要单独使用 ASN 而不使用 ChinaIPs，则选 `ChinaASN.list`，不要选 `ChinaASN_Resolve.list`。

来源：[ChinaIPs README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaIPs/README.md)、[ChinaASN README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaASN/README.md)。

### 14. LAN / 局域网

默认只用 `Lan.list`，作为 `RULE-SET`；不要同时用 `Lan_Resolve.list`：

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Lan.list,DIRECT
```

来源：[LAN README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Lan/README.md)。

## 类型和备用文件

`Apple_Domain.list`、`GlobalMedia_Domain.list`、`Proxy_Domain.list`、`China_Domain.list` 是纯域名集合，仅在旧版 Surge 的配对方案中使用 `DOMAIN-SET`。上述默认整合文件、普通规则、ASN/IP 和 LAN 规则均使用 `RULE-SET`。

目录中还保留了上游推荐的 `*_Resolve.list`、`*_All.list`、`*_No_IPv6*.list` 等备用版本，供确有解析方式或 IPv4-only 需求时使用；它们不是让你全都启用。默认版本选取免额外解析的一套，避免同一目标被多份规则重复检查。

## 兜底规则

以下规则放在所有具体规则之后，不需要下载文件：

```ini
FINAL,漏网之鱼,dns-failed
```

## 来源与许可

本目录中从 [blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script) 同步的 `.list` 文件按原样分发，并保留各文件内的上游来源/作者信息。上游仓库根目录采用 GNU GPL-2.0；本目录附有许可全文：[LICENSE-GPL-2.0.txt](LICENSE-GPL-2.0.txt)。该许可说明针对上述同步自 blackmatrix7 的规则文件；不表示本目录中其他既有文件也来自该项目。


## Raw 规则文件直链

以下链接均指向本仓库 `main/rules/` 下的文件，可直接用于 Surge 订阅。默认启用哪一份请看上文；同组备用版本不要同时加载。

### Apple
- [Apple_All_No_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All_No_Resolve.list)
- [Apple_All.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All.list)
- [Apple.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple.list)
- [Apple_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_Resolve.list)
- [Apple_Domain.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_Domain.list)

### China
- [China_All_No_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_All_No_Resolve.list)
- [China_All.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_All.list)
- [China.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China.list)
- [China_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_Resolve.list)
- [China_Domain.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_Domain.list)

### ChinaASN
- [ChinaASN.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaASN.list)
- [ChinaASN_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaASN_Resolve.list)

### ChinaIPs（ChinaCIDR 的近似替代）
- [ChinaIPs.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaIPs.list)
- [ChinaIPs_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaIPs_Resolve.list)
- [ChinaIPs_No_IPv6.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaIPs_No_IPv6.list)
- [ChinaIPs_No_IPv6_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaIPs_No_IPv6_Resolve.list)

### Game
- [Game.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Game.list)
- [Game_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Game_Resolve.list)

### GitHub
- [GitHub.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GitHub.list)

### GlobalMedia
- [GlobalMedia_All_No_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_All_No_Resolve.list)
- [GlobalMedia_All.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_All.list)
- [GlobalMedia.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia.list)
- [GlobalMedia_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_Resolve.list)
- [GlobalMedia_Domain.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_Domain.list)

### LAN
- [Lan.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Lan.list)
- [Lan_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Lan_Resolve.list)

### Microsoft
- [Microsoft.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Microsoft.list)

### Proxy
- [Proxy_All_No_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_All_No_Resolve.list)
- [Proxy_All.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_All.list)
- [Proxy.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy.list)
- [Proxy_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_Resolve.list)
- [Proxy_Domain.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_Domain.list)

### Telegram
- [Telegram.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Telegram.list)
- [Telegram_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Telegram_Resolve.list)

### TikTok
- [TikTok.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/TikTok.list)
