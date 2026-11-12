# 引導設定實跑與第 3 步分析品質紀錄（2026-11-08）

狀態：2026-11-09 已修正 F1–F5、F6-1/2/4/5/6、F7，相關離線回歸與前端正式建置通過；完整驗收仍有 2 項容器測試未通過（ADR-085）。F6-3 維持既有單次 60 秒測試，無須修改。未提交。真實模型三專案重跑另由主代理驗證；下列保留原始問題紀錄。

## 1. 測試範圍

| 項目 | 內容 |
|---|---|
| 版本 | `main` = `e437355` |
| 環境 | 本機 `loopback_evaluation`，port 8194，全新資料夾 `.tmp/walk-analysis/data`（可刪） |
| 分析與回答模型 | Ollama `qwen3.8:27b`（Q4_K_M，GPU，約 58 tok/s） |
| 資料查找模型 | Ollama `bge-m3`（1024 維） |
| 測試專案 | `xu-0306/live-subtitle`（143 檔，含中文 README）、`xu-0306/agent-foreman`（120 檔）、`xu-0306/framefit-media-shrinker`（5 檔，沒有 README） |
| 走過的步驟 | 1 模型 → 2 探索與選擇 → 3 分析 → 4 確認貢獻 → 5 基本資料 → 6 檢閱 → 草稿完成 |
| 沒做的 | GitHub Pages 發佈與 README 下載（對外發佈）。README 內容依 `src/reponpc/sharing/readme.py` 推算。 |

貢獻說明三個專案都填同一句測試文字：「我是這個專案的作者，負責設計與實作全部程式。」基本資料為中性測試文字。

## 2. 第 3 步分析結果

| 專案 | 狀態 | 耗時 | 推論數 | 評估 |
|---|---|---|---|---|
| agent-foreman | 完成 | 69 秒 | 6 | 逐條對照原始碼，6 條都正確。內容偏實作細節（16 個交接欄位、結束碼 2、`PLACEHOLDER_VALUE`），說明用途與架構的只有 1 條。沒有提到它是 Codex/Claude skill（`SKILL.md`、`agents/openai.yaml`）。 |
| framefit-media-shrinker | 完成 | 42 秒 | 2 | 沒有可用內容：「server.py 至少有 577–818 行」、「從專案名稱看是縮減媒體大小」。8 個引用片段全是 `AppHandler` 的小工具方法（`log_message`、`send_json` 等），沒有 `compress_video`、`compress_gif`、`bitrate_budget`、`app.js`、`index.html`。 |
| live-subtitle | 失敗 | 3 分 5 秒 | 0 | `PROVIDER_ERROR`，失敗階段「產生分析」，原因見 F2。 |

## 3. 問題清單

### F1. 分析結果不會進入 README（產品決策）

- `render_profile_readme`（`src/reponpc/sharing/readme.py:42`）每個專案只輸出連結、`summary`、`role`、`tags`、`demo_url`，註解寫明「never model output」。
- `summary` / `role` 來自第 4 步的貢獻建議，而建議只是改寫擁有者的貢獻說明。第 6 步也寫明「尚未確認的 AI 推論不會進入草稿」，但流程中沒有任何地方可以確認推論。
- 結果：這次的 README 專案段落是「負責 live-subtitle 專案的設計與全部程式實作。／專案作者」，沒有說明專案做什麼。草稿的 `tags` 也是空的。
- 影響：第 3 步的品質再好，也不會反映在最終產物 README 上。
- 建議（需擁有者決定）：第 4 步把分析推論變成「專案描述／標籤」的可編輯建議，由擁有者確認後才寫入 `summary` / `tags`。這樣仍遵守「README 只放擁有者確認過的文字」。

### F2. 中文內容較多的專案分析必定失敗（bug）

