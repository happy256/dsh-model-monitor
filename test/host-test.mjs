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

// --- isPeakTime: Beijing fixed +8h, 2026-2027 statutory holidays --------
{
  const { isPeakTime, HOLIDAYS } = __mm
  eq(isPeakTime(Date.UTC(2026, 6, 1, 2, 0)), true, 'isPeakTime Wed 10:00 Beijing')
  eq(isPeakTime(Date.UTC(2026, 6, 1, 5, 0)), false, 'isPeakTime 13:00 lunch gap')
  eq(isPeakTime(Date.UTC(2026, 6, 1, 1, 0)), true, 'isPeakTime 09:00 left-closed')
  eq(isPeakTime(Date.UTC(2026, 6, 1, 4, 0)), false, 'isPeakTime 12:00 right-open')
  eq(isPeakTime(Date.UTC(2026, 6, 1, 10, 0)), false, 'isPeakTime 18:00 right-open')
  eq(isPeakTime(Date.UTC(2026, 9, 1, 2, 0)), false, 'isPeakTime 2026-10-01 Beijing holiday')
  eq(isPeakTime(Date.UTC(2026, 9, 30, 2, 0)), true, 'isPeakTime 2026-10-30 Beijing Fri is a peak workday')
  eq(isPeakTime(Date.UTC(2026, 6, 3, 2, 0)), true, 'isPeakTime 2026-07-03 Fri 10:00 is a peak workday')
  eq(isPeakTime(Date.UTC(2026, 6, 4, 2, 0)), false, 'isPeakTime Saturday 10:00')
  eq(isPeakTime(Date.UTC(2027, 1, 5, 2, 0)), false, 'isPeakTime 2027-02-06 Spring Festival')
  eq(isPeakTime('2026-07-01T10:00:00Z'), false, 'isPeakTime non-number')
  eq(isPeakTime(Number.NaN), false, 'isPeakTime NaN')
  eq(HOLIDAYS.size, 62, 'HOLIDAYS has 62 entries')
  ok(HOLIDAYS.has('2026-02-23') && HOLIDAYS.has('2026-05-05') && HOLIDAYS.has('2027-06-09') && HOLIDAYS.has('2027-10-07'), 'HOLIDAYS spot checks')
  ok(!HOLIDAYS.has('2026-07-03'), 'HOLIDAYS keeps ordinary workdays out')
  eq(__mm.bjDateParts(Date.UTC(2026, 6, 1, 16, 30)).d, 2, 'bjDateParts rolls over to the next Beijing day')
}

// --- pk sub-bucket: peak calls fold the same increment into cell.pk ------
{
  const cell = __mm.migrateCell(__mm.emptyCell())
  ok(cell.pk === undefined, 'pk lazy: absent by default')
  // peak call
  mergeCell(cell, { in: 100, out: 40, cacheRead: 7, cacheWrite: 3, reasoning: 5 }, 200, 1000, true)
  // off-peak call
  mergeCell(cell, { in: 50, out: 10, cacheRead: 0, cacheWrite: 0, reasoning: 0 }, 300, 500, false)
  eq(cell.calls, 2, 'pk main calls')
  eq(cell.in, 150, 'pk main in')
  eq(cell.out, 50, 'pk main out')
  ok(cell.pk !== undefined, 'pk created by a peak call')
  eq(cell.pk.calls, 1, 'pk calls counts only the peak call')
  eq(cell.pk.in, 100, 'pk in')
  eq(cell.pk.out, 40, 'pk out')
  eq(cell.pk.cacheRead, 7, 'pk cacheRead')
  eq(cell.pk.cacheWrite, 3, 'pk cacheWrite')
  eq(cell.pk.reasoning, 5, 'pk reasoning')
  ok(cell.pk.in <= cell.in && cell.pk.out <= cell.out, 'pk stays a subset of main')
  // a second peak call accumulates into the existing pk bucket
  mergeCell(cell, { in: 20, out: 5, cacheRead: 1, cacheWrite: 0, reasoning: 0 }, null, null, true)
  eq(cell.pk.calls, 2, 'pk accumulates on the next peak call')
  eq(cell.pk.in, 120, 'pk in after second peak call')
  eq(cell.in, 170, 'main in after second peak call')
  // round-trip through migrateCell keeps pk (store load + /ledger serialize)
  const restored = __mm.migrateCell(cell)
  ok(restored.pk !== undefined, 'migrateCell keeps pk')
  eq(restored.pk.in, 120, 'migrateCell pk.in survives')
  eq(restored.pk.calls, 2, 'migrateCell pk.calls survives')
  ok(__mm.migrateCell({ in: 5 }).pk === undefined, 'migrateCell stays lazy without pk')
}

