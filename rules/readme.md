# Surge 规则使用说明

本文面向 Surge 用户，整理本仓库可用的规则文件、上游 README 的组合建议，以及规则顺序和重复命中的注意事项。

## 使用约定

- `RULE-SET` 用于包含 `DOMAIN`、`DOMAIN-SUFFIX`、`IP-CIDR`、`PROCESS-NAME`、`USER-AGENT`、`URL-REGEX` 等类型的混合规则文件。
- `DOMAIN-SET` 只用于纯域名集合文件；不能因为文件名含有 `Domain` 就把混合规则改成 `DOMAIN-SET`。
- 下文中的目标仓库 raw URL 按本仓库约定写成 `https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/<文件名>`。文件名是目标仓库中的本地文件名；每项同时保留上游来源链接，便于核对和维护。
- 同一组带 `_Resolve` 与不带 `_Resolve` 的文件通常是二选一：差异主要在 IP 规则是否带 `no-resolve`。不要同时加载两个变体。
- 上游 README 未给出跨规则的具体优先级时，本文不臆造排序。Surge 按规则从上到下匹配；出现重叠时，排在前面的规则可能先命中，因此应避免重复的大集合，或把需要明确指定策略的更具体规则放在更宽泛的规则之前。

## 1. 苹果推送修复 / Apple APNs

**状态：未找到独立 APNs 规则。** 上游没有 `APNs`、`ApplePushNotification` 或类似的专门 Surge 文件。Apple 全量文件中虽包含 `PROCESS-NAME,apsd` 等内容，但这不等于独立 APNs 规则；Issue #751（新增 Apple Push 分类）已关闭为 `not planned`，维护者建议只有一条规则时在配置中手动修改。因此不能把评论中出现的 IP 或 `push.apple.com` 段落当作仓库正式推荐文件。

用户当前自带的 APNs 文件如下，**不是 blackmatrix7 文件**：

```text
https://rule2-ze9.pages.dev/data/_shared/artifacts/Apple_APNs_rules_d2564762cb4af336.list
```

该文件头部统计含 `DOMAIN-SUFFIX`、`DOMAIN-KEYWORD`、`IP-CIDR` 和 `IP-CIDR6`，是混合规则文件，不是纯域名集合，应使用 `RULE-SET`。策略为“国际代理”，并按你的要求放在 Apple 全量规则之前：

```ini
RULE-SET,https://rule2-ze9.pages.dev/data/_shared/artifacts/Apple_APNs_rules_d2564762cb4af336.list,国际代理
```

它不是 blackmatrix7 提供的文件，因此不下载到本仓库；本说明保留你的原始链接。

Apple 邻近替代只能按 Apple README 的版本方案选择，不能称为 APNs 专用规则：Surge 5.21.0(2952) 以上在 `Apple_All.list` 与 `Apple_All_No_Resolve.list` 中二选一并单独使用；较旧版本在 `Apple.list + Apple_Domain.list` 与 `Apple_Resolve.list + Apple_Domain.list` 中二选一。不要把 Apple 全量与旧版组合重复叠加。

