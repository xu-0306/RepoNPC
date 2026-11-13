# 體驗走查問題修復規劃（2026-11-13）

狀態：規劃完成，**尚未開始修**。本文件給接手的實作 Agent 使用。
來源：2026-11-13 以 Codex gpt-6.1-sol high 對真實服務做的唯讀走查（真實瀏覽器、真實模型、真實 GitHub 公開資料）。主代理重現了 X01 並抓到模型原始輸出，也對照程式碼確認了 X02–X07 的行號。
基準版本：`main` = `4bfda5d`，加上工作目錄中尚未提交的 ADR-094 修改（卡片上限 10／引用 12、`passage_cache._evict` 修正）。

> 編號說明：本文件的 X01–X07 是 **2026-11-13 新編號**，與 F01–F18（2026-11-10）、F1–F7（2026-11-08）、N01–N07、M01–M04 無關。

## 1. 目標與讀者

產品終點：使用者產生含名片的 GitHub README，訪客點名片進入聊天頁。

- **使用者**：只知道 GitHub 是什麼。不會指令、不懂 `.env`。每一步只能有一個明顯的下一步。
- **訪客**：沒有程式背景的 HR。

## 2. 接手前必讀

1. `AGENTS.md`（必讀順序、需先問擁有者的事項、驗證要求）。
2. 本文件。
3. 原始證據（未進版控，可能被清掉；本文件不依賴它們）：
   - `.tmp/exp/out/final.md`：走查報告。
   - `.tmp/exp/out/shots/`：74 張截圖。
   - `.tmp/exp/out/chat/`：28 題的請求、原始 SSE、統計。
   - `.tmp/exp/diag/raw.jsonl`、`raw_old.jsonl`：模型原始輸出（主線程式碼與階段 2 之前的程式碼各一筆）。

共同規則：

- **不寫針對特定帳號、專案、模型或端點的規則**。測試專案與擁有者的端點只是樣本。
- 第 5 節列出的事項要先問擁有者，不可自行決定。
- 改到聊天提示詞時，要更新 `CHAT_POLICY_VERSION`（`src/reponpc/chat/service.py:37`，現值 `2026-11-13.1`），並在報告中列出。
- 每個行為變更都要有測試。驗收斷言只能等價替換或加強，不可刪除或放寬。
- 繁體中文與英文的行為要等價。
- 不可在日誌、測試夾具、快照中寫入模型回答原文、提示詞內容或任何金鑰。現有的聊天診斷只記固定原因碼，這條要保留。
- 下列用詞是擁有者定案的，不要改：Funnel URL、管理員、專案、網站資料。

## 3. 走查結果總覽

| 段落 | 結果 | 說明 |
|---|---|---|
| 管理端流程（登入 → 草稿完成） | 有阻礙 | 四個專案都完成，錯誤與警告為 0；X03、X04、X07 |
| 本機建置與啟用 | 順暢 | 全程畫面操作，約 29.5 秒內可試聊 |
| 訪客聊天 | **走不通** | 28 題實質回答 0；X01、X02、X05、X06 |
| README 與名片（本機預覽） | 順暢 | 未設 Pages 也能看到名片與中英文 README |

沒有走到的部分（修完後的驗證要補）：成功回答的串流、引用連結、多段落換行；AI 貢獻建議；翻譯；第一次設定模型；Pages、Funnel、真正的 GitHub README → 公開聊天頁。

## 4. 問題清單

### X01 — 聊天沒有任何一題交付回答（阻斷，影響訪客）

**現象**

- 28 題（畫面 3 題、公開端點 25 題），實質回答 0。
- 24 題：HTTP 200，回「這次沒能整理出可靠的回答，請再問一次。」，`no_match_kind` = `temporary`。伺服器日誌每題都有 `chat.answer.no_match.envelope_schema_invalid` 與 `chat.answer.envelope_invalid.schema_extra_field`，其中 22 題另有 `schema_missing_field`。這 24 題的 metadata 都有 7–8 筆 evidence，檢索沒有問題。
- 4 題：等待約 112 秒後串流錯誤（`REQUEST_FAILED`），日誌為 `chat.stream.error`，狀態 502。

**已確認的根因（24 題）**

模型的原始輸出內容正確，但格式與驗證器不合。實際輸出的形狀（內文省略）：

```json
{
  "version": 2,
  "insufficient_evidence": false,
  "segments": [
    { "type": "project", "text": "…", "source_ids": ["S2"], "repository_slugs": ["owner/repo"] }
  ]
}
```