// --- validatePrices: optional peak tier ---------------------------------
{
  const withPeak = validatePrices([
    { provider: 'p', model: 'm', currency: 'CNY', input: 1, cacheRead: 0.02, cacheWrite: 0, output: 4, peak: { input: 2, cacheRead: 0.04, cacheWrite: 0, output: 8 } },
  ])
  ok(withPeak !== null, 'validatePrices accepts a peak tier')
  eq(withPeak && withPeak[0].peakPrices, true, 'validatePrices flags peakPrices')
  eq(withPeak && withPeak[0].peak.input, 2, 'validatePrices keeps peak input')
  eq(withPeak && withPeak[0].peak.output, 8, 'validatePrices keeps peak output')
  ok(validatePrices([{ provider: 'p', model: 'm', input: 1, cacheRead: 0, cacheWrite: 0, output: 0, peak: { input: 2, cacheRead: 0.04, cacheWrite: 0 } }]) === null, 'validatePrices rejects incomplete peak')
  ok(validatePrices([{ provider: 'p', model: 'm', input: 1, cacheRead: 0, cacheWrite: 0, output: 0, peak: { input: -1, cacheRead: 0, cacheWrite: 0, output: 0 } }]) === null, 'validatePrices rejects negative peak rate')
  ok(validatePrices([{ provider: 'p', model: 'm', input: 1, cacheRead: 0, cacheWrite: 0, output: 0, peak: 'nope' }]) === null, 'validatePrices rejects non-object peak')
  const legacy = validatePrices([{ provider: 'p', model: 'm', input: 1, cacheRead: 0, cacheWrite: 0, output: 0 }])
  ok(legacy !== null && legacy[0].peak === undefined && legacy[0].peakPrices === undefined, 'validatePrices keeps the single-tier shape')
}

// --- route guards: every webServer handler answers host admission first --
// Pure text assertions: no runtime ctx required.
{
  const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  const count = (needle) => src.split(needle).length - 1
  let guardFailures = 0
  const registers = count('ctx.webServer.register(')
  if (registers !== 5) {
    guardFailures += 1
    console.log(`FAIL route count register=${registers}`)
  }
  if (src.includes('rejected(req, res)')) {
    guardFailures += 1
    console.log('FAIL v9 rollback: guard code must be absent')
  }
  if (guardFailures > 0) {
    console.log('ROUTE_GUARDS_FAIL')
    process.exit(1)
  }
  console.log('ROUTE_GUARDS_OK')
}

{
  const { readFileSync } = await import('node:fs')
  const srcSeed = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  const seedLines = srcSeed
    .split('\n')
    .filter((line) => line.includes('seedPricesFromDays()') && !line.trimStart().startsWith('function '))
  if (seedLines.length !== 2) {
    console.log(`SEED_LAZY_FAIL: expected 2 seedPricesFromDays() call sites, found ${seedLines.length}`)
    process.exit(1)
  }
  console.log('SEED_LAZY_OK')
}

