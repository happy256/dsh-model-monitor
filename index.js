/**
 * model-monitor host half (DSH cordis module).
 *
 * Owns, host-plane only:
 *  - an 'llm/stream' waterfall tap that harvests TokenUsage plus an approximate
 *    prefill window (start -> first content chunk) and decode window
 *    (first -> last content chunk) per call;
 *  - a local-day ledger in $DSH_HOME/model-monitor/store.json (atomic 0o600);
 *  - an in-memory map of in-flight calls for the /live route;
 *  - the /api/model-monitor/* routes the browser panel polls.
 *
 * Speed figures are approximate by construction (stream-side timing, not
 * provider-side), and the UI labels them as such.
 */
import { execFile } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'model-monitor'
export const inject = ['webServer']
export const version = '0.1.0'

const STORE_VERSION = 1
const STORE_DIR_NAME = 'model-monitor'
const RECENT_MAX = 120
const SAVE_DEBOUNCE_MS = 1500
const LEDGER_MAX_SPAN_DAYS = 420
const DAY_MS = 86_400_000
const PRICE_MAX_ROWS = 200
const ID_MAX_LEN = 160
const CURRENCY_MAX_LEN = 8
// GPU probes are cheap (nvidia-smi ~0.2s); the LHM fallback self-throttles via
// the in-flight guard. CPU uses a slower Get-Counter probe (~2.8s), so 5s keeps
// a safe margin without overlapping samples.
const HW_POLL_MS = 2000
const HW_CPU_POLL_MS = 5000
const HW_TIMEOUT_MS = 4000
const HW_HISTORY_MAX = 720
const NVIDIA_SMI_ARGS = [
  '--query-gpu=index,name,temperature.gpu,utilization.gpu,power.draw,fan.speed',
  '--format=csv,noheader,nounits',
]
// PATH lookup first, then explicit Windows install locations (host PATH may lack nvidia-smi).
const NVIDIA_SMI_CANDIDATES = process.platform === 'win32'
  ? [
    'nvidia-smi',
    'C:\\Windows\\System32\\nvidia-smi.exe',
    'C:\\Program Files\\NVIDIA Corporation\\NVDisplay.Container\\nvidia-smi.exe',
  ]
  : ['nvidia-smi']