- 分析端打包證據時用 `_conservative_token_count`（`src/reponpc/admin/onboarding.py:1955`），1 單位 = 1 個 UTF-8 位元組，中文字算 3。預算由 `_analysis_context_budget`（`:1200`）算出，`_validate_analysis_request`（`:1686`）用同一套方式檢查。
- Ollama adapter 送出前用 `request_context_cost`（`src/reponpc/providers/contracts.py:108`）。它計算 ASCII 跳脫後的 JSON，中文字算 6（`\uXXXX`）。超過時 `_validate_context`（`src/reponpc/providers/ollama.py:324`）丟出 `CONTEXT_OVERFLOW`。
- 實測 `live-subtitle/README.zh-TW.md`：分析端算 9,079，adapter 算 15,581。
- 結果：打包時以為放得下，送出前被擋，請求根本沒送到 Ollama（Ollama 記錄中沒有這筆請求）。`_provider_error`（`onboarding.py:1866`）把 `CONTEXT_OVERFLOW` 變成不帶原因的 `PROVIDER_ERROR`。
- `request_context_cost` 的 docstring 寫明打包與送出前檢查應共用同一個函式，分析路徑沒有遵守。
- 建議修法：`_analysis_context_budget` 與 `_validate_analysis_request` 改用 `request_context_cost`。加一個以中文為主的證據回歸測試。

### F3. 檢索範圍太窄，沒有 README 的專案分析幾乎沒內容（品質）

- 只用一個固定問句檢索（`onboarding.py:656`），最多取 `ANALYSIS_CONTEXT_RECORDS = 8`（`:68`）筆。
- framefit 的 8 筆都落在 HTTP handler 的輔助方法，核心壓縮流程完全沒進到上下文。
- GitHub 專案描述（"A local-first FFmpeg GUI for compressing GIFs and videos to a target size…"）沒有提供給模型，所以模型只能從專案名稱猜用途。
- 位元組計數（每個 UTF-8 位元組算 1）非常保守，實際能用的上下文遠低於模型的 32k。
- 建議：一定放入專案描述與 README 摘要；依檔案或頂層定義做多樣化抽樣；以 token 預算為上限，而不是固定 8 筆。

### F4. 推論偏實作細節（品質）

- agent-foreman 的推論正確但瑣碎（欄位數量、結束碼）。對作品集或 README 有用的是「這是什麼、解決什麼問題、主要設計取捨」。
- 建議：在分析提示中，要求至少一條用途與一條架構推論，並避免單純描述檔案或行數。也可以拒收「只描述檔案大小或行數」的推論。

### F5. 多個專案的貢獻 ID 重複，建立草稿回 422（bug）

- 錯誤：`CONFIG_INVALID`，`owner claim IDs must be globally unique`（`src/reponpc/config/models.py:488`）。
- 模型產生的 claim ID 只在單一專案內檢查不重複（`ContributionProposal.unique_claim_ids`，`onboarding.py:442`）。三個專案的貢獻說明相同時，模型給出相同的 ID（`project-author`、`design-and-implementation`）。
- b11a732 只修了單一建議內的重複，沒處理跨專案。手動新增的 claim 用隨機 UUID，所以不受影響。
- 畫面只顯示「草稿內容未通過驗證」，使用者看不出是哪裡重複。
- 建議修法：產生建議時由後端把 ID 加上專案範圍，或建立草稿前在一處統一去重。

### F6. 使用流程問題（UX）

1. 分析失敗的專案在結果頁直接消失，底部仍顯示「3 個專案」，只有展開「分析診斷與批次詳情」才看得到錯誤。
2. 「重試需要確認的項目」只處理「待確認」項目。對失敗的專案按下去不送任何請求，畫面也沒有其他重試方式。
3. 本機模型第一次「測試模型」常因載入時間超過時限而失敗，使用者需要自己再按一次。
4. 同時按兩個專案的「產生可編輯建議」：第一個被中斷，第二個回 429，畫面沒有提示要一次一個。
5. 第 4 步的建議把「負責全部程式」寫成「專案唯一作者／Sole author」，比原文多了「唯一」。提示詞明令不可強化作者身分，這是輕微的強化。

### F7. `http://[::1]:11434` 被當成不可用（bug，輕微）

- `IPv6Address('::1').is_reserved` 在 Python 為 True，被 `_resolve_provider_destination` 的檢查（`src/reponpc/providers/http_transport.py:354`）擋下。
- `config/models.py` 本身接受 `::1`，兩處規則不一致。若 `localhost` 先解析出 `::1`，也會整組被拒。
- 建議修法：該檢查改成「保留位址但不是 loopback」才拒絕。

## 4. 本機環境觀察（不是 RepoNPC 的問題）