**来源：** [Apple 目录](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Surge/Apple)、[Apple README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Apple/README.md)、[Issue #751](https://github.com/blackmatrix7/ios_rule_script/issues/751)。

## 2. Telegram

上游建议 `Telegram.list` 与 `Telegram_Resolve.list` **二选一、各自单独使用**，不要同时引用。两者都是混合规则，使用 `RULE-SET`，不是 `DOMAIN-SET`。

- `RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Telegram.list,Telegram`（对应上游：[Telegram.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Telegram/Telegram.list)）
- `RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Telegram_Resolve.list,Telegram`（对应上游：[Telegram_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Telegram/Telegram_Resolve.list)）

README 说明当前主规则已包含 TelegramNL、TelegramSG、TelegramUS，除非有特殊需求，不要再重复引用这些子规则。与其他 Telegram 来源规则混用可能产生大量重复。上游没有给出与其他规则的具体排序建议。

**上游说明：** [Telegram README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Telegram/README.md)。

## 3. TikTok

`TikTok.list` 是包含域名、进程和 UA 等类型的混合文件，应使用 `RULE-SET`，不是 `DOMAIN-SET`；上游明确建议单独使用。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/TikTok.list,日本节点
```

不要无必要地同时加载上游数据来源中的其他 TikTok 列表，以免重复。上游未提供与 Apple 或其他规则的具体排序建议。

**来源：** [TikTok README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/TikTok/README.md)、[TikTok.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/TikTok/TikTok.list)。

## 4. AIGC / AI 综合服务

**状态：未找到同名专门规则。** 上游没有 `AIGC`、`AI` 综合服务或 `aigc` 的专门 Surge 目录/README，因此没有可确认的推荐下载文件，也不能把 Anthropic、BardAI、Claude、Civitai、Gemini 或 OpenAI 臆称为 AIGC 替代项。

因此本项不提供目标仓库 raw 路径，不指定 `DOMAIN-SET` 或 `RULE-SET`。如用户确需某个具体 AI 服务，应按该服务自身上游 README 使用其规则；研究结果确认 Gemini README 已包含 BardAI，除非特殊需求不要重复引用 BardAI。OpenAI 等邻近文件含混合规则，也不能改作 `DOMAIN-SET`。

**来源与核查：** [Surge 规则目录](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Surge)、[仓库递归文件树](https://api.github.com/repos/blackmatrix7/ios_rule_script/git/trees/master?recursive=1)、[Gemini README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Gemini/README.md)、[OpenAI README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/OpenAI/README.md)。

## 5. 游戏服务

`Game.list` 与 `Game_Resolve.list` 是二选一的混合规则，均使用 `RULE-SET`，各自单独使用；不要同时加载，也不要使用 `DOMAIN-SET`。

- `RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Game.list,Game`
- `RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Game_Resolve.list,Game`

上游说明 Game 已包含 Battle、Blizzard、Classic、DiabloIII、EA、Epic、Garena、Gog、Hearthstone、Nintendo、Overwatch、PlayStation、Riot、Steam、Supercell、UBI、Xbox 等子规则，除非特殊需求不建议重复引用。上游未给出额外的跨规则排序建议。

**来源：** [Game README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Game/README.md)、[Game.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Game/Game.list)、[Game_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Game/Game_Resolve.list)。

## 6. Apple / 苹果全量服务

按 Surge 版本选择一套，不要跨方案叠加：

- Surge 5.21.0(2952) 以上：`Apple_All.list` 或 `Apple_All_No_Resolve.list` 二选一，单独使用；两者均为混合规则，使用 `RULE-SET`。
- Surge 5.21.0(2952) 以下：`Apple.list + Apple_Domain.list`，或 `Apple_Resolve.list + Apple_Domain.list`，二选一。前者/后者的 `Apple.list`、`Apple_Resolve.list` 使用 `RULE-SET`；`Apple_Domain.list` 是纯域名文件，使用 `DOMAIN-SET`。

目标仓库路径：

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All.list,苹果服务,extended-matching
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All_No_Resolve.list,苹果服务,extended-matching
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple.list,苹果服务,extended-matching
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_Resolve.list,苹果服务,extended-matching
DOMAIN-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_Domain.list,苹果服务
```

上面五行不是让你全部启用，而是对应的候选项。Apple 全量已包含 AppStore、AppleFirmware、AppleHardware、AppleMail、AppleMedia、AppleMusic、AppleNews、AppleProxy、AppleTV、FindMy、FitnessPlus、Siri、TestFlight、iCloud、iCloudPrivateRelay 等子规则，除非特殊需求不建议重复引用。上游没有给出一般规则行的具体排序；但按用户要求，用户自带 APNs 规则必须置于 Apple 全量规则之前。

**来源：** [Apple README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Apple/README.md)、[Apple 目录](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Surge/Apple)、[Apple_All.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Apple/Apple_All.list)、[Apple_All_No_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Apple/Apple_All_No_Resolve.list)、[Apple.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Apple/Apple.list)、[Apple_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Apple/Apple_Resolve.list)、[Apple_Domain.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Apple/Apple_Domain.list)。

## 7. GlobalMedia / 国际流媒体

按 Surge 版本选择一套：

- 5.21.0(2952) 以上：`GlobalMedia_All.list` 或 `GlobalMedia_All_No_Resolve.list` 二选一，单独使用，均为混合规则 `RULE-SET`。
- 低于该版本：`GlobalMedia.list + GlobalMedia_Domain.list`，或 `GlobalMedia_Resolve.list + GlobalMedia_Domain.list`。前两个混合文件使用 `RULE-SET`，`GlobalMedia_Domain.list` 纯域名文件使用 `DOMAIN-SET`。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_All.list,国际媒体
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_All_No_Resolve.list,国际媒体
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia.list,国际媒体
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_Resolve.list,国际媒体
DOMAIN-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_Domain.list,国际媒体
```

上述是候选配置，不应全部启用。当前 GlobalMedia 已包含 YouTube、YouTubeMusic，除非特殊需求不要重复引用。`GlobalMedia_MITM.sgmodule` 只是 README 提到的 URL-REGEX/HTTPS 场景参考，不是常规规则下载推荐；若启用相关 URL-REGEX，需自行处理 MITM。上游未给出与其他规则的排序建议。

**来源：** [GlobalMedia README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/GlobalMedia/README.md)、[目录](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Surge/GlobalMedia)、[GlobalMedia.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/GlobalMedia/GlobalMedia.list)、[GlobalMedia_Domain.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/GlobalMedia/GlobalMedia_Domain.list)、[GlobalMedia_All.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/GlobalMedia/GlobalMedia_All.list)。

## 8. GitHub

`GitHub.list` 含 `DOMAIN-SUFFIX` 与 `DOMAIN-KEYWORD`，按 README 使用 `RULE-SET`，不是 `DOMAIN-SET`；上游建议单独使用。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GitHub.list,国际代理
```

与 ACL4SSR、LM-Firefly 等来源的其他 GitHub 规则混用可能产生大量重复。上游未给出具体排序或覆盖处理建议。

**来源：** [GitHub README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/GitHub/README.md)、[GitHub.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/GitHub/GitHub.list)、[仓库主页](https://github.com/blackmatrix7/ios_rule_script)。

## 9. Microsoft

`Microsoft.list` 是包含域名、进程和 UA 等多种类型的混合规则，使用 `RULE-SET`，上游建议单独使用。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Microsoft.list,国际代理
```

README 说明它已包含 MicrosoftEdge、OneDrive、Teams，除非特殊需求不要重复引用；同时已排除 GitHub。与其数据来源规则混用可能重复。上游未给出具体排序建议。

**来源：** [Microsoft README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Microsoft/README.md)、[Microsoft.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Microsoft/Microsoft.list)。

## 10. Proxy / 国际代理综合

按版本选择一套：

- 5.21.0(2952) 以上：`Proxy_All.list` 或 `Proxy_All_No_Resolve.list` 二选一，单独使用；它们是混合规则，按实际内容使用 `RULE-SET`，不能使用 `DOMAIN-SET`。README 未单独把 All 文件标为 DOMAIN-SET 或 RULE-SET，但文件内容含多种规则。
- 低于该版本：`Proxy.list + Proxy_Domain.list`，或 `Proxy_Resolve.list + Proxy_Domain.list`。两个 Proxy 混合文件使用 `RULE-SET`，`Proxy_Domain.list` 使用 `DOMAIN-SET`。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_All.list,国际代理
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_All_No_Resolve.list,国际代理
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy.list,国际代理
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_Resolve.list,国际代理
DOMAIN-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_Domain.list,国际代理
```

候选行不可全部启用。不要同时使用两个 All 文件，也不要把 `Proxy.list` 与 `Proxy_Resolve.list` 叠加。Proxy README 说明当前规则未包含其他子规则，且已排除 Advertising、Claude、OpenAI；与其数据来源混用可能重复。上游未给出跨规则排序建议。

**来源：** [Proxy README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Proxy/README.md)、[Proxy 目录](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Surge/Proxy)、[Proxy.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Proxy/Proxy.list)、[Proxy_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Proxy/Proxy_Resolve.list)、[Proxy_Domain.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Proxy/Proxy_Domain.list)、[Proxy_All.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Proxy/Proxy_All.list)。

## 11. China / 大陆域名直连

按版本选择一套：

- 5.21.0(2952) 以上：`China_All.list` 或 `China_All_No_Resolve.list` 二选一，单独使用，均为混合 `RULE-SET`。
- 低于该版本：`China.list + China_Domain.list`，或 `China_Resolve.list + China_Domain.list`。`China.list`/`China_Resolve.list` 使用 `RULE-SET`；`China_Domain.list` 使用 `DOMAIN-SET`。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_All.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_All_No_Resolve.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_Resolve.list,DIRECT
DOMAIN-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_Domain.list,DIRECT
```

候选项不是全部启用。China README 未给出跨规则优先级。不要把 China 与 ChinaMax 或其他国内大集合无必要叠加；ChinaMax README 建议引用后不要再引用其他国内规则，重复命中风险很高。

**来源：** [China README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/China/README.md)、[China.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/China/China.list)、[China_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/China/China_Resolve.list)、[China_Domain.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/China/China_Domain.list)、[China_All.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/China/China_All.list)、[ChinaMax README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaMax/README.md)。

## 12. ChinaASN / 大陆 ASN

`ChinaASN.list` 与 `ChinaASN_Resolve.list` 二选一、单独使用，都是 IP-ASN 混合规则，应使用 `RULE-SET`，不是 `DOMAIN-SET`。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaASN.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaASN_Resolve.list,DIRECT
```

两者差异为 IP 规则是否带 `no-resolve`。上游没有给出与其他规则的排序建议。若使用 ChinaMax，不要再加载 ChinaASN：ChinaMax README 将 ChinaASN 列为已包含子规则；与 China 或其他 ChinaASN 来源混用也可能重复。

**来源：** [ChinaASN README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaASN/README.md)、[ChinaASN.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaASN/ChinaASN.list)、[ChinaASN_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaASN/ChinaASN_Resolve.list)、[ChinaMax README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaMax/README.md)。

## 13. ChinaCIDR / 大陆 IP 段

**状态：未找到同名 ChinaCIDR 专用规则。** 最接近的上游项目是 ChinaIPs，但不能把它称为 ChinaCIDR。ChinaIPs 的四个文件都是 IP-CIDR/IP-CIDR6 规则，均使用 `RULE-SET`，不能使用 `DOMAIN-SET`；四者按网络环境择一、单独使用：

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaIPs.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaIPs_Resolve.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaIPs_No_IPv6.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaIPs_No_IPv6_Resolve.list,DIRECT
```

前两者分别是常规与可解析版本；后两者供纯 IPv4 网络使用。ChinaIPs 已包含 ChinaASN，除非特殊需求不要重复引用 ChinaASN。ChinaMax 还包含 ChinaIPs 等大量国内规则，使用 ChinaMax 时不要再叠加这些国内规则。上游没有给出额外的跨规则排序建议。

**来源与未找到说明：** [仓库递归文件树](https://api.github.com/repos/blackmatrix7/ios_rule_script/git/trees/master?recursive=1)、[Surge 目录](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Surge)、[ChinaIPs README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaIPs/README.md)、[ChinaIPs.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaIPs/ChinaIPs.list)、[ChinaIPs_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaIPs/ChinaIPs_Resolve.list)、[ChinaIPs_No_IPv6.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaIPs/ChinaIPs_No_IPv6.list)、[ChinaIPs_No_IPv6_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaIPs/ChinaIPs_No_IPv6_Resolve.list)、[ChinaMax README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/ChinaMax/README.md)。

## 14. LAN / 局域网

`Lan.list` 与 `Lan_Resolve.list` 二选一、各自单独使用，均含域名和私网/保留地址 CIDR，使用 `RULE-SET`，不是 `DOMAIN-SET`。

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Lan.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Lan_Resolve.list,DIRECT
```

上游说明当前 LAN 规则未包含其他子规则；与其他 LAN、私网或局域网来源混用可能产生大量重复。README 未给出具体规则行排序，因此本文不臆造排序。

**来源：** [LAN 目录](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Surge/Lan)、[LAN README](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Lan/README.md)、[Lan.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Lan/Lan.list)、[Lan_Resolve.list](https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/Lan/Lan_Resolve.list)。

## 维护与订阅建议

上述目标仓库 URL 以文件名为约定，实际发布时应确保对应文件存在且内容与上游格式一致。维护时以各项上游 README 为准，定期检查文件是否改名、规则类型是否变化，以及 `_Resolve`/`No_Resolve` 的含义是否仍然一致；不要在没有上游依据时增加跨项目组合或排序。对“单独使用”的项目，只保留一个对应文件；对版本化的 All/旧版方案，只保留一套。若上游新增子规则而主规则已经包含它，也不要重复订阅。

## 规则顺序、重叠与兜底

上游研究没有为这些规则提供统一的跨项目优先级表，因此不能声称某个项目在所有情况下必须排在另一个项目前面。实际配置中应优先放置用户明确需要固定策略的更具体规则，再放宽泛的全量集合；特别是用户自带 APNs 文件必须先于 Apple 全量规则。不要同时加载同一项目的 All、旧版、Resolve、Domain 或多个来源副本。China、ChinaASN、ChinaIPs、ChinaMax，Apple 及其子规则，GlobalMedia 与 YouTube 类子规则，Telegram 与其地区子规则等，都存在研究结果明确指出的重叠风险。

`FINAL`、`漏网之鱼`、`dns-failed` 是用户的兜底策略，不需要下载任何规则文件。应在所有需要匹配的具体规则之后，使用 Surge 的 `FINAL` 规则承接未命中的请求，例如：

```ini
FINAL,漏网之鱼,dns-failed
```

不要为这条兜底策略创建或订阅 raw 文件；它应位于规则列表末尾。

## 来源与许可

本目录中从 [blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script) 同步的 `.list` 文件按原样分发，并保留各文件内的上游来源/作者信息。上游仓库根目录采用 GNU GPL-2.0；本目录附有许可全文：[LICENSE-GPL-2.0.txt](LICENSE-GPL-2.0.txt)。该许可说明针对上述同步自 blackmatrix7 的规则文件；不表示本目录中其他既有文件也来自该项目。