// Candidate that succeeded last time is tried first on later polls (module-level memo).
let nvidiaSmiNextFirst = NVIDIA_SMI_CANDIDATES[0]
const DANGER_KEYS = new Set(['__proto__', 'prototype', 'constructor'])
const CONTENT_CHUNK_TYPES = new Set(['text-delta', 'reasoning-delta', 'tool-call-delta'])
const DSH_HOME = process.env.DSH_HOME ?? join(homedir(), '.dsh')
const STORE_DIR = join(DSH_HOME, STORE_DIR_NAME)
const STORE_PATH = join(STORE_DIR, 'store.json')

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function num(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

function safeId(v) {
  if (typeof v !== 'string') return null
  const s = v.trim()
  if (s === '' || s.length > ID_MAX_LEN) return null
  if (DANGER_KEYS.has(s)) return null
  return s
}

function dayKey(t) {
  const d = new Date(typeof t === 'number' && Number.isFinite(t) ? t : Date.now())
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function emptyCell() {
  return {
    calls: 0,
    in: 0,
    out: 0,
    cacheRead: 0,
    cacheWrite: 0,
    reasoning: 0,
    decodeMsSum: 0,
    decodeMsN: 0,
    decodeTokSum: 0,
    ttftMsSum: 0,
    ttftMsN: 0,
    prefillTokSum: 0,
  }
}

// --- peak / off-peak determination --------------------------------------
// Beijing time is a fixed +8h offset (Asia/Shanghai has no DST), so the whole
// check is plain UTC arithmetic: the host timezone and Intl never matter.
const BEIJING_OFFSET_MS = 8 * 3600 * 1000

function bjDateParts(dateMs) {
  const d = new Date(dateMs + BEIJING_OFFSET_MS)
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth() + 1,
    d: d.getUTCDate(),
    dow: d.getUTCDay(),
    h: d.getUTCHours(),
  }
}

// Statutory holidays from the State Council 2026/2027 holiday-arrangement
// notices (gov.cn). Make-up workdays land on a weekend and therefore stay
// off-peak, exactly as the literal Mon-Fri rule reads.
const HOLIDAYS = new Set([
  '2026-01-01',
  '2026-01-02',
  '2026-01-03',
  '2026-02-15',
  '2026-02-16',
  '2026-02-17',
  '2026-02-18',
  '2026-02-19',
  '2026-02-20',
  '2026-02-21',
  '2026-02-22',
  '2026-02-23',
  '2026-04-04',
  '2026-04-05',
  '2026-04-06',
  '2026-05-01',
  '2026-05-02',
  '2026-05-03',
  '2026-05-04',
  '2026-05-05',
  '2026-06-19',
  '2026-06-20',
  '2026-06-21',
  '2026-09-25',
  '2026-09-26',
  '2026-09-27',
  '2026-10-01',
  '2026-10-02',
  '2026-10-03',
  '2026-10-04',
  '2026-10-05',
  '2026-10-06',
  '2026-10-07',
  '2027-01-01',
  '2027-01-02',
  '2027-01-03',
  '2027-02-05',
  '2027-02-06',
  '2027-02-07',
  '2027-02-08',
  '2027-02-09',
  '2027-02-10',
  '2027-02-11',
  '2027-02-12',
  '2027-02-13',
  '2027-04-03',
  '2027-04-04',
  '2027-04-05',
  '2027-05-01',
  '2027-05-02',
  '2027-05-03',
  '2027-05-04',
  '2027-05-05',
  '2027-06-09',
  '2027-09-15',
  '2027-10-01',
  '2027-10-02',
  '2027-10-03',
  '2027-10-04',
  '2027-10-05',
  '2027-10-06',
  '2027-10-07',
])

// Peak: Monday-Friday, not a statutory holiday, hour in [9,12) or [14,18).
function isPeakTime(dateMs) {
  if (!Number.isFinite(dateMs)) return false
  const p = bjDateParts(dateMs)
  if (p.dow === 0 || p.dow === 6) return false
  const key = `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`
  if (HOLIDAYS.has(key)) return false
  return (p.h >= 9 && p.h < 12) || (p.h >= 14 && p.h < 18)
}

// pk is the optional peak sub-bucket (a subset of the main bucket): it is only
// materialized once peak traffic has actually been recorded, so old cells and
// empty cells keep their original compact shape.
function migrateCell(raw, nested) {
  const cell = emptyCell()
  if (raw === null || typeof raw !== 'object') return cell
  for (const key of Object.keys(cell)) cell[key] = num(raw[key])
  if (!nested && raw.pk !== null && typeof raw.pk === 'object' && !Array.isArray(raw.pk)) {
    cell.pk = migrateCell(raw.pk, true)
  }
  return cell
}

function parseUsageNums(usage) {
  const out = { in: 0, out: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 }
  if (usage === null || typeof usage !== 'object') return out
  out.in = num(usage.inputTokens)
  out.out = num(usage.outputTokens)
  out.cacheRead = num(usage.cacheReadTokens)
  out.cacheWrite = num(usage.cacheWriteTokens)
  out.reasoning = num(usage.reasoningTokens)
  if (out.in < 0) out.in = 0
  if (out.out < 0) out.out = 0
  if (out.cacheRead < 0) out.cacheRead = 0
  if (out.cacheWrite < 0) out.cacheWrite = 0
  if (out.reasoning < 0) out.reasoning = 0
  return out
}

function normalizeUsageArg(usage) {
  if (usage === null || typeof usage !== 'object') return { in: 0, out: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 }
  if ('in' in usage || 'cacheRead' in usage) {
    return {
      in: Math.max(0, num(usage.in)),
      out: Math.max(0, num(usage.out)),
      cacheRead: Math.max(0, num(usage.cacheRead)),
      cacheWrite: Math.max(0, num(usage.cacheWrite)),
      reasoning: Math.max(0, num(usage.reasoning)),
    }
  }
  return parseUsageNums(usage)
}

// usage may be a normalized {in,out,...} bundle or a raw TokenUsage.
// ttftMs / decodeMs are validated here: non-finite or <=0 contributes no sample.
// peak === true also folds the very same increment into the peak sub-bucket,
// so pk always stays a subset of the main totals (pk <= main).
function mergeCell(cell, usage, ttftMs, decodeMs, peak) {
  const target = cell !== null && typeof cell === 'object' ? cell : emptyCell()
  const nums = normalizeUsageArg(usage)
  target.calls = num(target.calls) + 1
  target.in = num(target.in) + nums.in
  target.out = num(target.out) + nums.out
  target.cacheRead = num(target.cacheRead) + nums.cacheRead
  target.cacheWrite = num(target.cacheWrite) + nums.cacheWrite
  target.reasoning = num(target.reasoning) + nums.reasoning
  if (peak === true) {
    const pk = target.pk !== null && typeof target.pk === 'object' ? target.pk : emptyCell()
    target.pk = pk
    pk.calls = num(pk.calls) + 1
    pk.in = num(pk.in) + nums.in
    pk.out = num(pk.out) + nums.out
    pk.cacheRead = num(pk.cacheRead) + nums.cacheRead
    pk.cacheWrite = num(pk.cacheWrite) + nums.cacheWrite
    pk.reasoning = num(pk.reasoning) + nums.reasoning
  }
  if (typeof ttftMs === 'number' && Number.isFinite(ttftMs) && ttftMs > 0) {
    target.ttftMsSum = num(target.ttftMsSum) + ttftMs
    target.ttftMsN = num(target.ttftMsN) + 1
    target.prefillTokSum = num(target.prefillTokSum) + nums.in
  }
  if (typeof decodeMs === 'number' && Number.isFinite(decodeMs) && decodeMs > 0) {
    target.decodeMsSum = num(target.decodeMsSum) + decodeMs
    target.decodeMsN = num(target.decodeMsN) + 1
    target.decodeTokSum = num(target.decodeTokSum) + nums.out
  }
  return target
}

function numOr(v, fallback) {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

function migrateRecent(raw) {
  if (!Array.isArray(raw)) return []
  const out = []
  for (const row of raw) {
    if (row === null || typeof row !== 'object') continue
    const provider = safeId(row.provider)
    const model = safeId(row.model)
    if (provider === null || model === null) continue
    const ttftMs = numOr(row.ttftMs, null)
    const decodeMs = numOr(row.decodeMs, null)
    out.push({
      t: numOr(row.t, 0),
      provider,
      model,
      sessionId: safeId(row.sessionId) ?? '',
      in: Math.max(0, num(row.in)),
      out: Math.max(0, num(row.out)),
      cacheRead: Math.max(0, num(row.cacheRead)),
      cacheWrite: Math.max(0, num(row.cacheWrite)),
      reasoning: Math.max(0, num(row.reasoning)),
      ttftMs,
      decodeMs,
      inTokS: numOr(row.inTokS, null),
      outTokS: numOr(row.outTokS, null),
    })
    if (out.length >= RECENT_MAX) break
  }
  return out
}

// Returns null when the table is structurally invalid, else a normalized table.
function validatePrices(arr) {
  if (!Array.isArray(arr)) return null
  if (arr.length > PRICE_MAX_ROWS) return null
  const out = []
  for (const row of arr) {
    if (row === null || typeof row !== 'object') return null
    const provider = safeId(row.provider)
    const model = safeId(row.model)
    if (provider === null || model === null) return null
    let currency = 'CNY'
    if (row.currency !== undefined && row.currency !== null) {
      if (typeof row.currency !== 'string') return null
      const c = row.currency.trim()
      if (c === '' || c.length > CURRENCY_MAX_LEN) return null
      currency = c
    }
    const rates = {}
    for (const field of ['input', 'cacheRead', 'cacheWrite', 'output']) {
      const v = row[field]
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null
      rates[field] = v
    }
    const entry = {
      provider,
      model,
      currency,
      input: rates.input,
      cacheRead: rates.cacheRead,
      cacheWrite: rates.cacheWrite,
      output: rates.output,
    }
    // Optional peak tier: when present all four rates are required, and the
    // row is flagged peakPrices so the client switches to the two-tier model.
    if (row.peak !== undefined && row.peak !== null) {
      if (typeof row.peak !== 'object' || Array.isArray(row.peak)) return null
      const peak = {}
      for (const field of ['input', 'cacheRead', 'cacheWrite', 'output']) {
        const v = row.peak[field]
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null
        peak[field] = v
      }
      entry.peak = peak
      entry.peakPrices = true
    }
    out.push(entry)
  }
  return out
}

function migrateDays(raw) {
  const days = {}
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return days
  for (const date of Object.keys(raw)) {
    if (!DATE_RE.test(date) || DANGER_KEYS.has(date)) continue
    const providers = raw[date]
    if (providers === null || typeof providers !== 'object' || Array.isArray(providers)) continue
    const day = {}
    for (const provider of Object.keys(providers)) {
      if (DANGER_KEYS.has(provider)) continue
      const models = providers[provider]
      if (models === null || typeof models !== 'object' || Array.isArray(models)) continue
      const bucket = {}
      for (const model of Object.keys(models)) {
        if (DANGER_KEYS.has(model)) continue
        bucket[model] = migrateCell(models[model])
      }
      day[provider] = bucket
    }
    days[date] = day
  }
  return days
}

function emptyStore() {
  return { version: STORE_VERSION, createdAt: Date.now(), days: {}, recent: [], prices: [] }
}

function loadStore() {
  try {
    if (!existsSync(STORE_PATH)) return emptyStore()
    const raw = JSON.parse(readFileSync(STORE_PATH, 'utf8'))
    if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return emptyStore()
    if (raw.version !== STORE_VERSION) return emptyStore()
    const prices = validatePrices(raw.prices)
    return {
      version: STORE_VERSION,
      createdAt: numOr(raw.createdAt, Date.now()),
      days: migrateDays(raw.days),
      recent: migrateRecent(raw.recent),
      prices: prices === null ? [] : prices,
    }
  } catch {
    return emptyStore()
  }
}

let store = loadStore()
let saveTimer = null
const active = new Map()

// One-time seed: an installed plugin that has already collected usage but has
// no price table at all gets the DeepSeek official flash rates (verified
// 2026-10, CNY per 1M tokens): off-peak 1 / 0.02 / 0 / 4, peak 2 / 0.04 / 0 / 8.
// Rows are editable in the panel; the seed only ever runs when the table is
// empty and at least one model row exists.
function seedPricesFromDays() {
  if (!Array.isArray(store.prices) || store.prices.length > 0) return false
  const rows = []
  const seen = new Set()
  for (const date of Object.keys(store.days).sort()) {
    const providers = store.days[date]
    if (providers === null || typeof providers !== 'object') continue
    for (const provider of Object.keys(providers).sort()) {
      const models = providers[provider]
      if (models === null || typeof models !== 'object') continue
      for (const model of Object.keys(models).sort()) {
        const key = `${provider}\u0000${model}`
        if (seen.has(key)) continue
        seen.add(key)
        rows.push({
          provider,
          model,
          currency: 'CNY',
          input: 1,
          cacheRead: 0.02,
          cacheWrite: 0,
          output: 4,
          peak: { input: 2, cacheRead: 0.04, cacheWrite: 0, output: 8 },
          peakPrices: true,
        })
      }
    }
  }
  if (rows.length === 0) return false
  store.prices = rows
  return true
}

function storeBytes() {
  try {
    return statSync(STORE_PATH).size
  } catch {
    return 0
  }
}

function persistStore(logger) {
  saveTimer = null
  try {
    mkdirSync(STORE_DIR, { recursive: true })
    const tmp = `${STORE_PATH}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`
    writeFileSync(tmp, JSON.stringify(store), { mode: 0o600 })
    chmodSync(tmp, 0o600)
    renameSync(tmp, STORE_PATH)
    chmodSync(STORE_PATH, 0o600)
  } catch {
    if (logger && typeof logger.warn === 'function') logger.warn('model-monitor: failed to persist store')
  }
}

function scheduleSave(logger) {
  if (saveTimer !== null) return
  saveTimer = setTimeout(() => persistStore(logger), SAVE_DEBOUNCE_MS)
  if (typeof saveTimer.unref === 'function') saveTimer.unref()
}

function cellOf(days, date, provider, model) {
  let day = days[date]
  if (day === undefined || day === null || typeof day !== 'object') {
    day = {}
    days[date] = day
  }
  let bucket = day[provider]
  if (bucket === undefined || bucket === null || typeof bucket !== 'object') {
    bucket = {}
    day[provider] = bucket
  }
  let cell = bucket[model]
  if (cell === undefined || cell === null || typeof cell !== 'object') {
    cell = emptyCell()
    bucket[model] = cell
  }
  return cell
}

function recordUsage(options, usage, usageAt, timing) {
  const provider = (timing && timing.provider) || safeId(options && options.provider) || 'unknown'
  const model = (timing && timing.model) || safeId(options && (options.model ?? options.modelName)) || 'unknown'
  const sessionId = (timing && timing.sessionId) || safeId(options && options.sessionId) || ''
  const at = typeof usageAt === 'number' && Number.isFinite(usageAt) && usageAt > 0 ? usageAt : Date.now()
  const nums = parseUsageNums(usage)
  const startedAt = timing && Number.isFinite(timing.startedAt) ? timing.startedAt : 0
  const firstTokAt = timing && Number.isFinite(timing.firstTokAt) ? timing.firstTokAt : null
  const lastChunkAt = timing && Number.isFinite(timing.lastChunkAt) ? timing.lastChunkAt : null
  const ttftMs = firstTokAt !== null && firstTokAt > startedAt ? firstTokAt - startedAt : null
  const decodeMs =
    firstTokAt !== null && lastChunkAt !== null && lastChunkAt > firstTokAt && nums.out > 0 ? lastChunkAt - firstTokAt : null
  const cell = cellOf(store.days, dayKey(at), provider, model)
  mergeCell(cell, nums, ttftMs, decodeMs, isPeakTime(at))
  store.recent.unshift({
    t: at,
    provider,
    model,
    sessionId,
    in: nums.in,
    out: nums.out,
    cacheRead: nums.cacheRead,
    cacheWrite: nums.cacheWrite,
    reasoning: nums.reasoning,
    ttftMs,
    decodeMs,
    inTokS: ttftMs !== null && ttftMs > 0 ? nums.in / (ttftMs / 1000) : null,
    outTokS: decodeMs !== null && decodeMs > 0 ? nums.out / (decodeMs / 1000) : null,
  })
  if (store.recent.length > RECENT_MAX) store.recent.length = RECENT_MAX
}

// --- hardware temperature (hw) -----------------------------------------
// GPU temperature via nvidia-smi, CPU temperature via a PowerShell WMI attempt
// chain. Both are best-effort: every failure path stores a short reason and
// keeps the last good values rather than throwing.

const hw = {
  collectedAt: 0,
  gpus: [],
  cpu: { tempC: null, source: null, utilPct: null },
  errors: { gpu: null, cpu: null },
}
const hwHistory = []

// Pure: nvidia-smi --format=csv,noheader,nounits stdout -> GPU rows.
// A row survives only when index and temperature are integers (temp in 0..150);
// 'N/A' / junk optional fields become null.
function parseNvidiaSmi(stdout) {
  const out = []
  if (typeof stdout !== 'string' || stdout === '') return out
  const intOrNull = (raw) => {
    const s = String(raw ?? '').trim()
    if (!/^-?\d+$/.test(s)) return null
    const n = Number(s)
    return Number.isSafeInteger(n) ? n : null
  }
  const floatOrNull = (raw) => {
    const s = String(raw ?? '').trim()
    if (s === '' || s === 'N/A') return null
    const n = Number(s)
    return Number.isFinite(n) ? n : null
  }
  for (const line of stdout.split(/\r?\n/)) {
    const parts = line.split(',')
    if (parts.length < 6) continue
    const index = intOrNull(parts[0])
    if (index === null) continue
    const tempC = intOrNull(parts[2])
    if (tempC === null || tempC < 0 || tempC > 150) continue
    out.push({
      index,
      name: String(parts[1] ?? '').trim(),
      tempC,
      utilPct: intOrNull(parts[3]),
      powerW: floatOrNull(parts[4]),
      fanPct: intOrNull(parts[5]),
    })
  }
  return out
}

// --- bundled LibreHardwareMonitor fallback (AMD Radeon / Intel Arc) -----
// nvidia-smi only covers NVIDIA. When no nvidia-smi candidate works, the
// unmodified LibreHardwareMonitorLib.dll shipped in assets/ is loaded by
// PowerShell to read GPU sensors from AMD / Intel cards. The dll is copied
// next to the store first: Add-Type rejects very deep paths (Fusion
// 0x80131515) while the short store path loads fine. Memoized, so at most one
// stat/copy per process.
const LHM_DLL_ASSET = join(dirname(fileURLToPath(import.meta.url)), 'assets', 'LibreHardwareMonitorLib.dll')
const LHM_DLL_TARGET = join(STORE_DIR, 'LibreHardwareMonitorLib.dll')
let lhmDllPathMemo

function ensureLhmDll() {
  if (process.platform !== 'win32') return null
  if (lhmDllPathMemo !== undefined) return lhmDllPathMemo
  try {
    const assetSize = statSync(LHM_DLL_ASSET).size
    let copyNeeded = true
    if (existsSync(LHM_DLL_TARGET)) copyNeeded = statSync(LHM_DLL_TARGET).size !== assetSize
    if (copyNeeded) {
      mkdirSync(STORE_DIR, { recursive: true })
      copyFileSync(LHM_DLL_ASSET, LHM_DLL_TARGET)
    }
    lhmDllPathMemo = LHM_DLL_TARGET
  } catch {
    lhmDllPathMemo = null
  }
  return lhmDllPathMemo
}

// PowerShell half of the fallback: __DLL__ is replaced with the copied dll path
// right before the run. Prints one compressed JSON array (a single GPU may come
// out as a bare object), or NO_GPU_HW / LHM_FAIL: … / ADDTYPE_FAIL: … .
const LHM_GPU_PS = `$dll = '__DLL__'
try { Unblock-File -Path $dll -ErrorAction SilentlyContinue } catch {}
$ok = $true
try { Add-Type -Path $dll -ErrorAction Stop } catch { $ok = $false; Write-Output ('ADDTYPE_FAIL: ' + $_.Exception.Message) }
if ($ok) {
  try {
    $c = New-Object LibreHardwareMonitor.Hardware.Computer
    $c.IsGpuEnabled = $true
    $c.Open()
    $items = @()
    foreach ($h in $c.Hardware) {
      $h.Update()
      if ($h.HardwareType -notmatch '^Gpu') { continue }
      $sen = @($h.Sensors)
      $tmp = @($sen | Where-Object { $_.SensorType -eq 'Temperature' })
      $core = @($tmp | Where-Object { $_.Name -match 'Core' })
      $t = $null
      if ($core.Count -gt 0) { $t = ($core | Sort-Object -Property Value -Descending | Select-Object -First 1).Value }
      else { $alt = @($tmp | Where-Object { $_.Name -notmatch 'Hot Spot|Junction' }); if ($alt.Count -gt 0) { $t = $alt[0].Value } elseif ($tmp.Count -gt 0) { $t = $tmp[0].Value } }
      $load = @($sen | Where-Object { $_.SensorType -eq 'Load' -and $_.Name -match 'GPU' })
      $power = @($sen | Where-Object { $_.SensorType -eq 'Power' })
      $fan = @($sen | Where-Object { $_.SensorType -eq 'Fan' })
      $items += [pscustomobject]@{ name = [string]$h.Name; bus = [string]$h.HardwareType; tempC = $t; utilPct = $(if ($load.Count -gt 0) { $load[0].Value } else { $null }); powerW = $(if ($power.Count -gt 0) { $power[0].Value } else { $null }); fanPct = $(if ($fan.Count -gt 0) { $fan[0].Value } else { $null }) }
    }
    $c.Close()
    if ($items.Count -eq 0) { Write-Output 'NO_GPU_HW' }
    else { Write-Output ($items | ConvertTo-Json -Compress) }
  } catch { Write-Output ('LHM_FAIL: ' + $_.Exception.Message) }
}`

// Pure: LHM_GPU_PS stdout -> GPU rows. A row survives only with a non-empty
// name and a finite temperature in 0..150; utilPct is clamped to an integer
// 0..100, powerW kept as a float. Fan values are dropped on purpose: LHM
// reports RPM while fanPct is a percentage.
function parseLhmGpu(stdout) {
  const out = []
  if (typeof stdout !== 'string') return out
  const text = stdout.trim()
  if (text === '' || text === 'NO_GPU_HW' || text.startsWith('LHM_FAIL') || text.startsWith('ADDTYPE_FAIL')) return out
  let data = null
  try {
    data = JSON.parse(text)
  } catch {
    return out
  }
  const items = Array.isArray(data) ? data : [data]
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]
    if (item === null || typeof item !== 'object') continue
    const name = typeof item.name === 'string' ? item.name.trim() : ''
    if (name === '') continue
    const temp = typeof item.tempC === 'number' && Number.isFinite(item.tempC) ? item.tempC : null
    if (temp === null || temp < 0 || temp > 150) continue
    let utilPct = null
    if (typeof item.utilPct === 'number' && Number.isFinite(item.utilPct)) {
      utilPct = Math.round(Math.min(100, Math.max(0, item.utilPct)))
    }
    const powerW = typeof item.powerW === 'number' && Number.isFinite(item.powerW) ? item.powerW : null
    out.push({ index: i, name, tempC: Math.round(temp), utilPct, powerW, fanPct: null })
  }
  return out
}