與 `AnswerEnvelope`／`AnswerSegment`（`src/reponpc/chat/answers.py:139–163`，`extra="forbid"`）的差異：

1. 多了頂層 `version`。
2. 用 `type`，驗證器要 `kind`。
3. 這一題只選到一個專案，`repository_slugs` 必須不出現（`answers.py` 的 `validate_v2_answer`：`(segment.repository_slugs is not None) != multi_project` 即拒絕），模型卻給了。

為什麼模型會猜錯：

- 聊天提示詞（`src/reponpc/chat/service.py` 的 `_provider_messages`，約 513–560 行）只寫「Return envelope v2 with ordered, typed segments and source_ids from supplied blocks」與「If required, repository_slugs declares…」。**提示詞沒有寫出任何欄位名稱或 JSON 形狀**，完全依賴供應商端強制執行 JSON schema。
- 轉接器確實有送出 strict schema（`providers/openai_responses.py:193–201`、`providers/openai_compatible.py:117–125`；schema 由 `chat/service.py` 的 `_answer_schema` 產生，約 611–648 行）。
- 測試時使用的連線是 `openai_compatible` 供應商、Responses API。該端點這次沒有強制執行 schema，模型就從「envelope v2」「typed segments」字面猜出 `version` 與 `type`。

**這不是階段 2 的回歸**

- 用階段 2 之前的程式碼（`i3-int` = `e9ef7d9`）對同一份資料問同一題，失敗方式完全相同。
- `e9ef7d9..4bfda5d` 在 `src/reponpc/chat/` 沒有任何差異；`providers/` 只改了估算器（`contracts.py`、`ollama.py` 一行）。
- 同一份聊天程式碼在 2026-11-12 的走查答出 31 題，所以是端點行為改變。產品的弱點是：只要端點不強制 schema，聊天就全部失敗。

**修正方向**

- 在提示詞中明確寫出輸出的 JSON 形狀：頂層只有 `segments` 與 `insufficient_evidence`；每個 segment 的欄位是 `kind`（四個允許值）、`text`、`source_ids`；`repository_slugs` 只在本次請求選到多個專案時出現，否則不可出現。「是否需要 `repository_slugs`」要依當次請求動態寫進提示詞，不要讓模型判斷「If required」。
- 避免會誘導模型自創欄位的字眼（例如「envelope v2」「typed」），或在寫明形狀後保留也可以，以測試結果為準。
- 提示詞與 `_answer_schema` 的欄位說明要來自同一個來源，避免之後兩邊不一致。
- 繼續送出 strict schema，不要移除。
- 驗證器不要放寬：不可為了讓這個端點通過而接受 `type`、忽略多餘欄位，或加上針對特定模型的欄位對照表。
- 更新 `CHAT_POLICY_VERSION`。
- 檢查 `request_context_cost` 的估算是否因提示詞變長而需要調整（提示詞文字已計入訊息成本，預期不需要改，但要確認）。

**是否加一次修復重試**：見第 5 節 D1，要先問擁有者。

**未確認的部分（4 題串流錯誤）**

- 只知道日誌狀態 502、約 112 秒。`src/reponpc/api/visitor_ingress.py:496、531` 會回安全的通用錯誤，所以 502 不等於上游的 HTTP 狀態。
- 要先查出這 4 題停在哪個階段（上游逾時、轉接器串流解析、或聊天期限），再決定是否需要修。不要在沒有證據時把它歸因於估算器或端點。
- 訪客等 112 秒才看到失敗，體驗很差。查清原因後評估是否要更早結束並提示；若涉及逾時門檻，見第 5 節 D2。

**驗收**

- 單元測試：對一個「不強制 schema、只照提示詞回答」的假供應商，提示詞本身要足以讓輸出通過驗證。至少要有一個測試鎖住「提示詞包含 schema 的每一個必填欄位名稱與 `kind` 的每一個允許值」，以及單一專案與多專案兩種情況下 `repository_slugs` 的說明不同。這個測試不可以靠比對固定字串通過；要從 `_answer_schema` 的結果推導期望值。
- 現有的 `tests/unit/test_answer_validation.py`、`test_chat_answer_diagnostics.py`、`test_chat_provider_scenarios.py`、`test_chat_project_scope.py` 全部通過，斷言不放寬。
- 真實走查（主代理執行，不是實作 Agent）：對不強制 schema 的端點，用原 20 題加補充題各問一次，實質回答數與 2026-11-12 的 31/48 相比不得更差；單一專案題與多專案比較題都要有通過的例子；繁中與英文各至少一題。

