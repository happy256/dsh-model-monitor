// host-test.mjs — pure-function assertions for model-monitor host half.
import { __mm } from '../index.js'

let failures = 0

function ok(cond, label) {
  if (!cond) {
    failures += 1
    console.log(`FAIL ${label}`)
  }
}

function eq(a, b, label) {
  const same = Object.is(a, b)
  if (!same) {
    failures += 1
    console.log(`FAIL ${label} got=${JSON.stringify(a)} want=${JSON.stringify(b)}`)
  }
}

const { dayKey, emptyCell, mergeCell, validatePrices, parseUsageNums, parseNvidiaSmi } = __mm

// --- dayKey: local timezone, zero padded -------------------------------
eq(dayKey(new Date(2026, 11, 7).getTime()), '2026-12-07', 'dayKey local date')
eq(dayKey(new Date(2026, 0, 1, 0, 0, 0).getTime()), '2026-01-01', 'dayKey jan first')
eq(dayKey(new Date(2026, 10, 30, 23, 59, 59).getTime()), '2026-11-30', 'dayKey last second of day')
{
  // local midnight and 23:59 local must land on the same local day key
  const a = dayKey(new Date(2026, 4, 15, 0, 0, 0).getTime())
  const b = dayKey(new Date(2026, 4, 15, 23, 59, 0).getTime())
  eq(a, b, 'dayKey stable within one local day')
  const c = dayKey(new Date(2026, 4, 16, 0, 0, 1).getTime())
  ok(a !== c, 'dayKey rolls over local midnight')
}

// --- emptyCell: all zeros ----------------------------------------------
{
  const cell = emptyCell()
  for (const key of [
    'calls',
    'in',
    'out',
    'cacheRead',
    'cacheWrite',
    'reasoning',
    'decodeMsSum',
    'decodeMsN',
    'decodeTokSum',
    'ttftMsSum',
    'ttftMsN',
    'prefillTokSum',
  ]) {
    eq(cell[key], 0, `emptyCell ${key} === 0`)
  }
}

// --- mergeCell: accumulation + null sample skipping --------------------
{
  const cell = emptyCell()
  mergeCell(cell, { in: 100, out: 40, cacheRead: 7, cacheWrite: 3, reasoning: 5 }, 200, 1000)
  mergeCell(cell, { in: 50, out: 10, cacheRead: 0, cacheWrite: 0, reasoning: 0 }, 300, 500)
  eq(cell.calls, 2, 'mergeCell calls')
  eq(cell.in, 150, 'mergeCell in')
  eq(cell.out, 50, 'mergeCell out')
  eq(cell.cacheRead, 7, 'mergeCell cacheRead')
  eq(cell.cacheWrite, 3, 'mergeCell cacheWrite')
  eq(cell.reasoning, 5, 'mergeCell reasoning')
  eq(cell.ttftMsSum, 500, 'mergeCell ttftMsSum')
  eq(cell.ttftMsN, 2, 'mergeCell ttftMsN')
  eq(cell.prefillTokSum, 150, 'mergeCell prefillTokSum')
  eq(cell.decodeMsSum, 1500, 'mergeCell decodeMsSum')
  eq(cell.decodeMsN, 2, 'mergeCell decodeMsN')
  eq(cell.decodeTokSum, 50, 'mergeCell decodeTokSum')
}
{
  const cell = emptyCell()
  mergeCell(cell, { in: 10, out: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 }, null, null)
  mergeCell(cell, { in: 20, out: 8, cacheRead: 0, cacheWrite: 0, reasoning: 0 }, -5, 0)
  eq(cell.calls, 2, 'mergeCell null-skip calls')
  eq(cell.in, 30, 'mergeCell null-skip in')
  eq(cell.out, 8, 'mergeCell null-skip out')
  eq(cell.ttftMsSum, 0, 'mergeCell null ttft sum')
  eq(cell.ttftMsN, 0, 'mergeCell null ttft samples')
  eq(cell.prefillTokSum, 0, 'mergeCell null ttft prefillTokSum')
  eq(cell.decodeMsSum, 0, 'mergeCell null decode sum')
  eq(cell.decodeMsN, 0, 'mergeCell null decode samples')
  eq(cell.decodeTokSum, 0, 'mergeCell null decode tokSum')
}
{
  // raw TokenUsage shape is accepted too
  const cell = mergeCell(emptyCell(), { inputTokens: 12, outputTokens: 6, cacheReadTokens: 4 }, 100, 200)
  eq(cell.in, 12, 'mergeCell raw usage in')
  eq(cell.out, 6, 'mergeCell raw usage out')
  eq(cell.cacheRead, 4, 'mergeCell raw usage cacheRead')
}