// Single line of compact JSON on stdout:
// {"tempC":N,"source":"acpi|lhm|ohm|probe","utilPct":N} (nulls when unavailable).
// CPU utilization comes from the performance counter, which works without admin;
// the temperature chain is best-effort and may all fail. Every step swallows its
// own errors, and the final Write-Output always emits exactly one JSON line.
// The counter path is the only place with backslashes: they are doubled in this
// template literal so PowerShell receives '\Processor(_Total)\% Processor Time'.
// (SampleInterval 0.5 is rejected by Windows PowerShell 5.1 argument validation,
// so the interval is 1 s with 2 samples: the last CookedValue covers that 1 s.)
const HW_CPU_SCRIPT = `$ErrorActionPreference='SilentlyContinue'
$util = $null
try {
  $ctr = Get-Counter '\\Processor(_Total)\\% Processor Time' -SampleInterval 1 -MaxSamples 2 -ErrorAction Stop
  $samples = @($ctr.CounterSamples)
  if ($samples.Count -gt 0) {
    $uv = 0.0
    if ([double]::TryParse([string]$samples[$samples.Count - 1].CookedValue, [ref]$uv)) {
      $util = [math]::Round($uv, 1).ToString([System.Globalization.CultureInfo]::InvariantCulture)
    }
  }
} catch {}
$out = $null
try {
  $z = Get-CimInstance -Namespace 'root/wmi' -ClassName 'MSAcpi_ThermalZoneTemperature' -ErrorAction Stop | Select-Object -First 1
  if ($null -ne $z -and $null -ne $z.CurrentTemperature) {
    $v = 0.0
    if ([double]::TryParse([string]$z.CurrentTemperature, [ref]$v)) {
      $out = '{"tempC":' + [math]::Round($v / 10.0 - 273.15, 1).ToString([System.Globalization.CultureInfo]::InvariantCulture) + ',"source":"acpi"}'
    }
  }
} catch {}
function Try-SensorTemp($ns, $tag) {
  try {
    $s = Get-CimInstance -Namespace $ns -ClassName 'Sensor' -Filter "SensorType='Temperature'" -ErrorAction Stop
    $pick = $s | Where-Object { $_.Name -like '*CPU Package*' } | Select-Object -First 1
    if ($null -eq $pick) { $pick = $s | Select-Object -First 1 }
    if ($null -ne $pick -and $null -ne $pick.Value) {
      $v = 0.0
      if ([double]::TryParse([string]$pick.Value, [ref]$v)) {
        return '{"tempC":' + [math]::Round($v, 1).ToString([System.Globalization.CultureInfo]::InvariantCulture) + ',"source":"' + $tag + '"}'
      }
    }
  } catch {}
  return $null
}
if ($null -eq $out) { $out = Try-SensorTemp 'root/LibreHardwareMonitor' 'lhm' }
if ($null -eq $out) { $out = Try-SensorTemp 'root/OpenHardwareMonitor' 'ohm' }
if ($null -eq $out) {
  try {
    $p = Get-CimInstance -ClassName 'Win32_TemperatureProbe' -ErrorAction Stop | Where-Object { $null -ne $_.CurrentReading } | Select-Object -First 1
    if ($null -ne $p) {
      $cr = @($p.CurrentReading)[0]
      $v = 0.0
      if ($null -ne $cr -and [double]::TryParse([string]$cr, [ref]$v)) {
        $out = '{"tempC":' + [math]::Round($v / 10.0, 1).ToString([System.Globalization.CultureInfo]::InvariantCulture) + ',"source":"probe"}'
      }
    }
  } catch {}
}
if ($null -eq $out) { $out = '{"tempC":null,"source":null,"err":"unavailable"}' }
$tc = 'null'
$src = 'null'
try {
  $j = ConvertFrom-Json $out
  if ($null -ne $j.PSObject.Properties['tempC'] -and $null -ne $j.tempC) {
    $tv = 0.0
    if ([double]::TryParse([string]$j.tempC, [ref]$tv)) {
      $tc = [math]::Round($tv, 1).ToString([System.Globalization.CultureInfo]::InvariantCulture)
    }
  }
  if ($null -ne $j.PSObject.Properties['source'] -and $null -ne $j.source) {
    $src = '"' + [string]$j.source + '"'
  }
} catch {}
$utilJson = 'null'
if ($null -ne $util) { $utilJson = $util }
Write-Output ('{"tempC":' + $tc + ',"source":' + $src + ',"utilPct":' + $utilJson + '}')`

