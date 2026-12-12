# Changelog

## 0.2.7

Changed: hardware cards refresh much more frequently — GPU sampling 5s → 2s, CPU sampling 15s → 5s, and the panel now re-fetches hardware data every 2s (was 5s). GPU probes stay cheap via nvidia-smi; the LibreHardwareMonitor fallback and the Get-Counter CPU probe self-throttle via in-flight guards so faster polling never overlaps or piles up.

## 0.2.6

Changed: CPU card now leads with CPU utilization (performance counter, works without admin); temperature is a small note when available.

Fixed: hardware history now recorded even when GPU probing fails.

## 0.2.5

Fixed: cost card now says "no calls in range" (grey) when prices are configured but the selected period has no traffic — previously it misleadingly showed "Unpriced". Ranking notes now state they follow the selected period.
Added: when a GPU is detected but its driver exposes no temperature sensor (common on AMD integrated GPUs), the panel shows an explanatory card instead of silently hiding hardware monitoring.

## 0.2.4

Fixed: when GPU detection fails, `errors.gpu` now reports the reason from each probe stage (nvidia-smi candidates and the bundled LibreHardwareMonitor fallback) instead of only the last nvidia-smi error.

## 0.2.3

Added: GPU temperature/utilization for AMD Radeon and Intel Arc out of the box — the plugin now bundles LibreHardwareMonitorLib (MPL-2.0, unmodified, loaded via PowerShell) as fallback when nvidia-smi is unavailable; NVIDIA path unchanged and still preferred.

## 0.2.2

Fixed: GPU probe now falls back to explicit Windows nvidia-smi locations when the host process PATH lacks it; the successful candidate is cached and tried first on later polls.

## 0.2.1

Fixed: default price seeding now also triggers lazily when the panel first reads the ledger (fresh installs with no history at startup previously stayed unpriced until the next host restart).

## 0.2.0

Fixed: hardware cards now collect the first GPU/CPU sample at startup instead of waiting one poll interval after a host restart.

Added: trend chart cost metric (tokens | cost toggle, peak/off-peak aware daily buckets); ranking tables with fixed aligned columns and fixed-length bar tracks; price editor relaid out as a labeled column grid.

(Note: a route-admission guard for the HTTP API was trialled and rolled back pending host API stabilization; the routes remain loopback-only.)

## 0.1.0

Initial release.

- Live current-model panel with approximate input/output token speeds (1 s polling, stream-side estimate during calls, exact usage accounting at call end).
- Day / week / month / year token usage and cost; per-model editable price tables (per 1M tokens, CNY/USD), including peak/off-peak two-rate billing (Beijing Mon–Fri 09–12 & 14–18, CN statutory holidays 2026–2027 built in, finish-time basis; legacy unsplit data billed at peak as a conservative bound; fresh installs seed DeepSeek flash official rates).
- Model rankings by weighted speed and by call volume / tokens / cost; sortable tables with inline bars.
- GPU temperature / utilization / power via nvidia-smi (5 s, 1-hour history); CPU temperature attempt chain (ACPI / LibreHardwareMonitor / OpenHardwareMonitor / Win32 probe) with honest N/A.
- Click-to-expand detail tables on all cards; sortable SVG trend chart; bilingual zh/en UI; loopback-only unauthenticated API (documented limitation).
