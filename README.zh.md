# dsh-mimo-speak

[English](README.md) · 简体中文 · [繁體中文](README.zh-TW.md)

[![npm version](https://img.shields.io/npm/v/dsh-mimo-speak.svg)](https://www.npmjs.com/package/dsh-mimo-speak)
[![CI](https://github.com/F-YXL/dsh-mimo-speak/actions/workflows/ci.yml/badge.svg)](https://github.com/F-YXL/dsh-mimo-speak/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D22.19-339933)](https://nodejs.org)
[![All Contributors](https://img.shields.io/github/all-contributors/F-YXL/dsh-mimo-speak?color=ee8449&style=flat-square)](#鸣谢)

把助手回复「读出来」的 DSH 插件：**「插件」页与「设置」页里的配置卡片** + **每条已定稿助手回复动作行里的音量按钮** + **带可拖动进度条的内联播放器**。语音由小米 MiMo TTS（`mimo-v2.5-tts`）合成，API Key 只存在于宿主侧，浏览器只发送文本、收到 WAV。

面向 **deepseek-harness `0.2.2-rc.1`–`rc.5`、`0.2.3-alpha.1`–`alpha.4` 、`0.3.0-rc.1`、`0.3.0-rc.2`、`0.3.0-rc.3`、`0.3.0-rc.4`、`0.3.0-rc.5`、`0.4.0-alpha.1`、`0.4.0-alpha.2`、`0.4.0-alpha.3` 与 `0.4.0-rc.1`**（`engines.dsh` 逐个显式列明已验证版本）。

## 功能

1. **「插件」页 → dsh-mimo-speak 详情页的配置卡片**
   - API Key（只写输入框：粘贴即经官方 `credentials/set` 通道存入宿主凭据存储，页面不回显；显示「已配置/未配置」，清空保存不改动已存密钥）
   - 接口地址（默认 `https://api.xiaomimimo.com/v1`）、模型（默认 `mimo-v2.5-tts`）
   - 预置音色（官方 9 音色下拉：mimo_default、冰糖、茉莉、苏打、白桦、Mia、Chloe、Milo、Dean）/ 音色克隆样本（宿主本地 WAV 路径，24 kHz / 16 bit / 单声道，5–15 s）
   - 默认风格（如「开心」「语速慢」「东北话」；留空由模型自行判断，推荐）、单次最大字符数、请求超时
   - **试听**：用卡片当前（含未保存修改）的风格/音色合成一句示例，内联播放
   - 标准表单行为：脏值预览、「已覆盖/恢复默认」徽标、保存/放弃、只读部署提示
   - 同一套设置也出现在 **DSH「设置 → MiMo 朗读」** 页面；两处共用同一表单行为、各自独立保存草稿，互不覆盖
2. **每条已定稿助手回复底部的音量按钮**
   - 点击 → 宿主合成（Markdown 归一化：不朗读代码块/URL/标记符号）→ 自动播放
   - **进度条可关（默认关）**：关掉只留播放/停止按钮；打开才有可拖动进度条（指针拖拽、单击定位、键盘 ←→/Home/End）
   - **停止是真取消**：中断在途请求、作废本轮、清空已排程音频；`Esc` 同样生效
   - 同时只有一条在播；播放中动作行不再悬停淡出
   - 失败就地提示（未配置/超时/上游拒绝/无文本等稳定错误码 → 本地化文案）
3. **朗读范围四档**：简要播报（先摘要再念：用当前对话模型把回复浓缩成 1–2 句口播摘要，约 80 字；模型不可用时退回规则摘要）/ 只读正文 / 智能（正文+短代码）/ 全部
4. **Agent 工具 `mimo-tts-say`**
   - 参数：`text`（必填）、`voice`、`style`（可选覆盖）
   - 行为：合成 → 写 `<会话工作区>/tts/speech-<时间戳>-<8位随机>.wav` → 返回绝对路径 + 字节数 + 时长
   - **只产出文件，不发消息**：要真的发出去，把返回的 path 交给当前聊天渠道自己的发语音工具
   - 为什么写进工作区：渠道侧的发送工具通常只接受工作区内的路径
5. **安全边界**：密钥只在宿主；`/api/mimo-speak/*` 路由先过 Connection 信任栅栏；请求体 1 MiB 上限；文本超预算在句末截断朗读开头。工具和网页朗读共用同一套 settings/凭据，不额外存密钥。

## 要求

- DeepSeek Harness `0.2.2-rc.1`–`rc.5`、`0.2.3-alpha.1`–`alpha.4` 、`0.3.0-rc.1`、`0.3.0-rc.2`、`0.3.0-rc.3`、`0.3.0-rc.4`、`0.3.0-rc.5`、`0.4.0-alpha.1`、`0.4.0-alpha.2`、`0.4.0-alpha.3` 或 `0.4.0-rc.1`（`engines.dsh` 逐个显式列明已验证版本）
- Node.js `>= 22.19`
- 一个 MiMo API Key（https://api.xiaomimimo.com），仅运行时需要

## 安装

**从 npm 安装（推荐 —— 开启应用内更新提醒）：**

```sh
dsh plugin --profile desktop add dsh-mimo-speak
```

Web 端改用 `web` profile（`dsh plugin --profile web add dsh-mimo-speak`），然后刷新页面。从 npm registry 安装是让 DSH 把该 bundle 标记为「可更新」的前提：此后刷新会在原位提示新版本。无需构建授权 —— 本包自带预构建的 `lib/` 且没有 install 脚本。

**钉住某个版本：**

```sh
dsh plugin --profile desktop add dsh-mimo-speak@0.1.13
```

**从 GitHub 安装（开发 / 预发布）：**

```sh
dsh plugin --profile desktop add github:F-YXL/dsh-mimo-speak
```

0.1.7 起本包不带 `prepare`/install 脚本，git 安装同样无需 pnpm 构建授权（`allowBuilds`）。旧版本（≤0.1.6）从 git 安装会被 pnpm 以 `ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED` 拒绝；改从 npm 安装，或在 profile 的 `pnpm-workspace.yaml` 里授权（`allowBuilds: { dsh-mimo-speak: true }`）。

> 从 `github:`、git tag、本地路径或 tarball 安装会以该 spec 记录，并且在 DSH 内**不可更新** —— 永远不会出现「可更新」提醒。要更新就移除后重装（`mimo-speak` 命名空间下的设置会保留）。想要自动更新提醒，请用上面的 npm 安装。

它也会出现在应用内的「插件市场 / Discover」里（仓库带了 `dsh-plugin` topic，市场会自动收录）。

安装后，打开「插件 → dsh-mimo-speak」（或「设置 → MiMo 朗读」），粘贴 MiMo API Key 并点「试听」，应能听到示例音。此后每条已定稿回复下会出现音量按钮。

### 更新

- **npm 安装**：DSH「插件」页把该 bundle 标记为可更新。刷新后显示「可更新」，详情页一键升级到新版本。
- **git / 路径 / tarball 安装**：设计上无应用内提醒。重新添加同一 spec 即更新；或切到 npm 通道一次，此后即有提醒。

## 从源码或 tarball 构建

从源码构建请见英文「Install from source or tarball」一节；本包自带预构建的 `lib/` 且没有 install 脚本，无需 pnpm 构建授权。

```sh
git clone https://github.com/F-YXL/dsh-mimo-speak.git
cd dsh-mimo-speak
dsh plugin --profile <profile> add .
dsh --profile <profile> --dump-config | grep mimo-speak   # 应看到 "# == dsh-mimo-speak" 层
```

源码与 tarball 安装在 DSH 内同样是 `updatable: false`（无更新提醒）。要更新提醒请用 npm 安装。

## 配置

| 字段 | 默认值 | 说明 |
|---|---|---|
| `apiKeyEnv` | `MIMO_API_KEY` | 凭据**引用名**，不是密钥本身 |
| `baseUrl` | `https://api.xiaomimimo.com/v1` | 会自动追加 `/chat/completions` |
| `model` | `mimo-v2.5-tts` | 设置音色克隆样本后自动切到 `mimo-v2.5-tts-voiceclone` |
| `voice` | `mimo_default` | 预置：`mimo_default`、冰糖、茉莉、苏打、白桦、Mia、Chloe、Milo、Dean |
| `voiceSamplePath` | — | 宿主本地 WAV，24 kHz / 16 bit / 单声道，5–15 s |
| `style` | — | 如「开心」「语速慢」「东北话」；留空由模型判断 |
| `maxChars` | `2000` | 超长文本在句末截断 |
| `chunkChars` | `120` | 单次播放分块大小 |
| `timeoutMs` | `60000` | 请求超时 |
| `autoRead` | `false` | 自动朗读每条新定稿回复 |
| `readScope` | `smart` | `brief` / `text` / `smart` / `all` |
| `fallbackEngine` | `none` | `none` 或 `edge` |
| `edgeVoice` | `zh-CN-XiaoxiaoNeural`（晓晓） | 任意 `edge-tts` 音色 id |

密钥本身不要写进配置文件：在插件卡片里粘贴后会存入宿主凭据库，引用名由 `apiKeyEnv` 指定（默认 `MIMO_API_KEY`）。若你存的是别的引用名，在 profile 的 `cordis.patch.yml` 里覆写该行，值填引用名、不是密钥本身：

```yaml
- id: mimo-speak
  config:
    apiKeyEnv: MIMO_API_KEY
```

## 安全

API Key 经宿主凭据库（`credentials/set`）写入，不会进入仓库文件、日志或浏览器。每条 `/api/mimo-speak/*` 路由先过宿主 Connection 信任栅栏（DSH 0.2.3、0.3.0-rc.1、0.3.0-rc.2、0.3.0-rc.3、0.3.0-rc.4、0.3.0-rc.5、0.4.0-alpha.1、0.4.0-alpha.2、0.4.0-alpha.3 与 0.4.0-rc.1 用 `connection.admit`，0.2.2 用 `connection.requestRejection`），来自应用可信来源之外的请求在动用密钥前就被拒绝；栅栏对畸形准入 fail-closed，POST 路由拒绝非 JSON 内容类型（`415`）。请求体上限 1 MiB，超长文本在句末截断。

`npm run check:privacy` 扫描全部已跟踪文件中的凭据、主目录路径与邮箱，以及 git-ignored 的 `.privacy-markers` 里列出的名字/主机名；`npm run check:privacy:history` 还会走遍历史中的每个 blob 与提交身份。CI 每次推送都跑全历史扫描，`npm publish` 在两道扫描都通过前拒绝执行（`prepublishOnly`）。

发现漏洞请走 [SECURITY.md](./SECURITY.md)，不要开公开 issue。

## 开发

```sh
npm install
npm run setup:hooks             # 每个克隆一次：pre-push 隐私门禁（无 prepare 脚本）
npm test                          # 120 项单测
npm run build                     # tsc + tsdown → lib/
node scripts/stub-e2e.mjs         # 真实 HTTP 桩端到端（96,044 字节 WAV）
npm run check:privacy             # 隐私扫描，必须 0 命中
```

`lib/` 是有意提交进仓库的，所以 `dsh plugin add` 无需构建步骤。改了 `src/` 后运行 `npm run build` 并把 `lib/` 放进同一次提交；CI 会在已提交构建产物过期时失败。

提交规范与版本钉定流程见 [CONTRIBUTING.md](./CONTRIBUTING.md)，发版步骤（npm 发布 + GitHub Release）见 [MAINTAINING.md](./MAINTAINING.md)。

### 目录

```
dsh-mimo-speak/
├── package.json            # dsh.bundle + dsh.client manifest，engines.dsh 锁已验证版本集合
├── cordis.patch.yml        # bundle 层：插入 id: mimo-speak 行（两侧共用）
├── tsconfig.json           # tsc → lib/node（Node 半侧 + 类型）
├── tsdown.config.ts        # 官方 clientBundle 的树外复刻 → lib/client.js
├── icon.svg  locale/{zh,en}.json
├── src/
│   ├── index.ts            # Host 插件：Config schema + Web 路由
│   ├── tts.ts              # MiMo TTS 客户端（/chat/completions + audio 输出块）
│   ├── wav.ts  normalize.ts# PCM→WAV 封装；Markdown→可朗读文本
│   ├── settings.ts         # 两侧共享：命名空间/路由/默认值/线格式类型
│   └── client/             # 浏览器半侧：三个 slot 席位、播放器、配置卡片
├── tests/                  # 120 项单测（node --test）
└── scripts/
    ├── stub-e2e.mjs        # 本地桩服务端到端（无需真实密钥）
    ├── live-e2e.mjs        # 真实 MiMo API 端到端（需 MIMO_API_KEY）
    └── check-privacy.mjs   # 推送前的隐私扫描
```

## 适配版本与「按版本选适配」

**分发不会按宿主版本自动下载对应适配版本。** 本插件打包时把 `@deepseek-ai/dsh-*` 依赖锁死在某一个 release（当前 0.2.2-rc.1），别人拉到的就是同一份 `package.json`。真正的版本闸门只有一处：

- `engines.dsh`：逐个显式列明已验证版本的闸门（当前 `=0.2.2-rc.1 || =0.2.2-rc.2 || =0.2.2-rc.3 || =0.2.2-rc.4 || =0.2.2-rc.5 || =0.2.3-alpha.1 || =0.2.3-alpha.2 || =0.2.3-alpha.3 || =0.2.3-alpha.4 || =0.3.0-rc.1 || =0.3.0-rc.2 || =0.3.0-rc.3 || =0.3.0-rc.4 || =0.3.0-rc.5 || =0.4.0-alpha.1 || =0.4.0-alpha.2 || =0.4.0-alpha.3 || =0.4.0-rc.1 || =0.4.0-rc.2 || =0.4.1-alpha.1`）。安装器只读这个字段，宿主版本不在名单内时静默跳过本插件。写成显式名单而非范围是有意的——在 includePrerelease 语义下，范围会静默放行未来未验证的版本。
- `dsh.compatibility.dshReleases`：官方字段，镜像同一份已验证名单，供人阅读与工具参考；安装器并不读它，不是第二道闸门。未验证的版本（如 `0.3.0-alpha.1`、未来的 `0.3.0` 正式版）在核查并显式加入前不会被放行。

运行时实际用的 `@deepseek-ai/dsh-*` 实例由**宿主 dsh 自带**，插件代码只是复用宿主环境里的版本。想让旧版 dsh 也能用，得单独发一份 pin 回旧版本的包（`scripts/pin-dsh-version.mjs` 一键生成），即「多版本并行发布」。

三个容易踩的坑：

1. `@deepseek-ai/dsh-*` 整条线共用同一个 release 版本号。
2. `@deepseek-ai/cordis` 与 `@deepseek-ai/schemastery` 是独立版本号，不跟随 release。
3. `0.2.0` 起 `dsh-scope` 成为 peer 依赖，需同时写在 `peerDependencies` 与 `devDependencies` 里，否则 `npm install` 报 `ERESOLVE`。

## MiMo 线格式

```
POST {baseUrl}/chat/completions
头：api-key: <key>
体：{ "model": "mimo-v2.5-tts",
      "audio": { "format": "wav", "voice": "mimo_default" },
      "messages": [{ "role": "assistant", "content": "<style>开心</style>要说的话" }] }
```

音色克隆时切到 `mimo-v2.5-tts-voiceclone` 模型，参考音频以 Data URI 放进 `audio.voice`。响应 `choices[0].message.audio.data` 为 base64 音频（RIFF 或裸 PCM，裸 PCM 由插件包成 24 kHz / 16 bit / mono WAV）。

## 与官方语音输入插件配合

语音指令的识别交给官方组合包，本插件只负责播报，两者互补：

```bash
# 版本要与宿主对齐：DSH 0.2.2-rc.1 → 钉到同版本
dsh plugin --profile <profile> add @deepseek-ai/dsh-experimental-voice-input-bundle@0.2.2-rc.1
```

它是本地 SenseVoice 转写（首次使用下载运行时），识别结果插入输入框草稿，不会自动发送。本插件检测到麦克风被打开时会立即停止朗读，所以「说完 → 发送 → 自动朗读回复」这条链路不会把播报录进去。

## 已知边界

- 按**消息**朗读：动作行属于该条已定稿回复，朗读其正文（不读思考块与工具调用）；代码块以「代码略」代替。
- 文本超过「单次最大字符数」时朗读开头并在句末截断。
- Desktop（Electron）走 IPC 桥接 fetch，路由路径不变。
- 语音输入（麦克风）是官方 `@deepseek-ai/dsh-experimental-voice-input-bundle` 的职责，本插件不重复实现。

## 贡献

欢迎 bug 报告、功能想法与 pull request。请先读 [CONTRIBUTING.md](./CONTRIBUTING.md) —— 尤其是用测试复现 bug、保持 `src/` 与已提交的 `lib/` 同步、运行隐私扫描这几条。安全问题走 [SECURITY.md](./SECURITY.md)，不要开公开 issue。参与者需遵守[行为准则](./CODE_OF_CONDUCT.md)。

## 更新日志

版本历史见 [CHANGELOG.md](./CHANGELOG.md) 与 [GitHub Releases](https://github.com/F-YXL/dsh-mimo-speak/releases)。npm 包是 DSH 应用内更新检查所看的渠道。

## 鸣谢

感谢 [@strange2000](https://github.com/strange2000) 两次非常详细的 bug 报告：定位 DSH 0.2.3 移除了连接围栏接口（[#5](https://github.com/F-YXL/dsh-mimo-speak/issues/5)，0.1.4 修复），以及指出随包发布的 `prepare` 脚本会堵死 pnpm ≥10 的 git 协议安装（[#6](https://github.com/F-YXL/dsh-mimo-speak/issues/6)，0.1.7 修复）。这样高质量的报告让插件对所有用户都更好。

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/F-YXL"><img src="https://wsrv.nl/?url=github.com/F-YXL.png&w=200&h=200&fit=cover&mask=circle&size=100" width="100px" height="100px" alt="F-YXL"/><br /><sub><b>F-YXL</b></sub></a><br /><a href="https://github.com/F-YXL/dsh-mimo-speak/commits?author=F-YXL" title="代码">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/strange2000"><img src="https://wsrv.nl/?url=github.com/strange2000.png&w=200&h=200&fit=cover&mask=circle&size=100" width="100px" height="100px" alt="strange2000"/><br /><sub><b>strange2000</b></sub></a><br /><a href="https://github.com/F-YXL/dsh-mimo-speak/issues?q=author%3Astrange2000" title="Bug 报告">🐛</a></td>
    </tr>
  </tbody>
</table>
<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->
<!-- ALL-CONTRIBUTORS-LIST:END -->

本项目遵循 [all-contributors](https://github.com/all-contributors/all-contributors) 规范，欢迎任何形式的贡献。

## 许可证

[MIT](./LICENSE) © F-YXL。