function hwExecReason(error) {
  if (!error) return null
  if (error.killed) return 'timeout'
  if (typeof error.code === 'string' && error.code !== '') return error.code
  return String((error && error.message) || error).slice(0, 120)
}

function execCapture(cmd, args, timeoutMs) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs ?? HW_TIMEOUT_MS, windowsHide: true, maxBuffer: 256 * 1024 }, (error, stdout) => {
      resolve({ reason: hwExecReason(error), stdout: typeof stdout === 'string' ? stdout : '' })
    })
  })
}

// Last JSON line of the PowerShell output; null when nothing parseable.
function parseCpuTempJson(stdout) {
  const lines = String(stdout ?? '').split(/\r?\n/)
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i].trim()
    if (!line.startsWith('{')) continue
    let obj = null
    try {
      obj = JSON.parse(line)
    } catch {
      continue
    }
    if (obj === null || typeof obj !== 'object') continue
    const tempC = typeof obj.tempC === 'number' && Number.isFinite(obj.tempC) ? Math.round(obj.tempC * 10) / 10 : null
    const source = typeof obj.source === 'string' ? obj.source : null
    let utilPct = null
    if (typeof obj.utilPct === 'number' && Number.isFinite(obj.utilPct)) {
      const clamped = Math.min(100, Math.max(0, obj.utilPct))
      utilPct = Math.round(clamped * 10) / 10
    }
    return { tempC, source, utilPct }
  }
  return null
}

