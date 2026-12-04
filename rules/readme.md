# Surge 规则

> 将 `你的策略组` 替换为本机配置中的目标策略组。

### Apple 推送修复
```ini
# 放在 Apple 全量规则之前
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_APNs.list,你的策略组
```

### Telegram（汇总版）
```ini
# 合并 blackmatrix7 与 Rabbit-Spec；包含域名、IP/ASN 与进程规则，按 RULE-SET 调用
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Telegram.list,你的策略组
```

### TikTok
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/TikTok.list,你的策略组
```

### AIGC
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/AIGC.list,你的策略组
```

### Game
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Game.list,你的策略组
```

### Apple 全量服务
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All_No_Resolve.list,你的策略组,extended-matching
```

### GlobalMedia
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_All_No_Resolve.list,你的策略组
```

### GitHub
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GitHub.list,你的策略组
```

### Microsoft
```ini
# Rabbit-Spec 示例使用 RULE-SET
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Microsoft.list,你的策略组
```

### Proxy
```ini
# 含域名与 IP 规则，使用 RULE-SET
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy.list,你的策略组
```

### 中国大陆域名与 IP
```ini
# 含 DOMAIN-KEYWORD，使用 RULE-SET
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China.list,你的策略组
```

### ChinaASN
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaASN.list,你的策略组
```

### ChinaCIDR
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaCIDR.list,你的策略组
```

### LAN
```ini
# LAN.list 含域名、IPv4 与 IPv6，使用 RULE-SET
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/LAN.list,你的策略组
```

致谢：感谢 blackmatrix7、Rabbit-Spec 与 MagicRule 原作者。
