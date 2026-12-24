# 旅行规划管家 M2 (前端 + 后端 API)

M1 单文件前端原型 + M2 真实 AI 后端（DeepSeek + Cloudflare Tunnel + systemd 保活）。

## 启动方式

```bash
# 1. 本地起静态服务器（必须用 HTTP，不能 file://）
cd D:/work/pi/travel-plan
npx http-server -p 8080 -c-1

# 2. 浏览器打开
http://127.0.0.1:8080/
```

后端 API 已部署到 VPS（systemd 24/7 保活），前端 fetch 自动调用，无需本地启动后端。

## 文件结构

```
travel-plan/
├── index.html              # 主入口（HTML + CSS + Vue 状态机）
├── server/                 # 后端（部署到 VPS）
│   ├── server.js           # Express + DeepSeek API
│   ├── package.json
│   ├── .env.example        # 环境变量模板（不要提交真实 .env）
│   ├── setup.sh            # 一键安装 Node + cloudflared
│   ├── start.sh            # 前台启动（开发用）
│   ├── install-service.sh  # 一键装 systemd 服务
│   ├── uninstall-service.sh
│   └── systemd/            # systemd unit 文件
│       ├── travel-api.service
│       └── cloudflared-quick.service
└── README.md
```

## 架构

```
┌────────────┐ HTTPS    ┌──────────────────┐    ┌──────────────┐
│ 浏览器      │ ───────→ │ VPS (systemd)     │ ──→│ DeepSeek API │
│ index.html │           │ travel-api        │    └──────────────┘
│ (前端状态机)│ ←─────── │ cloudflared tunnel│
└────────────┘ JSON     └──────────────────┘
```

- **API_KEY** 仅在 VPS `.env`，前端只持有 tunnel URL
- **CORS** 开放（仅 MVP 阶段，后续接域名后收紧白名单）
- **限流** 每 IP 每分钟 30 次
- **降级** DeepSeek 失败时本地正则兜底

## VPS 服务命令

```bash
# SSH 进 VPS
ssh ubuntu@118.193.34.143
cd ~/travel-api

# 查看状态
sudo systemctl status travel-api cloudflared-quick

# 看实时日志
sudo journalctl -u travel-api -f            # API 日志
sudo journalctl -u cloudflared-quick -f     # Tunnel 日志

# 重启
sudo systemctl restart travel-api

# 看当前 tunnel URL（每次重启会变）
sudo journalctl -u cloudflared-quick -n 30 --no-pager | grep trycloudflare
```

## 状态机

```
IDLE (欢迎页 - 输入框)
  ↓ submit (fetch POST /api/parse)
  ↓ AI 解析（~1-3s）
CHAT_STEP_1 (时间+地点)
  ↓ next
CHAT_STEP_2 (人员)
  ↓ next
CHAT_STEP_3 (预算+偏好)
  ↓ confirm
GENERATING (Loading)
  ↓ done (2.5s)
RESULT (时间轴+地图)
  ├─ openBudget → BUDGET_DRAWER → close → RESULT
  ├─ openLuggage → LUGGAGE_DRAWER → close → RESULT
  ├─ openShare → SHARE_DRAWER → close → RESULT
  ├─ openLegModal → 改交通方式 → 联动更新
  └─ restart → IDLE
```

## 已实现功能

### M1（前端原型，原生 JS）
- [x] 一句话输入（欢迎页）
- [x] 3 步对话（时间地点 / 人员 / 预算）
- [x] 季节提醒（樱花季、梅雨、台风、寒冬）
- [x] 行程生成（基于人员适配规则）
- [x] 时间轴视图（每天含天气/景点/餐饮/住宿/交通）
- [x] 雨天自动调整行程
- [x] 老人/儿童专属酒店推荐
- [x] 预算抽屉（5 分项可视化）
- [x] 行李抽屉（季节 + 人员适配）
- [x] 交通方式逐段指定（高铁/航班）
- [x] 行程段编辑（替换景点）
- [x] 城市地图切换（腾讯地图 GL JS）
- [x] localStorage 恢复上次结果

### M2 阶段 1（后端真实化，本轮）
- [x] 后端 API（Node.js + Express，部署到腾讯轻量服务器）
- [x] DeepSeek 真实接入（替换正则 mock）
- [x] Cloudflare Tunnel 临时 HTTPS（无需备案/绑卡）
- [x] systemd 保活（开机自启 + 崩溃自愈）
- [x] CORS 跨域配置
- [x] 限流（每 IP 30 次/分钟）
- [x] AI 失败时本地正则兜底
- [x] 日期字段兜底（AI 未填时从今天起推算）
- [x] Date 比较修复（字符串 → Date 对象）
- [x] 时间轴 scale 修复（多城少天不溢出）
- [x] reconcileCityDays 末城兜底（避免负值）

## M2 待办（下一阶段）

- [ ] 命名隧道 + 正式域名（解决 URL 重启变化）
- [ ] 用户系统 + 试用次数
- [ ] 和风天气 API 接入（替换 mock）
- [ ] 扩展景点库（加京都/东京/巴厘岛等国外城市）
- [ ] 预算按城市差异（成都 vs 北京成本不同）
- [ ] 行程导出图片（html2canvas）
- [ ] Server酱/PushPlus 微信推送
- [ ] 编辑后保存兼容（localStorage 完整恢复）

## 已知问题

1. **DeepSeek 偶发乱码** — 模型偶尔输出非标准字符（如"京都"→`\u93b4\u6130\u5158`），已加 `response_format: {type:"json_object"}` 大幅缓解，仍有 ~5% 概率
2. **景点库仅国内 12 城** — 京都/东京等识别成功但标记"自定义·无景点库"
3. **天气仍是 Mock** — 按月份规则模拟，待接入和风天气 API
4. **预算估算未按城市差异** — 按 BUDGET_LEVELS.rate 固定档位
5. **Quick Tunnel URL 每次重启变** — 待命名隧道/正式域名解决

## 验证方式

1. 浏览器 F12 Console 应无报错（无 `Invalid URL`）
2. Network 标签应看到 POST 到 `*.trycloudflare.com/api/parse` 状态 200
3. 输入 "我住上海，去厦门3天" 应正确提取 origin + cities + days
4. 3 步走到结果页，时间轴 + 抽屉 + 地图交互正常
5. 关闭 SSH 后服务仍在线（systemd 保活验证）