let hwGpuInFlight = false

async function collectHwGpu() {
  if (hwGpuInFlight) return
  hwGpuInFlight = true
  try {
    const candidates = [nvidiaSmiNextFirst, ...NVIDIA_SMI_CANDIDATES.filter((c) => c !== nvidiaSmiNextFirst)]
    let run = null
    let usedCandidate = null
    let lastReason = 'unavailable'
    for (const candidate of candidates) {
      const attempt = await execCapture(candidate, NVIDIA_SMI_ARGS)
      if (attempt.reason === null && attempt.stdout.trim() !== '') {
        run = attempt
        usedCandidate = candidate
        break
      }
      lastReason = attempt.reason ?? 'empty'
    }
    if (run === null) {
      // No nvidia-smi candidate worked: fall back to the bundled, unmodified
      // LibreHardwareMonitorLib.dll (AMD Radeon / Intel Arc GPU sensors).
      let lhmRows = null
      let lhmReason = 'skipped'
      const lhmDllPath = ensureLhmDll()
      if (lhmDllPath === null) {
        lhmReason = process.platform === 'win32' ? 'no-dll' : 'non-win32'
      } else {
        const lhmScript = LHM_GPU_PS.replace('__DLL__', () => lhmDllPath)
        const lhmAttempt = await execCapture('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', lhmScript])
        if (lhmAttempt.reason !== null) {
          lhmReason = 'spawn:' + lhmAttempt.reason
        } else {
          const parsed = parseLhmGpu(lhmAttempt.stdout)
          if (parsed.length > 0) {
            lhmRows = parsed
          } else {
            const first = String(lhmAttempt.stdout || '').trim().split('\n')[0]
            lhmReason = 'empty' + (first ? ':' + first.slice(0, 80) : '')
          }
        }
      }
      if (lhmRows === null) {
        hw.errors.gpu = 'nvidia:' + lastReason + ' lhm:' + lhmReason
        return
      }
      hw.gpus = lhmRows
      hw.errors.gpu = null
      hw.collectedAt = Date.now()
      return
    }
    nvidiaSmiNextFirst = usedCandidate
    const rows = parseNvidiaSmi(run.stdout)
    let rawLines = 0
    for (const line of run.stdout.split(/\r?\n/)) if (line.trim() !== '') rawLines += 1
    hw.gpus = rows
    hw.errors.gpu = rows.length < rawLines ? 'parse' : null
    hw.collectedAt = Date.now()
  } catch (error) {
    hw.errors.gpu = hwExecReason(error)
  } finally {
    hwGpuInFlight = false
  }
}

