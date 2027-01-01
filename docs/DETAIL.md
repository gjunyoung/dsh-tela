# Tela 工作台

把本地 [tela](https://github.com/sfumato-ai/tela)（MiniMax-H3 的 C++/CUDA 推理引擎）接进 DSH 的面板：
安装与配置引擎、生成首尾帧 / 参考图 / EverWorld-Omni / 分镜剧本 / 人物替换 / 场景替换 / 超分（含 TaoMate-RefVSR 2K）与草稿-视频模式，管理成片与提示词。

面向人的安装步骤见 `INSTALL.md`，面向 AI 的配置与排错见 `AGENT.md`。本文档描述**实现与当前行为**。

界面里把模型配置页统一称为「功能」；内部代码、配置字段和 API 参数仍沿用 `page` / `pageId`。

## 界面入口与右侧边栏

- **左侧边栏图标**：注册在 `sidebar.panellist`，`label` 固定为 `Tela`，点击后在主区域显示完整面板
- **对话顶部按钮**：注册在 `conversation.session.header.utilities`，点击后调用 `ctx.sidebarRight.openTab('tela-workbench')`，在右侧边栏打开同一个工作台，方便一边看对话一边生成
- **右侧边栏页签**：通过 `ctx.sidebarRightTabs.register({ id: 'dsh-tela-workbench/workbench', kind: 'tela-workbench', title, guide, keepMounted: true })` 注册类型，正文注册在 `sidebar.right.pane.tab`（key 必须等于定义 `id`）
- 客户端插件需声明注入 `['slots', 'sidebarRight', 'sidebarRightTabs']`；缺少 `sidebarRightTabs` 会导致页签类型和正文都不注册，缺少 `sidebarRight` 会导致顶部按钮打不开
- 右侧引导页卡片使用当前 API 的 `guide` 结构：`{ order, title(), description() }`
- npm 包名和客户端模块 ID 为 `dsh-tela`；旧数据/内部标识（面板 ID、右侧页签 ID、API 路由、配置文件和草稿 key）仍为 `dsh-tela-workbench`，界面显示名统一为「Tela 工作台」
- **中英文切换**：面板顶部右侧的语言按钮在 `English` / `中文` 间切换，只切换插件面板自身的界面语言，不修改 DSH 的语言设置；选择保存在 `localStorage['tela-workbench.lang.v1']`。界面所有文案通过内嵌的 `EN_DICT` 与动态消息规则翻译，英文模式下文档/弹窗随之切换。左侧边栏名称固定为 `Tela`
- **默认文件名跟随界面语言**：英文界面新任务使用 `first-last-frame-` / `reference-` / `everworld-omni-` / `storyboard-` / `person-replacement-` / `scene-replacement-` / `long-video-` / `last-frame-` 前缀；中文界面使用 `首尾帧-` / `参考图-` / `EverWorld-Omni-` / `分镜-` / `人物替换-` / `场景替换-` / `长视频-` / `尾帧-`。任务列表和分镜识别同时兼容旧前缀 `person-swap-` / `scene-change-` / `换人-` / `换场景-`

## 它做什么

- **安装与发现**：用户选一个安装目录后，插件下载 tela 最新版 zip：当 GitHub API 提供 SHA-256 摘要时优先走 `gh-proxy.com` / `ghproxy.net` 镜像，GitHub 作为回退；tela 按 24 段并发下载，卡住的分段会自动终止并重试，已校验通过的缓存 zip 会复用。随后解压并自动安装 `ffmpeg.exe` / `ffprobe.exe` 到 `<安装目录>\bin`。取消会中止下载，也覆盖解压后自动安装 ffmpeg 的阶段。也支持手动选择已有 `tela.exe`。
- **环境自检**：发现 tela / ffmpeg 并读取版本；模型是否可用改由每个功能版本的显式文件检查负责
- **启动 / 停止 / 接管**：拉起 `tela serve`，DSH 重启后若端口上已有健康引擎则接管；停止时结束子进程（接管的引擎按端口查 PID 结束），等待旧进程退出并确认端口释放后再返回，避免立即重启时新旧进程争用端口和显存
- **路径与缓存**：
  - 模型目录默认 `<tela 安装目录>\model`；未检测到 tela 时显示「未设置」
  - 输出 / 输入 / 日志 / 索引放在 `<tela 安装目录>\output`、`input`、`tela-workbench.log`、`library.json`
  - 缓存目录 `<tela 安装目录>\cache`，spill 在 `<tela 安装目录>\cache\spill`；启动 tela 时传入 `TELA_CACHE` / `TELA_SPILL_DIR`
  - 自动创建 `model\vae`、`model\text_encoders`、`model\upscale_models`
- **主生成管线**：
  - 首尾帧（FL2VA）：纯文字 / 仅首帧 / 仅尾帧 / 首尾都给；音频只有“生成音频 / 无音频”，默认生成音频，不再提供“自动”选项
  - 首尾帧、参考图和 EverWorld-Omni 长视频 / 自定义分窗：时长可超过 60 秒；「自定义长视频分窗」默认不开启，不开启时由 Tela 使用默认长视频处理；开启时向 Tela 传 `window-frames`、`window-overlap`、`window-blend`、`window-rope`（预填 124 / 22 / warmup:4:5 / local）。提示词保持原格式（首尾帧一条时间线、参考图六段式、EverWorld-Omni 按输入形态选择三段式/六段式/Director 单段），参考素材作用于所有窗口。DWD 和二采版本不支持；EverWorld-Omni 需要 Tela 0.6.2+。
  - 参考图（Ref2VA）：最多 9 个参考图/视频 + 4 个额外音频；新镜头音频默认“自动”，只有一个带声音的参考视频且没有额外音频时沿用原声，否则生成音频；参考图、参考视频画面、参考原声、额外音频都显示引用标签；额外音频区默认收起，需要时点“添加额外音频”；参考视频自带的声音和额外音频按 Tela 顺序显示标签并明确提示编号关系
  - EverWorld-Omni（T2VA / I2VA / FL2VA / Ref2VA / Compose2VA）：独立功能 `omni`；上半部分为锚定的首帧/尾帧（都可选），下半部分为最多 9 个参考图/视频 + 4 个额外音频（都可选）。支持官方 6 种输入形态：T2VA（纯文本）、I2VA（仅首帧）、FL2VA（首尾帧）、Ref2VA（仅参考素材）、Compose2VA（关键帧 + 参考素材，含语音参考）；只有提示词必填。参考素材按 Tela 顺序显示标签，音频选项与参考图页相同（自动、沿用参考原声、生成、无音频）。页面不提供 LoRA；支持草稿-视频模式和自定义长视频分窗（与首尾帧 / 参考图相同规则，二者互斥）；模型配置固定为 `kind=omni`。需要 Tela 0.6.2 或更高版本，启动引擎后先运行 5 帧纯文本预热
  - 图片（H3-Image / Ideogram 4.6）：文生图、图生图（参考图改图）各有独立的模型版本页，每个版本可选 H3-Image 或 Ideogram 4.6 主模型，LoRA 分开配置；H3-Image 图生图可另选视频 VAE 编码参考图，Ideogram 4.6 不需要视频 VAE。重绘固定使用 Ref2VA 主模型 + 图片 VAE 生成静帧；结果进入图片库
  - **草稿-视频模式**：首尾帧 / 参考图 / EverWorld-Omni 片段卡片内的可选项（不是独立页面）；支持 H3 `standard` / `pika` 和 EverWorld-Omni `omni` 单段版本，按调度总步数在第 k 步早停，第 1 段完成后暂停等待确认（继续占用显卡），确认后再用第 2 段 `tela render` 从同一 latent 续跑剩余步数。第 1 段还会解码一个预览视频；片段任务行会显示状态、阶段和「早停接力 k/N」，可用时提供「第 1 段预览」，等待时提供「继续第 2 段」，可取消时提供「取消」；成片直接进入视频库和任务列表；空闲时提交会自动停止 serve 引擎并独占显卡，有活动任务时拒绝，详见下文
- **本地生图 / 改图（DSH 工具）**：面板顶部右侧的「DSH 生图/改图」开关控制该能力；开启后 DSH 对话提供 `tela_generate_image`（使用文生图当前版本）和 `tela_edit_image`（使用图生图当前版本）。两个图片模型功能的当前版本都必须通过检查才会注册工具；任一图片模型功能改动后会重新检查。配置错误会指出对应功能
- **分镜剧本**：「分镜·首尾帧」「分镜·参考图」两种模式，按 Tela Multi-Shot Storyboard 编辑整份 `shots`（1–64 镜）；每镜支持提示词、时长、chain、首帧/尾帧、参考素材、种子、CFG、负面提示词和 RefMod。AI 可在提交前一次写出整份分镜；Tela 在同一个引擎上顺序渲染、自动接帧并拼成一条成片。音频只提供「生成音频 / 无音频」，默认生成音频
- **人物替换 / 场景替换（Viggle Remake）**：引导视频 + 参考图 + 提示词；人物替换支持「AI 读图生成」：上传 1–4 张参考图（不要求固定分组或脸部特写/三视图配对），先在「目标与参考图映射」中指定每张参考图对应哪个人；harness 用当前 DSH 视觉模型做场景规划，按固定 skill 和可编辑补充经验让模型写官方 MiniMax-H3 六段式，再校验并最多修复一次（模型不调用工具，需要支持图片输入的模型）。钉帧可选；场景替换目标帧建议钉到来源帧（不钉时只作为外观参考、构图由模型决定）。参考图槽和下方任务结果分别复用首尾帧的图片槽与任务列表交互；人物替换最多 4 张参考图、场景替换最多 2 张目标帧；音频固定沿用引导视频原声。带 ffmpeg 小工具（帧率、裁剪、转码、帧数、normalize）
- **超分**：独立 `tela render` 进程，源文件来自视频库；RelayVSR / SeedVR2 使用超分模型与配套 VAE，TaoMate-RefVSR 2K 使用 Ref2VA 主模型、文本编码器、视频/音频 VAE、TaoMate adapter LoRA 和空间残差潜空间放大器（只接受视频源，超分页另外收集提示词和参考图）；模型与文件都来自「超分」页当前版本，共用现有超分队列
- **视频库**：统一播放器（先将完整媒体取回为本地 Blob，再使用浏览器原生控制条：播放/暂停、点击或拖动进度、音量/静音、全屏；加载中显示进度动画，媒体错误可重试；视频/音频走 `/clip` 或 `/preview`）、打开文件夹、单条/批量删除、分页
- **续拍与合并**：视频库/已保存任务可「续首尾帧」「续参考图」；勾选多条可「合并所选」并调整顺序（先 `-c copy`，失败自动重编码）
- **提示词工具**：FL2VA 三段式 / Ref2VA 六段式；「规范提示词」整理文本并把口语化的素材引用改成引用标签，同时保留旁白、对白、招牌、画面文字等原文；「AI 扩写」根据当前 DSH 模型能力读取图片。AI 扩写旁选择的是「扩写 Skill」；标准 H3 按官方 h3-prompt-writing，标准 Skill 不预置额外可选要求；所有视频模式的扩写正文固定为英文（旁白、对白、招牌、画面文字等原文保留），自定义 Skill 可追加可选/额外要求并调整镜头偏好，但不能改变正文语言。H3 字段、结构、标签、时间记法和原生内容保留不可改；FL2VA 官方规则通常偏好单镜头，Ref2VA 仍可使用多镜头。分镜页的 AI 扩写一次生成整份 Tela shots，每镜只写一个 `[Shot 1]`，并使用同一套 H3 结构。EverWorld-Omni 按输入形态选择：T2VA/I2VA/FL2VA 用 H3 三段式，Ref2VA 用 H3 六段式，首帧 + 参考素材用 Compose2VA Director 单段（3–5 句、120 词内，标签按当前素材清单；首帧不写成 `<Picture 1>`，参考图从 `<Picture 1>` 开始）。提示词管理入口在扩写 Skill 菜单底部，主提示词区和分镜页一致；额外要求可用于粘贴 skill 文本
- **分镜剧本提示词**：提交前调用 `/storyboard/plan` 一次写出 Tela shots，每镜提示词按对应管线的 H3 官方结构（FL2VA 三段式 / Ref2VA 六段式、仅 [Shot 1]）书写；固定技能文件已移除，使用当前 `long` 扩写 Skill；Skill 中输出模式/输出格式/双语交付类章节会在该次生成中忽略。所有描述正文固定英文，台词、旁白/画外音、歌词、招牌和画面文字保留原文；校验失败最多修复一次；规划不向模型发送媒体
- **实时状态**：SSE 一条长连接推送引擎、任务、超分和分镜任务进度；客户端只在需要时读取完整 `/state`
- **顶部右侧与更多**：显存上限 / GPU 上限、DSH 生图/改图开关、刷新（软刷新数据，不跳转）、清空草稿（清掉表单、已完成/已失败的超分任务记录，以及人物替换和分镜模式的生成结果；正在执行或排队的人物替换 / 分镜任务保留，不动配置与已生成文件）、中英文切换和「更多」；「更多」里是检查 Tela 更新 / 检查插件更新（只读版本检查：前者比对本地引擎与 GitHub 最新 Release，后者比对当前插件与 npm 最新版本）、引擎设置、引擎日志、说明文档 / 模型下载 / 致谢弹窗

## 它不做什么

- 不自己调度 GPU：`tela serve` 已把渲染串行化；插件只串行化独立的超分与早停接力 CLI 进程
- serve 任务不解析引擎的渲染日志进度：读取 HTTP 的 `progress` 字段；早停接力渲染中使用不确定进度条和阶段文字，等待确认时 50%，完成后 100%
- 不自动下载模型；下载地址在「更多」→「模型下载」、安装说明和 `docs/MODELS.md` 里
- 不实现分段后的逐段单独保存：分镜剧本由 Tela 一次提交并拼接；参考图 / 首尾帧 / EverWorld-Omni 单段长片仍可使用「自定义长视频分窗」
- 不终止正在渲染的 tela 任务

## 默认路径与环境变量

| 项 | 默认值 | 覆盖方式 |
|---|---|---|
| 引擎二进制 | `<tela 安装目录>\bin\tela.exe`（用户保存的配置优先） | `TELA_WORKBENCH_EXE` |
| 模型目录 | `<tela 安装目录>\model` | 设置里的 `modelsDir` 或 `TELA_WORKBENCH_MODELS` |
| ComfyUI 模型目录 | 未设置时自动探测 `~/ComfyUI/models` | 设置里的 `comfyDir` 或 `COMFYUI_MODELS` |
| 文本编码器 | 每个模型版本显式保存 | 功能版本的 `files.textEncoder`（旧配置的 `textEncoder` 只用于迁移） |
| 输出 / 输入 | `<tela 安装目录>\output` / `input` | `TELA_WORKBENCH_OUTPUT` / `INPUT` |
| 缓存 | `<tela 安装目录>\cache` | `TELA_WORKBENCH_CACHE` / `TELA_CACHE` |
| spill | `<tela 安装目录>\cache\spill` | `TELA_WORKBENCH_SPILL` / `TELA_SPILL_DIR` |
| 端口 | `8765` | `TELA_WORKBENCH_PORT` |
| 成片索引 | `<tela 安装目录>\library.json` | `TELA_WORKBENCH_INDEX` |
| 诊断日志 | `<tela 安装目录>\tela-workbench.log` | `TELA_WORKBENCH_LOG` |
| 闲置策略 | 10 分钟 free / 60 分钟停止 | `TELA_WORKBENCH_IDLE_FREE_MIN` / `_STOP_MIN` |
| ffmpeg / ffprobe | `<tela 安装目录>\bin\x` | `TELA_FFMPEG` / `TELA_FFPROBE` |

未检测到 tela 时，工作目录暂存在 DSH profile 下的 `tela-workbench`，模型目录显示「未设置」，不会在 C 盘创建 `~/.tela/models`。

### Profile 配置

`%DSH_PROFILE_DIR%\tela-workbench.json` 现在包含 `schemaVersion: 2`、`pageConfigs`、`imageToolsEnabled`（DSH 本地生图 / 改图开关）和 `imageEditSplitDone`（图片配置拆分迁移标记）；旧字段（`exe`、`modelsDir`、`comfyDir`、`textEncoder`、`preset`、`upscaleModel`、`vramBudget`、`gpuLimit`、`autoSave`、`installDir` 等）会保留。
扩写 Skill 单独保存在 `%DSH_PROFILE_DIR%\tela-prompt-profiles.json`，不写入模型配置文件；文件不存在时先由 Host 生成可编辑的初始标准 Skill，首次保存后写入。分组为 `fl` / `ref` / `omni` / `long`；默认名称为「标准 H3 提示词扩写」，Omni 分组的默认名称为「EverWorld-Omni Director 提示词扩写」（默认 ID 为 `default-omni-standard`）。每个分组至少保留一个 Skill。EverWorld-Omni 页按输入形态自动选用 `fl`（无参考素材）、`ref`（仅参考素材）或 `omni`（首帧 + 参考素材）分组。标准 Skill 不再自带插件旧默认要求；旧的默认 Skill 内的历史默认要求会在读取时被清理，自定义 Skill 保留。

`pageConfigs` 的键是内部功能 ID：`fl`、`ref`、`omni`、`image`、`imgedit`、`repaint`、`remake`、`scene`、`upscale`。每个功能有 `activeVersionId` 和 `versions[]`。一个版本包含：

- `id`、`name`、`kind`（按功能取 `standard` / `pika` / `dwd` / `latent` / `omni` / `image` / `ideogram` / `ref2va` / `relayvsr` / `seedvr2` / `taomate`）
- `files`：`checkpoint`、`textEncoder`、`videoVae`、`audioVae`、`imageVae`、`dwdAdapter`、`latentUpscaler`、`upscaler`、`upscalerVae`（按功能取用）
- `loras[]`：`path`、`strength`、`apply`
- `params`：sampler、steps、cfg、knots、shift、spark 等版本级采样参数
- `confirmations`：对无法从文件名判断角色的文件的用户确认记录（路径 + 大小 + 修改时间）
- `migrationPending`：从旧预设迁移后等待确认

### 模型版本配置（schema 2）

所有模型路径都必须是显式绝对路径。`/model-config` 会校验路径、safetensors 头、角色和文件存在性；无法判断角色的文件需要用户确认，角色明显错误（例如把 VAE 当主模型）不能通过确认绕过。

- `fl`：普通版本需要 `checkpoint`、`textEncoder`、`videoVae`、`audioVae`；`kind=dwd` 的版本跳过 `videoVae`，增加 `dwdAdapter`。LoRA 可选
- `ref` / `remake` / `scene`：需要 `checkpoint`、`textEncoder`、`videoVae`、`audioVae`；LoRA 仅参考图功能可编辑
- `omni`：固定 `kind=omni`；需要 `checkpoint`（EverWorld-Omni 主模型，文件名需同时包含 `everworld` 和 `omni`）、`textEncoder`、`videoVae`、`audioVae`；LoRA 在规范化时清空，配置页不显示 LoRA；默认 `sampler=lcm`、`cfg=1.0`、手动 Sigma，`scheduleMode` 可为 `sigma` 或 `steps`；支持草稿-视频模式和自定义长视频分窗（与其他单段视频页规则相同，二者互斥）；需要 Tela 0.6.2 或更高版本
- `image`（文生图）：`kind` 可选 H3-Image 或 Ideogram 4.6；需要 `checkpoint`、`textEncoder`、`imageVae`；LoRA 单独配置
- `imgedit`（图生图）：`kind` 可选 H3-Image 或 Ideogram 4.6；需要 `checkpoint`、`textEncoder`、`imageVae`；H3-Image 版本 `videoVae` 可选（编码参考图时需要），Ideogram 4.6 不使用 `videoVae`；LoRA 单独配置
- `repaint`（重绘）：需要 `checkpoint`（Ref2VA 主模型）、`textEncoder`、`imageVae`；编码底图时还需要 `videoVae`
- `upscale`：RelayVSR / SeedVR2 版本需要 `upscaler` 与 `upscalerVae`，两者必须匹配倍率；`kind=taomate` 版本需要 `checkpoint`（Ref2VA）、`textEncoder`、`videoVae`、`audioVae`、`latentUpscaler`，并且至少一个 LoRA（TaoMate adapter）；已有 LoRA 但文件名都不含 `adapter` / `TaoMate` / `RefVSR` 时只增加警告、不阻止保存。TaoMate 的 `latentUpscaler` 按 safetensors 头里的 `spatial_residual.*` 张量键识别，不强制位于 `latent_upscale_models`，也不依赖文件名；候选扫描仍只在 `latent_upscale_models` 下查找文件名匹配的放大器；INT4 / NVFP4 主模型上的 LoRA 仍不能用 `fold`
- DWD Adapter 只在 pi-H3 DWD 版本中必需；它显示在配置弹窗里，不显示在主界面的版本下拉中，但保存、启动引擎、切换引擎和生成前的完整预检都会检查它

### 工作台外壳与三级配置窗口

- 顶部导航是「工作台 / 视频库 / 图片库」；工作台工具栏的「模式选择」包含首尾帧 / 参考图 / EverWorld-Omni / 人物替换 / 场景替换（视频）、分镜·首尾帧 / 分镜·参考图（分镜）、文生图 / 图生图 / 重绘（图像）和超分（工具）；两个分镜模式分别复用首尾帧 / 参考图的当前版本；文生图和图生图各有独立的模型版本配置（主模型可选 H3-Image 或 Ideogram 4.6）
- 「模型选择」显示当前功能的当前版本，点击打开版本下拉，可切换当前版本或「＋ 新增模型版本」；旁边的「模型配置」按钮打开三级弹窗
- 「模型配置」是三级弹窗：第一级选择功能（首尾帧、参考图、EverWorld-Omni、文生图、图生图、重绘、人物替换、场景替换、超分），第二级选择/新增模型版本，第三级填写版本名称、类型、文件、LoRA 和参数
- 「模型配置」弹窗顶部有扫描栏：自动显示 Tela 模型目录，可添加 ComfyUI 模型目录，并用右侧「重新扫描」刷新候选。每个模型文件有候选下拉、绝对路径输入框和「选择文件」按钮；文件选择器会用当前路径的目录作为起始目录
- 新版本名称由用户填写；同一功能的版本名称不能重复。新版本保存并通过检查后会自动设为当前版本，已有版本保存后可在弹窗里点「设为当前」或在「模型选择」下拉切换
- 顶部右侧是显存上限 / GPU 上限、DSH 生图/改图开关、刷新、清空草稿、中英文切换和「更多」；「更多」里有检查 Tela 更新、检查插件更新、引擎设置、引擎日志、说明文档、模型下载和致谢
- 工具栏右侧是显存 / GPU / 温度 / 内存读数和「启动引擎 / 停止引擎」按钮；缺少 tela / ffmpeg 时，页面顶部提示条提供「引擎设置」和「安装 Tela / 安装 / 修复」入口；当前模型配置未通过或迁移待确认时也会在顶部提示，并引导到「模型配置」
- 生成时使用当前功能选中的版本，并在需要时自动启动或切换引擎；停止引擎会等待旧进程退出并确认端口释放后再返回

### 从旧预设迁移

旧版本使用 tela 的固定预设文件（`presets\dsh-{fl2va,ref2va,viggle-swap,viggle-edit}.txt`）。新版本首次加载时：

1. 先将旧 `tela-workbench.json` 备份为 `tela-workbench.v1-backup-<UTC 时间>.json`
2. 从固定预设及旧配置的 preset 指向迁移主模型、LoRA 和固定参数
3. 迁移时一次性在旧配置的模型根中查找文本编码器、VAE 和超分模型（旧配置补全逻辑；日常扫描由模型配置弹窗顶部的扫描栏负责）
4. 生成五个功能的初始版本，全部标记 `migrationPending: true`
5. 写入 `schemaVersion: 2`，配置里记录 `migration.from`、`at`、`backup`

用户必须在功能的「模型配置」里勾选迁移确认并保存，才能通过引擎预检。旧预设文件本身不被修改。首次运行（没有旧配置）时只创建空的 schema 2 配置，不创建模型版本；需要在「模型配置」里点「＋ 新增版本」配置第一个版本。

已迁移的旧默认名称会做一次友好化：`Pika FL2VA` / `Pika Ref2VA` → `Pika H3`，`pi-H3 DWD` → `Pi H3`；用户自己填写的版本名保持不变。之后新增版本必须填写名称。

### 文生图 / 图生图拆分迁移

旧配置只有一个合并的 `image` 页面。首次升级时会做一次自动迁移（标记为 `imageEditSplitDone`）：

1. 原 `image` 页面及其当前版本保持不变，作为「文生图」。
2. 为 `imgedit`（图生图）创建当前版本副本：保留名称和类型，复制 `checkpoint`、`textEncoder`、`imageVae`、旧版本已选的 `videoVae`（如有）、参数、`migrationPending` 及相关角色确认；`loras` 清空，生成新的版本 id。
3. 如果 `imgedit` 已有版本，或旧 `image` 页面为空，则不复制；迁移标记仍会写入，避免之后重复。

没有「从文生图复制配置」按钮；之后两个页面的 LoRA 和文件分别维护。

## 功能模型配置 API 与引擎行为

- `GET /model-config?page=<id>` 返回功能、所有版本、版本默认参数、校验结果、扫描候选和扫描目录（`candidates`、`scanDirs`）
- `GET /model-candidates` 返回当前候选和扫描目录；`POST /model-candidates` 清除 30 秒缓存后强制重新扫描。ComfyUI 模型目录通过 `POST /settings { comfyDir }` 保存
- `GET /image-tools` 返回本地生图 / 改图开关状态和错误；`POST /image-tools { enabled }` 请求开启或关闭。开启时会同时检查 `image` 和 `imgedit` 页面的当前版本
- `POST /model-config/check` 只检查、不写盘，请求体与 save 相同；返回 `version.validation`
- `POST /model-config/save` 保存版本；可以保存未通过校验的版本；版本名称必填且同页不能重复。`confirmMigration` 清除迁移标记，`confirmRoles` 记录用户对未知角色的确认，新建版本可用 `activate`
- `POST /model-config/active` 切换当前版本；任务运行中会返回 409
- `POST /model-config/delete` / `duplicate` 管理版本；不能删除最后一个版本
- `/state` 顶层增加 `modelPages` 和 `promptProfiles`；前者包含所有功能的版本列表、当前版本、摘要与配置指纹；后者是按功能分组、包含初始标准 Skill 在内的完整扩写 Skill 列表
- `/engine/start` 和 `/engine/ensure` 接受 `{ page, versionId? }`；生成前客户端会先调用 `/engine/ensure`。引擎空闲且目标不同、或同一版本的配置内容发生变化时，会停止旧引擎并启动新引擎；有任务运行时拒绝切换
- 引擎会话保存 `pageId`、`versionId`、`kind`、`fingerprint`；请求严格使用当前配置
- 生成前检查包括功能可见角色、DWD Adapter 等隐藏附加角色、LoRA 文件和迁移确认；任何未通过项返回结构化 `MODEL_CONFIG_INVALID` 预检错误，客户端弹出配置检查弹窗
- `omni` 目标在 `resolveEngineTarget` 里额外检查 Tela 版本：低于 0.6.2 时返回 400（错误文本包含所需版本和当前版本）；`POST /jobs` 对 `page=omni` 在读取请求体后立即校验 `first` 非空且 `refs`/`audios` 至少一个非空，否则返回 400，早于引擎就绪检查
- Omni 引擎启动并完成 5 帧预热前，`/state` 中引擎保持 `starting`；预热进行时 `POST /jobs` 会等待 `serveWarmupPromise` 后再判断是否就绪

旧 `/preset-config`、`/preset-save`、`/switch` 路由暂时保留用于兼容/迁移，但新界面不再调用它们。

## 启动命令

插件为当前版本生成 profile 内的运行时预设（`tela-runtime\<page>-<versionId>.txt`），只含非模型路径参数和 `checkpoint=...`，然后显式传模型文件：

```
tela serve --preset <运行时预设> --quant text=auto
           --quant vae-video-dec=<int8|int4|fp16>
           --video-vae <版本视频 VAE> --video-vae-decode <版本视频 VAE>
           --audio-vae <版本音频 VAE> --text-encoder <版本文本编码器>
           --listen 127.0.0.1:8765
           [--dwd-adapter <版本 DWD Adapter>]
           [--preload-codecs off]                 # imgedit / repaint / omni
           [--lora none]                         # omni 强制不加载 LoRA
           [--lora <路径:强度:fold|branch|ref> ...]
           [--vram-budget <x>gb] [--gpu-limit <n>%]
```

`kind=dwd` 的版本不传 `--video-vae`，也不传视频解码量化。普通视频版本会把同一个版本视频 VAE 同时传给编码器和解码器；解码精度按文件名选择 int8 / int4 / fp16（Tela 0.5.26 支持 fp16 解码）。

Omni 引擎在 `waitReady` 成功后不立即置于 ready：插件会向 Tela 提交一个 5 帧、256×256、`audio=none` 的纯文本任务（提示词 `A quiet empty room.`，seed 7），每秒轮询，最长 120 秒，完成后删除任务。这是为了刷新 Tela 0.6.2/0.6.3 的主机内存记录（上游 tela#635），避免首个读取关键帧或参考素材的 Omni 任务报 `0.00 GiB headroom`。预热期间引擎状态为 `starting`；预热失败只写日志和 `diag`，不阻止引擎进入 ready。预热只在插件启动新的 Omni 进程时执行；接管已存在的引擎不执行。

子进程环境包括 `TELA_MODELS`、`COMFYUI_MODELS`（填了 ComfyUI 目录时）、`TELA_CACHE`、`TELA_SPILL_DIR`；`PATH` 前插入 tela 的 `bin` 目录，确保 tela 能找到 ffmpeg/ffprobe。**不传 `--quant dit=`**，由 tela 按 checkpoint 自动判断精度。

Tela 0.5.22 起，`/v1/videos` 的 multipart 表单字段 `audio` / `audios` 会被优先当作音频参考素材。插件的普通视频任务（首尾帧、参考图、人物替换、场景替换）共用 `submitJob`，音频模式通过 `options` 字段发送（例如 `options=["audio=generate"]`），不再直接发送 `audio` 字段；音频素材仍通过 `ref` 上传。分镜剧本使用独立的 `submitStoryboardJob`，以顶层 `shots` JSON 提交，媒体转 data URI。显式传 `--video-vae-decode` 则是为了避免 Tela 退回它自己模型根目录下的平铺 VAE 文件名。

首尾帧、参考图和 EverWorld-Omni 页的「自定义长视频分窗」也通过 `options` 字段发送 `window-frames`、`window-overlap`、`window-blend`、`window-rope`；`page=fl` / `page=ref` / `page=omni` 可用，DWD 与二采版本会被拒绝；参考素材作用于所有窗口，未实现按窗口限定。

`tela serve` 的 HTTP 接口不允许 `--stop-after-step`，因此早停接力不走 serve，而是由插件直接运行两段 `tela render` 命令行。早停接力要求 `tela render` 支持 `--stop-after-step`、`--resume-step` 和 `--stop-preview`（已在 Tela 0.6.0 上确认）；TaoMate-RefVSR 2K 超分也使用 `tela render`。

## Tela 分镜剧本实现

- 两种模式「分镜·首尾帧」「分镜·参考图」分别复用 FL2VA / Ref2VA 的当前版本；草稿按管线存 `localStorage['tela-workbench.storyboard.v1']`，旧 `long.v1` 不读取并在首次加载时移除。
- 表单包含全片名称、画面比例、MP、音频（generate/none）、基础种子，以及 1–64 个镜头。每镜支持 prompt、seconds、chain、first、last、refs、seed、cfg、promptNeg、refmod；客户端用 `normalizeStoryboardForm` 归一化草稿。
- AI：`POST /storyboard/plan` 使用当前 DSH 模型和 `long` 扩写 Skill 一次产出 `{shots:[{prompt,seconds,chain}]}`。每镜 prompt 必须是完整 H3 提示词（FL2VA 三段式 / Ref2VA 六段式、仅 `[Shot 1]`），`storyboard-harness.js` 校验 JSON 与结构，失败最多修复一次；`targetSeconds` 只用于规划镜头数/时长；FL2VA 结果经过 `formatFl2vaTimeline`。规划不向模型发送媒体。
- 提交：`POST /storyboard/jobs` 校验每镜提示词、时长、CFG/负面提示词和媒体类型；把 `seconds` 吸附到 `17n+5` 帧、媒体转 data URI，再以 multipart 顶层 `shots` JSON 提交 Tela，同时发送 size、frames=73、seed 和 options(audio=...)。Tela 返回一条成片，中间镜头不保存。
- Tela 的 chain/first_frame/last_frame 语义原样交由渲染器处理；chain 默认 true；设置首帧时以首帧为准。插件不抽尾帧、不逐段提交、不拼接。
- 任务记录带 `kind: 'storyboard'`、`shotsCount`、`storyboardPipeline`；分镜模式按条件筛选 jobs。latent 二采版本被拒绝；DWD 由 Tela 校验；自定义分窗仅存在于单段长片流程。
- 清空草稿会隐藏两种分镜模式中已完成或失败的任务记录；正在执行或排队中的任务保留，已生成文件不会被删除。
- 分镜需要 Tela 0.6.0 或更高版本；0.5.26 的新多镜 HTTP 接口可能在逐镜渲染时回退到默认预设，该问题已在 Tela 0.6.0 修复。
- 已移除 `/long-video/plan`、`/long-film/start`、`/long-film/cancel`、`longFilm` 状态、`longfilm-harness.js` 与 `skills/long-video/`。

## Viggle Remake（人物替换 / 场景替换）

- 页面：人物替换（`remake`）走 Viggle Remake swap LoRA，固定 4 个参考图槽，实际填 1–4 张；场景替换（`scene`）走 edit LoRA，最多 2 张目标帧。引导视频要求 24 fps、`17n+5` 帧，界面建议 3–12 秒。
- 参考图槽与首尾帧共用 `ImageSlot` / `ImageBox` 交互：点击聚焦并设为粘贴目标、拖入替换、上传/更换、悬停放大、清除；人物替换/场景替换根节点接收的图片会进入当前选中槽，否则进入下一个空槽，槽满时进入最后一个槽；引导视频拖放区会阻止冒泡。
- 参考图按已填槽位的实际顺序编号为 `<Picture 1>`…，空槽不参与编号也不提交；提交时 `refs` 和 `pins` 都只取已填槽位。人物替换和场景替换状态分别固定为 4 / 2 个槽位并读取旧草稿，失效路径会清空对应槽。人物替换要求至少 1 张、最多 4 张参考图，不要求成对或固定角色；AI 读图与提交都检查至少有 1 张。
- 人物替换的「AI 读图生成」在「目标与参考图映射」中读取用户明确写出的替换关系（不按左/右或上传顺序猜），再调用 `/remake/prompt`（`idea`、`guide`、`refs[]`、`language`、`seconds`、`skillNotes`；`skillNotes` 最多 4000 字）。Harness 先用当前 DSH 视觉模型做场景规划，识别主人物并验证映射；然后加载 `skills/person-swap` 的固定基础 / 场景 skill 和 `skillNotes` 可编辑补充经验，由模型写出官方 MiniMax-H3 六段式正文；随后检查六段字段、标签、参考图使用、目标 / 保留主体和禁止项，失败时最多自动修复一次。不向模型提供工具。生成正文固定为英文（`language` 只影响界面提示/错误消息）；不再提取或注入原目标的 `targetTraits`。没有读图模型时明确报错，仍可手写提示词。场景替换当前仍使用六段式模板。
- 钉帧：API 的 `--pins` 可省略；官方 [Viggle Remake PROMPTING.md](https://huggingface.co/Viggle/Viggle-Remake/blob/main/PROMPTING.md) 说明不钉时参考图只是“set the look”，位置由模型决定，有切镜或构图重要时应钉帧。因此人物替换参考图通常不必钉帧；场景替换目标帧建议填其来源帧号。Tela CLI 的 [`--pins`](https://github.com/sfumato-ai/tela/blob/main/docs/cli.md) 同样是可选项，当前提交校验也未强制场景替换必须填钉帧。界面中人物替换的钉帧在「帧锁定」折叠里，场景替换的钉帧直接显示在目标帧下方。
- 生成结果与首尾帧共用 `renderTaskPanel` / `JobRow`：任务面板按名称前缀筛选（人物替换 `人物替换|换人|person-replacement-|person-swap-`，场景替换 `场景替换|换场景|scene-replacement-|scene-change-`），提供预览、保存、放弃、打开文件夹、续首尾帧、续参考图等同一套操作；首尾帧仍按 `source` 归属到片段。
- 人物替换页把正在执行或排队的任务与已完成/已失败的生成结果分开展示。清空草稿调用 `POST /jobs/clear`（`kind: 'remake'`），只隐藏已完成/已失败的人物替换结果；正在执行或排队的任务保留。引擎不支持中断渲染，但保留的任务不受影响；已经生成的文件不会被删除。

## 视频库、续拍与合并

- 视频库列出输出目录的 mp4，支持播放、文件夹定位、删除、分页、勾选
- 「续首尾帧」「续参考图」：调用 `POST /extract-last-frame` 抽真正最后一帧到 `input`，在首尾帧/参考图页**列表最上面**新建镜头（首帧或参考图 1 填入该帧），并滚动到顶部
- 「合并所选」：弹窗可上移/下移/移除，按顺序调用 `POST /concat`；仅允许输出目录内文件；结果文件名 `长视频-MMDD-HHmm` 并写入索引
- 统一播放器：所有功能共用 `VideoModal`；播放统一走 `/clip?path=<完整路径>`（未保存临时结果用 `/preview?id=`），`/file` 路由已移除。播放器会先用 `fetch` 把完整视频/音频取回为 Blob，再交给原生 `<video controls>` / `<audio controls>` 播放，因此拖动和点击跳转不再依赖浏览器对流式 Range 的缓存判断。整段加载会占用与文件大小成正比的临时内存；加载中、媒体解码错误和重试都在同一个播放器中处理，切换播放项会重建播放器

## 草稿-视频模式

- 入口在首尾帧 / 参考图 / EverWorld-Omni 的每个片段卡片内：勾选「草稿-视频模式」，可填「早停步数 k」；不是独立页面，分镜模式没有该入口。
- 支持范围：`page=fl` / `ref` 且 `kind=standard` / `kind=pika` 或 `page=omni` 且 `kind=omni` 的单段生成。`kind=dwd`、`kind=latent`、分镜剧本和自定义长视频分窗不可用；与自定义分窗互斥。`standard` / `omni` 的总步数从调度配置读取：`scheduleMode=steps` 取 `params.steps`，`scheduleMode=sigma` 取 Sigma 列表长度减一（至少 2 步；Omni 默认 6 步）；`pika` 固定使用 Tela 默认的 6 步阶梯。`earlyStopPlanFor()` 返回 `{ supported, totalSteps }`，总步数无效时界面禁用该选项。k 留空时取 `floor(totalSteps / 2)`，显式值必须是 `1..totalSteps-1` 的整数。
- 提交前会像普通任务一样执行 `validateVersion()` 模型配置检查；未通过时返回 `MODEL_CONFIG_INVALID` 预检错误。
- 显卡独占：没有活动的生成/图片/超分或早停任务时，`POST /jobs` 会先自动停止 serve 引擎再提交；有超分排队/运行、图片任务或 serve 任务运行时会拒绝（409）；引擎正在启动时也返回 409，稍候再试。早停排队、运行或等待确认期间，`hasActiveWork()` 阻止启动/切换引擎，新超分也被 `enqueueUpscales()` 拒绝；有超分运行时早停同样不能提交。勾选早停接力且引擎正在运行时，卡片提示提交时会自动停止引擎，并保留手动「停止引擎」按钮。
- 两段 `tela render` CLI：
  - 两段使用同一个运行时预设、同一模型版本的文件和 LoRA、相同提示词、首帧/尾帧、参考素材（含参考音频）、尺寸、帧数、种子和音频模式，并重复采样器/调度、CFG、shift 等版本参数。LoRA 通过 `--lora none` 清空后逐个追加，和普通生成路径一致。
  - 第 1 段追加 `--stop-after-step k --stop-preview <cache>/early-stop-previews/<id>.mp4 -o <cache>/render-jobs/<id>/early-stop.safetensors`；第 2 段追加 `--canvas <该 latent> --resume-step k -o <视频输出目录>/<名称>.mp4`。`--stop-preview` 让 Tela 额外解码第 k 步 x0 的确认预览（多一次 VAE 解码）；预览缺失不会让接力失败。
  - 生成音频时两段使用同一个 seed，使 Tela 的音频状态可以精确续接。参考图页的音频按普通参考图规则解析；如果最终是 `forced`（锁定/沿用参考原声），则保留该原声，不按生成音频续接。首尾帧的音频规则同样沿用现有提交逻辑。
- 暂停与确认：第 1 段完成后任务进入 `waiting` 状态，保留 `render-jobs/<id>` 中的 latent / prompt 和第 1 段预览，并继续占用显卡独占名额；引擎启动 / 切换和新超分仍被阻止。必须通过 `POST /early-stop/continue`（界面上的「继续第 2 段」）才会启动第 2 段。等待时间不计入 `elapsed_s`；等待期间 `/discard` 会取消并清理临时目录，任务记为失败但保留第 1 段预览供查看。
- 输出与任务：成片直接写入视频输出目录并写入 `library.json`，`savedTo` 在完成时立即有值，任务行显示「已保存」和「早停接力 k/N」；排队、运行或等待确认中的早停接力都可以从任务行取消。临时目录（含 latent）在接力结束后删除。该路径不经过 serve 的自动保存循环，因此不受全局自动保存开关影响。
- 任务行：早停排队、运行或等待时，片段任务行显示状态、阶段（如「第 2/2 段」）和「早停接力 k/N」；可用时显示「第 1 段预览」，等待时显示「继续第 2 段」，可取消时显示「取消」。第 1 段完成后任务等待确认；确认后进入第 2 段运行。
- 第 1 段预览：`--stop-preview` 生成的缓存视频，由 `GET /early-stop-preview?id=` 在任务记录存在时提供，不进入视频库。放弃任务时删除；插件启动时清理超过 24 小时的旧预览文件。
- 进度：Tela CLI 经管道输出没有逐步百分比（它的 HUD 只在终端启用）。渲染中的早停任务在任务行显示流动进度条和「第 1/2 段」或「第 2/2 段」文字，不显示假百分比；等待确认时显示 50%，完成后 100%。Host 不再按猜测的阶段行推进进度。
- API：`POST /jobs` 在 `body.earlyStopEnabled` 为 `true` 或 `'true'` 时转入 `submitEarlyStopJob()`；请求字段沿用首尾帧 / 参考图（`page`、`prompt`、`first`、`last`、`refs`、`audios`、`size`、`frames`、`seed`、`audio`、`pins`、`name`、`source`），另可带 `earlyStopStep`（留空允许）。若 serve 引擎在运行且没有活动任务，`POST /jobs` 会先自动停止它再提交；有活动任务时返回 409。普通请求仍走原来的 serve 路径。`/state` 的任务带 `earlyStop`（`{ step, totalSteps }` 或 `null`）、`pass`（0/1/2）和 `previewReady`，状态可以是 `waiting`；`/job` 返回 CLI 任务快照。`POST /early-stop/continue` 用 `id` 放行处于等待确认状态的早停接力，非等待状态返回 409。
- 失败或取消时会删除半截输出和临时目录；排队、运行或等待确认中的早停接力都可从任务行取消。第 1 段失败时删除不完整的预览；第 2 段失败时已生成的第 1 段预览保留在任务记录下，直到放弃任务或清理。缺少第 1 段 latent 时报「第 1 段没有生成早停 latent」。

## 超分

- 独立 `tela render -i <源> --upscaler <版本权重绝对路径>:x<倍率>:vae=<版本 VAE 路径> -o <输出>` 进程，不在 `tela serve` 内
- 提交前要求主引擎停止，已有遗留 render 进程时返回 409
- RelayVSR / SeedVR2 的模型与 VAE 来自「超分」页当前激活版本；校验要求倍率一致（例如 RelayVSR x2 配 Flash VAE x2）。超分功能可配置 RelayVSR、SeedVR2 或 TaoMate-RefVSR 2K；后者见下
- 提交队列前先校验超分版本；迁移未确认或文件无效时返回预检错误，不会先入队再失败
- RelayVSR / SeedVR2 输出命名：`<源文件名>_upscale<N>x.mp4`，重名加 `_2`；界面源名过长会截断到 28 字符
- 超分结果自动进入视频库；启动/取消/失败状态写入 `<安装目录>\tela-upscale-run.json`，插件重载后可识别遗留进程
- 超分任务列表按创建时间倒序显示，新的在上；运行中、排队中、完成、失败和恢复的任务使用同一顺序

### TaoMate-RefVSR 2K

- 当前激活的超分版本 `kind=taomate` 时，超分页只接受视频源，并显示必填的「提示词」和最多 9 个「参考图」槽（可选，建议 1–4 张，仅 PNG / JPEG / WebP）。参考图上传到 `input`，按槽位顺序逐个作为 `--ref` 传给 Tela，对应 `<Picture 1>`…；多个源视频共用同一份提示词和参考图排队。源文件和上传控件都只接受视频。
- 版本检查：需要 `checkpoint`（Ref2VA）、`textEncoder`（Qwen3-VL 32B）、`videoVae`、`audioVae`、`latentUpscaler`，并且至少一个 LoRA。主模型按文件名确认 Ref2VA；潜空间放大器按 safetensors 头的 `spatial_residual.*` 键识别，不检查文件名，也不强制位于 `latent_upscale_models`；候选扫描仍只在 `latent_upscale_models` 下按文件名查找。LoRA 应用方式沿用全局规则：INT4 / NVFP4 主模型上的 LoRA 不能用 `fold`，需用 `branch`，INT8 可以用 `fold`。LoRA 至少需要一个；如果已有 LoRA 但文件名都不含 `adapter` / `TaoMate` / `RefVSR`，校验会添加一条警告（不阻止保存），提醒确认没有误用其它 LoRA。界面建议 TaoMate adapter 强度 1.0。
- 运行：沿用现有超分队列（`upscaleQueue`），任务列表按 `createdAt` 倒序。`POST /upscale` 使用当前超分版本；`prompt` 必填，`refs` 可为空。serve 引擎或早停接力占用显卡时返回 409，且早停排队/运行期间新超分被拒绝。
- CLI 通过 `tela render`，传入 `--checkpoint <Ref2VA> --quant text=auto --quant vae-video-dec=<...> --video-vae ... --video-vae-decode ... --audio-vae ... --text-encoder ... --lora none --lora <TaoMate adapter>`，以及 `--latent-upscaler <upsampler>:x2 --spark on --canvas <源视频>`、逐张 `--ref <参考图>`、`--prompt @<prompt 文件>`、`--seed <显式种子>` 和 `-o <输出>`。Tela 的这条路径按固定 ×2 和 2 步 Euler 精修运行，并锁定源音频；Tela 把源视频按 24 fps H3 画布处理，帧数对齐到 `17k+5`。不支持图片源，也没有逐任务倍率或步数选项。
- 输出为 `<源名>_refvsr2x.mp4`（源名仍按 28 字符截断，重名加 `_2`），直接写入视频输出目录并写索引；临时提示词文件位于缓存 `taomate-jobs/<id>/`，完成后清理。
- TaoMate-RefVSR 由 Tela 0.5.24 起原生支持；本插件面向 Tela 0.6.x。权重、许可和下载地址见 `MODELS.md`。

## 提示词

- 扩写 Skill 按 `fl` / `ref` / `omni` / `long` 分组；Skill 可由用户新建、修改、复制、删除。保存到 `%DSH_PROFILE_DIR%\tela-prompt-profiles.json`；文件不存在时，`/state` 返回可编辑的初始 Skill：`fl` / `ref` / `long` 为「标准 H3 提示词扩写」，`omni` 为「EverWorld-Omni Director 提示词扩写」（默认 ID 为 `default-{fl,ref,omni,long}-standard`）。`GET /prompt-profiles` 读取，`POST /prompt-profiles/save { profiles[] }` 保存完整列表，每个分组至少一个 Skill。AI 扩写旁的下拉选择当前 Skill；管理器可从提示词区域右上方的「提示词管理」或该下拉中的「管理扩写 Skill…」进入，结构为功能页签 → Skill 列表 → Skill 详情。当前 `profileId` 存 `localStorage['tela-workbench.prompt-prefs.v1']`（不再保存正文语言）。
- `/prompt`：`mode=expand` 扩写 / `mode=format` 整理成标准格式；`pipeline=fl2va` 用三段式，`ref2va` 用六段式；当前 DSH 模型能读图时附上参考图/首尾帧图片，否则在 `note` 里说明「只用了文字」。`expand` 接收 `promptProfileId`；`format` 不套用 Skill 内容，但同样按首尾帧固定格式输出。所有视频模式的扩写正文固定为英文，所选 Skill 的要求不能改变正文语言；H3 字段和标签不变。
- 图片扩写与画风：文生图、图生图、重绘共用画风库，保存于 `localStorage['tela-workbench.image-prompt-styles.v1']`（含 `{ id, category, name, nameEn, text, textEn }`）；各模式的 `language` / `templates` / 选中的 `styleId` 仍按模式保存在 `localStorage['tela-workbench.image-prompt-settings.v1']`。客户端在 `tela-workbench.image-prompt-styles-seeded.v1` 未标记时，从 `IMAGE_STYLE_PRESETS` 一次性导入 6 个分类共 30 个中英双语示例画风（按 ID 和名称跳过已有项，保留已有自定义画风），并写入标记；示例就是普通画风条目，可编辑、删除，之后不会重新导入。画风菜单按二级分类展开，菜单和编辑弹窗按界面语言显示名称/描述并在缺少当前语言时回退另一种语言；编辑器同时提供中英文名称和描述字段。模板仍保存整段提示词，套用只填入提示词框；画风只在图片 AI 扩写时生效，选中后客户端在 `/prompt` 请求中附带当前输出语言对应的 `style`，Host 用 `image-style.js` 的 `imageStylePromptRule()` 把画风描述追加到图片扩写的 system prompt（最多 2000 字符）。规则明确画风只作视觉引导，不改变用户明确内容、参考图/底图约束、编辑范围、输出语言/格式或 H3-Image 规则；用户明确要求其他画风时按用户要求；未选择画风时不追加。视频扩写不读取该字段。不提供“复制为自定义画风”操作。
- `/prompt` 的 Omni 输入形态映射：旧调用方发送 `pipeline=compose2va` 时，Host 按实际输入改用 `fl2va`（没有参考素材）、`ref2va`（没有首帧、仅有参考素材），只有首帧 + 参考素材才保留 `compose2va`；映射规则由 `compose2va.js` 的 `compose2vaPromptPipeline` 提供。`fl2va` 走 H3 三段式和 `fl` 分组 Skill，`ref2va` 走六段式和 `ref` 分组 Skill。
- `/prompt` 的 `pipeline=compose2va`：系统提示由 `compose2va.js` 的 `compose2vaPromptSystem` 生成（Director 单段、3–5 句、120 词内；首帧锚定为第 0 帧、不写成 `<Picture 1>`；标签按本次素材清单；扩展 Skill 规则追加在末尾）。Host 把参考图/视频/音频按 Tela 顺序建 reference map，把 `first`/`last` 作为关键帧说明和图片附件（标签为「开场画面」/「结尾画面」）发送，但不加入参考标签；`compose2vaKeyframeLabelPlan` 把关键帧按 Tela 的顺序追加在参考图之后，生成的校验 map 只用于校验模型输出是否引用了合法标签。扩写和「规范提示词」分别对应 `mode=expand` / `format`；`promptProfileId` 指向 `omni` 分组的 Skill，未指定时使用该分组当前 Skill。
- FL2VA 的 AI 扩写和「规范提示词」在 `integrated_multimodal_description` 中每个时间区间单独一行，后续 `[Shot N]` 另起一行；Host 返回前用 `formatFl2vaTimeline` 做纯排版整理（只改变换行与缩进，不改正文）。时长按界面请求值执行，不再套用 15 秒或 60 秒限制；长视频由 Tela 窗口化处理。
- Ref2VA 的提示词扩写和「规范提示词」同样使用界面请求的完整时长，不再限制 60 秒；提示词保持六段式。
- `/storyboard/plan`：AI 分镜端点；接收 `pipeline`（`fl2va` / `ref2va`）、`idea`、`targetSeconds?`、`promptProfileId?`、`language?`；使用当前 DSH 对话模型和 `long` 扩写 Skill；返回 `{shots:[{prompt,seconds,chain}]}`；校验 JSON、H3 结构和单 `[Shot 1]`，最多修复一次；规划不发送媒体
- `/storyboard/jobs`：提交 Tela 分镜任务；客户端传 `page`、`name`、`size`、`audio`、`seed`、`shots[]`；Host 生成 `shots` JSON、将媒体转为 data URI，并以顶层 `shots` 提交到 Tela `/v1/videos`
- FL2VA 三段式：
  - `integrated_multimodal_description: [Shot 1] ...`；允许一个或多个镜头，后续镜头使用 `[Shot 2] At MM:SS.mmm, ...`
  - `overall_soundscape:`、`non_diegetic_music: N/A`
- Ref2VA 六段式：`subject_definitions` / `summary` / `retention_analysis` / `detailed_description` / `overall_soundscape` / `non_diegetic_music`
- Compose2VA Director 单段（仅首帧 + 参考素材形态）：3–5 句、120 词以内，不使用 H3 六段式字段；首帧锚定为视频第 0 帧，不写成 `<Picture 1>`；参考图从 `<Picture 1>` 开始、参考视频 `<Video N>`、参考音频 `<Audio N>`，只允许使用当前素材清单里的标签；对白用 `(S1) says <d>[语言] ...</d>`。`compose2va.js` 的 Director 系统规则与界面 `PROMPT_FIXED_REQUIREMENTS.omni` 保持同一套约束
- 官方 H3 要求（来自 `h3-prompt-writing`）：字段名与顺序、镜头标签和时间记法、参考标签、英文官方正文、保留旁白/对白/歌词/招牌/画面文字的原文、按镜头描述并避免情节概述和时长不匹配。FL2VA 和 Ref2VA 都可以使用一个或多个镜头，不再偏好单镜头。分镜每个 `shots` 条目只写一个 `[Shot 1]`，镜头间切换由 shots 表示，这是插件/Tela 分镜约定，单独显示。
- 扩写 Skill 的安全边界：自定义 Skill 的要求可以改变内容、风格和镜头偏好，但不能改变 H3 字段名、输出结构、结构标签、时间记法、正文语言（所有视频模式固定英文）、原文保留规则，以及首尾帧的时间线逐行格式和时长约定。分镜写作会把 extra 中标题明确为输出模式/输出格式/双语交付的 Markdown 章节从该次上下文剔除，不修改 Skill 文件。标准 Skill 不再预置插件旧默认要求。
- 保存流程：客户端先调 `/model-config/check`；写入前不落盘。检查通过后保存并关闭；失败时弹出自绘确认框，可返回修改或保存为草稿并关闭；当前正在使用的版本失败时会额外提示（`POST /model-config/save` 本身仍直接写盘）

## 面板 API（前缀 `/api/tela-workbench`）

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/state` | 全量快照：引擎、任务（分镜任务带 `kind` / `shotsCount` / `storyboardPipeline`，早停任务带 `earlyStop` / `pass` / `previewReady`）、成片（带 probe/meta）、`modelPages`、`promptProfiles`、日志、遥测 |
| GET | `/events` | SSE 长连接，推送引擎/任务/超分/分镜任务进度 |
| GET | `/settings` / POST `/settings` | 读取或保存引擎设置；新界面只展示 `exe`，旧字段仅兼容/迁移使用 |
| GET | `/model-config?page=` | 读取功能版本、默认值和校验结果 |
| GET / POST | `/image-tools` | 读取或切换 DSH 本地生图 / 改图能力开关 |
| POST | `/model-config/check`、`/model-config/save`、`/model-config/active`、`/model-config/delete`、`/model-config/duplicate` | 保存前检查、保存、切换、删除、复制模型版本 |
| GET | `/preset-config` / POST `/preset-save` | 旧版固定预设配置兼容接口（新界面不使用） |
| POST | `/scan` | 重新发现 tela 并跑 doctor |
| POST | `/engine/start`、`/engine/ensure`、`/engine/stop`、`/free` | 启动（可指定功能/版本）、确保目标配置在运行、停止、释放显存 |
| GET | `/update` | 只读检查 tela 是否有新版本 |
| GET | `/plugin-update` | 只读检查工作台插件是否有新版本（对比 npm 最新版本） |
| POST | `/switch` | 旧版预设切换兼容接口（新界面不使用） |
| POST | `/install-tela`、`/install-tela/cancel` | 一键安装 tela（需传 `dir`）及取消；自动安装 ffmpeg 的阶段也会被同一取消请求中止 |
| POST | `/install-ffmpeg`、`/install-ffmpeg/cancel` | 自动安装 ffmpeg/ffprobe 及取消 |
| POST | `/resources` | 显存 / GPU 上限 |
| POST | `/autosave` | 自动保存开关 |
| POST | `/jobs`、GET `/job`、POST `/save`、`/discard` | 任务提交、查询、保存、放弃；`POST /jobs` 带 `earlyStopEnabled: true` 时走两段 CLI 早停接力（可选 `earlyStopStep`，留空允许），普通请求仍走 serve；`page=omni` 只要求提示词，官方 6 种输入形态均可，并在 Omni 引擎预热期间等待预热完成 |
| POST | `/early-stop/continue` | 放行处于 `waiting` 状态的早停接力，启动第 2 段；非等待状态返回 409 |
| POST | `/jobs/clear` | 隐藏已完成/已失败的人物替换结果（`kind: 'remake'`）或分镜任务（`kind: 'storyboard'`）；正在执行或排队的任务保留 |
| GET | `/outputs` | 成片分页（带 probe、meta） |
| POST | `/delete-file`、`/delete-files`、`/reveal` | 删除成片、在资源管理器中定位 |
| POST | `/upload` | 上传图片/视频/音频到输入目录 |
| GET | `/image`、`/clip`、`/preview`、`/early-stop-preview` | 读图片、流式播放本地视频（Range）、临时预览，以及早停接力的第 1 段预览（`?id=<job id>`，仅在任务记录和预览存在时提供） |
| GET | `/frame-count`、`/audio-meta`、`/clip-meta` | 真实帧数、参考音频时长、视频是否有音轨 |
| POST | `/extract-frame`、`/extract-last-frame` | 按帧号抽底图、抽最后一帧（续拍用） |
| POST | `/video-tool` | ffmpeg 工具：`fps \| trim \| transcode \| frames \| normalize` |
| POST | `/concat` | 合并输出目录内的视频（copy → reencode） |
| GET | `/upscalers`、POST `/upscale`、`/upscale/cancel` | 旧版超分模型探测兼容接口、提交（使用超分功能当前版本；TaoMate 版本还接受 `prompt` 和 `refs[]`）、取消 |
| POST | `/prompt` | 提示词扩写/格式化；`pipeline=compose2va` 会按实际输入切换为 `fl2va`/`ref2va`/`compose2va`，Compose2VA 形态使用 Director 单段规则；图片扩写可附带画风 `style`，只作为从属视觉引导追加到图片系统提示 |
| POST | `/remake/prompt` | 用当前 DSH 模型做场景规划、按人物替换 skill 写六段式并校验，生成官方 MiniMax-H3 人物替换提示词 |
| POST | `/storyboard/plan` | AI 生成整份 Tela 分镜 shots（每镜 prompt/seconds/chain）；校验 H3 结构和单 `[Shot 1]`；最多修复一次 |
| GET / POST | `/prompt-profiles` / `/prompt-profiles/save` | 读取或保存扩写 Skill |
| POST | `/storyboard/jobs` | 提交整份 Tela 分镜任务；Host 转帧、转 data URI、一次提交 |
| POST | `/check-paths` | 清理浏览器草稿中已不存在的文件引用 |
| POST | `/diag` | 客户端把错误写进 Host 日志 |

## 已知限制

- Tela 0.6.2：`/v1/videos` 不接受本地路径，图片/视频/音频必须 multipart 上传；multipart 的 `audio` / `audios` 字段保留给音频素材
- `DELETE /v1/videos/{id}` 只支持 `queued/completed/failed`，**in_progress 无法取消**
- 已移除 `/file`、`/open-presets` 等旧路由
- 「AI 扩写」是否能读图取决于当前 DSH 模型是否支持图片输入；不支持时会显示「只用了文字」。分镜 AI 规划不向模型发送媒体，因此不依赖视觉能力
- 分镜剧本同时支持 FL2VA / Ref2VA；latent 二采版本不支持，DWD 版本由 Tela 校验；参考图 / 首尾帧 / EverWorld-Omni 的单段长片仍可单独使用自定义分窗
- 修改功能版本文件/参数后，如果引擎空闲，会在下次生成或手动启动时自动重启；有任务运行时需等任务结束后再切换当前版本
- 引擎真正切换模型仍需重启并加载权重（通常约 30 秒），插件不会中断正在运行的任务
- 草稿-视频模式要求 `tela render` 支持 `--stop-after-step` / `--resume-step` / `--stop-preview`（已在 Tela 0.6.0 上确认），支持首尾帧、参考图和 EverWorld-Omni 的单段版本（H3 标准 / Pika H3 / EverWorld-Omni）；Pi-H3 DWD、二采和分镜不可用，且与自定义分窗互斥。空闲时提交会自动停止 serve 引擎并独占显卡；有生成、图片或超分任务运行时拒绝，并与超分互斥
- 早停接力使用 CLI 管道，没有逐步进度；渲染中显示流动进度条和「第 x/2 段」文字，等待确认时显示 50%，完成后显示 100%；任务行会标出阶段、「早停接力 k/N」，第 1 段可预览（预览为缓存，不是视频库成片）。该路径直接保存成片，不经过全局自动保存开关
- 早停接力第 1 段完成后暂停等待确认，等待期间仍占用显卡独占名额，必须点「继续第 2 段」或取消；插件重载会丢失等待中的任务记录，已写出的第 1 段 latent 会留在缓存目录
- TaoMate-RefVSR 2K 只接受视频源，固定 ×2 和 2 步 Euler，不提供图片源或逐任务倍率控制；需要 Tela 0.5.24+、Ref2VA 堆栈、单独的 TaoMate adapter LoRA 与空间残差放大器
- EverWorld-Omni 支持官方 6 种输入形态（T2VA / I2VA / FL2VA / Ref2VA / Compose2VA / Compose2VA voice），只有提示词必填，首帧/尾帧/参考素材均可留空；提示词格式随输入自动选择；模型版本固定 `kind=omni`，不提供 LoRA；支持草稿-视频模式和自定义长视频分窗（与其他单段视频页规则相同，二者互斥）；需要 Tela 0.6.2+
- 接管已存在的 Omni 引擎不会自动执行预热；预热只在插件启动新的 Omni 进程时运行。如果接管后首个参考任务仍报 `0.00 GiB headroom`，停止引擎并由插件重新启动
- Omni 主模型校验只按文件名同时包含 `everworld` 和 `omni` 判断；Base 50 步、FP8 scaled 等其他变体不会被预填配方，需要用户自行调整采样参数并确认 Tela 兼容
