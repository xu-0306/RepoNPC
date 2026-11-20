# 體驗走查修復：實作與真實驗證報告（2026-11-13）

給**覆核 Agent** 使用。狀態：全部修改在工作目錄、**尚未 commit、尚未 push**。覆核請先讀 `AGENTS.md` 要求的文件，再讀本文件與 `docs/EXPERIENCE_WALK_FIX_PLAN_2026-11-13.md`（問題清單 X01–X07 的原始規劃）。

- 基準：`main` = `4bfda5d`（ADR-093 階段 2），工作目錄另含未提交的 ADR-094 與快取修正。
- 證據位置（皆在 `D:/RepoNPC/.tmp/fix1/`，不進版控）：
  - `brief.md`：給 Codex 的完整簡報（含我撰寫的逐字提示詞與文案）。
  - `out/final.md`：Codex 的完整報告（含每個指令的結果）。
  - `pre-codex.diff`：Codex 開始前的工作目錄差異快照。
  - `real/chat/`：真實聊天驗證的請求、原始 SSE、解析後 JSON。
  - `answers-appendix.md`：**28 題完整問答與引用清單**（含模型回答原文；因專案規則不得把回答原文放進日誌、夾具、快照，所以不放在 `docs/`）。
- 編號：本文 X01–X07 是 2026-11-13 新編號，與 F、N、M 系列無關。

## 1. 這次做了什麼（三個來源）

### 1.1 先前已存在的未提交修改（本輪未動，列出以便辨識）

| 內容 | 檔案 |
|---|---|
| ADR-094：分析卡片上限 10、每張引用上限 12、提示詞 `onboarding-prompt-v12-card-limits`、spec 0.5.7、AC-115 | `src/reponpc/admin/onboarding.py`、`batch_execution.py`、`docs/DECISIONS.md`、`ACCEPTANCE_CRITERIA.md`、`TECHNICAL_SPEC.md`、`SECURITY.md`、相關測試 |
| 快取修正：`PassageVectorCache._evict` 先用 `os.scandir` 加總大小，未超過上限就不做完整解碼掃描；新增 `_total_bytes`；兩個測試 | `src/reponpc/indexing/passage_cache.py`、`tests/unit/test_passage_cache.py` |

快取修正的根因：舊版每個有未命中的嵌入批次後都解碼全部約 1.2 萬個快取檔（約 8 秒），索引只剩約 4 段落／分鐘，造成兩個專案 `ANALYSIS_TIMEOUT`。不是 Ollama。

### 1.2 Codex（gpt-6.1-sol，effort high）實作 X01–X07

簡報 `brief.md`；報告 `out/final.md`。我給的決策：D1 只修提示詞不加重試、D2 只調查 4 題串流錯誤不改逾時、D3／D4 文案由我提供、X05 一併做。

| 編號 | 問題 | 實作位置 |
|---|---|---|
| X01 | 聊天提示詞沒有寫出 JSON 欄位，端點不強制 schema 時模型自創 `version`／`type` | `src/reponpc/chat/service.py`（`_provider_messages` 新增 `project_slugs` 參數，Answer format 段落由 `_answer_schema` 產生）；`CHAT_POLICY_VERSION` `2026-11-11.3` → `2026-11-13.1`；新增 `tests/unit/test_chat_answer_format.py`；三個既有測試檔只更新呼叫參數 |
| X02 | 失敗後的按鈕與「處理了…」標題小於 44×44 | `VisitorConversation.tsx`、`visitor.css` |
| X03 | 手動貢獻被標成「AI 建議」 | `guidedOnboarding.ts`、`GuidedOnboardingView.tsx` |
| X04 | 標籤欄逐字輸入打不出空白 | `GuidedOnboardingView.tsx`（整理移到失焦／送出） |
| X05 | 桌面切手機寬度後最新回答不可見 | `VisitorPage.tsx`（`ResizeObserver`，使用者向上捲時不拉回） |
| X06 | 沒答出來仍顯示「回答完成」 | `VisitorApp.tsx`、`visitorChat.ts`、`i18n/messages.ts`（新增 `processingStatus.unanswered`）、`zhCnCatalog.snapshot.json`（由產生器產出） |
| X07 | 歡迎頁與診斷區偏技術 | `GuidedOnboardingView.tsx`（`introBody`）、`BatchAnalysisPanel.tsx`（36 處詞替換）、`ModelSetupWorkspace.tsx`（已備妥時預設收合） |
| 測試 | 瀏覽器檢查（Chrome headless，3 語言 × 1440／390 px，84 項檢查） | 新增 `tests/browser/check-experience-fixes.mjs`、`tests/browser/experience-fixes.tsx` |

