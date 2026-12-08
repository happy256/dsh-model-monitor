# dsh-model-monitor

A DeepSeek Harness (DSH) plugin: a clean monitoring dashboard for models, token speeds, usage and cost — plus CPU/GPU temperature.

中文说明见下方「功能」。市场：DSH → Plugins → Plugin Market 搜索 `dsh-model-monitor`。

## Features

- **Live model & speed** — the model answering right now, with approximate input/output token speeds (tok/s) updating every second during the call (stream-side estimate, marked `≈`; exact values on completion).
- **Usage & cost** — tokens and cost per day / week / month / year, split by input / output / cache read / cache write, with per-model price tables you edit in the panel (price per 1M tokens; unpriced models show as unpriced).
- **Rankings** — models ranked by weighted speed (input prefill-style, output decode-window) and by call volume / tokens / cost. Sortable columns.
- **Hardware** — GPU temperature/utilization/power via `nvidia-smi` (every 5 s, with a 1-hour chart history); CPU temperature via an attempt chain (ACPI thermal zone, LibreHardwareMonitor/OpenHardwareMonitor WMI, Win32 probe) — shows N/A honestly when the machine exposes no readable sensor.
- **Details** — every card expands into a detail table (active calls, last calls, per-model breakdown, temperature samples).

## Install (DSH Desktop)

Settings → Plugins → search `dsh-model-monitor` → install. Or from the market page, one click. Local folder install: `plugin_manager → install bundle → <this folder>`.

## Data & privacy

All data stays on this machine. Ledger: `~/.dsh/model-monitor/store.json` (0600, atomic writes). The HTTP API the panel polls is bound to loopback only and unauthenticated — same posture as similar local monitoring plugins. Statistics accumulate from install time; past sessions are not backfilled.

## Notes on measurement

Speeds are stream-side approximations: input speed ≈ inputTokens / time-to-first-token; output speed ≈ outputTokens / (last-token − first-token); during a call the live number estimates tokens from streamed characters (CJK ≈ 1 tok/char, others ≈ 0.25). Exact token accounting always comes from the provider `usage` payload at call end.

---

## 功能

- **实时模型与速度**：当前正在应答的模型，调用中以每秒刷新显示输入/输出 tok/s（流侧估算，标注 `≈`；调用结束即精确值）。
- **消耗与费用**：日/周/月/年 token 消耗与费用，按输入/输出/缓存读写分列；面板内置每模型价目表（每 1M tokens 单价），未配价如实显示。
- **排名**：按加权速度（输入 prefill 口径 / 输出解码窗口）与调用量/tokens/费用排名，表头可排序。
- **硬件温度**：GPU 温度/利用率/功耗（`nvidia-smi`，5 秒轮询 + 1 小时历史曲线）；CPU 温度四级尝试链（ACPI / LHM / OHM / WMI probe），本机无可读传感器时如实显示 N/A。
- **卡片详情**：每张卡片可点开明细表（进行中调用、最近调用、按模型分解、温度采样）。

数据全部留在本机：`~/.dsh/model-monitor/store.json`；接口仅监听回环；统计自安装起累计，不回填历史。

## License

MIT
