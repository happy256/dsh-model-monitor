# dsh-model-monitor

A DeepSeek Harness (DSH) plugin: a clean monitoring dashboard for models, token speeds, usage and cost — plus CPU/GPU temperature.

中文说明见下方「功能」。市场：DSH → Plugins → Plugin Market 搜索 `dsh-model-monitor`。

## Features

- **Live model & speed** — the model answering right now, with approximate input/output token speeds (tok/s) updating every second during the call (stream-side estimate, marked `≈`; exact values on completion).
- **Usage & cost** — tokens and cost per day / week / month / year, split by input / output / cache read / cache write, with per-model price tables you edit in the panel (price per 1M tokens; unpriced models show as unpriced). Peak/off-peak pricing is first-class: when enabled, calls are bucketed by finish time — peak = Beijing Mon–Fri 09:00–12:00 & 14:00–18:00, Chinese statutory holidays (2026–2027 built in) count as off-peak — and cost = peak part × peak rates + the rest × off-peak rates. Fresh installs seed DeepSeek flash official rates (off-peak 1/0.02/0/4, peak 2/0.04/0/8 CNY per 1M) for every model row; edit freely. Data recorded before this feature cannot be split, so it is billed at peak rates (documented conservative bound).
- **Rankings** — models ranked by weighted speed (input prefill-style, output decode-window) and by call volume / tokens / cost. Sortable columns.
- **Hardware** — GPU temperature/utilization/power via `nvidia-smi` (every 5 s, with a 1-hour chart history); CPU temperature via an attempt chain (ACPI thermal zone, LibreHardwareMonitor/OpenHardwareMonitor WMI, Win32 probe) — shows N/A honestly when the machine exposes no readable sensor. GPU monitoring covers NVIDIA (`nvidia-smi`) and AMD Radeon / Intel Arc (bundled LibreHardwareMonitor library, Windows, no install needed).
- **Details** — every card expands into a detail table (active calls, last calls, per-model breakdown, temperature samples).

## Install (DSH Desktop)

Settings → Plugins → search `dsh-model-monitor` → install. Or from the market page, one click. Local folder install: `plugin_manager → install bundle → <this folder>`.

## Data & privacy

All data stays on this machine. Ledger: `~/.dsh/model-monitor/store.json` (0600, atomic writes). The HTTP API the panel polls is bound to loopback only. Statistics accumulate from install time; past sessions are not backfilled.

GPU fallback implementation: the plugin bundles an unmodified `LibreHardwareMonitorLib.dll` (MPL-2.0, source: <https://github.com/LibreHardwareMonitor/LibreHardwareMonitor>), copied to `~/.dsh/model-monitor/` at startup and loaded by PowerShell. It reads GPU sensors in user space only — no driver is installed, no kernel access, no network traffic.

## Notes on measurement

Speeds are stream-side approximations: input speed ≈ inputTokens / time-to-first-token; output speed ≈ outputTokens / (last-token − first-token); during a call the live number estimates tokens from streamed characters (CJK ≈ 1 tok/char, others ≈ 0.25). Exact token accounting always comes from the provider `usage` payload at call end.

---

## 功能

- **实时模型与速度**：当前正在应答的模型，调用中以每秒刷新显示输入/输出 tok/s（流侧估算，标注 `≈`；调用结束即精确值）。
- **消耗与费用**：日/周/月/年 token 消耗与费用，按输入/输出/缓存读写分列；面板内置每模型价目表（每 1M tokens 单价），未配价如实显示。支持峰谷两档计价：按调用完成时刻分桶，高峰=北京时间周一至周五 09:00–12:00、14:00–18:00（法定节假日计空闲，2026–2027 节假日表已内置），费用=峰段×峰价+其余×谷价。首次安装自动预置 DeepSeek flash 官方价（空闲 1/0.02/0/4、高峰 2/0.04/0/8 元/1M），可自行修改。本功能之前的历史数据无法拆分峰谷，按峰价保守计费（已注明）。
- **排名**：按加权速度（输入 prefill 口径 / 输出解码窗口）与调用量/tokens/费用排名，表头可排序。
- **硬件温度**：GPU 温度/利用率/功耗（`nvidia-smi`，5 秒轮询 + 1 小时历史曲线）；CPU 温度四级尝试链（ACPI / LHM / OHM / WMI probe），本机无可读传感器时如实显示 N/A。GPU 监控支持 NVIDIA（`nvidia-smi`）与 AMD Radeon / Intel Arc（内置 LibreHardwareMonitor 库，Windows，免安装）。
- **卡片详情**：每张卡片可点开明细表（进行中调用、最近调用、按模型分解、温度采样）。

数据全部留在本机：`~/.dsh/model-monitor/store.json`；接口仅监听回环；统计自安装起累计，不回填历史。

GPU 回退实现：插件捆绑未修改的 `LibreHardwareMonitorLib.dll`（MPL-2.0，来源 <https://github.com/LibreHardwareMonitor/LibreHardwareMonitor>），启动时复制到 `~/.dsh/model-monitor/` 并由 PowerShell 加载；仅用户态读取 GPU 传感器，不安装驱动、不联网。

## License

MIT
