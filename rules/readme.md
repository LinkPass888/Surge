# Surge 规则

## 推荐配置

以下配置使用各规则的默认高效版本。APNs 必须放在 Apple 全量规则之前；`FINAL` 放在最后。

```ini
# Apple APNs
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_APNs.list,国际代理

# 专项服务
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Telegram.list,国际代理
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/TikTok.list,日本节点
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/AIGC.list,人工智能
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Game.list,游戏服务

# Apple 与国际服务
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All_No_Resolve.list,苹果服务,extended-matching
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_All_No_Resolve.list,国际媒体
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GitHub.list,国际代理
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Microsoft.list,国际代理
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_All_No_Resolve.list,国际代理

# 大陆与局域网
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_All_No_Resolve.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaASN.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaCIDR.list,DIRECT
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Lan.list,DIRECT

# 兜底
FINAL,漏网之鱼,dns-failed
```

## 规则类型与备用版本

以上 `.list` 默认规则均使用 `RULE-SET`。纯域名文件 `Apple_Domain.list`、`GlobalMedia_Domain.list`、`Proxy_Domain.list`、`China_Domain.list` 使用 `DOMAIN-SET`。

Surge 5.21.0(2952) 以下版本使用以下配对替代整合版：

```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple.list,苹果服务,extended-matching
DOMAIN-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_Domain.list,苹果服务

RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia.list,国际媒体
DOMAIN-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_Domain.list,国际媒体

RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy.list,国际代理
DOMAIN-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy_Domain.list,国际代理

RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China.list,DIRECT
DOMAIN-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_Domain.list,DIRECT
```

配对文件与对应的 `*_All_No_Resolve.list` 只能择一套启用。默认 `.list` / `*_All_No_Resolve.list` 不触发额外域名解析；`*_Resolve.list` 仅在需要通过域名解析结果匹配 IP 规则时使用，并替换对应默认文件，不要同时加载。

`ChinaCIDR.list` 为 IP 段规则，使用 `RULE-SET`。`ChinaIPs.list` 是可选的另一份大陆 IP 段规则；若选用它替代 `ChinaCIDR.list`，不要再同时加载 `ChinaASN.list`。仅 IPv4 网络可用 `ChinaIPs_No_IPv6.list` 替代 `ChinaIPs.list`。

## Raw 规则文件

### Apple
- [Apple_APNs.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_APNs.list)
- [Apple_All_No_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All_No_Resolve.list)
- [Apple_All.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All.list)
- [Apple.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple.list)
- [Apple_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_Resolve.list)
- [Apple_Domain.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_Domain.list)

### AIGC
- [AIGC.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/AIGC.list)

### China
- [China_All_No_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_All_No_Resolve.list)
- [China_All.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_All.list)
- [China.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China.list)
- [China_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_Resolve.list)
- [China_Domain.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China_Domain.list)

### ChinaASN
- [ChinaASN.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaASN.list)
- [ChinaASN_Resolve.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaASN_Resolve.list)

### ChinaCIDR 与 ChinaIPs
- [ChinaCIDR.list](https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaCIDR.list)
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

### 许可

感谢 blackmatrix7、Rabbit-Spec 与 MagicRule 原作者维护规则；blackmatrix7 同步规则遵循 GPL-2.0，许可全文见 [LICENSE-GPL-2.0.txt](LICENSE-GPL-2.0.txt)。
