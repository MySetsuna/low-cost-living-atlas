# Low-Cost Living Atlas · 低成本安身地图

**Live a day anywhere in the world — and see what it really costs.**

An open agentic website for people who want to lower their cost of living, live more
self-sufficiently, earn remotely, and get their time back. Tell the Agent where you
want to live for a day, a week, or a month; it recommends from **80 researched
low-cost places** (most ≤ ¥3,000/month frugal single-person estimate), drops
real-map "treasure" pins (markets, clinics, gyms, libraries, nature spots and other
real POI), and generates an illustrated Q&A life simulation with a daily ledger,
survival skills, compliant income ideas, and a preparation report.

## Features

- **Agent dock** (bottom, collapsible / expandable / fullscreen): natural-language
  intent → 3 place recommendations with income-feasibility and survival-difficulty
  ratings, or straight into a life simulation. Free-form questions answered from
  local deep data; unknown facts are admitted, not invented.
- **Real-map treasure hunting**: Leaflet + OpenStreetMap, price pins for all 80
  places, nearby POI aggregated from OpenStreetMap Overpass, plus social / website /
  video reference links per place.
- **Deep dive per place**: entertainment, fitness, learning, social, food, nature,
  medical, gigs, community, festivals — concrete projects with price ranges and
  source links. 474 real photos (Wikimedia Commons) across 79/80 places.
- **Freedom index** = your savings ÷ monthly minimum cost. Enter savings in any of
  16 currencies; every price converts live (frankfurter.dev, offline fallback).
- **14 languages** UI + Agent copy; place deep-dive body text is currently Chinese
  with fallback labeling (structure ready for per-place translation).
- **Optional LLM**: bring your own API key (stored only in your browser
  localStorage) to polish narration; without a key the rule engine + fixed-data
  templates run everything, saving tokens.
- Live weather (Open-Meteo) and Wikipedia summaries fetched at runtime with source
  and timestamp citations; failures fall back to fixed data and say so.

## Open Agentic Web conformance

- `agent-network.json` — public machine-readable description of the agent network
  (planner / guide / ledger / social / main agent), capabilities, system prompt,
  live-data endpoints, and LLM configuration mode.
- `runtime.js` — browser runtime exposing `window.AtlasRuntime`
  (place/guide/ledger agents) plus `window.AtlasAgent` / `window.AtlasGame`.
- Human + agent interface in `index.html`; optional user-key LLM config in the
  Agent dock.

## Data & estimates disclaimer

Monthly costs are **frugal single-person estimates** (rent + food + basics) compiled
from public sources in Dec 2026; sources can differ 1.5–2×, seasonal rents (e.g.
Hainan peak season) can exceed the estimate, and some gig/medical prices are
unknown and labeled as such. Visa and work-permit notes are **not legal advice** —
verify with official sources before moving. Local work on tourist status is illegal
in most places; the simulation flags this explicitly.

## 中文介绍

低成本安身地图：80 个低成本地点（多数月开销估算 ≤3000 元）、真实地图寻宝
（集市/诊所/健身/图书馆/自然点等真实 POI）、Agent 生活模拟（图文问答、每日
账本、生存技能、合规收入、安身准备报告）。自由指数 = 积蓄 ÷ 每月最低开销；
16 种货币换算、14 种语言界面；可选自带 LLM key（只存浏览器本地），无 key
规则引擎照常运行。成本为节俭单人估算，可能差 1.5–2 倍；签证信息非法律建议，
出发前请核官方。

## Tech

Static site, no build step at runtime, no server. First paint loads only the HTML
skeleton + settings + current language + lightweight place index; full data,
photos, sources, Leaflet and the Agent bundle load on demand. Deployable to
GitHub Pages as-is (relative paths only, `.nojekyll` included).

## Check-in 打卡 (giscus)

Per-place comments use the open-source [giscus](https://giscus.app) widget backed by
GitHub Discussions (one thread per place, `data-mapping="specific"`, term `place-<slug>`).
Discussions are enabled on this repo and the giscus config (repo/category IDs) is wired in
`index.html`. One manual step remains for the repo owner: install the giscus GitHub App
(https://github.com/apps/giscus) and grant it access to this repository. Until then the
comment drawer states plainly that comments are not enabled yet. Commenters need a GitHub
account; the widget lazy-loads only when a drawer is opened.