let hwCpuInFlight = false

async function collectHwCpu() {
  if (hwCpuInFlight) return
  hwCpuInFlight = true
  try {
    // Get-Counter needs ~2s for two samples on top of process startup; give this
    // probe a wider budget than the nvidia-smi probes.
    const run = await execCapture('powershell', ['-NoProfile', '-NonInteractive', '-Command', HW_CPU_SCRIPT], 8000)
    if (run.reason !== null) {
      hw.errors.cpu = run.reason
      return
    }
    const parsed = parseCpuTempJson(run.stdout)
    if (parsed === null) {
      hw.errors.cpu = 'parse'
      return
    }
    hw.cpu = parsed
    hw.errors.cpu = null
    // history push lives here (works even when GPU probing fails)
    hwHistory.unshift({
      t: Date.now(),
      cpuTemp: hw.cpu.tempC,
      cpuUtil: hw.cpu.utilPct,
      gpus: (hw.gpus || []).map((g) => ({ index: g.index, tempC: g.tempC })),
    })
    if (hwHistory.length > HW_HISTORY_MAX) hwHistory.length = HW_HISTORY_MAX
  } catch (error) {
    hw.errors.cpu = hwExecReason(error)
  } finally {
    hwCpuInFlight = false
  }
}

function hwView() {
  return { ok: true, now: Date.now(), latest: hw, history: hwHistory }
}