我撰寫的逐字內容（Codex 不得改字）：

- X01 提示詞：`Answer format: reply with one JSON object and nothing else…`，單一專案與多專案各一版；拿掉 `envelope`、`typed segments` 字眼；單一專案時完全不提 `repository_slugs`（只在格式段落明說不可有）。
- X06 狀態文案：zh-TW「這次沒有答出來」、zh-CN「这次没有答出来」、en「No answer this time」。
- X07 歡迎頁：zh-TW「選擇公開的 GitHub 專案，確認系統找到的資訊，再補上你自己的貢獻。完成後會得到一張放在 README 的名片，訪客點開就能聊你的作品。」及 zh-CN、en 版（見 `brief.md`）。
- X07 診斷區用詞表：repositories→專案、provider→分析用的模型、並行數→同時分析的專案數等。

### 1.3 我（主 Agent）在 Codex 完成後做的修正

1. **`compose.yml` 新增一行**：`REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS: ${REPONPC_ANALYSIS_MAX_CONTEXT_TOKENS:-}`，放在 `REPONPC_ANALYSIS_MAX_OUTPUT_TOKENS` 前。原因：`.env.example` 已記載該變數（ADR-093 加的），Compose 沒有轉送，`tests/contract/test_ci_deployment.py::test_compose_forwards_the_documented_application_environment` 在 `4bfda5d` 就會失敗，**不是本輪修復造成**。空值由 `config/environment.py` 的 `_present` 視為未設定，行為等同不設。重跑該檔：3 passed。檔案為 LF，維持 LF。
2. **`BatchAnalysisPanel.tsx` zh-TW 字串清除多餘空格**：Codex 依「不改其他字」保留了原先英文字兩側的空格，替換成中文詞後變成「公開 專案」「此 專案 需要處理」。我用 byte-preserving 的 Python 腳本移除中文字與「專案／分析用的模型」之間的空格，共 11 行（約 301、303、305、332、377、426、1428、1430、1433、1436、1444 行）。CR=LF=1636 不變。重跑 `pnpm run web:check`：94 檔、1746 測試全過。
3. 重跑 `ruff format --check`、`ruff check`、`mypy`、聊天相關 pytest（292 passed）、`web:check`。
4. 實際印出 `_provider_messages` 在 0／1／2 個專案時送出的提示詞，確認 Answer format 段落與我寫的一致，且單一專案時 `repository_slugs` 只在「不可有」那句出現。
5. 啟動伺服器、真實聊天驗證（見第 3 節）、停止伺服器（確認命令列為 `serve_real.py` 後才停止）。
6. 更新專案記憶 `reponpc-current-state.md`（第 -8 項）。

## 2. 驗證結果（我自己跑的）

| 指令 | 結果 |
|---|---|
| `uv run --locked ruff format --check src tests` | 336 files already formatted |
| `uv run --locked ruff check src tests` | All checks passed |
| `uv run --locked mypy src/reponpc` | no issues, 117 source files |
| `pytest`（`test_chat_answer_format`、`test_answer_validation`、`test_chat_answer_diagnostics`、`test_chat_provider_scenarios`、`test_chat_project_scope`、`test_chat_site_languages`、`test_chat_source_policy`、`test_chat_answer_completion`、`test_passage_cache`） | 292 passed |
| `tests/contract/test_ci_deployment.py` | 3 passed（修 compose 後） |
| `pnpm run web:check`（format、lint、typecheck、vitest、build） | exit 0；94 檔、1746 測試通過；ESLint 0 errors／21 warnings |
| CR／LF 計數（所有被改檔） | 相等；例外 3 個**本輪之前就是 LF**：`tests/integration/test_admin_onboarding.py`、`docs/ANALYSIS_REDESIGN_PLAN_2026-11-12.md`、`docs/REAL_USE_FIX_PLAN_2026-11-10.md` |

Codex 另報告（我**沒有**重跑，請覆核）：