// --- parseUsageNums: defensive against non-numbers ---------------------
{
  const nums = parseUsageNums({ inputTokens: 5, outputTokens: 'x', cacheReadTokens: undefined, cacheWriteTokens: 7 })
  eq(nums.in, 5, 'parseUsageNums in')
  eq(nums.out, 0, 'parseUsageNums out (string rejected)')
  eq(nums.cacheRead, 0, 'parseUsageNums cacheRead (undefined)')
  eq(nums.cacheWrite, 7, 'parseUsageNums cacheWrite')
  eq(nums.reasoning, 0, 'parseUsageNums reasoning default')
  const empty = parseUsageNums(null)
  eq(empty.in, 0, 'parseUsageNums null in')
  eq(empty.out, 0, 'parseUsageNums null out')
  const nan = parseUsageNums({ inputTokens: Number.NaN, outputTokens: Number.POSITIVE_INFINITY })
  eq(nan.in, 0, 'parseUsageNums NaN rejected')
  eq(nan.out, 0, 'parseUsageNums Infinity rejected')
}

// --- validatePrices ----------------------------------------------------
{
  const good = [
    { provider: 'deepseek', model: 'deepseek-chat', currency: 'CNY', input: 1, cacheRead: 0.2, cacheWrite: 2, output: 2 },
    { provider: 'p2', model: 'm2', input: 0, cacheRead: 0, cacheWrite: 0, output: 0 },
  ]
  const normalized = validatePrices(good)
  ok(normalized !== null, 'validatePrices accepts valid rows')
  ok(Array.isArray(normalized) && normalized.length === 2, 'validatePrices returns 2 rows')
  eq(normalized && normalized[0].provider, 'deepseek', 'validatePrices keeps provider')
  eq(normalized && normalized[0].currency, 'CNY', 'validatePrices keeps currency')
  eq(normalized && normalized[1].currency, 'CNY', 'validatePrices defaults currency')
  eq(normalized && normalized[0].output, 2, 'validatePrices keeps output rate')
}
{
  ok(validatePrices([{ provider: 'p', model: 'm', currency: 'CNY', input: -1, cacheRead: 0, cacheWrite: 0, output: 0 }]) === null, 'validatePrices rejects negative')
  ok(validatePrices([{ provider: 'p', model: 'm', currency: 'CNY', input: '1', cacheRead: 0, cacheWrite: 0, output: 0 }]) === null, 'validatePrices rejects string number')
  ok(validatePrices([{ model: 'm', currency: 'CNY', input: 1, cacheRead: 0, cacheWrite: 0, output: 0 }]) === null, 'validatePrices rejects missing provider')
  ok(validatePrices([{ provider: 'p', input: 1, cacheRead: 0, cacheWrite: 0, output: 0 }]) === null, 'validatePrices rejects missing model')
  ok(validatePrices([{ provider: '', model: 'm', input: 1, cacheRead: 0, cacheWrite: 0, output: 0 }]) === null, 'validatePrices rejects empty provider')
  ok(validatePrices([{ provider: 'p', model: 'm', currency: 'TOOLONGCODE', input: 1, cacheRead: 0, cacheWrite: 0, output: 0 }]) === null, 'validatePrices rejects long currency')
  ok(validatePrices([{ provider: '__proto__', model: 'm', input: 1, cacheRead: 0, cacheWrite: 0, output: 0 }]) === null, 'validatePrices rejects __proto__ provider')
  ok(validatePrices('nope') === null, 'validatePrices rejects non-array')
  ok(validatePrices(null) === null, 'validatePrices rejects null')
  const empty = validatePrices([])
  ok(Array.isArray(empty) && empty.length === 0, 'validatePrices accepts empty table')
}