// estTokens: honest char-based token estimate while a stream has no usage yet:
// CJK / full-width chars count ≈1 token, other non-whitespace chars ≈0.25 token.
const CJK_EST_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/
function estTokens(s) {
  if (typeof s !== 'string') return 0
  let cjk = 0
  let other = 0
  for (const ch of s) {
    if (CJK_EST_RE.test(ch)) cjk += 1
    else if (!/\s/.test(ch)) other += 1
  }
  return cjk + other * 0.25
}

export const __mm = {
  dayKey,
  emptyCell,
  migrateCell,
  mergeCell,
  validatePrices,
  parseUsageNums,
  parseNvidiaSmi,
  parseLhmGpu,
  parseCpuTempJson,
  HW_CPU_SCRIPT,
  estTokens,
  isPeakTime,
  bjDateParts,
  HOLIDAYS,
}

function json(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(obj))
  return true
}

function queryOf(req) {
  const raw = req.url || ''
  const i = raw.indexOf('?')
  const out = {}
  if (i < 0) return out
  for (const pair of raw.slice(i + 1).split('&')) {
    if (pair === '') continue
    const eq = pair.indexOf('=')
    const k = eq < 0 ? pair : pair.slice(0, eq)
    const v = eq < 0 ? '' : pair.slice(eq + 1)
    try {
      out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '))
    } catch {
      /* keep the raw pair out of the map */
    }
  }
  return out
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve) => {
    const chunks = []
    let total = 0
    req.on('data', (chunk) => {
      total += chunk.length
      if (total > maxBytes) {
        req.destroy()
        resolve(null)
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        resolve(null)
      }
    })
    req.on('error', () => resolve(null))
  })
}

function dayOrdinal(date) {
  const y = Number(date.slice(0, 4))
  const m = Number(date.slice(5, 7))
  const d = Number(date.slice(8, 10))
  return Date.UTC(y, m - 1, d) / DAY_MS
}