- OpenViking（`D:\OpenViking`）自己啟動了一個 `ollama serve`，佔住 `127.0.0.1:11434`。Ollama App 本身聽的是 `[::]:11434`。RepoNPC 的預設網址打到 OpenViking 那個實例，而 GPU 已被另一個實例的 qwen3.8:27b 佔用，所以只能跑 CPU（約 6 tok/s）。這次改用內網位址 `172.24.48.1:11434` 繞過。
- **安全：** Ollama App 從公網 IP 可以連到。記錄中有外部 IP（例如 39.157.97.254、51.79.207.222）持續呼叫 `/api/chat`、`/api/tags`。建議把 `OLLAMA_HOST` 改成只聽本機，或用防火牆擋掉 11434。

## 5. 第二輪：gpt-6.1-sol + 內建 bge-m3（2026-11-09）

- 環境：複製擁有者自己的資料夾（`runtime-data/local`，含 `coderelay` OpenAI-compatible 服務）到 `.tmp/walk-sol/data-owner`，port 8195。資料查找用內建 ONNX bge-m3（GPU）。沒有使用 Ollama。原資料夾沒有被修改。
- 同樣三個專案，同一批次一次跑完：

| 專案 | 狀態 | 耗時 | 推論數 | 評估（對照原始碼） |
|---|---|---|---|---|
| live-subtitle | 完成 | 44 秒 | 6 | 第一條正確說明用途與架構（Chrome 擴充功能擷取分頁音訊、PySide6 桌面程式、FastAPI 串流辨識、本機 Whisper）。其餘 5 條是設定契約、revision 衝突、`desktop_management` 協定等設計文件內容，正確但偏細，其中 3 條引用同一段 `docs/UI_SYNC_CONTRACTS.md`。 |
| agent-foreman | 完成 | 128 秒 | 6 | 第一條說明用途（把範圍明確、有獨立測試的工作交給子代理）。其餘 5 條是測試與 CLI 細節（就緒回執、sha256 長度、`handoff_required` 欄位、結束碼 2）。抽查 `validate_plan.py:519`、`fingerprint_scope.py:113-127` 正確。 |
| framefit-media-shrinker | 完成 | 41 秒 | 0 | 證據仍是 `server.py` 577–818 行的 8 個 3 行片段（與第一輪相同）。sol 判斷不足以推論，給 0 條，比第一輪的 2 條無用推論誠實，但結果一樣沒有內容。 |

- 比較：
  - 模型品質明顯較好：每條推論都標出「這是文件記載，不是已驗證的執行行為」，沒有誇大，中英文對應一致。
  - 但 F3、F4 不是模型問題：framefit 的證據完全相同，換模型也救不回；推論仍偏實作細節，因為上下文只有 8 筆片段，其中大部分是設計文件或測試。
  - **F2 修正範圍：** 只有 Ollama adapter（`providers/ollama.py`）使用 `request_context_cost` 做送出前檢查。OpenAI-compatible adapter 沒有這道檢查，所以 live-subtitle 這次成功。F2 只影響 Ollama 使用者，但仍是 bug（打包與檢查算法不一致）。
  - F1 不變：這些推論仍不會進入 README。
- 新發現 F6-6：在第 1 步按「測試模型」成功後，下方「使用這組模型分析」的回答模型選單會變成空的，「確認並前往選擇專案」按了沒有反應。重新載入頁面後恢復。前端篩選條件（`apps/web/src/features/admin/AnalysisSelectionPanel.tsx:69`）本身看起來正確，推測是測試後回傳的 profile 資料與清單合併時欄位不完整，尚未查明。

## 6. 為什麼本地模型（Ollama）分析會失敗

結論：主因是程式 bug（F2），不是本地模型能力不足。同一個專案用 gpt-6.1-sol 會成功，只是因為 OpenAI-compatible adapter 沒有送出前檢查，不是因為雲端模型的 context 比較大。

### 6.1 主因：兩套計數方式不一致（必定重現）

預設值：`REPONPC_CHAT_MAX_CONTEXT_TOKENS` = 32768，`REPONPC_ANALYSIS_MAX_OUTPUT_TOKENS` = 16384，安全邊界 `_ANALYSIS_CONTEXT_SAFETY_MARGIN_TOKENS` = 256。

