window.__ModuleLoader__.load({
  id: 'dsh-model-monitor',
  factory(require) {
    const React = require('react')
    const e = React.createElement
    const { useState, useEffect, useMemo, useRef } = React

    // Locale-bound helper used by components; rebound to ctx.locale.bind(NS) in apply().
    let T = (key) => key

    const LOCALE = {
      zh: {
        "panel": '模型监控',
        "currentModel": '当前模型',
        "idle": '空闲',
        "measuring": '测量中…',
        "inputSpeed": '输入速度',
        "outputSpeed": '输出速度',
        "periodDay": '日',
        "periodWeek": '周',
        "periodMonth": '月',
        "periodYear": '年',
        "totalTokens": 'Token 总量',
        "calls": '调用次数',
        "cost": '费用',
        "unpriced": '未配价',
        "speedRanking": '速度排名',
        "volumeRanking": '调用量排名',
        "colModel": '模型',
        "colCalls": '调用',
        "colTokens": 'Tokens',
        "colCost": '费用',
        "colInTokS": '输入 tok/s',
        "colOutTokS": '输出 tok/s',
        "samples": '样本',
        "prices": '价格',
        "per1M": '每 1M tokens 单价',
        "save": '保存',
        "saved": '已保存',
        "saveFailed": '保存失败',
        "approxNote": '速度为近似口径：输入按首 token 前窗口估算，输出按 token 流窗口估算',
        "historyNote": '按所选周期统计',
        "loopbackNote": '数据接口仅监听本机回环',
        "trend": '趋势',
        "last30": '最近30次',
        "hardware": '硬件温度',
        "cpuTemp": 'CPU 温度',
        "cpuUtil": 'CPU 使用率',
        "cpuUtilNa": '使用率不可读',
        "gpuTemp": 'GPU 温度',
        "na": 'N/A',
        "util": '利用率',
        "power": '功耗',
        "cpuNaNote": '本机 CPU 温度不可读（需管理员权限或 LibreHardwareMonitor WMI 服务）',
        "noCallsCost": '本周期无调用',
        "gpuNoSensorNote": '已探到显卡，但其驱动未暴露温度传感器（硬件限制）',
        "hwStale": '采集已停止',
        "activeNow": '进行中',
        "legendTokens": 'Token 量',
        "legendSpeed": '平均输出速度',
        "metricTokens": 'Token 量',
        "metricCost": '费用',
        "estNote": '流式估算值',
        "prefilling": 'prefill 中…',
        "lastCallNote": '上次调用',
        "detailTitle": '详情',
        "collapse": '收起',
        "clickForDetail": '点击查看明细',
        "noActive": '当前没有进行中的调用',
        "noData": '暂无数据',
        "peakNote": '峰谷计价：高峰=北京时间周一至周五 9-12、14-18（法定节假日为空闲），按调用完成时刻；2026-2027 节假日表已内置；旧数据无法拆分峰谷，按峰价保守计',
        "offPeakGroup": '空闲(低谷)',
        "peakGroup": '高峰',
        "colPriceIn": '输入',
        "colPriceCacheR": '缓存命中',
        "colPriceCacheW": '缓存写',
        "colPriceOut": '输出',
        "addPeakRow": '+ 高峰档',
      },
      en: {
        panel: 'Model Monitor',
        currentModel: 'Current model',
        idle: 'Idle',
        measuring: 'Measuring…',
        inputSpeed: 'Input speed',
        outputSpeed: 'Output speed',
        periodDay: 'Day',
        periodWeek: 'Week',
        periodMonth: 'Month',
        periodYear: 'Year',
        totalTokens: 'Total tokens',
        calls: 'Calls',
        cost: 'Cost',
        unpriced: 'Unpriced',
        speedRanking: 'Speed ranking',
        volumeRanking: 'Volume ranking',
        colModel: 'Model',
        colCalls: 'Calls',
        colTokens: 'Tokens',
        colCost: 'Cost',
        colInTokS: 'Input tok/s',
        colOutTokS: 'Output tok/s',
        samples: 'Samples',
        prices: 'Prices',
        per1M: 'Price per 1M tokens',
        save: 'Save',
        saved: 'Saved',
        saveFailed: 'Save failed',
        approxNote: 'Speeds are approximate: input is estimated from the window before the first token, output from the token stream window',
        historyNote: 'aggregated for the selected period',
        loopbackNote: 'The data API listens on loopback only',
        trend: 'Trend',
        last30: 'last 30 calls',
        hardware: 'Hardware',
        cpuTemp: 'CPU temperature',
        cpuUtil: 'CPU usage',
        cpuUtilNa: 'usage unavailable',
        gpuTemp: 'GPU temperature',
        na: 'N/A',
        util: 'Util',
        power: 'Power',
        cpuNaNote: 'CPU temperature unavailable (needs admin or LibreHardwareMonitor WMI)',
        noCallsCost: 'no calls in range',
        gpuNoSensorNote: 'GPU detected, but its driver exposes no temperature sensor (hardware limitation)',
        hwStale: 'Collection stopped',
        activeNow: 'active',
        legendTokens: 'Tokens',
        legendSpeed: 'Avg output speed',
        metricTokens: 'Tokens',
        metricCost: 'Cost',
        estNote: 'live estimate',
        prefilling: 'prefilling…',
        lastCallNote: 'last call',
        detailTitle: 'Detail',
        collapse: 'collapse',
        clickForDetail: 'click for details',
        noActive: 'no active calls',
        noData: 'no data',
        peakNote: 'Peak/off-peak pricing: peak = Beijing time Mon-Fri 9-12 and 14-18 (statutory holidays count as off-peak), judged at call completion; the 2026-2027 holiday table is built in; legacy data cannot be split and is billed at the peak rate',
        offPeakGroup: 'Off-peak',
        peakGroup: 'Peak',
        colPriceIn: 'Input',
        colPriceCacheR: 'Cache hit',
        colPriceCacheW: 'Cache write',
        colPriceOut: 'Output',
        addPeakRow: '+ peak rates',
      },
    }

    // ---------------- pure helpers ----------------

    const pad2 = (n) => String(n).padStart(2, '0')
    const dayKey = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate())
    const addDays = (d, n) => {
      const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
      x.setDate(x.getDate() + n)
      return x
    }
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

    function computeRange(period, now) {
      const today = new Date(now)
      let start
      if (period === 'week') {
        const dow = today.getDay()
        start = addDays(today, -(dow === 0 ? 6 : dow - 1))
      } else if (period === 'month') {
        start = new Date(today.getFullYear(), today.getMonth(), 1)
      } else if (period === 'year') {
        start = new Date(today.getFullYear(), 0, 1)
      } else {
        start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
      }
      return { from: dayKey(start), to: dayKey(today) }
    }

    // Ledger fetch window: trend buckets may start earlier than the period window.
    function ledgerRange(period, now) {
      const r = computeRange(period, now)
      if (period === 'day') return { from: dayKey(addDays(new Date(now), -13)), to: r.to }
      return r
    }

    // Bucket specs: { label, keys:[dates] }; year buckets use { label, month:'YYYY-MM' }.
    function buildBuckets(period, now) {
      const today = new Date(now)
      const buckets = []
      if (period === 'day') {
        for (let i = 13; i >= 0; i--) {
          const d = addDays(today, -i)
          buckets.push({ label: d.getMonth() + 1 + '/' + d.getDate(), keys: [dayKey(d)] })
        }
      } else if (period === 'week') {
        const dow = today.getDay()
        const mon = addDays(today, -(dow === 0 ? 6 : dow - 1))
        for (let i = 0; i < 7; i++) {
          const d = addDays(mon, i)
          buckets.push({ label: d.getMonth() + 1 + '/' + d.getDate(), keys: [dayKey(d)] })
        }
      } else if (period === 'month') {
        const dim = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
        for (let i = 1; i <= dim; i++) {
          const d = new Date(today.getFullYear(), today.getMonth(), i)
          buckets.push({ label: String(i), keys: [dayKey(d)] })
        }
      } else {
        for (let m = 1; m <= 12; m++) buckets.push({ label: String(m), month: today.getFullYear() + '-' + pad2(m) })
      }
      return buckets
    }

    // costByDate: optional Map<date, { cost, currency }> built with cellCost so the
    // trend cost bars share the exact same per-row cost source as the totals card.
    function mergeBuckets(period, now, days, costByDate) {
      const cells = new Map()
      for (const d of days || []) {
        let tokens = 0
        let dts = 0
        let dms = 0
        for (const row of d.models || []) {
          const c = row.cell || {}
          tokens += num(c.in) + num(c.out) + num(c.cacheRead) + num(c.cacheWrite)
          dts += num(c.decodeTokSum)
          dms += num(c.decodeMsSum)
        }
        cells.set(d.date, { tokens, dts, dms })
      }
      return buildBuckets(period, now).map((b) => {
        let tokens = 0
        let dts = 0
        let dms = 0
        let cost = 0
        let currency = ''
        if (b.month) {
          for (const [date, v] of cells) {
            if (date.indexOf(b.month) === 0) {
              tokens += v.tokens
              dts += v.dts
              dms += v.dms
            }
          }
          if (costByDate) {
            for (const [date, v] of costByDate) {
              if (date.indexOf(b.month) === 0) {
                cost += v.cost
                currency = currency || v.currency
              }
            }
          }
        } else {
          for (const k of b.keys) {
            const v = cells.get(k)
            if (v) {
              tokens += v.tokens
              dts += v.dts
              dms += v.dms
            }
          }
          if (costByDate) {
            for (const k of b.keys) {
              const v = costByDate.get(k)
              if (v) {
                cost += v.cost
                currency = currency || v.currency
              }
            }
          }
        }
        return { label: b.label, tokens, speed: dms > 0 ? (dts * 1000) / dms : null, cost, currency }
      })
    }

    // Aggregate ledger rows dated >= fromDate into per-model rows.
    function aggregateModels(days, fromDate) {
      const map = new Map()
      for (const d of days || []) {
        if (d.date < fromDate) continue
        for (const row of d.models || []) {
          if (!row || typeof row.provider !== 'string' || typeof row.model !== 'string') continue
          const k = row.provider + '\u0000' + row.model
          let r = map.get(k)
          if (!r) {
            r = {
              provider: row.provider,
              model: row.model,
              calls: 0,
              in: 0,
              out: 0,
              cacheRead: 0,
              cacheWrite: 0,
              reasoning: 0,
              decodeMsSum: 0,
              decodeTokSum: 0,
              ttftMsSum: 0,
              prefillTokSum: 0,
              samples: 0,
              // peak sub-bucket totals over the cells that carry one (pk*), and
              // the totals of the cells written before peak tracking existed
              // (np*, billed at the peak rate as a conservative upper bound).
              pkIn: 0,
              pkOut: 0,
              pkCacheRead: 0,
              pkCacheWrite: 0,
              npIn: 0,
              npOut: 0,
              npCacheRead: 0,
              npCacheWrite: 0,
              hasPk: false,
            }
            map.set(k, r)
          }
          const c = row.cell || {}
          r.calls += num(c.calls)
          r.in += num(c.in)
          r.out += num(c.out)
          r.cacheRead += num(c.cacheRead)
          r.cacheWrite += num(c.cacheWrite)
          r.reasoning += num(c.reasoning)
          r.decodeMsSum += num(c.decodeMsSum)
          r.decodeTokSum += num(c.decodeTokSum)
          r.ttftMsSum += num(c.ttftMsSum)
          r.prefillTokSum += num(c.prefillTokSum)
          r.samples += num(c.decodeMsN)
          const pk = c.pk !== null && typeof c.pk === 'object' ? c.pk : null
          if (pk) {
            r.hasPk = true
            r.pkIn += num(pk.in)
            r.pkOut += num(pk.out)
            r.pkCacheRead += num(pk.cacheRead)
            r.pkCacheWrite += num(pk.cacheWrite)
          } else {
            r.npIn += num(c.in)
            r.npOut += num(c.out)
            r.npCacheRead += num(c.cacheRead)
            r.npCacheWrite += num(c.cacheWrite)
          }
        }
      }
      const rows = []
      for (const r of map.values()) {
        rows.push({
          provider: r.provider,
          model: r.model,
          calls: r.calls,
          in: r.in,
          out: r.out,
          cacheRead: r.cacheRead,
          cacheWrite: r.cacheWrite,
          reasoning: r.reasoning,
          tokens: r.in + r.out + r.cacheRead + r.cacheWrite,
          samples: r.samples,
          inTokS: r.ttftMsSum > 0 ? (r.prefillTokSum * 1000) / r.ttftMsSum : null,
          outTokS: r.decodeMsSum > 0 ? (r.decodeTokSum * 1000) / r.decodeMsSum : null,
          pkIn: r.pkIn,
          pkOut: r.pkOut,
          pkCacheRead: r.pkCacheRead,
          pkCacheWrite: r.pkCacheWrite,
          npIn: r.npIn,
          npOut: r.npOut,
          npCacheRead: r.npCacheRead,
          npCacheWrite: r.npCacheWrite,
          hasPk: r.hasPk,
        })
      }
      return rows
    }

    function priceKey(provider, model) {
      return provider + '\u0000' + model
    }

    function priceMap(prices) {
      const map = new Map()
      for (const p of prices || []) {
        if (!p || typeof p.provider !== 'string' || typeof p.model !== 'string') continue
        if (
          Number.isFinite(p.input) &&
          Number.isFinite(p.cacheRead) &&
          Number.isFinite(p.cacheWrite) &&
          Number.isFinite(p.output) &&
          p.input >= 0 &&
          p.cacheRead >= 0 &&
          p.cacheWrite >= 0 &&
          p.output >= 0
        ) {
          map.set(priceKey(p.provider, p.model), p)
        }
      }
      return map
    }

    // A peak-priced row needs all four peak rates as well, otherwise the row
    // falls back to the single-tier calculation.
    function peakRates(p) {
      if (p.peakPrices !== true) return null
      const pk = p.peak
      if (!pk || typeof pk !== 'object') return null
      if (
        !Number.isFinite(pk.input) ||
        !Number.isFinite(pk.cacheRead) ||
        !Number.isFinite(pk.cacheWrite) ||
        !Number.isFinite(pk.output) ||
        pk.input < 0 ||
        pk.cacheRead < 0 ||
        pk.cacheWrite < 0 ||
        pk.output < 0
      ) {
        return null
      }
      return pk
    }

    // The price row must carry all four prices, otherwise null (unpriced).
    function cellCost(row, pm) {
      const p = pm.get(priceKey(row.provider, row.model))
      if (!p) return null
      const currency = typeof p.currency === 'string' ? p.currency : 'CNY'
      const pk = peakRates(p)
      if (pk) {
        // Peak part = tokens recorded in the peak sub-bucket + tokens of the
        // legacy cells that have no pk at all (conservative upper bound);
        // everything else is billed at the off-peak rate.
        const peakIn = num(row.pkIn) + num(row.npIn)
        const peakCacheRead = num(row.pkCacheRead) + num(row.npCacheRead)
        const peakCacheWrite = num(row.pkCacheWrite) + num(row.npCacheWrite)
        const peakOut = num(row.pkOut) + num(row.npOut)
        const off = (total, peak) => Math.max(0, num(total) - peak)
        const cost =
          (peakIn * pk.input +
            off(row.in, peakIn) * p.input +
            peakCacheRead * pk.cacheRead +
            off(row.cacheRead, peakCacheRead) * p.cacheRead +
            peakCacheWrite * pk.cacheWrite +
            off(row.cacheWrite, peakCacheWrite) * p.cacheWrite +
            peakOut * pk.output +
            off(row.out, peakOut) * p.output) /
          1e6
        return { cost, currency }
      }
      const cost =
        (num(row.in) * p.input + num(row.cacheRead) * p.cacheRead + num(row.cacheWrite) * p.cacheWrite + num(row.out) * p.output) / 1e6
      return { cost, currency }
    }

    function weightedRecentSpeed(recent, kind) {
      let tok = 0
      let ms = 0
      for (const r of recent || []) {
        const m = num(kind === 'in' ? r.ttftMs : r.decodeMs)
        if (m > 0) {
          tok += num(kind === 'in' ? r.in : r.out)
          ms += m
        }
      }
      return ms > 0 ? (tok * 1000) / ms : null
    }

    function sortRows(rows, key, dir) {
      const s = rows.slice()
      s.sort((a, b) => {
        const av = a[key]
        const bv = b[key]
        if (av === null || av === undefined) return 1
        if (bv === null || bv === undefined) return -1
        if (typeof av === 'string' || typeof bv === 'string') return dir * String(av).localeCompare(String(bv))
        return dir * (av - bv)
      })
      return s
    }

    // ---------------- formatting ----------------

    function fmtTokens(v) {
      if (v === null || v === undefined || !Number.isFinite(v)) return '—'
      const a = Math.abs(v)
      if (a < 1e4) return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      if (a < 1e6) return (v / 1e3).toFixed(1) + 'k'
      return (v / 1e6).toFixed(1) + 'M'
    }

    function fmtSpeed(v) {
      if (v === null || v === undefined || !Number.isFinite(v)) return '—'
      return v.toFixed(1)
    }

    function fmtCost(v, currency) {
      if (v === null || v === undefined || !Number.isFinite(v)) return null
      let s = v.toFixed(4).replace(/0+$/, '')
      if (s.endsWith('.')) s = s.slice(0, -1)
      const dot = s.indexOf('.')
      const frac = dot < 0 ? '' : s.slice(dot + 1)
      if (frac.length < 2) s += frac.length === 0 ? '.00' : '0'
      return (currency ? currency + ' ' : '') + s
    }

    // HH:MM:SS clock stamp for the detail tables.
    function fmtTime(t) {
      const d = new Date(num(t))
      return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds())
    }

    const degText = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) + '°C' : '—')

    // Shared props for a clickable card: clicking toggles the detail panel of its row.
    function clickable(id, detail, toggle) {
      return {
        class: 'dshmm-card dshmm-clickable' + (detail === id ? ' dshmm-card-on' : ''),
        title: T('clickForDetail'),
        role: 'button',
        tabIndex: 0,
        onClick: () => toggle(id),
        onKeyDown: (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault()
            toggle(id)
          }
        },
      }
    }

    // Detail panel: card-shaped panel, title row + close button + one table.
    function DetailPanel({ title, cols, rows, empty, note, onClose }) {
      const body =
        rows.length === 0
          ? e('tbody', {}, e('tr', {}, e('td', { colSpan: cols.length, class: 'dshmm-sub dshmm-gray' }, empty)))
          : e('tbody', {}, rows.map((cells, i) => e('tr', { key: i }, cells.map((c, j) => e('td', { key: j }, c)))))
      return e('div', { class: 'dshmm-card dshmm-detail' },
        e('div', { class: 'dshmm-detail-head' },
          e('span', { class: 'dshmm-detail-title' }, T('detailTitle') + ' · ' + title),
          e('button', { class: 'dshmm-detail-close', title: T('collapse'), onClick: () => onClose() }, '×')
        ),
        note ? note : null,
        e('table', { class: 'dshmm-table dshmm-t-detail' },
          e('thead', {}, e('tr', {}, cols.map((c) => e('th', { key: c }, c)))),
          body
        )
      )
    }

    // ---------------- style ----------------

    const CSS = [
      '.dshmm-page{max-width:1000px;margin:0 auto;padding:22px 20px;display:flex;flex-direction:column;gap:18px;height:100%;overflow-y:auto;box-sizing:border-box}',
      '.dshmm-header{display:flex;align-items:center;gap:10px}',
      '.dshmm-title{font-size:22px;font-weight:700;letter-spacing:-0.01em}',
      '.dshmm-dot{width:9px;height:9px;border-radius:50%;background:rgba(255,255,255,.22)}',
      '.dshmm-dot-ok{background:#57c26b;box-shadow:0 0 6px rgba(87,194,107,.8)}',
      '.dshmm-live-pill{display:inline-flex;align-items:center;gap:6px;font-size:11px;padding:3px 10px;border-radius:999px;background:rgba(87,194,107,.12);color:#57c26b;margin-left:auto}',
      '.dshmm-live-dot{width:7px;height:7px;border-radius:50%;background:#57c26b;animation:dshmm-pulse 1.2s ease-in-out infinite}',
      '@keyframes dshmm-pulse{0%,100%{opacity:.45}50%{opacity:1}}',
      '.dshmm-cardrow{display:flex;flex-wrap:wrap;gap:12px}',
      '.dshmm-card{flex:1 1 220px;background:linear-gradient(165deg,rgba(255,255,255,.09),rgba(255,255,255,.035));border:1px solid rgba(255,255,255,.10);border-radius:14px;padding:14px 16px;box-shadow:0 1px 3px rgba(0,0,0,.18);transition:transform .15s ease,box-shadow .15s ease;animation:dshmm-in .3s ease-out}',
      '.dshmm-card:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(0,0,0,.22)}',
      '@keyframes dshmm-in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}',
      '.dshmm-cardtitle{font-size:11px;opacity:.55;margin-bottom:8px;text-transform:uppercase;letter-spacing:.07em}',
      '.dshmm-big{font-size:30px;font-weight:700;line-height:1.2;color:#4ea1ff;font-variant-numeric:tabular-nums;letter-spacing:-0.02em}',
      '.dshmm-big-out{color:#57c26b}',
      '.dshmm-unit{font-size:13px;font-weight:500;opacity:.5;margin-left:4px;letter-spacing:0}',
      '.dshmm-sub{font-size:12px;opacity:.6;margin-top:5px;font-variant-numeric:tabular-nums}',
      '.dshmm-gray{opacity:.45}',
      '.dshmm-modelrow{display:flex;align-items:center;gap:8px;font-size:13px;padding:3px 0;flex-wrap:wrap}',
      '.dshmm-modelpill{display:inline-block;background:rgba(78,161,255,.14);color:#4ea1ff;border-radius:7px;padding:2px 8px;font-size:12px;font-weight:600}',
      '.dshmm-phase{font-size:11px;padding:1px 7px;border-radius:999px}',
      '.dshmm-phase-prefill{background:rgba(224,160,48,.14);color:#e0a030}',
      '.dshmm-phase-decode{background:rgba(87,194,107,.14);color:#57c26b}',
      '.dshmm-seg{display:inline-flex;gap:2px;padding:3px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.10);border-radius:12px;width:fit-content}',
      '.dshmm-segbtn{padding:6px 16px;background:transparent;border:0;border-radius:9px;color:inherit;cursor:pointer;font:inherit;font-size:13px;opacity:.65;transition:background .12s,opacity .12s}',
      '.dshmm-segbtn:hover{opacity:.95}',
      '.dshmm-segbtn-on{background:linear-gradient(160deg,#5aabff,#3d8fe6);color:#fff;opacity:1;box-shadow:0 1px 4px rgba(61,143,230,.5)}',
      '.dshmm-chart{display:block}',
      '.dshmm-chart text{fill:currentColor;opacity:.5;font-size:10px}',
      '.dshmm-chart rect.bar{transition:opacity .12s}',
      '.dshmm-chart rect.bar:hover{opacity:.92}',
      '.dshmm-spark{display:block;margin-top:6px}',
      '.dshmm-legend{display:flex;gap:14px;font-size:11px;opacity:.65;margin:2px 0 4px}',
      '.dshmm-legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}',
      '.dshmm-table{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}',
      '.dshmm-table th,.dshmm-table td{border-bottom:1px solid rgba(255,255,255,.09);padding:7px 8px;text-align:right;white-space:nowrap}',
      '.dshmm-table th:first-child,.dshmm-table td:first-child{text-align:left}',
      '.dshmm-table th{cursor:pointer;user-select:none;opacity:.7;font-weight:600;font-size:12px}',
      '.dshmm-table th:hover{opacity:1}',
      '.dshmm-table tbody tr{transition:background .1s}',
      '.dshmm-table tbody tr:hover{background:rgba(255,255,255,.045)}',
      '.dshmm-mp{display:flex;flex-direction:column;line-height:1.3}',
      '.dshmm-mp small{font-size:10px;opacity:.5}',
      '.dshmm-bar{display:inline-block;height:4px;border-radius:2px;background:linear-gradient(90deg,#3d8fe6,#5aabff);vertical-align:2px;margin-left:6px;min-width:2px}',
      '.dshmm-bar-green{background:linear-gradient(90deg,#3fa85c,#57c26b)}',
      '.dshmm-tempbar{height:4px;border-radius:2px;background:rgba(255,255,255,.1);margin-top:8px;overflow:hidden}',
      '.dshmm-tempbar i{display:block;height:100%;border-radius:2px}',
      '.dshmm-clickable{cursor:pointer}',
      '.dshmm-card-on{border-color:rgba(78,161,255,.55);box-shadow:0 0 0 2px rgba(78,161,255,.22),0 4px 12px rgba(0,0,0,.22)}',
      '.dshmm-detail{margin-top:2px}',
      '.dshmm-detail-head{display:flex;align-items:center;gap:8px;margin-bottom:8px}',
      '.dshmm-detail-title{font-size:12px;opacity:.65;text-transform:uppercase;letter-spacing:.07em;font-weight:600}',
      '.dshmm-detail-close{margin-left:auto;background:transparent;border:0;color:inherit;cursor:pointer;font:inherit;font-size:14px;opacity:.6;padding:2px 6px;border-radius:6px}',
      '.dshmm-detail-close:hover{opacity:1;background:rgba(255,255,255,.08)}',
      '.dshmm-details summary{cursor:pointer;font-weight:600;font-size:14px;margin-bottom:8px}',
      '.dshmm-pricerow{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.07)}',
      '.dshmm-pricerow .name{flex:1 1 200px;min-width:160px;font-size:13px}',
      '.dshmm-priceinput{width:88px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:8px;color:inherit;padding:5px 7px;font:inherit;font-size:12px}',
      '.dshmm-priceinput:focus{outline:none;border-color:#4ea1ff;box-shadow:0 0 0 2px rgba(78,161,255,.25)}',
      '.dshmm-priceblock{margin:10px 0;padding:10px 12px;border:1px solid rgba(128,140,160,.25);border-radius:10px;max-width:640px}',
      '.dshmm-pricegrid{display:grid;grid-template-columns:64px repeat(4,minmax(72px,116px));gap:6px 10px;align-items:center;margin-top:6px}',
      '.dshmm-pricecolhead{font-size:11px;opacity:.55;text-align:right}',
      '.dshmm-peaklabel{font-size:12px;opacity:.7}',
      '.dshmm-pricegrid .dshmm-priceinput{width:100%;text-align:right}',
      '.dshmm-addpeak{font-size:12px;padding:3px 10px;border-radius:6px;border:1px dashed rgba(78,161,255,.5);background:transparent;color:#4ea1ff;cursor:pointer}',
      '.dshmm-savebtn{padding:7px 18px;border:0;border-radius:10px;background:linear-gradient(160deg,#5aabff,#3d8fe6);color:#fff;cursor:pointer;font:inherit;font-weight:600;margin-top:12px;box-shadow:0 1px 4px rgba(61,143,230,.4);transition:filter .12s}',
      '.dshmm-savebtn:hover{filter:brightness(1.1)}',
      '.dshmm-savestatus{font-size:12px;opacity:.7;margin-left:10px}',
      '.dshmm-notes{font-size:11px;opacity:.45;display:flex;flex-direction:column;gap:4px;line-height:1.5}',
      '.dshmm-warm{color:#e0a030}',
      '.dshmm-hot{color:#e06050}',
      '.dshmm-cool{color:#57c26b}',
      '.dshmm-muted{opacity:.5}',
      '.dshmm-section-title{font-size:12px;opacity:.6;margin:6px 0 2px;text-transform:uppercase;letter-spacing:.08em;font-weight:600}',
      '.dshmm-table{table-layout:fixed;width:100%}',
      '.dshmm-t-speed col.c-model{width:auto}',
      '.dshmm-t-speed col.c-num{width:140px}',
      '.dshmm-t-speed col.c-samp{width:76px}',
      '.dshmm-t-vol col.c-model{width:auto}',
      '.dshmm-t-vol col.c-calls{width:88px}',
      '.dshmm-t-vol col.c-tok{width:150px}',
      '.dshmm-t-vol col.c-cost{width:120px}',
      '.dshmm-t-detail{table-layout:auto}',
      '.dshmm-table th.num,.dshmm-table td.num{text-align:right}',
      '.dshmm-table td.num{white-space:nowrap;font-variant-numeric:tabular-nums}',
      '.dshmm-track{display:inline-block;width:56px;height:4px;border-radius:2px;background:rgba(128,140,160,.18);vertical-align:middle;margin-left:8px;overflow:hidden}',
      '.dshmm-track i{display:block;height:100%;border-radius:2px;background:linear-gradient(90deg,#3d8fe6,#5aabff)}',
      '.dshmm-track i.green{background:linear-gradient(90deg,#3fa85c,#57c26b)}',
      '@media (prefers-color-scheme: light){',
      '.dshmm-card{background:linear-gradient(165deg,rgba(255,255,255,.92),rgba(244,246,250,.7));border-color:rgba(0,0,0,.08);box-shadow:0 1px 3px rgba(0,0,0,.06)}',
      '.dshmm-card:hover{box-shadow:0 4px 12px rgba(0,0,0,.10)}',
      '.dshmm-table th,.dshmm-table td{border-color:rgba(0,0,0,.10)}',
      '.dshmm-table tbody tr:hover{background:rgba(0,0,0,.035)}',
      '.dshmm-seg{background:rgba(0,0,0,.04);border-color:rgba(0,0,0,.10)}',
      '.dshmm-dot{background:rgba(0,0,0,.18)}',
      '.dshmm-tempbar{background:rgba(0,0,0,.08)}',
      '.dshmm-track{background:rgba(0,0,0,.10)}',
      '.dshmm-detail-close:hover{background:rgba(0,0,0,.06)}',
      '.dshmm-priceinput{background:#fff;border-color:rgba(0,0,0,.15)}',
      '}',
    ].join('\n')

    function useStyle() {
      useEffect(() => {
        let s = document.getElementById('dsh-mm-style')
        if (!s) {
          s = document.createElement('style')
          s.id = 'dsh-mm-style'
          document.head.appendChild(s)
        }
        s.textContent = CSS
      }, [])
    }

    function Icon() {
      return e(
        'svg',
        { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' },
        e('path', { d: 'M3 17l5-6 4 4 6-8' }),
        e('path', { d: 'M3 21h18' })
      )
    }

    // ---------------- charts ----------------

    function Sparkline({ values, color }) {
      const vals = []
      for (const v of values || []) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) vals.push(v)
      }
      if (vals.length < 2) return null
      let max = 0
      for (const v of vals) if (v > max) max = v
      if (!(max > 0)) return null
      const pts = vals
        .map((v, i) => {
          const x = 2 + (i / (vals.length - 1)) * 236
          const y = 46 - (v / max) * 42
          return x.toFixed(1) + ',' + y.toFixed(1)
        })
        .join(' ')
      return e('svg', { viewBox: '0 0 240 48', width: '100%', height: 48, preserveAspectRatio: 'none', class: 'dshmm-spark' },
        e('polyline', { points: pts, fill: 'none', stroke: color, strokeWidth: 1.5, vectorEffect: 'non-scaling-stroke' })
      )
    }

    // Cost axis label: currency prefix on the top tick only; integers keep no decimals.
    function fmtCostTick(v, currency, top) {
      const s = Number.isInteger(v) ? String(v) : v.toFixed(v < 0.1 ? 3 : 2)
      return (top && currency ? currency + ' ' : '') + s
    }

    function TrendChart({ buckets, metric }) {
      const W = 720
      const H = 220
      const padL = 50
      const padR = 54
      const padT = 14
      const padB = 26
      const n = buckets.length
      if (!n) return null
      const costMode = metric === 'cost'
      let maxCost = 0
      let costCurrency = ''
      if (costMode) {
        for (const b of buckets) {
          const c = typeof b.cost === 'number' && Number.isFinite(b.cost) ? b.cost : 0
          if (c > maxCost) maxCost = c
          if (!costCurrency && typeof b.currency === 'string') costCurrency = b.currency
        }
        if (maxCost === 0) {
          return e('div', {}, e('div', { class: 'dshmm-sub dshmm-gray' }, T('unpriced')))
        }
      }
      let maxTok = 0
      let maxSp = 0
      for (const b of buckets) {
        if (b.tokens > maxTok) maxTok = b.tokens
        if (typeof b.speed === 'number' && Number.isFinite(b.speed) && b.speed > maxSp) maxSp = b.speed
      }
      const plotW = W - padL - padR
      const plotH = H - padT - padB
      const bw = plotW / n
      const kids = [
        e('defs', {}, e('linearGradient', { id: 'dshmm-g-bar', x1: 0, y1: 0, x2: 0, y2: 1 },
          e('stop', { offset: '0%', stopColor: '#4ea1ff', stopOpacity: 0.85 }),
          e('stop', { offset: '100%', stopColor: '#4ea1ff', stopOpacity: 0.3 })
        )),
      ]
      kids.push(e('line', { x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH, stroke: 'currentColor', opacity: 0.25 }))
      for (let i = 1; i <= 4; i++) {
        const gy = padT + plotH * (1 - i / 4)
        kids.push(e('line', { key: 'g' + i, x1: padL, y1: gy, x2: W - padR, y2: gy, stroke: 'currentColor', opacity: 0.12 }))
        if (i === 2 || i === 4) {
          kids.push(e('text', { key: 'yl' + i, x: padL - 6, y: gy + 3, 'text-anchor': 'end' }, costMode ? fmtCostTick((maxCost * i) / 4, costCurrency, i === 4) : fmtTokens((maxTok * i) / 4)))
        }
      }
      buckets.forEach((b, i) => {
        const val = costMode ? (Number.isFinite(b.cost) ? b.cost : 0) : b.tokens
        const mx = costMode ? maxCost : maxTok
        const h = mx > 0 ? (val / mx) * plotH : 0
        const x = padL + i * bw + bw * 0.15
        const y = padT + plotH - h
        kids.push(
          e('rect', { key: 'b' + i, x: x, y: y, width: Math.max(1, bw * 0.7), height: Math.max(0, h), rx: 3, class: 'bar', fill: 'url(#dshmm-g-bar)' },
            e('title', {}, b.label + ': ' + (costMode ? fmtCost(val, costCurrency) : fmtTokens(b.tokens)))
          )
        )
      })
      const linePts = []
      buckets.forEach((b, i) => {
        if (!costMode && typeof b.speed === 'number' && Number.isFinite(b.speed)) {
          const x = padL + i * bw + bw / 2
          const y = maxSp > 0 ? padT + plotH - (b.speed / maxSp) * plotH : padT + plotH
          linePts.push({ x: x, y: y })
        }
      })
      if (linePts.length >= 2) {
        kids.push(e('polyline', {
          points: linePts.map((p) => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join(' '),
          fill: 'none',
          stroke: '#57c26b',
          strokeWidth: 2.5,
        }))
      }
      for (const p of linePts) {
        kids.push(e('circle', { cx: p.x, cy: p.y, r: 2.5, fill: '#57c26b' }))
      }
      const labelStep = n <= 14 ? 1 : 3
      buckets.forEach((b, i) => {
        if (i % labelStep !== 0 && i !== n - 1) return
        kids.push(e('text', { key: 'x' + i, x: padL + i * bw + bw / 2, y: H - 8, 'text-anchor': 'middle' }, b.label))
      })
      kids.push(e('text', { x: W - padR + 6, y: padT + 10, 'text-anchor': 'start' }, costMode ? fmtCost(maxCost, costCurrency) : maxSp > 0 ? fmtSpeed(maxSp) : '—'))
      return e('div', {},
        e('div', { class: 'dshmm-legend' },
          e('span', {}, e('i', { style: { background: '#4ea1ff' } }), costMode ? T('metricCost') : T('legendTokens')),
          costMode ? null : e('span', {}, e('i', { style: { background: '#57c26b' } }), T('legendSpeed'))
        ),
        e('svg', { viewBox: '0 0 720 220', width: '100%', class: 'dshmm-chart' }, kids)
      )
    }

    // ---------------- sortable tables ----------------

    function SortHeader({ label, col, sort, setSort, cls }) {
      const active = sort.key === col
      const arrow = active ? (sort.dir === 1 ? ' \u2191' : ' \u2193') : ''
      return e(
        'th',
        {
          onClick: () => setSort(active ? { key: col, dir: -sort.dir } : { key: col, dir: -1 }),
          title: label,
          class: cls,
        },
        label + arrow
      )
    }

    function SpeedTable({ rows, sort, setSort }) {
      const sorted = sortRows(rows, sort.key, sort.dir)
      const maxOf = (key) => {
        let m = 0
        for (const r of sorted) {
          if (typeof r[key] === 'number' && Number.isFinite(r[key]) && r[key] > m) m = r[key]
        }
        return m
      }
      const maxIn = maxOf('inTokS')
      const maxOut = maxOf('outTokS')
      const bar = (v, maxCol, green) =>
        typeof v === 'number' && Number.isFinite(v) && maxCol > 0
          ? e('span', { class: 'dshmm-track' }, e('i', { class: green ? 'green' : '', style: { width: Math.max(2, Math.round((v / maxCol) * 100)) + '%' } }))
          : null
      const modelCell = (r) => e('div', { class: 'dshmm-mp' }, e('span', {}, r.model), e('small', {}, r.provider))
      const head = e('thead', {},
        e('tr', {},
          e(SortHeader, { label: T('colModel'), col: 'model', sort, setSort }),
          e(SortHeader, { label: T('colInTokS'), col: 'inTokS', sort, setSort, cls: 'num' }),
          e(SortHeader, { label: T('colOutTokS'), col: 'outTokS', sort, setSort, cls: 'num' }),
          e(SortHeader, { label: T('samples'), col: 'samples', sort, setSort, cls: 'num' })
        )
      )
      const body = e('tbody', {},
        sorted.map((r) =>
          e('tr', { key: r.provider + '/' + r.model },
            e('td', {}, modelCell(r)),
            e('td', { class: 'num' }, e('span', {}, fmtSpeed(r.inTokS)), bar(r.inTokS, maxIn, false)),
            e('td', { class: 'num' }, e('span', {}, fmtSpeed(r.outTokS)), bar(r.outTokS, maxOut, true)),
            e('td', { class: 'num' }, fmtTokens(r.samples))
          )
        )
      )
      return e('table', { class: 'dshmm-table dshmm-t-speed' },
        e('colgroup', {}, e('col', { class: 'c-model' }), e('col', { class: 'c-num' }), e('col', { class: 'c-num' }), e('col', { class: 'c-samp' })),
        head, body)
    }

    function VolumeTable({ rows, pm, sort, setSort }) {
      const withCost = rows.map((r) => {
        const c = cellCost(r, pm)
        return { ...r, cost: c ? c.cost : null, currency: c ? c.currency : '' }
      })
      const sorted = sortRows(withCost, sort.key, sort.dir)
      let maxTok = 0
      for (const r of sorted) {
        if (typeof r.tokens === 'number' && Number.isFinite(r.tokens) && r.tokens > maxTok) maxTok = r.tokens
      }
      const tokBar = (v) =>
        typeof v === 'number' && Number.isFinite(v) && maxTok > 0
          ? e('span', { class: 'dshmm-track' }, e('i', { style: { width: Math.max(2, Math.round((v / maxTok) * 100)) + '%' } }))
          : null
      const head = e('thead', {},
        e('tr', {},
          e(SortHeader, { label: T('colModel'), col: 'model', sort, setSort }),
          e(SortHeader, { label: T('colCalls'), col: 'calls', sort, setSort, cls: 'num' }),
          e(SortHeader, { label: T('colTokens'), col: 'tokens', sort, setSort, cls: 'num' }),
          e(SortHeader, { label: T('colCost'), col: 'cost', sort, setSort, cls: 'num' })
        )
      )
      const body = e('tbody', {},
        sorted.map((r) =>
          e('tr', { key: r.provider + '/' + r.model },
            e('td', {}, e('div', { class: 'dshmm-mp' }, e('span', {}, r.model), e('small', {}, r.provider))),
            e('td', { class: 'num' }, fmtTokens(r.calls)),
            e('td', { class: 'num' }, e('span', {}, fmtTokens(r.tokens)), tokBar(r.tokens)),
            e('td', { class: 'num' }, r.cost === null ? e('span', { class: 'dshmm-gray' }, T('unpriced')) : fmtCost(r.cost, r.currency))
          )
        )
      )
      return e('table', { class: 'dshmm-table dshmm-t-vol' },
        e('colgroup', {}, e('col', { class: 'c-model' }), e('col', { class: 'c-calls' }), e('col', { class: 'c-tok' }), e('col', { class: 'c-cost' })),
        head, body)
    }

    // ---------------- price editor ----------------

    function PriceEditor({ prices, models, onSaved }) {
      const pricesSig = JSON.stringify(prices)
      const modelsSig = JSON.stringify(models.map((m) => m.provider + '/' + m.model).sort())
      const [rows, setRows] = useState([])
      const [status, setStatus] = useState('')
      const statusTimer = useRef(0)

      const emptyPeak = () => ({ input: '', cacheRead: '', cacheWrite: '', output: '' })
      const peakText = (v) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : '')

      useEffect(() => {
        const map = new Map()
        for (const m of models) {
          map.set(priceKey(m.provider, m.model), { provider: m.provider, model: m.model, currency: 'CNY', input: 0, cacheRead: 0, cacheWrite: 0, output: 0, peak: emptyPeak(), peakPrices: false })
        }
        for (const p of JSON.parse(pricesSig)) {
          const raw = p.peak !== null && typeof p.peak === 'object' ? p.peak : null
          map.set(priceKey(p.provider, p.model), {
            provider: p.provider,
            model: p.model,
            currency: typeof p.currency === 'string' ? p.currency : 'CNY',
            input: p.input,
            cacheRead: p.cacheRead,
            cacheWrite: p.cacheWrite,
            output: p.output,
            peak: raw ? { input: peakText(raw.input), cacheRead: peakText(raw.cacheRead), cacheWrite: peakText(raw.cacheWrite), output: peakText(raw.output) } : emptyPeak(),
            peakPrices: p.peakPrices === true,
          })
        }
        setRows([...map.values()])
      }, [pricesSig, modelsSig])

      useEffect(() => () => clearTimeout(statusTimer.current), [])

      const flash = (msg) => {
        setStatus(msg)
        clearTimeout(statusTimer.current)
        statusTimer.current = setTimeout(() => setStatus(''), 4000)
      }

      const setField = (i, field, value) => {
        setRows((prev) => prev.map((r, j) => (j === i ? { ...r, [field]: value } : r)))
      }

      // Filling any peak cell switches that row to the two-tier model.
      const setPeakField = (i, field, value) => {
        setRows((prev) =>
          prev.map((r, j) => (j === i ? { ...r, peak: { ...emptyPeak(), ...(r.peak || {}), [field]: value }, peakPrices: true } : r))
        )
      }

      const save = () => {
        const body = {
          prices: rows.map((r) => {
            const row = {
              provider: r.provider,
              model: r.model,
              currency: String(r.currency || 'CNY'),
              input: Number(r.input) || 0,
              cacheRead: Number(r.cacheRead) || 0,
              cacheWrite: Number(r.cacheWrite) || 0,
              output: Number(r.output) || 0,
            }
            const pk = { ...emptyPeak(), ...(r.peak || {}) }
            if (pk.input !== '' || pk.cacheRead !== '' || pk.cacheWrite !== '' || pk.output !== '') {
              row.peak = {
                input: Number(pk.input) || 0,
                cacheRead: Number(pk.cacheRead) || 0,
                cacheWrite: Number(pk.cacheWrite) || 0,
                output: Number(pk.output) || 0,
              }
              row.peakPrices = true
            }
            return row
          }),
        }
        fetch('/api/model-monitor/prices', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        })
          .then((res) => res.json())
          .then((d) => {
            if (d && d.ok) {
              flash(T('saved'))
              if (onSaved) onSaved(d.prices)
            } else {
              flash(T('saveFailed'))
            }
          })
          .catch(() => flash(T('saveFailed')))
      }

      const peakInput = (r, i, field, title) =>
        e('input', {
          class: 'dshmm-priceinput',
          type: 'number',
          min: 0,
          step: 'any',
          placeholder: '0',
          value: r.peak ? r.peak[field] : '',
          title,
          onChange: (ev) => setPeakField(i, field, ev.target.value),
        })

      const addPeak = (i) => {
        setRows((prev) =>
          prev.map((r, j) => (j === i ? { ...r, peak: { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 }, peakPrices: true } : r))
        )
      }

      return e('div', {},
        e('div', { class: 'dshmm-sub' }, T('per1M')),
        rows.map((r, i) =>
          e('div', { class: 'dshmm-priceblock', key: r.provider + '/' + r.model },
            e('div', { class: 'dshmm-pricerow' },
              e('span', { class: 'name' }, r.provider + ' / ' + r.model),
              e('select', {
                class: 'dshmm-priceinput',
                value: r.currency,
                style: { width: '70px' },
                onChange: (ev) => setField(i, 'currency', ev.target.value),
              },
                e('option', { value: 'CNY' }, 'CNY'),
                e('option', { value: 'USD' }, 'USD')
              )
            ),
            e('div', { class: 'dshmm-pricegrid' },
              e('span', {}),
              e('span', { class: 'dshmm-pricecolhead' }, T('colPriceIn')),
              e('span', { class: 'dshmm-pricecolhead' }, T('colPriceCacheR')),
              e('span', { class: 'dshmm-pricecolhead' }, T('colPriceCacheW')),
              e('span', { class: 'dshmm-pricecolhead' }, T('colPriceOut'))
            ),
            e('div', { class: 'dshmm-pricegrid' },
              e('span', { class: 'dshmm-peaklabel' }, T('offPeakGroup')),
              e('input', { class: 'dshmm-priceinput', type: 'number', min: 0, step: 'any', value: r.input, title: 'input', onChange: (ev) => setField(i, 'input', ev.target.value) }),
              e('input', { class: 'dshmm-priceinput', type: 'number', min: 0, step: 'any', value: r.cacheRead, title: 'cacheRead', onChange: (ev) => setField(i, 'cacheRead', ev.target.value) }),
              e('input', { class: 'dshmm-priceinput', type: 'number', min: 0, step: 'any', value: r.cacheWrite, title: 'cacheWrite', onChange: (ev) => setField(i, 'cacheWrite', ev.target.value) }),
              e('input', { class: 'dshmm-priceinput', type: 'number', min: 0, step: 'any', value: r.output, title: 'output', onChange: (ev) => setField(i, 'output', ev.target.value) })
            ),
            r.peakPrices === true
              ? e('div', { class: 'dshmm-pricegrid' },
                  e('span', { class: 'dshmm-peaklabel' }, T('peakGroup')),
                  peakInput(r, i, 'input', 'peak input'),
                  peakInput(r, i, 'cacheRead', 'peak cacheRead'),
                  peakInput(r, i, 'cacheWrite', 'peak cacheWrite'),
                  peakInput(r, i, 'output', 'peak output')
                )
              : e('div', { class: 'dshmm-pricegrid' },
                  e('span', {}),
                  e('button', { class: 'dshmm-addpeak', onClick: () => addPeak(i) }, T('addPeakRow'))
                )
          )
        ),
        e('button', { class: 'dshmm-savebtn', onClick: save }, T('save')),
        status ? e('span', { class: 'dshmm-savestatus' }, status) : null
      )
    }

    // ---------------- hardware temperature ----------------

    function gpuShortName(name) {
      const n = String(name || '')
      if (n.indexOf('V100') >= 0) return 'V100'
      if (n.indexOf('GT 1030') >= 0) return 'GT 1030'
      return n.slice(-12)
    }

    function tempClass(v) {
      if (typeof v !== 'number' || !Number.isFinite(v)) return 'dshmm-big'
      if (v >= 85) return 'dshmm-big dshmm-hot'
      if (v >= 70) return 'dshmm-big dshmm-warm'
      if (v < 60) return 'dshmm-big dshmm-cool'
      return 'dshmm-big'
    }

    const tempText = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) + '°C' : T('na'))

    const tempColor = (v) => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return '#4ea1ff'
      if (v < 60) return '#57c26b'
      if (v < 70) return '#4ea1ff'
      if (v < 85) return '#e0a030'
      return '#e06050'
    }

    const tempBar = (v) =>
      typeof v === 'number' && Number.isFinite(v)
        ? e('div', { class: 'dshmm-tempbar' }, e('i', { style: { width: Math.max(2, Math.min(100, v)) + '%', background: tempColor(v) } }))
        : null

    // CPU utilization (0..100 %): green up to 70, yellow up to 90, red above.
    function utilClass(v) {
      if (typeof v !== 'number' || !Number.isFinite(v)) return 'dshmm-big dshmm-gray'
      if (v > 90) return 'dshmm-big dshmm-hot'
      if (v > 70) return 'dshmm-big dshmm-warm'
      return 'dshmm-big dshmm-cool'
    }

    const utilColor = (v) => (v > 90 ? '#e06050' : v > 70 ? '#e0a030' : '#57c26b')

    const utilBar = (v) =>
      typeof v === 'number' && Number.isFinite(v)
        ? e('div', { class: 'dshmm-tempbar' }, e('i', { style: { width: Math.max(2, Math.min(100, v)) + '%', background: utilColor(v) } }))
        : null

    const utilText = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) + '%' : '—')
    const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

    function HwSection() {
      const [hw, setHw] = useState(null)
      const [hwDetail, setHwDetail] = useState(null)

      // hw: 5s polling; failures keep previous data.
      useEffect(() => {
        let alive = true
        const load = () => {
          fetch('/api/model-monitor/hw')
            .then((res) => res.json())
            .then((d) => {
              if (alive && d && d.ok) setHw(d)
            })
            .catch(() => {})
        }
        load()
        const iv = setInterval(load, 5000)
        return () => {
          alive = false
          clearInterval(iv)
        }
      }, [])

      const latest = hw && hw.latest ? hw.latest : null
      const history = (hw && hw.history) || []
      const gpus = (latest && latest.gpus) || []
      const cpu = (latest && latest.cpu) || { tempC: null, source: null, utilPct: null }
      const stale = !!(latest && num(latest.collectedAt) > 0 && num(hw.now) - num(latest.collectedAt) > 15000)

      // history is newest-first: take the newest 60 points, oldest -> newest.
      const recentHw = history.slice(0, 60).reverse()
      const cpuUtilSeries = recentHw
        .map((h) => (h && typeof h.cpuUtil === 'number' && Number.isFinite(h.cpuUtil) ? h.cpuUtil : null))
        .filter((v) => v !== null)

      const toggleHw = (id) => setHwDetail(hwDetail === id ? null : id)

      const cpuLatest = numOrNull(cpu.utilPct)
      const cards = [
        e('div', { ...clickable('cpu', hwDetail, toggleHw), key: 'cpu' },
          e('div', { class: 'dshmm-cardtitle' }, T('cpuUtil')),
          e('div', { class: utilClass(cpuLatest) },
            cpuLatest === null ? T('na') : Math.round(cpuLatest),
            cpuLatest === null ? null : e('span', { class: 'dshmm-unit' }, '%')
          ),
          e(Sparkline, { values: cpuUtilSeries, color: '#4ea1ff' }),
          utilBar(cpuLatest),
          e('div', { class: 'dshmm-sub dshmm-muted' },
            numOrNull(cpu.tempC) !== null
              ? T('cpuTemp') + ' ' + Math.round(cpu.tempC) + '°C'
              : cpuLatest === null ? T('cpuUtilNa') : e('span', {}, '')
          )
        ),
      ]
      if (gpus.length === 0 && hw && hw.errors && typeof hw.errors.gpu === 'string' && hw.errors.gpu.indexOf('lhm:empty:{') !== -1) {
        cards.push(e('div', { key: 'gpu-no-sensor', class: 'dshmm-card' },
          e('div', { class: 'dshmm-cardtitle' }, T('gpuTemp')),
          e('div', { class: 'dshmm-sub dshmm-muted' }, T('gpuNoSensorNote'))
        ))
      }

      gpus.forEach((g, i) => {
        const idx = g && g.index
        const series = recentHw
          .map((h) => {
            for (const x of (h && h.gpus) || []) {
              if (x && x.index === idx) return typeof x.tempC === 'number' && Number.isFinite(x.tempC) ? x.tempC : null
            }
            return null
          })
          .filter((v) => v !== null)
        cards.push(
          e('div', { ...clickable('gpu-' + idx, hwDetail, toggleHw), key: 'gpu' + i },
            e('div', { class: 'dshmm-cardtitle' }, T('gpuTemp') + ' · ' + gpuShortName(g && g.name)),
            e('div', { class: tempClass(g && g.tempC) }, tempText(g && g.tempC)),
            e(Sparkline, { values: series, color: '#7bc96f' }),
            tempBar(g && g.tempC),
            e('div', { class: 'dshmm-sub' },
              g && g.utilPct != null ? e('span', {}, T('util') + ' ' + g.utilPct + '%') : null,
              ' ',
              g && g.powerW != null ? e('span', {}, T('power') + ' ' + Math.round(g.powerW) + 'W') : null
            )
          )
        )
      })

      // Temperature detail: the newest 12 history samples (history is newest-first).
      const hwDetailPanel = () => {
        if (hwDetail === 'cpu') {
          return e(DetailPanel, {
            title: T('cpuUtil'),
            cols: ['time', 'util%', 'tempC'],
            rows: history.slice(0, 12).map((h) => [fmtTime(h && h.t), utilText(h && h.cpuUtil), degText(h && h.cpuTemp)]),
            empty: T('noData'),
            onClose: () => setHwDetail(null),
          })
        }
        if (typeof hwDetail === 'string' && hwDetail.indexOf('gpu-') === 0) {
          const idx = Number(hwDetail.slice(4))
          let cur = null
          for (const g of gpus) {
            if (g && g.index === idx) {
              cur = g
              break
            }
          }
          const rows = []
          for (const h of history.slice(0, 12)) {
            for (const x of (h && h.gpus) || []) {
              if (x && x.index === idx) rows.push([fmtTime(h.t), degText(x.tempC)])
            }
          }
          const bits = []
          if (cur && cur.utilPct != null) bits.push(T('util') + ': ' + cur.utilPct + '%')
          if (cur && cur.powerW != null) bits.push(T('power') + ': ' + Math.round(cur.powerW) + 'W')
          return e(DetailPanel, {
            title: T('gpuTemp') + ' · ' + gpuShortName(cur && cur.name),
            note: bits.length > 0 ? e('div', { class: 'dshmm-sub' }, bits.join('  ')) : null,
            cols: ['time', 'tempC'],
            rows,
            empty: T('noData'),
            onClose: () => setHwDetail(null),
          })
        }
        return null
      }

      return e('div', {},
        e('div', { class: 'dshmm-section-title' },
          T('hardware'),
          stale ? e('span', { class: 'dshmm-muted' }, '  ' + T('hwStale')) : null
        ),
        e('div', { class: 'dshmm-cardrow' }, cards),
        hwDetailPanel()
      )
    }

    // ---------------- page ----------------

    const PERIODS = ['day', 'week', 'month', 'year']
    const periodLabel = (p) => (p === 'day' ? T('periodDay') : p === 'week' ? T('periodWeek') : p === 'month' ? T('periodMonth') : T('periodYear'))

    function Page() {
      useStyle()
      const [period, setPeriod] = useState('day')
      const [metric, setMetric] = useState('tokens')
      const [live, setLive] = useState(null)
      const [ledger, setLedger] = useState(null)
      const [prices, setPrices] = useState([])
      const [healthOk, setHealthOk] = useState(false)
      const [refreshTick, setRefreshTick] = useState(0)
      const [speedSort, setSpeedSort] = useState({ key: 'outTokS', dir: -1 })
      const [volSort, setVolSort] = useState({ key: 'calls', dir: -1 })
      const [detail, setDetail] = useState(null)

      // live: 1s polling; failures keep previous data.
      useEffect(() => {
        let alive = true
        const load = () => {
          fetch('/api/model-monitor/live')
            .then((res) => res.json())
            .then((d) => {
              if (alive && d && d.ok) setLive(d)
            })
            .catch(() => {})
        }
        load()
        const iv = setInterval(load, 1000)
        return () => {
          alive = false
          clearInterval(iv)
        }
      }, [])

      // ledger: immediate on period change / manual refresh + 30s polling.
      useEffect(() => {
        let alive = true
        const load = () => {
          const r = ledgerRange(period, Date.now())
          fetch('/api/model-monitor/ledger?from=' + r.from + '&to=' + r.to)
            .then((res) => res.json())
            .then((d) => {
              if (alive && d && d.ok) setLedger(d)
            })
            .catch(() => {})
        }
        load()
        const iv = setInterval(load, 30000)
        return () => {
          alive = false
          clearInterval(iv)
        }
      }, [period, refreshTick])

      // prices + health: 30s polling.
      useEffect(() => {
        let alive = true
        const load = () => {
          fetch('/api/model-monitor/prices')
            .then((res) => res.json())
            .then((d) => {
              if (alive && d && d.ok) setPrices(Array.isArray(d.prices) ? d.prices : [])
            })
            .catch(() => {})
          fetch('/api/model-monitor/health')
            .then((res) => res.json())
            .then((d) => {
              if (alive) setHealthOk(!!(d && d.ok))
            })
            .catch(() => {
              if (alive) setHealthOk(false)
            })
        }
        load()
        const iv = setInterval(load, 30000)
        return () => {
          alive = false
          clearInterval(iv)
        }
      }, [])

      const active = (live && live.active) || []
      const recent = (live && live.recent) || []
      const days = (ledger && ledger.days) || []

      const range = useMemo(() => computeRange(period, Date.now()), [period, ledger, refreshTick])
      const modelRows = useMemo(() => aggregateModels(days, range.from), [days, range.from])
      const pm = useMemo(() => priceMap(prices), [prices])
      // Per-day cost with the exact same source as totalCost: aggregate that day into
      // model rows and sum cellCost(row, pm) over them; first configured currency wins.
      const costByDate = useMemo(() => {
        const m = new Map()
        for (const d of days || []) {
          let cost = 0
          let currency = ''
          for (const r of aggregateModels([d], d.date)) {
            const c = cellCost(r, pm)
            if (!c) continue
            cost += c.cost
            currency = currency || c.currency
          }
          m.set(d.date, { cost, currency })
        }
        return m
      }, [days, pm])
      const buckets = useMemo(() => mergeBuckets(period, Date.now(), days, costByDate), [period, days, costByDate])

      const totals = useMemo(() => {
        const t = { calls: 0, in: 0, out: 0, cache: 0, tokens: 0 }
        for (const r of modelRows) {
          t.calls += r.calls
          t.in += r.in
          t.out += r.out
          t.cache += r.cacheRead + r.cacheWrite
          t.tokens += r.tokens
        }
        return t
      }, [modelRows])

      const totalCost = useMemo(() => {
        if (modelRows.length === 0) return null
        let sum = 0
        let currency = ''
        for (const r of modelRows) {
          const c = cellCost(r, pm)
          if (!c) return null
          sum += c.cost
          currency = currency || c.currency
        }
        return { cost: sum, currency }
      }, [modelRows, pm])

      const sparkIn = recent.slice(0, 30).reverse().map((r) => r.inTokS)
      const sparkOut = recent.slice(0, 30).reverse().map((r) => r.outTokS)
      const avgIn = weightedRecentSpeed(recent, 'in')
      const avgOut = weightedRecentSpeed(recent, 'out')

      let bigIn = null
      let bigOut = null
      let measuring = false
      if (active.length > 0) {
        const a = active[0]
        if (a.usage && num(a.usage.inputTokens) > 0 && num(a.ttftMs) > 0) bigIn = (num(a.usage.inputTokens) * 1000) / a.ttftMs
        if (a.usage && num(a.usage.outputTokens) > 0 && num(a.decodeMs) > 0) bigOut = (num(a.usage.outputTokens) * 1000) / a.decodeMs
        if (!a.usage) measuring = true
      } else {
        bigIn = avgIn
        bigOut = avgOut
      }

      // live in-progress display: output speed is estimated from estOutTok
      // (char-based, streamed so far); input speed has no true count mid-call
      // (prefill text / last exact value).
      let liveEstOut = null
      let livePrefill = false
      let liveDecode = false
      if (active.length > 0) {
        const a0 = active[0]
        const est0 = Number.isFinite(a0.estOutTok) ? a0.estOutTok : 0
        livePrefill = a0.phase === 'prefill'
        liveDecode = a0.phase === 'decode'
        if (liveDecode && a0.firstTokAt) liveEstOut = (est0 * 1000) / (Date.now() - a0.firstTokAt)
      }
      const extraActive = active.length > 1 ? ' +' + (active.length - 1) : ''

      // Card detail panels: one open at a time within this group.
      const toggle = (id) => setDetail(detail === id ? null : id)
      const modelName = (r) => (r.provider || '?') + ' / ' + (r.model || '?')
      const msText = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) + 'ms' : '—')
      const recent10 = recent.slice(0, 10)

      const currentDetail = () => {
        if (detail === 'model') {
          return e(DetailPanel, {
            title: T('currentModel'),
            cols: [T('colModel'), 'phase', 'elapsed', 'estOutTok'],
            rows: active.map((a) => [
              modelName(a),
              a.phase,
              ((Date.now() - num(a.startedAt)) / 1000).toFixed(1) + 's',
              fmtSpeed(a.estOutTok),
            ]),
            empty: T('noActive'),
            onClose: () => setDetail(null),
          })
        }
        if (detail === 'in') {
          return e(DetailPanel, {
            title: T('inputSpeed'),
            cols: ['time', T('colModel'), 'in', 'ttftMs', 'inTokS'],
            rows: recent10.map((r) => [fmtTime(r.t), modelName(r), fmtTokens(r.in), msText(r.ttftMs), fmtSpeed(r.inTokS)]),
            empty: T('noData'),
            onClose: () => setDetail(null),
          })
        }
        if (detail === 'out') {
          return e(DetailPanel, {
            title: T('outputSpeed'),
            cols: ['time', T('colModel'), 'out', 'decodeMs', 'outTokS'],
            rows: recent10.map((r) => [fmtTime(r.t), modelName(r), fmtTokens(r.out), msText(r.decodeMs), fmtSpeed(r.outTokS)]),
            empty: T('noData'),
            onClose: () => setDetail(null),
          })
        }
        return null
      }

      const totalsDetail = () => {
        if (detail === 'tokens') {
          return e(DetailPanel, {
            title: T('totalTokens'),
            cols: [T('colModel'), 'in', 'out', 'cacheRead', 'cacheWrite', 'reasoning'],
            rows: modelRows.map((r) => [
              modelName(r),
              fmtTokens(r.in),
              fmtTokens(r.out),
              fmtTokens(r.cacheRead),
              fmtTokens(r.cacheWrite),
              fmtTokens(r.reasoning),
            ]),
            empty: T('noData'),
            onClose: () => setDetail(null),
          })
        }
        if (detail === 'calls') {
          return e(DetailPanel, {
            title: T('calls'),
            cols: [T('colModel'), T('colCalls'), T('colTokens')],
            rows: modelRows.map((r) => [modelName(r), fmtTokens(r.calls), fmtTokens(r.tokens)]),
            empty: T('noData'),
            onClose: () => setDetail(null),
          })
        }
        if (detail === 'cost') {
          return e(DetailPanel, {
            title: T('cost'),
            cols: [T('colModel'), T('colCost'), 'currency'],
            rows: modelRows.map((r) => {
              const c = cellCost(r, pm)
              return [
                modelName(r),
                c === null ? e('span', { class: 'dshmm-gray' }, T('unpriced')) : fmtCost(c.cost, c.currency),
                c === null ? '—' : c.currency,
              ]
            }),
            empty: T('noData'),
            onClose: () => setDetail(null),
          })
        }
        return null
      }

      return e('div', { class: 'dshmm-page' },
        // 1. header + health dot
        e('div', { class: 'dshmm-header' },
          e(Icon, {}),
          e('span', { class: 'dshmm-title' }, T('panel')),
          e('span', { class: healthOk ? 'dshmm-dot dshmm-dot-ok' : 'dshmm-dot' }),
          active.length > 0 ? e('span', { class: 'dshmm-live-pill' }, e('i', { class: 'dshmm-live-dot' }), active.length + ' ' + T('activeNow')) : null
        ),

        // 2. current call cards
        e('div', { class: 'dshmm-cardrow' },
          e('div', clickable('model', detail, toggle),
            e('div', { class: 'dshmm-cardtitle' }, T('currentModel')),
            active.length > 0
              ? e('div', {}, active.map((a) =>
                  e('div', { class: 'dshmm-modelrow', key: a.sessionId },
                    e('span', { class: 'dshmm-modelpill' }, (a.provider || '?') + ' / ' + (a.model || '?')),
                    e('span', { class: 'dshmm-phase ' + (a.phase === 'prefill' ? 'dshmm-phase-prefill' : 'dshmm-phase-decode') }, a.phase)
                  )
                ))
              : e('div', {},
                  e('span', { class: 'dshmm-gray' }, T('idle')),
                  recent.length > 0 ? e('div', { class: 'dshmm-sub dshmm-gray' }, recent[0].provider + ' / ' + recent[0].model) : null
                )
          ),
          e('div', clickable('in', detail, toggle),
            e('div', { class: 'dshmm-cardtitle' }, T('inputSpeed')),
            livePrefill
              ? e('div', {},
                  e('div', { class: 'dshmm-sub' }, T('prefilling')),
                  e('div', { class: 'dshmm-sub dshmm-gray' }, ((Date.now() - num(active[0].startedAt)) / 1000).toFixed(0) + 's')
                )
              : e('div', { class: liveDecode ? 'dshmm-big dshmm-gray' : 'dshmm-big' },
                  liveDecode
                    ? fmtSpeed(recent.length > 0 ? recent[0].inTokS : null)
                    : measuring ? e('span', { class: 'dshmm-gray' }, T('measuring')) : fmtSpeed(bigIn),
                  liveDecode || !measuring ? e('span', { class: 'dshmm-unit' }, 'tok/s') : null
                ),
            liveDecode
              ? e('div', { class: 'dshmm-sub dshmm-gray' }, T('lastCallNote') + extraActive)
              : e('div', { class: 'dshmm-sub' }, T('last30') + ': ' + fmtSpeed(avgIn) + ' tok/s' + extraActive),
            recent.length > 0 ? e(Sparkline, { values: sparkIn, color: '#4ea1ff' }) : e('div', { class: 'dshmm-sub dshmm-gray' }, T('idle'))
          ),
          e('div', clickable('out', detail, toggle),
            e('div', { class: 'dshmm-cardtitle' }, T('outputSpeed')),
            e('div', { class: 'dshmm-big dshmm-big-out', title: liveEstOut !== null ? T('estNote') : null },
              liveEstOut !== null
                ? '≈' + fmtSpeed(liveEstOut)
                : measuring ? e('span', { class: 'dshmm-gray' }, T('measuring')) : fmtSpeed(bigOut),
              liveEstOut !== null || !measuring ? e('span', { class: 'dshmm-unit' }, 'tok/s') : null
            ),
            e('div', { class: 'dshmm-sub' },
              T('last30') + ': ' + fmtSpeed(avgOut) + ' tok/s' + (liveEstOut !== null ? ' · ' + T('estNote') : '') + extraActive
            ),
            recent.length > 0 ? e(Sparkline, { values: sparkOut, color: '#7bc96f' }) : e('div', { class: 'dshmm-sub dshmm-gray' }, T('idle'))
          )
        ),
        currentDetail(),

        // 2.5 hardware temperature cards
        e(HwSection, {}),

        // 3. period segment
        e('div', { class: 'dshmm-seg' },
          PERIODS.map((p) =>
            e('button', {
              key: p,
              class: p === period ? 'dshmm-segbtn dshmm-segbtn-on' : 'dshmm-segbtn',
              onClick: () => setPeriod(p),
            }, periodLabel(p))
          )
        ),

        // 4. period totals
        e('div', { class: 'dshmm-cardrow' },
          e('div', clickable('tokens', detail, toggle),
            e('div', { class: 'dshmm-cardtitle' }, T('totalTokens')),
            e('div', { class: 'dshmm-big' }, fmtTokens(totals.tokens)),
            e('div', { class: 'dshmm-sub' },
              'in ' + fmtTokens(totals.in) + ' \u00b7 out ' + fmtTokens(totals.out) + ' \u00b7 cache ' + fmtTokens(totals.cache)
            )
          ),
          e('div', clickable('calls', detail, toggle),
            e('div', { class: 'dshmm-cardtitle' }, T('calls')),
            e('div', { class: 'dshmm-big' }, fmtTokens(totals.calls))
          ),
          e('div', clickable('cost', detail, toggle),
            e('div', { class: 'dshmm-cardtitle' }, T('cost')),
            e('div', { class: 'dshmm-big' },
              totalCost ? fmtCost(totalCost.cost, totalCost.currency)
                : e('span', { class: 'dshmm-gray' }, prices.length > 0 ? T('noCallsCost') : T('unpriced'))
            )
          )
        ),
        totalsDetail(),

        // 5. trend chart
        e('div', { class: 'dshmm-card' },
          e('div', { class: 'dshmm-cardtitle' }, T('trend') + ' \u00b7 ' + periodLabel(period) + ' \u00b7 ' + range.from + ' \u2192 ' + range.to),
          e('div', { style: { display: 'flex', justifyContent: 'flex-end', marginBottom: '4px' } },
            e('div', { class: 'dshmm-seg' },
              ['tokens', 'cost'].map((mt) =>
                e('button', {
                  key: mt,
                  class: mt === metric ? 'dshmm-segbtn dshmm-segbtn-on' : 'dshmm-segbtn',
                  onClick: () => setMetric(mt),
                }, mt === 'cost' ? T('metricCost') : T('metricTokens'))
              )
            )
          ),
          days.length === 0
            ? e('div', { class: 'dshmm-sub dshmm-gray' }, T('historyNote'))
            : e(TrendChart, { buckets, metric })
        ),

        // 6. rankings
        e('div', { class: 'dshmm-card' },
          e('div', { class: 'dshmm-cardtitle' }, T('speedRanking')),
          modelRows.length === 0
            ? e('div', { class: 'dshmm-sub dshmm-gray' }, T('historyNote'))
            : e(SpeedTable, { rows: modelRows, sort: speedSort, setSort: setSpeedSort })
        ),
        e('div', { class: 'dshmm-card' },
          e('div', { class: 'dshmm-cardtitle' }, T('volumeRanking')),
          modelRows.length === 0
            ? e('div', { class: 'dshmm-sub dshmm-gray' }, T('historyNote'))
            : e(VolumeTable, { rows: modelRows, pm, sort: volSort, setSort: setVolSort })
        ),

        // 7. price editor drawer
        e('details', { class: 'dshmm-card dshmm-details' },
          e('summary', {}, T('prices')),
          e(PriceEditor, {
            prices,
            models: modelRows.map((r) => ({ provider: r.provider, model: r.model })),
            onSaved: (saved) => {
              if (Array.isArray(saved)) setPrices(saved)
              setRefreshTick((v) => v + 1)
            },
          })
        ),

        // 8. footer notes
        e('div', { class: 'dshmm-notes' },
          e('div', {}, T('approxNote')),
          e('div', {}, T('peakNote')),
          e('div', {}, T('historyNote')),
          e('div', {}, T('loopbackNote'))
        )
      )
    }

    function apply(ctx) {
      const NS = 'model-monitor'
      ctx.effect(() => ctx.locale.register(NS, LOCALE), 'model-monitor locale')
      const t = ctx.locale.bind(NS)
      T = t
      try {
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register({ name: 'sidebar.panellist', id: 'model-monitor', order: 22, locale: NS, label: () => t('panel') }, Icon)
        )
      } catch (err) {
        console.error('model-monitor panellist register failed', err)
      }
      try {
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'model-monitor', locale: NS }, Page))
      } catch (err) {
        console.error('model-monitor main register failed', err)
      }
    }

    return { inject: ['slots', 'locale'], apply }
  },
})