function ordinalToDay(ordinal) {
  const d = new Date(ordinal * DAY_MS)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

function ledgerRange(query) {
  const fromRaw = query.from
  const toRaw = query.to
  if (fromRaw !== undefined && (typeof fromRaw !== 'string' || !DATE_RE.test(fromRaw))) return null
  if (toRaw !== undefined && (typeof toRaw !== 'string' || !DATE_RE.test(toRaw))) return null
  const today = dayKey(Date.now())
  let to = typeof toRaw === 'string' && DATE_RE.test(toRaw) ? toRaw : today
  let from = typeof fromRaw === 'string' && DATE_RE.test(fromRaw) ? fromRaw : ordinalToDay(dayOrdinal(to) - 29)
  if (from > to) {
    const swap = from
    from = to
    to = swap
  }
  if (dayOrdinal(to) - dayOrdinal(from) > LEDGER_MAX_SPAN_DAYS) from = ordinalToDay(dayOrdinal(to) - LEDGER_MAX_SPAN_DAYS)
  return { from, to }
}

function ledgerView(range) {
  const days = []
  for (const date of Object.keys(store.days).sort()) {
    if (date < range.from || date > range.to) continue
    const providers = store.days[date]
    if (providers === null || typeof providers !== 'object') continue
    const models = []
    for (const provider of Object.keys(providers).sort()) {
      const bucket = providers[provider]
      if (bucket === null || typeof bucket !== 'object') continue
      for (const model of Object.keys(bucket).sort()) {
        models.push({ provider, model, cell: migrateCell(bucket[model]) })
      }
    }
    if (models.length > 0) days.push({ date, models })
  }
  return { ok: true, from: range.from, to: range.to, days }
}

function liveView() {
  const now = Date.now()
  const rows = []
  for (const entry of active.values()) {
    const estOutTok = Number.isFinite(entry.estOut) ? entry.estOut : 0
    const ttftMs = entry.firstTokAt !== null ? entry.firstTokAt - entry.startedAt : null
    const decodeMs =
      entry.firstTokAt !== null && entry.lastChunkAt !== null && entry.lastChunkAt > entry.firstTokAt
        ? entry.lastChunkAt - entry.firstTokAt
        : null
    rows.push({
      sessionId: entry.sessionId,
      provider: entry.provider,
      model: entry.model,
      startedAt: entry.startedAt,
      firstTokAt: entry.firstTokAt,
      lastChunkAt: entry.lastChunkAt,
      phase: entry.firstTokAt === null ? 'prefill' : 'decode',
      elapsedMs: now - entry.startedAt,
      ttftMs,
      decodeMs,
      estOutTok: estOutTok,
      usage: entry.usage ?? null,
    })
  }
  return { ok: true, now, active: rows, recent: store.recent }
}

function healthView() {
  let dayCount = 0
  for (const date of Object.keys(store.days)) {
    const providers = store.days[date]
    if (providers === null || typeof providers !== 'object') continue
    for (const provider of Object.keys(providers)) {
      const bucket = providers[provider]
      if (bucket !== null && typeof bucket === 'object' && Object.keys(bucket).length > 0) {
        dayCount += 1
        break
      }
    }
  }
  return {
    ok: true,
    version,
    storeBytes: storeBytes(),
    dayCount,
    activeCalls: active.size,
    recentCount: store.recent.length,
  }
}

export function apply(ctx, config) {
  config = config || {}

  if (seedPricesFromDays()) persistStore(ctx.logger)
  ensureLhmDll()

  const tap = (options, next) => {
    const downstream = next()
    const sessionId = safeId(options && options.sessionId)
    const provider = safeId(options && options.provider) || 'unknown'
    const model = safeId(options && (options.model ?? options.modelName)) || 'unknown'
    let entry = null
    if (sessionId !== null) {
      entry = { sessionId, provider, model, startedAt: Date.now(), firstTokAt: null, lastChunkAt: null, usage: null, estOut: 0 }
      active.set(sessionId, entry)
    }
    return (async function* () {
      let usage = null
      let usageAt = 0
      if (entry !== null) entry.startedAt = Date.now()
      try {
        for await (const chunk of downstream) {
          if (chunk !== null && chunk !== undefined) {
            if (chunk.type === 'usage' && chunk.usage !== undefined) {
              usage = chunk.usage
              usageAt = Date.now()
              if (entry !== null) entry.usage = chunk.usage
            } else if (CONTENT_CHUNK_TYPES.has(chunk.type) && entry !== null) {
              const at = Date.now()
              if (entry.firstTokAt === null) entry.firstTokAt = at
              entry.lastChunkAt = at
              entry.estOut += estTokens(chunk.text ?? chunk.argumentsDelta ?? '')
            }
          }
          yield chunk
        }
      } finally {
        if (usage !== null) {
          recordUsage(options, usage, usageAt, entry)
          scheduleSave(ctx.logger)
        }
        if (entry !== null && active.get(entry.sessionId) === entry) active.delete(entry.sessionId)
      }
    })()
  }
  ctx.on('llm/stream', tap, { global: true })

  ctx.effect(() => {
    const disposers = [
      ctx.webServer.register({
        kind: 'exact',
        path: '/api/model-monitor/health',
        handler: (req, res) => {
          if (req.method !== 'GET') return json(res, 405, { ok: false, error: 'method-not-allowed' })
          try {
            return json(res, 200, healthView())
          } catch (error) {
            return json(res, 500, { ok: false, error: String((error && error.message) || error) })
          }
        },
      }),
      ctx.webServer.register({
        kind: 'exact',
        path: '/api/model-monitor/live',
        handler: (req, res) => {
          if (req.method !== 'GET') return json(res, 405, { ok: false, error: 'method-not-allowed' })
          try {
            return json(res, 200, liveView())
          } catch (error) {
            return json(res, 500, { ok: false, error: String((error && error.message) || error) })
          }
        },
      }),
      ctx.webServer.register({
        kind: 'exact',
        path: '/api/model-monitor/ledger',
        handler: (req, res) => {
          if (req.method !== 'GET') return json(res, 405, { ok: false, error: 'method-not-allowed' })
          try {
            if (seedPricesFromDays()) persistStore(ctx.logger)
            const range = ledgerRange(queryOf(req))
            if (range === null) return json(res, 400, { ok: false, error: 'invalid-range' })
            return json(res, 200, ledgerView(range))
          } catch (error) {
            return json(res, 500, { ok: false, error: String((error && error.message) || error) })
          }
        },
      }),
      ctx.webServer.register({
        kind: 'exact',
        path: '/api/model-monitor/prices',
        handler: async (req, res) => {
          try {
            if (req.method === 'GET') return json(res, 200, { ok: true, prices: store.prices })
            if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method-not-allowed' })
            const body = await readJsonBody(req)
            const prices = validatePrices(body && body.prices)
            if (prices === null) return json(res, 400, { ok: false, error: 'invalid-prices' })
            store.prices = prices
            scheduleSave(ctx.logger)
            return json(res, 200, { ok: true, prices: store.prices })
          } catch (error) {
            return json(res, 500, { ok: false, error: String((error && error.message) || error) })
          }
        },
      }),
      ctx.webServer.register({
        kind: 'exact',
        path: '/api/model-monitor/hw',
        handler: (req, res) => {
          if (req.method !== 'GET') return json(res, 405, { ok: false, error: 'method-not-allowed' })
          try {
            return json(res, 200, hwView())
          } catch (error) {
            return json(res, 500, { ok: false, error: String((error && error.message) || error) })
          }
        },
      }),
    ]
    return () => {
      for (const dispose of disposers) {
        try {
          if (typeof dispose === 'function') dispose()
          else if (dispose && typeof dispose.dispose === 'function') dispose.dispose()
        } catch {
          /* one bad disposer must not break the rest */
        }
      }
    }
  }, 'model-monitor routes')

  ctx.effect(() => {
    void collectHwGpu()
    void collectHwCpu()
    const gpuTimer = setInterval(() => {
      void collectHwGpu()
    }, HW_POLL_MS)
    if (typeof gpuTimer.unref === 'function') gpuTimer.unref()
    const cpuTimer = setInterval(() => {
      void collectHwCpu()
    }, HW_CPU_POLL_MS)
    if (typeof cpuTimer.unref === 'function') cpuTimer.unref()
    return () => {
      clearInterval(gpuTimer)
      clearInterval(cpuTimer)
    }
  }, 'model-monitor hw polling')
}