// --- parseNvidiaSmi: nvidia-smi csv,noheader,nounits -> gpu rows -------
{
  const rows = parseNvidiaSmi('0, NVIDIA GeForce GT 1030, 50, 36, N/A, N/A\n1, Tesla V100-SXM2-16GB, 53, 0, 49.11, N/A')
  ok(Array.isArray(rows), 'parseNvidiaSmi returns array')
  eq(rows.length, 2, 'parseNvidiaSmi keeps both valid rows')
  eq(rows[0].index, 0, 'parseNvidiaSmi row0 index')
  eq(rows[0].name, 'NVIDIA GeForce GT 1030', 'parseNvidiaSmi row0 name trimmed')
  eq(rows[0].tempC, 50, 'parseNvidiaSmi row0 tempC')
  eq(rows[0].utilPct, 36, 'parseNvidiaSmi row0 utilPct')
  eq(rows[0].powerW, null, 'parseNvidiaSmi row0 powerW N/A -> null')
  eq(rows[0].fanPct, null, 'parseNvidiaSmi row0 fanPct N/A -> null')
  eq(rows[1].index, 1, 'parseNvidiaSmi row1 index')
  eq(rows[1].name, 'Tesla V100-SXM2-16GB', 'parseNvidiaSmi row1 name')
  eq(rows[1].tempC, 53, 'parseNvidiaSmi row1 tempC')
  eq(rows[1].utilPct, 0, 'parseNvidiaSmi row1 utilPct zero kept')
  eq(rows[1].powerW, 49.11, 'parseNvidiaSmi row1 powerW float')
  eq(rows[1].fanPct, null, 'parseNvidiaSmi row1 fanPct N/A -> null')
}
{
  const junk = parseNvidiaSmi('badline\n2, X, abc, 1, 2, 3\n3, Y, 200, 1, 1, 1\n4, Z, -5, 1, 1, 1\ntemp, usage, 44, 1, 1, 1\n5, W, 44, N/A, 12.5, 30')
  eq(junk.length, 1, 'parseNvidiaSmi drops junk / out-of-range rows')
  eq(junk[0] && junk[0].index, 5, 'parseNvidiaSmi surviving row index')
  eq(junk[0] && junk[0].utilPct, null, 'parseNvidiaSmi junk utilPct N/A -> null')
  eq(junk[0] && junk[0].powerW, 12.5, 'parseNvidiaSmi junk powerW float')
  eq(junk[0] && junk[0].fanPct, 30, 'parseNvidiaSmi junk fanPct int')
  eq(parseNvidiaSmi('0, A, 44, 10, 20.5, 30\r\n').length, 1, 'parseNvidiaSmi handles CRLF')
  eq(parseNvidiaSmi('').length, 0, 'parseNvidiaSmi empty stdout')
  eq(parseNvidiaSmi(null).length, 0, 'parseNvidiaSmi null stdout')
  eq(parseNvidiaSmi(undefined).length, 0, 'parseNvidiaSmi undefined stdout')
}

// --- estTokens: CJK ≈1 token/char, other ≈0.25 token/char --------------
{
  const v = __mm.estTokens('你好 world')
  ok(Math.abs(v - 3.25) < 1e-9, `estTokens('你好 world') ≈ 3.25 got=${v}`)
  eq(__mm.estTokens(''), 0, 'estTokens empty string')
  eq(__mm.estTokens(null), 0, 'estTokens null')
  eq(__mm.estTokens(undefined), 0, 'estTokens undefined')
  eq(__mm.estTokens(42), 0, 'estTokens non-string')
  eq(__mm.estTokens('漢あア￦'), 4, 'estTokens CJK/fullwidth each 1')
  ok(Math.abs(__mm.estTokens('a b') - 0.5) < 1e-9, 'estTokens whitespace not counted')
}

if (failures > 0) {
  console.log(`FAIL host-test: ${failures} assertion(s) failed`)
  process.exit(1)
}
console.log('OK host-test')
process.exit(0)