- `pytest tests/unit tests/contract tests/integration tests/security` 全部：5052 passed、1 failed、3 skipped（唯一失敗即上面的 Compose 契約，現已修）。
- `web:guard` 通過；`generate_zh_cn_catalog.py --check` 通過。
- `node tests/browser/check-experience-fixes.mjs`：84 checks 通過，390 px 三控制項高度 44～45.19 px。

## 3. 聊天真實驗證

- 設定：拋棄式資料副本（`.tmp/cardcap/walk/data`，已有啟用中的索引 `20261113T084246Z-a4108906ad6b`，分析模型 `openai_compatible`），`http://localhost:8197`，公開端點 `POST /api/public/chat/stream`，每題一次，間隔 3.5 秒。前端 `apps/web/dist` 在 `web:check` 的建置中重新產生。
- 題組：walk 沿用的 20 題（F1–F6、L1–L6、E1–E4、U1–U2、X1–X2）＋5 題（A4、SETTINGS、TABS、EN、SALARY）＋我另外補的 3 題多專案題（M1、M2、M3）。
- 結果：

| 指標 | 數字 |
|---|---|
| 請求數 | 28 |
| HTTP 200 | 28 |
| 有實質回答 | 25（22 + 3 題多專案） |
| 證據不足 `no_content` | 3（U1、U2、SALARY，皆為預期拒答） |
| temporary／錯誤 | 0 |
| 伺服器 `chat.stream.complete` | 28 |
| 伺服器 `chat.answer.no_match.*` | 3（皆 `model_insufficient_evidence`，即上面 3 題） |
| 伺服器 `chat.answer.segment_dropped.*` | 2（`owner_assertion_missing`、`owner_reference_missing`；這是驗證器丟棄不合格 segment，答案其餘部分照常交付） |
| `envelope_schema_invalid`、`schema_extra_field`、`schema_missing_field` | 0 |

- 對照：
  - 修復前同端點同類測試（走查）：28 題實質回答 0，24 題 temporary，4 題串流錯誤。
  - 2026-11-12 基準（`.tmp/walk-i3/out/chat/statistics.json`）：48 次請求、答出 31，其餘為 14 次 `CONCURRENCY_LIMIT`／`RATE_LIMITED`（我當時並發過量造成）與 3 次 `no_content`。兩份題組不完全相同，**只能當粗略對照**。
- 多專案：M1（zh-TW）、M2（en）的引用同時來自兩個專案；M3「這四個專案之間有什麼共通的技術？」只引用到 2 個專案（Find-a-job、live-subtitle），見疑點。
- 單一專案與多專案各有通過例子，zh-TW 與 en 各有通過例子；零專案路徑只有單元測試，沒有真實請求。

完整問答、秒數與引用：`.tmp/fix1/answers-appendix.md`。

## 4. 已知限制與疑點（請覆核者特別留意）

