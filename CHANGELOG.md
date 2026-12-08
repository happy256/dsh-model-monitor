# Changelog

## 0.1.0

Initial release.

- Live current-model panel with approximate input/output token speeds (1 s polling, stream-side estimate during calls, exact usage accounting at call end).
- Day / week / month / year token usage and cost; per-model editable price tables (per 1M tokens, CNY/USD).
- Model rankings by weighted speed and by call volume / tokens / cost; sortable tables with inline bars.
- GPU temperature / utilization / power via nvidia-smi (5 s, 1-hour history); CPU temperature attempt chain (ACPI / LibreHardwareMonitor / OpenHardwareMonitor / Win32 probe) with honest N/A.
- Click-to-expand detail tables on all cards; sortable SVG trend chart; bilingual zh/en UI; loopback-only unauthenticated API (documented limitation).
