# 模型监控（model-monitor）

在 DSH 侧边栏新增「模型监控」面板，实时统计各模型的 token 吞吐与费用。

## 功能

1. **当前调用**：显示正在进行的调用的模型（provider / model），以及输入速度、输出速度（tok/s）实时值，附最近 30 次的迷你趋势线。
2. **周期消耗**：按日 / 周 / 月 / 年切换，显示该窗口内的 Token 总量（输入 / 输出 / 缓存分列）、调用次数与费用，并给出趋势柱图（柱 = tokens，折线 = 该桶加权输出速度）。
3. **排名**：速度排名（各模型加权输入 / 输出 tok/s 与样本数）与调用量排名（调用次数、总 tokens、费用），表头可点击排序。

## 统计口径

- **速度是近似口径**。输入速度 = 输入 tokens ÷（请求开始 → 第一个内容 token 的窗口），近似 prefill；输出速度 = 输出 tokens ÷（第一个内容 token → 最后一个内容 chunk 的窗口），即解码窗口。计时只认 `text-delta` / `reasoning-delta` / `tool-call-delta` 三类内容 chunk。
- **四类计费 token 互斥相加**：input、output、cacheRead、cacheWrite（reasoning 作为 output 的细分单独记列，不再重复计入总量）。
- **费用需要手配单价**：在「价格」抽屉里为每个 provider / model 填写每 1M tokens 的四个单价（input / cacheRead / cacheWrite / output，CNY 或 USD）。四个价格齐全的行才算费用，否则显示「未配价」。
- **统计自插件安装起累计**，不回填安装之前的历史调用；无效样本（窗口 ≤ 0、缺 usage、数值非有限）不计入。

## 数据存储

全部状态存放在单个 JSON 文件：

```
~/.dsh/model-monitor/store.json
```

（若设置了 `DSH_HOME` 环境变量，则为 `$DSH_HOME/model-monitor/store.json`。）

按本地时区的日期分桶记录每个 provider / model 的调用数与 token 汇总，另存最近 120 次完成调用的明细与价格表。写入采用临时文件 + rename 的原子替换，文件权限 `0600`。删除该文件即清空全部统计。

## 已知限制

- HTTP 接口 `/api/model-monitor/*` 仅监听本机回环地址，不对外网提供。
- 接口无鉴权：同机上任何进程都能读取这些统计数据。
- 不回填历史：安装之前的调用不会被统计；面板数据从安装后第一次调用开始。
- 速度受网络抖动、重试、流式缓冲影响，仅供趋势参考，不代表服务商真实解码速率。
