# Surge 规则

### Apple 推送修复
```ini
# 放在 Apple 全量规则之前
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_APNs.list,国际代理
```

### Telegram（汇总版）
```ini
# 合并 blackmatrix7 与 Rabbit-Spec；包含域名、IP/ASN 与进程规则，按 RULE-SET 调用
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Telegram.list,国际代理
```

### TikTok
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/TikTok.list,日本节点
```

### AIGC
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/AIGC.list,人工智能
```

### Game
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Game.list,游戏服务
```

### Apple 全量服务
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Apple_All_No_Resolve.list,苹果服务,extended-matching
```

### GlobalMedia
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GlobalMedia_All_No_Resolve.list,国际媒体
```

### GitHub
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/GitHub.list,国际代理
```

### Microsoft
```ini
# Rabbit-Spec 示例使用 RULE-SET 指向微软策略组；本库沿用原有“国际代理”目标
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Microsoft.list,国际代理
```

### Proxy
```ini
# 含域名与 IP 规则，使用 RULE-SET
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/Proxy.list,国际代理
```

### 中国大陆域名与 IP
```ini
# 含 DOMAIN-KEYWORD，使用 RULE-SET
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/China.list,DIRECT
```

### ChinaASN
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaASN.list,DIRECT
```

### ChinaCIDR
```ini
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/ChinaCIDR.list,DIRECT
```

### LAN
```ini
# LAN.list 含域名、IPv4 与 IPv6，使用 RULE-SET
RULE-SET,https://raw.githubusercontent.com/LinkPass888/Surge/main/rules/LAN.list,DIRECT
```

致谢：感谢 blackmatrix7、Rabbit-Spec 与 MagicRule 原作者。
