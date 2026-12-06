# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-01 · 本站方向是「现场量尺台」：卷尺黄 #F5C518 作首屏场色，深绿 #1F5A46 只给主按钮与勾选，四张清单按文件夹标签叠放。 — why: 访客要的是「沙发能不能留、先量什么」的判断而不是换风格图；卷尺来自量尺步骤，竞品（RoomsGPT、Decoratly）都是效果图墙，这样不会撞脸。 (from run_ff728dc5-a60-design)

## Open issues
- 2026-12-06 · QA keeps finding: route-1:jtbd-e2e-failed:tool-spec,tool-spec,tool-spec,tool-spec,tool-spec,tool-spec:measure-list:sample:living-first:tool_input_missing:room; cloud-read:sample:cloud-basic:tool-spec-acceptance-state-und — why: it blocked 2 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 3×] (from run_d6003db0-157-infra-qa)
- 2026-12-03 · Sandbox prep replays a cached npm ci failure (identical npm log 2026-12-03T14_20_49_962Z on every run_command) and never re-runs npm ci against tree changes; proven by writing invalid JSON to package.json and getting the — why: 2026-12-03 repair run: byte-identical failure across hours, tree changes and a deliberately corrupted package.json; no site-source edit can clear a cached prep. Next run on a truly fresh sandbox should run npm ci straight through and then verify the skip flag  (from run_7fde907f-6a9)
- 2026-12-03 · Session's sandbox prep is poisoned: every run_command/quick_check/run_build_check replays the same cached npm ci failure (npm debug log 2026-12-03T12_30_30_312Z) captured before the 1.22.0 pin was written. — why: Byte-identical failure across hours and across tree changes (branch commit 11ffc0a); three run_build_checks all ended build_check_callback_missing with no commit pushed. Next run on a fresh sandbox should npm ci straight through the fixed lockfile. (from run_84b919d3-074)
- 2026-12-03 · onnxruntime-node 1.22.0 pin (override in package.json + lockfile entries for onnxruntime-node, onnxruntime-common, adm-zip) is already applied in the working copy; do not redo it. — why: onnxruntime-node 1.21.x postinstall downloads a removed CUDA v1.21.0 tarball (HTTP 404) and kills npm ci; 1.22.0 uses install-metadata instead. (from run_84b919d3-074)
- 2026-12-01 · 首页首屏草稿保存在 render_draft 里且完整，渲染多次因 site_browser_busy（站长的 Cloudflare 浏览器池无空位）失败，首屏尚未经渲染验证。 — why: 三轮共 18 次重试均无浏览器空位；下一轮应先直接重试 render_draft（空 edits），不要重写草稿。 (from run_ff728dc5-a60-design)

## Lessons
_(none yet)_
