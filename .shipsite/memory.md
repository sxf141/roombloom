# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
- 2026-12-07 · 全站面向访客的内容均使用英文，包括现有及新增指南、工具流程及其反馈，不限于首页和导航。 — owner's words: "我要的是全网站都是英文版的" (from dijiang:turn_6f4d6cb5f18c4bc48d88)
- 2026-12-07 · 本站海外访客改版完成前，不开工或恢复其他事项，包括例行增长、扩页和转化优化；保留本次改版本身的构建和质检。 — owner's words: "把其它任务都停掉，优先处理我说的这个" (from dijiang:turn_8c60748f8ad54c078e40)
- 2026-12-07 · 本站面向海外用户；规划访客语言、搜索内容和房间工具时按海外受众判断，参考站主列举的六个竞品的功能和设计。 — owner's words: "我要面向的是国外的用户，另外请参考竞对：roomrefit.com\www.roomgpt.io\interiorai.com\homedesigns.ai\decor8.ai\www.reimaginehome.ai的功能和设计" (from dijiang:turn_608fd81cda4f465b9222)

## Never do
_(none yet)_

## Product decisions
- 2026-12-09 · The owner's keyword group 「房间布局 工具 价格」 (room layout tool pricing) is served by the existing live /pricing page: its English <title> ("Room Layout Tool Pricing — Free and Pro Plans for the Room Refit Planner") and meta description in content/pricing.json carry the search intent. — why: Owner asked for the keyword group; an existing page already satisfies the need, and duplicating it would split ranking (SEO: no duplicate pages for one need). The page is English-only, so the keywords are carried as translated English wording, never pasted CJK in visible text (QA refuses CJK on an en page). (from run_7203a6ed-4 (from run_7203a6ed-49f)
- 2026-12-01 · 本站方向是「现场量尺台」：卷尺黄 #F5C518 作首屏场色，深绿 #1F5A46 只给主按钮与勾选，四张清单按文件夹标签叠放。 — why: 访客要的是「沙发能不能留、先量什么」的判断而不是换风格图；卷尺来自量尺步骤，竞品（RoomsGPT、Decoratly）都是效果图墙，这样不会撞脸。 (from run_ff728dc5-a60-design)

## Open issues
- 2026-12-08 · QA keeps finding: route-1:jtbd-e2e-failed:tool-spec,tool-spec,tool-spec,tool-spec,tool-spec,tool-spec:measure-list:sample:living-first:tool_input_missing:room; cloud-read:sample:cloud-basic:tool-spec-acceptance-state-und — why: it blocked 11 QA rounds; fix its cause, and check an earlier fix did not bring it back [seen 12×] (from run_7ba63c9b-2c5-infra-qa)
- 2026-12-06 · Maker chose stop: 请站长通过聊天里的安全输入卡添加有效且支持图片分析的 Gemini 密钥 `LLM_API_KEY`。这次不需要添加登录或支付密钥。 — why: 首页和联系页的授权房间示例均连续两次显示云端读图未接通。站点配置确认 `LLM_API_KEY` 尚未添加；backend-contract.md 明确规定缺少此密钥时 `/api/analyze` 返回 503 `vision_not_connected`。这不是重写页面或以本地建议替代真实模型结果能解决的问题。免费示例的历史检查未识别实际触发检测的素材，填尺重算也未测完；这些不标为通过，也不作为让站长修理的事项。 (from run_db5488ce-cd2)
- 2026-12-06 · 真实示例须用已署名的真实房间照片跑出结果；现用 homestilo 的《boho-interior-brassluxe-mix》（Wikimedia Commons，CC BY 2.0），D21 仍待核对实际输入。 — why: 来源和页面署名已核对，但检测只报两张生成图，未指出文件；先区分示例输入与预览或导出衍生图，不要再盲换照片。 (from run_0b991096-ae7)
- 2026-12-06 · Maker chose stop: 站长需通过聊天中的安全输入卡添加有效的 Gemini 多模态模型密钥 `LLM_API_KEY`。这次不需要添加登录或支付密钥。 — why: 站点配置仍明确列出 LLM_API_KEY 未添加；按已批准的方案，专业版必须用站长的 Gemini 密钥实际读图，缺少密钥时 /api/analyze 会返回 503（vision_not_connected）。最新 QA 的首页和联系页授权样例各失败 2/2，均正确显示了未接通提示。改页面、重跑同一版本或用本地清单替代云端结果，都无法验证这条真实链路。 (from run_d1d445ef-561)
- 2026-12-03 · onnxruntime-node 1.22.0 pin (override in package.json + lockfile entries for onnxruntime-node, onnxruntime-common, adm-zip) is already applied in the working copy; do not redo it. — why: onnxruntime-node 1.21.x postinstall downloads a removed CUDA v1.21.0 tarball (HTTP 404) and kills npm ci; 1.22.0 uses install-metadata instead. (from run_84b919d3-074)

## Lessons
- 2026-12-11 · Automated/headless events to /api/_site/events are marked test/probe and dropped from real-visitor counts; verify funnel recording by driving with a real browser UA and reading preview D1 shipsite_events (production neve — why: Conversion-check proof must measure the real visitor path; a headless Playwright run in production shows no rows by design and can be mistaken for a broken recorder. (from run_86a0ba50-528)
- 2026-12-08 · The home tool's arrangement engine is gated by activeChristmasGoal(): christmasTrials run only for a non-tree christmas goal, or a tree goal whose confirmed furniture list actually contains a tree piece; otherwise generi — why: The owner asked for both a christmas-first default and a generic furniture-derived comparison on the same version; the gate satisfies both, and QA replays both proofs every round. (from run_4596f466-988)
- 2026-12-08 · 若手机回放找不到摆法 A，先核对是否选了真实照片，并把非空家具清单写入 type 步骤的 text 字段后点击确认。 — why: 390px 与 1440px 的新会话实测：明确录入 Sofa、Coffee table、Chair 后两种摆法均出现，换成 Side table 需重新确认；旧空串回放漏掉了必要输入。 (from run_0003cfa7-3bc)
- 2026-12-07 · 房间工具验收要分别检查识别状态、人工清单和确认后的建议，不要把点击 Add piece 或识别结束当作方案完成。 — why: 原小图实际返回 No pieces detected；补录的家具名在清单里，非空清单显式确认后才有对应房间的建议。 (from run_19829f4a-a14)
- 2026-12-06 · 本站访问统计复用同源 /api/_site/events，Worker 写入当前部署绑定的 D1 表 shipsite_events；以预览库新增记录核实接收。 — why: 旧处理器也返回成功却丢弃正文；浏览器网络成功或内存事件列表都不能证明入库。 (from run_2c2c871b-58d)
