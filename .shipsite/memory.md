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
- 2026-12-06 · Maker chose build: Resolve the independent D21 example-material defect before waiting for the cloud key. Replace the shared Alex Tyson via Pexels sample used by “用示例照片试一次” and any — why: The two reported cloud blockers share a confirmed missing owner credential: owner_waits lists LLM_API_KEY and backend-contract.md specifies the not-connected response when absent. They cannot be repaired by code this round. But the same ver (from run_e758adb9-df4)
- 2026-12-01 · 本站方向是「现场量尺台」：卷尺黄 #F5C518 作首屏场色，深绿 #1F5A46 只给主按钮与勾选，四张清单按文件夹标签叠放。 — why: 访客要的是「沙发能不能留、先量什么」的判断而不是换风格图；卷尺来自量尺步骤，竞品（RoomsGPT、Decoratly）都是效果图墙，这样不会撞脸。 (from run_ff728dc5-a60-design)

## Open issues
- 2026-12-06 · QA keeps finding: route-1:jtbd-e2e-failed:tool-spec,tool-spec,tool-spec,tool-spec,tool-spec,tool-spec:measure-list:sample:living-first:tool_input_missing:room; cloud-read:sample:cloud-basic:tool-spec-acceptance-state-und — why: it blocked 5 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 6×] (from run_e758adb9-df4)
- 2026-12-06 · Maker chose stop: 站长需通过聊天中的安全输入卡添加有效的 Gemini 多模态模型密钥 `LLM_API_KEY`。这次不需要添加登录或支付密钥。 — why: 站点配置仍明确列出 LLM_API_KEY 未添加；按已批准的方案，专业版必须用站长的 Gemini 密钥实际读图，缺少密钥时 /api/analyze 会返回 503（vision_not_connected）。最新 QA 的首页和联系页授权样例各失败 2/2，均正确显示了未接通提示。改页面、重跑同一版本或用本地清单替代云端结果，都无法验证这条真实链路。 (from run_d1d445ef-561)
- 2026-12-03 · onnxruntime-node 1.22.0 pin (override in package.json + lockfile entries for onnxruntime-node, onnxruntime-common, adm-zip) is already applied in the working copy; do not redo it. — why: onnxruntime-node 1.21.x postinstall downloads a removed CUDA v1.21.0 tarball (HTTP 404) and kills npm ci; 1.22.0 uses install-metadata instead. (from run_84b919d3-074)

## Lessons
_(none yet)_