{
  const { readFileSync } = await import('node:fs')
  const srcSmi = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  const countSmi = (needle) => srcSmi.split(needle).length - 1
  const gpuBody = srcSmi.slice(srcSmi.indexOf('async function collectHwGpu'))
  const smiFailures = []
  if (countSmi('NVIDIA_SMI_CANDIDATES') < 2) {
    smiFailures.push(`NVIDIA_SMI_CANDIDATES=${countSmi('NVIDIA_SMI_CANDIDATES')}`)
  }
  if (!gpuBody.includes('for (const candidate of candidates)')) {
    smiFailures.push('collectHwGpu has no candidate loop')
  }
  if (countSmi('nvidiaSmiNextFirst') < 3) {
    smiFailures.push(`nvidiaSmiNextFirst=${countSmi('nvidiaSmiNextFirst')}`)
  }
  if (smiFailures.length > 0) {
    console.log(`SMI_FALLBACK_FAIL: ${smiFailures.join('; ')}`)
    process.exit(1)
  }
  console.log('SMI_FALLBACK_OK')
}

// --- parseLhmGpu: bundled LibreHardwareMonitor JSON -> GPU rows ---------
{
  const parse = __mm.parseLhmGpu
  let lhmFailures = 0
  const lhmEq = (a, b, label) => {
    if (!Object.is(a, b)) {
      lhmFailures += 1
      console.log(`FAIL lhm ${label} got=${JSON.stringify(a)} want=${JSON.stringify(b)}`)
    }
  }
  const two = parse('[{"name":"AMD Radeon RX 6600","bus":"GpuAmd","tempC":51.4,"utilPct":37,"powerW":null,"fanPct":1898},{"name":"Intel Arc A750","bus":"GpuIntel","tempC":44,"utilPct":0,"powerW":22.5,"fanPct":null}]')
  lhmEq(two.length, 2, 'two-element array keeps both rows')
  lhmEq(two[0] && two[0].index, 0, 'row0 index 0')
  lhmEq(two[1] && two[1].index, 1, 'row1 index 1')
  lhmEq(two[0] && two[0].name, 'AMD Radeon RX 6600', 'row0 name')
  lhmEq(two[0] && two[0].tempC, 51, 'row0 tempC rounded')
  lhmEq(two[0] && two[0].utilPct, 37, 'row0 utilPct')
  lhmEq(two[0] && two[0].powerW, null, 'row0 powerW null')
  lhmEq(two[0] && two[0].fanPct, null, 'row0 fanPct dropped (RPM)')
  lhmEq(two[1] && two[1].fanPct, null, 'row1 fanPct null')
  lhmEq(two[1] && two[1].powerW, 22.5, 'row1 powerW float kept')
  const bare = parse('{"name":"NVIDIA GeForce GT 1030","bus":"GpuNvidia","tempC":49,"utilPct":3,"powerW":null,"fanPct":1898}')
  lhmEq(bare.length, 1, 'bare single object wrapped into 1 row')
  lhmEq(bare[0] && bare[0].index, 0, 'bare object index 0')
  lhmEq(bare[0] && bare[0].tempC, 49, 'bare object tempC')
  lhmEq(bare[0] && bare[0].fanPct, null, 'bare object fanPct dropped')
  lhmEq(parse('NO_GPU_HW').length, 0, 'NO_GPU_HW -> no rows')
  lhmEq(parse('LHM_FAIL: boom').length, 0, 'LHM_FAIL -> no rows')
  lhmEq(parse('ADDTYPE_FAIL: 0x80131515').length, 0, 'ADDTYPE_FAIL -> no rows')
  lhmEq(parse('乱码 ?#(@ 乱码').length, 0, 'garbage -> no rows')
  lhmEq(parse('').length, 0, 'empty stdout -> no rows')
  lhmEq(parse(null).length, 0, 'null stdout -> no rows')
  lhmEq(parse('[{"name":"X","bus":"GpuAmd","tempC":200,"utilPct":5,"powerW":1,"fanPct":1}]').length, 0, 'tempC 200 out of range -> no rows')
  const clamped = parse('[{"name":"Y","bus":"GpuAmd","tempC":60,"utilPct":120,"powerW":null,"fanPct":null}]')
  lhmEq(clamped.length, 1, 'clamp row survives')
  lhmEq(clamped[0] && clamped[0].utilPct, 100, 'utilPct 120 clamped to 100')
  if (lhmFailures > 0) {
    console.log(`LHM_PARSE_FAIL: ${lhmFailures} assertion(s) failed`)
    process.exit(1)
  }
  console.log('LHM_PARSE_OK')
}