1. **串流錯誤未重現也未定位**：走查中 4 題約 112 秒後 `chat.stream.error`（日誌 status 固定為 502，不是上游 HTTP 狀態）。Codex 調查結論：UI1、L4、X2、TABS 中三題 SSE 顯示停在 `waiting_model`（模型呼叫後、驗證前），底層原因無法確認，可能路徑含 `providers/http_transport.py` 的串流位元組上限或逾時、`openai_responses.py` 的終止事件缺失。本輪 28 題沒有再出現。**沒有改任何逾時、重試或日誌契約**（D2）。要定位需要在真實環境取得有界診斷資料（固定 provider failure code、上游 HTTP status、Responses event type、耗時），這會動日誌契約，需先問擁有者。
2. **空專案訊息衝突**（Codex 依規則停手）：`docs/TECHNICAL_SPEC.md` §11.4、ADR-075、AC-044 規定四句訊息使用精確原文 `GitHub repository`；X07 要求換成「專案／project」。`BatchAnalysisPanel.tsx` 331、475、1438、1472 行附近仍是原文。要改須同步規格、ADR、AC 與測試，需擁有者同意（擁有者曾說規格不是神聖不可改，但這一項尚未明確批准）。
3. **zh-CN 管理端仍顯示繁體**：ADR-079 的 `chromeLocale("zh-CN")` 映射為 zh-TW；我提供的簡體歡迎頁與診斷文案沒有生效。訪客端 X06 的 zh-CN 正常。
4. **提示詞零專案路徑**：零專案時使用單專案模板（含「This request covers one project」），語意與零來源不完全一致；不影響驗證器。
5. **我讀不到中文回答原文**：本機終端機編碼（cp950）使輸出亂碼，所以中文回答我只驗證了結構（有無回答、引用數、`insufficient_evidence`），**沒有逐句閱讀品質**；英文回答（M2、EN）我讀過，第一句直接回答、引用在句尾。覆核者請直接讀 `answers-appendix.md` 的中文回答，檢查：是否把計畫說成現況、是否有 AI 腔、是否有把文件描述當成已實作。
6. **A4 耗時 50.8 秒**（其他題 6～28 秒），未查原因。
7. **M3 廣度**：問四個專案卻只引用兩個，不是格式問題，可能是檢索或模型取捨；未分析。
8. **未做**：瀏覽器端的真實訪客畫面走查（X02、X05、X06 只靠 Codex 的 Chrome fixture 測試）、管理端完整流程重走、首次設定模型、Pages／Funnel、真正的 GitHub README → 公開聊天頁；完整測試套件在我修 Compose 後沒有整套重跑。
9. **斷言改動**（Codex 報告，共 6 處，皆等價或加強）：`VisitorApp.test.tsx`、`VisitorConversation.test.tsx`（加樣式 class）、`catalogs.test.ts`（兩處，先把 CRLF 正規化再精確比對）、`BatchAnalysisPanel.test.tsx`（`This repository needs attention.` → `This project needs attention.`）、`ModelSetupWorkspace.test.tsx`（tested／selected 預設收合的展開數量 2 → 0）。請覆核這 6 處確實沒有放寬。
10. **GitHub 與模型用量**：本輪聊天用掉 28 次真實模型呼叫；沒有重新做分析，也沒有新的 GitHub 請求（聊天不打 GitHub）。

## 5. 建議覆核項目

1. 讀 `git diff`（尤其 `src/reponpc/chat/service.py`，約 66 行）：
   - Answer format 段落是否真的完全由 `_answer_schema` 推導（沒有手寫的欄位字串；`_PROJECTS_KEY` 與 schema 共用）。
   - 提示詞與 strict schema 的「是否需要 `repository_slugs`」是否都由 `len(project_slugs) > 1` 決定。
   - `_provider_messages` 的所有呼叫端是否都傳了 `project_slugs`（含 `request_context_cost` 估算路徑與實際送出路徑，傳入值是否與各自 `_answer_schema` 一致）。
   - 驗證器（`answers.py`）沒有被放寬。
2. `tests/unit/test_chat_answer_format.py`：期望值是否由 schema 推導、不是比對固定字串；是否涵蓋 0／1／多專案與 `system_role` 兩路徑。
3. 前端三項（X03、X04、X06）的狀態與資料行為，尤其 X03 的 `proposalSource` 在手動編輯／模型提案編輯時的保留規則。
4. X07 文案：確認沒有改到擁有者定案用詞（Funnel URL、管理員、專案、網站資料）；`BatchAnalysisPanel.tsx` 替換後是否仍有中英夾雜或空格殘留（我只處理了 zh-TW 與「專案／分析用的模型」）。
5. `compose.yml` 該行與 `.env.example`、`docs/OPERATIONS.md` 是否一致。
6. 讀 `answers-appendix.md`，獨立判斷中文回答品質（第 4 節第 5 點）。
7. 自行重現（需要真實模型額度）：

```bash
# 以拋棄式資料副本啟動（見 .tmp/cardcap/walk/serve.sh、env.sh）後
cd .tmp/fix1/real && python chat_run.py   # 25 題
python multi.py                            # 3 題多專案
```

   或只跑不耗額度的檢查：

```bash
uv run --locked pytest -q tests/unit/test_chat_answer_format.py tests/contract/test_ci_deployment.py --basetemp=.tmp/review-pytest
pnpm run web:check
```

## 6. 尚待擁有者決定

- 是否提交這批修改（ADR-094、快取修正、X01–X07、Compose 一行）。
- 空專案訊息的措辭是否由 `GitHub repository` 改成「專案」並同步規格（第 4 節第 2 點）。
- zh-CN 管理端改成簡體已於 2026-11-20 獲批准，見 ADR-103。
- 是否要為 4 題串流錯誤增加有界診斷（需動日誌契約）。