| 位置 | 計數方式 | 中文字 | 換行、`"`、`\` |
|---|---|---|---|
| 分析打包與檢查：`admin/onboarding.py:1955` `_conservative_token_count`，被 `:688`、`:872`（逐筆證據）、`:1214`（預算）、`:1683`/`:1696`（檢查）使用 | UTF-8 位元組 | 3 | 1 |
| Ollama 送出前檢查：`providers/ollama.py:324` → `providers/contracts.py:108` `request_context_cost` | ASCII 跳脫後的 JSON 位元組 | 6 | 2 |

流程：

1. 分析端算出可用證據預算：32768 − 16384（輸出）− 提示與 schema − 256 ≈ 一萬多單位，再用 UTF-8 位元組把證據塞到接近上限。
2. Ollama adapter 用跳脫後的 JSON 重算，同一份請求變大。
3. 超過 32768 就丟出 `CONTEXT_OVERFLOW`，請求根本沒送到 Ollama。分析端把它包成不帶原因的 `PROVIDER_ERROR`（`onboarding.py:1866`）。
4. 重試時打包結果相同，所以每次都失敗。

實測放大倍率（跳脫後 ÷ UTF-8）：

| 檔案 | 倍率 |
|---|---|
| `live-subtitle/README.zh-TW.md` | 1.68 |
| `framefit-media-shrinker/server.py` | 1.10 |
| `agent-foreman/scripts/validate_plan.py` | 1.06 |
| `live-subtitle/gui/app.py` | 1.04 |
| `live-subtitle/README.md`（英文） | 1.03 |

- 中文為主的證據幾乎必定失敗。
- 英文程式碼也會放大 3–10%。證據塞滿預算時，多出的數百到一千多單位遠大於 256 的安全邊界，所以英文專案也會失敗。這次 agent-foreman 和 framefit 成功，是因為 8 筆片段還沒填滿預算。
- 同一個程式庫的其他路徑已經對齊：公開聊天（`chat/service.py:485`）的計數就是跳脫後 JSON；貢獻建議（`onboarding.py:1820-1832`）取兩者較大值。只剩分析路徑沒改，`request_context_cost` 的 docstring 也寫明打包與檢查要共用。
- 修法（不改對外契約）：讓 `onboarding._conservative_token_count` 與 `chat/service.py` 用同一個單位（`len(json.dumps(value)) - 2`），預算的保留部分改用 `request_context_cost`。另外把 `CONTEXT_OVERFLOW` 對應到可讀的失敗原因。回歸測試要用中文為主、而且證據剛好填滿預算的專案。

### 6.2 次要因素：可用證據本來就很少（品質，不會直接失敗）

- 位元組當 token 非常保守。中文 1 字算 6 單位，但實際約 1 個 token，所以中文證據實際只用到模型能力的一小部分。
- 輸出保留 16384，佔掉 context 的一半。實際的分析 JSON 加思考過程遠小於這個數。
- 結果：本地模型 32k context 中，能放證據的空間約一萬多單位。中文換算後只剩兩千多個字，再加上最多 8 筆的限制，就成為 F3 的根源之一。
- 可能的調整（需擁有者決定，屬於預設值變更）：調低分析輸出預算；依 Ollama `/api/show` 回報的模型 context 提高 `num_ctx`（目前固定取 32768 與模型上限的較小值）；或改用 Ollama 回傳的 `prompt_eval_count` 校正。

### 6.3 環境與介面因素（本次實際遇到）

- 本機兩個 Ollama 衝突：OpenViking 的實例佔住 `127.0.0.1:11434`，只能跑 CPU（約 6 tok/s），模型測試因此逾時（見第 4 節）。
- `http://[::1]:11434` 被出口檢查擋下（F7），使用者難以繞過上一點。
- 冷啟動：第一次「測試模型」要載入模型，常超過時限（F6-3）。
- `num_ctx` 固定 32768：顯示卡記憶體較小的使用者，KV cache 可能溢出到 CPU，速度大幅下降，增加逾時機會。

## 7. 建議處理順序

1. F2（分析計數與 Ollama 檢查不一致，見第 6.1 節）與 F5（claim ID 重複）：明確 bug，修法小，不改對外契約。F2 同時把 `CONTEXT_OVERFLOW` 顯示為可讀原因。
2. F6-1、F6-2、F6-6：失敗專案的顯示與重試；測試模型後分析選單變空。
3. F3、F4：檢索與提示改善。需要一組固定專案的前後對照（本紀錄的三個專案、兩種模型可當基準）。第 6.2 節的預設值調整一起評估。
4. F1：README 是否採用分析內容，需擁有者決定，可能要新增 ADR。
5. F7、F6-3 與其他輕微項目。