### X02 — 聊天失敗後的按鈕與「處理了…」標題小於 44×44（明顯，影響訪客）

- 重現：390 px 開訪客頁，送出問題，等到 temporary 或錯誤。
- 量測：「再問一次」76×31.5、「重試這個問題」106×31.5；可展開的「處理了…」標題高 24 px。初始頁面的控制項都達標，只有失敗狀態出現的這些不達標。
- 位置：`apps/web/src/app/VisitorConversation.tsx:181–186`（重試按鈕是沒有套尺寸樣式的原生 `button`）；`apps/web/src/visitor.css:680–683`（`.chat-process__details > summary` 的最小高度 24 px）。
- 修正：這些控制項的可點範圍至少 44×44；鍵盤焦點框要保留。
- 驗收：瀏覽器測試在 390 px 量這三個控制項的 `getBoundingClientRect`，寬高都 ≥ 44。

### X03 — 手動填寫的貢獻被標成「AI 建議（尚未確認）」（明顯，影響使用者）

- 重現：貢獻步驟 → 填原始說明 →「手動輸入貢獻」→ 編輯任一欄位或新增自述。沒有按過模型建議，標題卻由「手動填寫的貢獻」變成「AI 建議（尚未確認）」。
- 位置：手動編輯也經 `dispatchProposal`（`apps/web/src/features/admin/GuidedOnboardingView.tsx:833`）送出 `SET_CONTRIBUTION_PROPOSAL`；該 action 固定寫 `proposalSource: "model"`（`apps/web/src/features/admin/guidedOnboarding.ts:793–802`）；標題依此選字（`GuidedOnboardingView.tsx:1355–1361`）。
- 修正：編輯既有提案時保留原本的來源；只有模型產生的提案才標為 `model`。先 grep `SET_CONTRIBUTION_PROPOSAL` 的所有送出點，在共用的地方修一次。
- 注意：使用者把模型建議改過之後算哪一種來源，現行規格若沒有定義，維持 `model`（保守做法：內容仍源自模型）。
- 驗收：`guidedOnboarding` 的 reducer 測試：手動提案編輯後 `proposalSource` 仍是手動；模型提案編輯後仍是 `model`。

### X04 — 標籤欄逐字輸入時打不出空白（明顯，影響使用者）

- 重現：貢獻步驟的標籤欄逐字鍵入「用途：AI 任務分工」，得到「用途：AI任務分工」。這個結果會一路進到 README。整段貼上的行為沒有驗證。
- 位置：`apps/web/src/features/admin/GuidedOnboardingView.tsx:1520–1530`。`onChange` 每次都把每一行 `trim()`，再用 `join("\n")` 回填 `value`，所以打到一半的行尾空白立刻被刪掉。
- 修正：輸入過程不要改動使用者正在打的文字；整理（去頭尾空白、去空行）移到失焦或送出時。檢查同檔案是否有其他欄位用同樣的寫法，一起修。
- 驗收：元件測試用逐字輸入（不是一次設定整個值）打出含空白的標籤，值保留空白；送出後的資料頭尾無空白、沒有空標籤。

### X05 — 桌面聊完切到手機寬度，最新回答跑出可見範圍（小，影響訪客）

- 重現：1440 px 問三題，保留紀錄，改成 390 px。輸入框仍在底部，但最新回答在下方看不到（當時 scrollTop 239、clientHeight 309、scrollHeight 935）。
- 只確認了「1440 → 390」這個切換情境；沒有證據顯示手機直接載入也有問題。
- 位置：`apps/web/src/app/VisitorPage.tsx:226–233`。自動捲動的 effect 只依回答內容、題數、pending 變化觸發，不含版面尺寸變化。
- 優先度最低。真實訪客很少在對話中途改變寬度；手機旋轉螢幕是可能的觸發情境。若修，用平台既有機制（例如 `ResizeObserver`）即可，不要加依賴。

### X06 — 沒答出來仍顯示「回答完成」（小，影響訪客）