// --- parseCpuTempJson: CPU utilization field ---------------------------
{
  const p = __mm.parseCpuTempJson
  let utilFailures = 0
  const utilEq = (a, b, label) => {
    if (!Object.is(a, b)) {
      utilFailures += 1
      console.log(`FAIL cpu-util ${label} got=${JSON.stringify(a)} want=${JSON.stringify(b)}`)
    }
  }
  const a = p('{"tempC":66.6,"source":"wmi","utilPct":57.34}')
  utilEq(a && a.utilPct, 57.3, 'utilPct rounded to 1 decimal')
  utilEq(a && a.tempC, 66.6, 'tempC kept')
  utilEq(a && a.source, 'wmi', 'source kept')
  const hi = p('{"tempC":null,"source":null,"utilPct":120}')
  utilEq(hi && hi.utilPct, 100, 'utilPct 120 clamped to 100')
  const lo = p('{"tempC":null,"source":null,"utilPct":-3}')
  utilEq(lo && lo.utilPct, 0, 'utilPct -3 clamped to 0')
  const noTemp = p('{"tempC":null,"source":null,"utilPct":12.5}')
  utilEq(noTemp && noTemp.tempC, null, 'missing temp -> null')
  utilEq(noTemp && noTemp.utilPct, 12.5, 'utilPct kept without temp')
  utilEq(p('{"tempC":40,"source":"acpi","utilPct":"junk"}').utilPct, null, 'junk utilPct -> null')
  utilEq(p('{"tempC":40,"source":"acpi"}').utilPct, null, 'absent utilPct -> null')
  utilEq(p('no json here'), null, 'no JSON line -> null')
  utilEq(p(''), null, 'empty stdout -> null')
  if (typeof __mm.HW_CPU_SCRIPT !== 'string' || __mm.HW_CPU_SCRIPT.length < 200) {
    utilFailures += 1
    console.log('FAIL cpu-util HW_CPU_SCRIPT not exported')
  }
  if (utilFailures > 0) {
    console.log(`CPU_UTIL_FAIL: ${utilFailures} assertion(s) failed`)
    process.exit(1)
  }
  console.log('CPU_UTIL_OK')
}

// --- live probe: run HW_CPU_SCRIPT through PowerShell, expect utilPct ---
{
  const { execFile } = await import('node:child_process')
  const live = await new Promise((resolve) => {
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', __mm.HW_CPU_SCRIPT],
      { timeout: 15000, windowsHide: true, maxBuffer: 256 * 1024 },
      (error, stdout) => resolve({ error, stdout: typeof stdout === 'string' ? stdout : '' }))
  })
  const parsed = __mm.parseCpuTempJson(live.stdout)
  const v = parsed && parsed.utilPct
  if (live.error || typeof v !== 'number' || !(v >= 0)) {
    failures += 1
    console.log(`FAIL cpu-util live: err=${live.error && live.error.message ? String(live.error.message).slice(0, 80) : 'none'} parsed=${JSON.stringify(parsed)} stdout=${JSON.stringify(live.stdout.slice(0, 120))}`)
  } else {
    console.log(`CPU_UTIL_LIVE_OK util=${v} temp=${parsed.tempC} source=${parsed.source}`)
  }
}

if (failures > 0) {
  console.log(`FAIL host-test: ${failures} assertion(s) failed`)
  process.exit(1)
}
console.log('OK host-test')
process.exit(0)
