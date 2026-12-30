# dsh-mimo-speak

[English](README.md) · [简体中文](README.zh.md) · 繁體中文

[![npm version](https://img.shields.io/npm/v/dsh-mimo-speak.svg)](https://www.npmjs.com/package/dsh-mimo-speak)
[![CI](https://github.com/F-YXL/dsh-mimo-speak/actions/workflows/ci.yml/badge.svg)](https://github.com/F-YXL/dsh-mimo-speak/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22.19-339933)](https://nodejs.org)
[![All Contributors](https://img.shields.io/github/all-contributors/F-YXL/dsh-mimo-speak?color=ee8449&style=flat-square)](#致謝)

把助手回覆「讀出來」的 DSH 外掛：**「外掛」頁與「設定」頁裡的設定卡片** + **每條已定稿助手回覆操作列裡的音量按鈕** + **帶可拖曳進度條的內嵌播放器**。語音由小米 MiMo TTS（`mimo-v2.5-tts`）合成，API Key 只存在於宿主端，瀏覽器只傳送文字、收到 WAV。

面向 **deepseek-harness `0.2.2-rc.1`–`rc.5`、`0.2.3-alpha.1`–`alpha.4` 、`0.3.0-rc.1`、`0.3.0-rc.2`、`0.3.0-rc.3`、`0.3.0-rc.4`、`0.3.0-rc.5`、`0.4.0-alpha.1`、`0.4.0-alpha.2`、`0.4.0-alpha.3` 與 `0.4.0-rc.1`**（`engines.dsh` 逐個顯式列明已驗證版本）。

## 功能

1. **「外掛」頁 → dsh-mimo-speak 詳情頁的設定卡片**
   - API Key（僅供寫入的輸入框：貼上即經官方 `credentials/set` 管道存入宿主憑證儲存，頁面不回顯；顯示「已設定/未設定」，清空儲存不改動已存金鑰）
   - 介面位址（預設 `https://api.xiaomimimo.com/v1`）、模型（預設 `mimo-v2.5-tts`）
   - 預設音色（官方 9 音色下拉選單：mimo_default、冰糖、茉莉、蘇打、白樺、Mia、Chloe、Milo、Dean）/ 音色複製樣本（宿主本機 WAV 路徑，24 kHz / 16 bit / 單聲道，5–15 s）
   - 預設風格（如「開心」「語速慢」「東北話」；留空由模型自行判斷，推薦）、單次最大字元數、請求逾時
   - **試聽**：用卡片當前（含未儲存修改）的風格/音色合成一句示例，內嵌播放
   - 標準表單行為：未儲存變更預覽、「已覆寫/還原預設」標籤、儲存/捨棄、唯讀部署提示
   - 同一套設定也出現在 **DSH「設定 → MiMo 朗讀」** 頁面；兩處共用同一表單行為、各自獨立儲存草稿，互不覆蓋
2. **每條已定稿助手回覆底部的音量按鈕**
   - 點選 → 宿主合成（Markdown 正規化：不朗讀程式碼區塊/URL/標記符號）→ 自動播放
   - **進度條可關（預設關）**：關掉只留播放/停止按鈕；開啟才有可拖曳進度條（指標拖曳、按一下定位、鍵盤 ←→/Home/End）
   - **停止是真取消**：中斷進行中的請求、作廢本輪、清空已排入佇列的音訊；`Esc` 同樣生效
   - 同時只有一條在播；播放中的操作列不再淡出
   - 失敗就地提示（未設定/逾時/上游拒絕/無文字等穩定錯誤碼 → 在地化文案）
3. **朗讀範圍四種模式**：簡要播報（先摘要再念：用當前對話模型把回覆濃縮成 1–2 句口播摘要，約 80 字；模型不可用時退回規則摘要）/ 只讀正文 / 智慧（正文+短程式碼）/ 全部
4. **Agent 工具 `mimo-tts-say`**
   - 參數：`text`（必填）、`voice`、`style`（選填覆寫）
   - 行為：合成 → 寫 `<工作階段工作區>/tts/speech-<時間戳>-<8位隨機>.wav` → 回傳絕對路徑 + 位元組數 + 長度
   - **只產出檔案，不發訊息**：要真的發出去，把返回的 path 交給當前聊天頻道自己的發語音工具
   - 為什麼寫進工作區：頻道端的傳送工具通常只接受工作區內的路徑
5. **安全邊界**：金鑰只在宿主；`/api/mimo-speak/*` 路由先過 Connection 信任圍欄；請求主體 1 MiB 上限；文字超過上限在句末截斷朗讀開頭。工具和網頁朗讀共用同一套 settings/憑證，不額外存金鑰。

## 系統需求

- DeepSeek Harness `0.2.2-rc.1`–`rc.5`、`0.2.3-alpha.1`–`alpha.4` 、`0.3.0-rc.1`、`0.3.0-rc.2`、`0.3.0-rc.3`、`0.3.0-rc.4`、`0.3.0-rc.5`、`0.4.0-alpha.1`、`0.4.0-alpha.2`、`0.4.0-alpha.3` 或 `0.4.0-rc.1`（`engines.dsh` 逐個顯式列明已驗證版本）
- Node.js `>= 22.19`
- 一個 MiMo API Key（https://api.xiaomimimo.com），僅執行時需要

## 安裝

**從 npm 安裝（推薦 —— 開啟應用程式內更新提醒）：**

```sh
dsh plugin --profile desktop add dsh-mimo-speak
```

Web 端改用 `web` profile（`dsh plugin --profile web add dsh-mimo-speak`），然後重新整理頁面。從 npm registry 安裝是讓 DSH 把該 bundle 標記為「可更新」的前提：此後重新整理會在原位提示新版本。無需建置授權 —— 本包自帶預建置的 `lib/` 且沒有 install 指令碼。

**鎖定某個版本：**

```sh
dsh plugin --profile desktop add dsh-mimo-speak@0.1.13
```

**從 GitHub 安裝（開發 / 預先發布）：**

```sh
dsh plugin --profile desktop add github:F-YXL/dsh-mimo-speak
```

0.1.7 起本包不帶 `prepare`/install 指令碼，git 安裝同樣無需 pnpm 建置授權（`allowBuilds`）。舊版本（≤0.1.6）從 git 安裝會被 pnpm 以 `ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED` 拒絕；改從 npm 安裝，或在 profile 的 `pnpm-workspace.yaml` 裡授權（`allowBuilds: { dsh-mimo-speak: true }`）。

> 從 `github:`、git tag、本機路徑或 tarball 安裝會以該 spec 記錄，並且在 DSH 內**不可更新** —— 永遠不會出現「可更新」提醒。要更新就移除後重新安裝（`mimo-speak` 命名空間下的設定會保留）。想要自動更新提醒，請用上面的 npm 安裝。

它也會出現在應用程式內的「外掛市場 / Discover」裡（儲存庫帶了 `dsh-plugin` topic，市場會自動收錄）。

安裝後，開啟「外掛 → dsh-mimo-speak」（或「設定 → MiMo 朗讀」），貼上 MiMo API Key 並點「試聽」，應能聽到範例語音。此後每條已定稿回覆下會出現音量按鈕。

### 更新

- **npm 安裝**：DSH「外掛」頁把該 bundle 標記為可更新。重新整理後顯示「可更新」，詳情頁一鍵升級到新版本。
- **git / 路徑 / tarball 安裝**：設計上無應用程式內提醒。重新新增同一 spec 即更新；或切到 npm 管道一次，此後即有提醒。

## 從原始碼或 tarball 建置

從原始碼建置請見英文「Install from source or tarball」一節；本包自帶預建置的 `lib/` 且沒有 install 指令碼，無需 pnpm 建置授權。

```sh
git clone https://github.com/F-YXL/dsh-mimo-speak.git
cd dsh-mimo-speak
dsh plugin --profile <profile> add .
dsh --profile <profile> --dump-config | grep mimo-speak   # 應看到 "# == dsh-mimo-speak" 層
```

原始碼與 tarball 安裝在 DSH 內同樣是 `updatable: false`（無更新提醒）。要更新提醒請用 npm 安裝。

## 設定

| 欄位 | 預設值 | 說明 |
|---|---|---|
| `apiKeyEnv` | `MIMO_API_KEY` | 憑證**參照名稱**，不是金鑰本身 |
| `baseUrl` | `https://api.xiaomimimo.com/v1` | 會自動追加 `/chat/completions` |
| `model` | `mimo-v2.5-tts` | 設定音色複製樣本後自動切到 `mimo-v2.5-tts-voiceclone` |
| `voice` | `mimo_default` | 預設：`mimo_default`、冰糖、茉莉、蘇打、白樺、Mia、Chloe、Milo、Dean |
| `voiceSamplePath` | — | 宿主本機 WAV，24 kHz / 16 bit / 單聲道，5–15 s |
| `style` | — | 如「開心」「語速慢」「東北話」；留空由模型判斷 |
| `maxChars` | `2000` | 超長文字在句末截斷 |
| `chunkChars` | `120` | 單次播放分段大小 |
| `timeoutMs` | `60000` | 請求逾時 |
| `autoRead` | `false` | 自動朗讀每條新定稿回覆 |
| `readScope` | `smart` | `brief` / `text` / `smart` / `all` |
| `fallbackEngine` | `none` | `none` 或 `edge` |
| `edgeVoice` | `zh-CN-XiaoxiaoNeural`（曉曉） | 任意 `edge-tts` 音色 id |

金鑰本身不要寫進設定檔案：在外掛卡片裡貼上後會存入宿主憑證儲存庫，參照名稱由 `apiKeyEnv` 指定（預設 `MIMO_API_KEY`）。若你存的是別的參照名稱，在 profile 的 `cordis.patch.yml` 裡覆寫該行，值填參照名稱、不是金鑰本身：

```yaml
- id: mimo-speak
  config:
    apiKeyEnv: MIMO_API_KEY
```

## 安全

API Key 經宿主憑證儲存庫（`credentials/set`）寫入，不會進入儲存庫檔案、記錄或瀏覽器。每條 `/api/mimo-speak/*` 路由先過宿主 Connection 信任圍欄（DSH 0.2.3、0.3.0-rc.1、0.3.0-rc.2、0.3.0-rc.3、0.3.0-rc.4、0.3.0-rc.5、0.4.0-alpha.1、0.4.0-alpha.2、0.4.0-alpha.3 與 0.4.0-rc.1 用 `connection.admit`，0.2.2 用 `connection.requestRejection`），來自應用程式可信來源之外的請求在動用金鑰前就被拒絕；圍欄對畸形准入 fail-closed，POST 路由拒絕非 JSON 內容型別（`415`）。請求主體上限 1 MiB，超長文字在句末截斷。

`npm run check:privacy` 掃描全部已追蹤檔案中的憑證、主目錄路徑與電子郵件，以及 git-ignored 的 `.privacy-markers` 裡列出的名字/主機名稱；`npm run check:privacy:history` 還會走遍歷史中的每個 blob 與提交身分。CI 每次推送都跑全歷史掃描，`npm publish` 在兩道掃描都透過前拒絕執行（`prepublishOnly`）。

發現漏洞請透過 [SECURITY.md](./SECURITY.md)，不要開公開 issue。

## 開發

```sh
npm install
npm run setup:hooks             # 每個 clone 一次：pre-push 隱私閘門（無 prepare 指令碼）
npm test                          # 120 項單元測試
npm run build                     # tsc + tsdown → lib/
node scripts/stub-e2e.mjs         # 真實 HTTP 測試樁端對端（96,044 位元組 WAV）
npm run check:privacy             # 隱私掃描，必須 0 命中
```

`lib/` 是有意提交進儲存庫的，所以 `dsh plugin add` 無需建置步驟。改了 `src/` 後執行 `npm run build` 並把 `lib/` 放進同一次提交；CI 會在已提交建置產物過期時失敗。

提交慣例與版本鎖定流程見 [CONTRIBUTING.md](./CONTRIBUTING.md)，發布步驟（npm 發布 + GitHub Release）見 [MAINTAINING.md](./MAINTAINING.md)。

### 目錄

```
dsh-mimo-speak/
├── package.json            # dsh.bundle + dsh.client manifest，engines.dsh 鎖已驗證版本集合
├── cordis.patch.yml        # bundle 層：插入 id: mimo-speak 行（兩端共用）
├── tsconfig.json           # tsc → lib/node（Node 端 + 型別）
├── tsdown.config.ts        # 官方 clientBundle 的樹外重製 → lib/client.js
├── icon.svg  locale/{zh,en}.json
├── src/
│   ├── index.ts            # Host 外掛：Config schema + Web 路由
│   ├── tts.ts              # MiMo TTS 客戶端（/chat/completions + audio 輸出區塊）
│   ├── wav.ts  normalize.ts# PCM→WAV 封裝；Markdown→可朗讀文字
│   ├── settings.ts         # 兩端共用：命名空間/路由/預設值/傳輸格式型別
│   └── client/             # 瀏覽器端：三個 slot 位置、播放器、設定卡片
├── tests/                  # 120 項單元測試（node --test）
└── scripts/
    ├── stub-e2e.mjs        # 本機測試樁服務端對端（無需真實金鑰）
    ├── live-e2e.mjs        # 真實 MiMo API 端對端（需 MIMO_API_KEY）
    └── check-privacy.mjs   # 推送前的隱私掃描
```

## 相容版本與「依版本選擇相容」

**發行不會依宿主版本自動下載對應相容版本。** 本外掛打包時把 `@deepseek-ai/dsh-*` 相依性鎖定在某一個 release（當前 0.2.2-rc.1），其他人取得的就是同一份 `package.json`。真正的版本閘門只有一處：

- `engines.dsh`：逐個顯式列明已驗證版本的閘門（當前 `=0.2.2-rc.1 || =0.2.2-rc.2 || =0.2.2-rc.3 || =0.2.2-rc.4 || =0.2.2-rc.5 || =0.2.3-alpha.1 || =0.2.3-alpha.2 || =0.2.3-alpha.3 || =0.2.3-alpha.4 || =0.3.0-rc.1 || =0.3.0-rc.2 || =0.3.0-rc.3 || =0.3.0-rc.4 || =0.3.0-rc.5 || =0.4.0-alpha.1 || =0.4.0-alpha.2 || =0.4.0-alpha.3 || =0.4.0-rc.1 || =0.4.0-rc.2 || =0.4.1-alpha.1`）。安裝程式只讀這個欄位，宿主版本不在名單內時靜默跳過本外掛。寫成顯式名單而非範圍是有意的——在 includePrerelease 語義下，範圍會靜默放行未來未驗證的版本。
- `dsh.compatibility.dshReleases`：官方欄位，鏡像同一份已驗證名單，供人閱讀與工具參考；安裝程式並不讀它，不是第二道閘門。未驗證的版本（如 `0.3.0-alpha.1`、未來的 `0.3.0` 正式版）在核查並顯式加入前不會被放行。

執行時實際用的 `@deepseek-ai/dsh-*` 執行個體由**宿主 dsh 自帶**，外掛程式碼只是重用宿主環境裡的版本。想讓舊版 dsh 也能用，得單獨發一份 pin 回舊版本的包（`scripts/pin-dsh-version.mjs` 一鍵產生），即「多版本並行發布」。

三個容易踩的坑：

1. `@deepseek-ai/dsh-*` 整條版本線共用同一個 release 版本號。
2. `@deepseek-ai/cordis` 與 `@deepseek-ai/schemastery` 是獨立版本號，不跟隨 release。
3. `0.2.0` 起 `dsh-scope` 成為 peer 相依性，需同時寫在 `peerDependencies` 與 `devDependencies` 裡，否則 `npm install` 報 `ERESOLVE`。

## MiMo 傳輸格式

```
POST {baseUrl}/chat/completions
標頭：api-key: <key>
主體：{ "model": "mimo-v2.5-tts",
      "audio": { "format": "wav", "voice": "mimo_default" },
      "messages": [{ "role": "assistant", "content": "<style>開心</style>要說的話" }] }
```

音色複製時切到 `mimo-v2.5-tts-voiceclone` 模型，參考音訊以 Data URI 放進 `audio.voice`。回應 `choices[0].message.audio.data` 為 base64 音訊（RIFF 或裸 PCM，裸 PCM 由外掛包成 24 kHz / 16 bit / mono WAV）。

## 與官方語音輸入外掛搭配

語音指令的辨識交給官方組合套件，本外掛只負責播報，兩者互補：

```bash
# 版本要與宿主對齊：DSH 0.2.2-rc.1 → 釘到同版本
dsh plugin --profile <profile> add @deepseek-ai/dsh-experimental-voice-input-bundle@0.2.2-rc.1
```

它是本機 SenseVoice 轉錄（首次使用時下載執行環境），辨識結果插入輸入框草稿，不會自動傳送。本外掛檢測到麥克風被開啟時會立即停止朗讀，所以「說完 → 傳送 → 自動朗讀回覆」這條流程不會把播報錄進去。

## 已知限制

- 按**訊息**朗讀：操作列屬於該條已定稿回覆，朗讀其正文（不讀思考區塊與工具呼叫）；程式碼區塊以「程式碼略」代替。
- 文字超過「單次最大字元數」時朗讀開頭並在句末截斷。
- Desktop（Electron）走 IPC 橋接 fetch，路由路徑不變。
- 語音輸入（麥克風）是官方 `@deepseek-ai/dsh-experimental-voice-input-bundle` 的職責，本外掛不重複實作。

## 貢獻

歡迎 bug 回報、功能想法與 pull request。請先讀 [CONTRIBUTING.md](./CONTRIBUTING.md) —— 尤其是用測試重現 bug、保持 `src/` 與已提交的 `lib/` 同步、執行隱私掃描這幾條。安全問題走 [SECURITY.md](./SECURITY.md)，不要開公開 issue。參與者需遵守[行為準則](./CODE_OF_CONDUCT.md)。

## 更新紀錄

版本歷史見 [CHANGELOG.md](./CHANGELOG.md) 與 [GitHub Releases](https://github.com/F-YXL/dsh-mimo-speak/releases)。npm 包是 DSH 應用程式內更新檢查所看的頻道。

## 致謝

感謝 [@strange2000](https://github.com/strange2000) 兩次非常詳細的 bug 回報：定位 DSH 0.2.3 移除了連線圍欄介面（[#5](https://github.com/F-YXL/dsh-mimo-speak/issues/5)，0.1.4 修復），以及指出隨套件發布的 `prepare` 指令碼會阻斷 pnpm ≥10 的 git 通訊協定安裝（[#6](https://github.com/F-YXL/dsh-mimo-speak/issues/6)，0.1.7 修復）。這樣高品質的報告讓外掛對所有使用者都更好。

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/F-YXL"><img src="https://wsrv.nl/?url=github.com/F-YXL.png&w=200&h=200&fit=cover&mask=circle&size=100" width="100px" height="100px" alt="F-YXL"/><br /><sub><b>F-YXL</b></sub></a><br /><a href="https://github.com/F-YXL/dsh-mimo-speak/commits?author=F-YXL" title="程式碼">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/strange2000"><img src="https://wsrv.nl/?url=github.com/strange2000.png&w=200&h=200&fit=cover&mask=circle&size=100" width="100px" height="100px" alt="strange2000"/><br /><sub><b>strange2000</b></sub></a><br /><a href="https://github.com/F-YXL/dsh-mimo-speak/issues?q=author%3Astrange2000" title="Bug 回報">🐛</a></td>
    </tr>
  </tbody>
</table>
<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->
<!-- ALL-CONTRIBUTORS-LIST:END -->

本專案遵循 [all-contributors](https://github.com/all-contributors/all-contributors) 規範，歡迎任何形式的貢獻。

## 授權條款

[MIT](./LICENSE) © F-YXL。