- 重現：回答是「這次沒能整理出可靠的回答，請再問一次。」，上方狀態列卻顯示「回答完成」。
- 位置：收到 `complete` 事件後一律把 `process.status` 設為 `complete`（`apps/web/src/app/VisitorApp.tsx:423–437`），即使 `insufficient_evidence` 為 true 且 `no_match_kind` 為 `temporary`；狀態列直接讀該狀態的文案（`apps/web/src/app/VisitorConversation.tsx:260–266`）。
- 修正：temporary 或沒有內容的結果，狀態列不可顯示成「回答完成」。新文案要繁中、英文及其他已支援語言都有。
- 驗收：元件測試：temporary 結果的狀態列文字不等於成功回答的狀態列文字；螢幕閱讀器讀到的 `role="status"` 文字一致。

### X07 — 歡迎頁的終點說明與模型頁資訊偏技術（小，影響使用者）

- 歡迎頁原句：「最後會產生可預覽、複製或下載的網站語言設定檔。」（`apps/web/src/features/admin/GuidedOnboardingView.tsx:264–266`，`introBody`）。使用者要的終點是 README 名片與聊天頁，不是設定檔。
- 模型已備妥（2/2）時，模型角色的細節仍預設展開（`apps/web/src/features/admin/ModelSetupWorkspace.tsx:296`，`useState(true)`），畫面出現「環境預設連線」「OpenAI-compatible」與完整模型識別字。
- 分析診斷區另有「已選 repositories」「模型 provider」「預計並行數 2/4」這類中英夾雜的字。
- 修正：歡迎頁用一句話講最終成果（README 上的名片，訪客點了可以聊天）；模型已可用時細節預設收合，還沒設好時才展開；診斷區的英文名詞換成一般用語。文案用短句、一句一件事、不用術語。
- 這輪沒有驗證「第一次設定模型」的難度，不要據此改動模型設定流程本身。

### 附記：已知問題 M03（本輪只觀察）

`/api/admin/onboarding/analysis-batches/active` 在已有較新成功批次時，仍回較舊的 `completed_with_errors` 批次（兩項舊 `ANALYSIS_TIMEOUT`）。這輪沒有因此卡住，畫面有四份新結果；但還原資訊容易和最新成果混淆。不在本文件的修復範圍，除非擁有者另外指定。

## 5. 要先問擁有者的事項

- **D1　聊天格式失敗時是否自動重試一次。** 選項：(a) 只修提示詞，不重試；(b) 驗證器回 `ENVELOPE_SCHEMA_INVALID` 時，帶著固定的格式提醒再呼叫一次模型。(b) 多一層保護，但每次失敗多一次模型費用與等待時間，且牽涉回退行為與模型呼叫次數的契約。建議先做 (a)，用真實走查的數字決定要不要 (b)。
- **D2　串流錯誤的等待上限。** 查清 4 題 112 秒錯誤的原因後，若要縮短訪客等待時間，會改到逾時門檻，屬於對外行為。
- **D3　X06 的新狀態文案**（繁中與英文原句）。
- **D4　X07 的歡迎頁新文案**（繁中與英文原句）。

## 6. 建議順序與分工

1. **X01**（提示詞寫明形狀＋查 4 題串流錯誤）。阻斷終點，最優先。只動 `src/reponpc/chat/` 與對應測試。
2. **X03、X04**（管理端資料正確性）。只動 `apps/web/src/features/admin/`，可與 X01 平行。
3. **X02、X06**（訪客頁失敗狀態）。只動 `apps/web/src/app/` 與 `visitor.css`，可與上面平行；X06 等 D3。
4. **X07**（文案與預設收合），等 D4。
5. **X05**，有餘力再做。

X03／X04／X07 都會改 `GuidedOnboardingView.tsx`；若分給不同 Agent，這三項要交給同一個，或依序做。

## 7. 驗證

實作 Agent 完成後至少要跑：

- Python：格式、lint、型別檢查、`tests/unit` 中聊天相關測試與安全回歸測試。
- TypeScript：格式、lint、型別檢查、單元測試、正式建置。
- UI 變更的瀏覽器與無障礙測試（1440 與 390 px）。
- pytest 的 `--basetemp` 放在 `.tmp/` 內，不可放在 `runtime-data/`。

主代理會另外做真實走查（真實模型、拋棄式資料副本），不接受只憑報告宣告完成。真實走查時 `apps/web/dist` 要先重新建置；本輪發現它停在 2026-11-09，比 2026-11-12 合併的前端舊。

最終報告要列出：改了哪些檔案、對應的 X 編號、每項驗收的通過／未通過、所有被改動的既有斷言（原 → 新）、版本常數的變更、仍未解決或需要擁有者決定的事項。
