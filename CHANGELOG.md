# Changelog

Notable user-visible changes to Tela Workbench. English and Chinese sections are provided for each release.

## v1.10.0 — 2027-01-01

### English

- **Draft video mode auto-stops an idle engine**: submitting draft video mode (`POST /jobs` with `earlyStopEnabled`) now stops an idle serve engine automatically before starting the two-pass `tela render` CLI handoff, matching the ordinary submission flow instead of requiring a manual **Stop engine** click. Submission is refused with 409 while a generation, image, upscale, or early-stop job is using the GPU, or while the engine is still starting, so running work is never interrupted. The clip card still offers a manual **Stop engine** button and now explains that submission stops the engine automatically.
- **Image prompt styles**: the Text to image, Image edit, and Redraw pages now share one **Style** library, while each mode remembers its own selected style. AI expansion sends the selected style and appends it as subordinate visual guidance after the page's H3-Image rules; no selected style keeps the existing behavior. Templates remain mode-specific full prompt text and are not changed. Styles are stored locally and are not written into the prompt box or generated images.
- **Built-in sample styles**: image style libraries now seed 30 bilingual sample styles across 6 categories on first use. The samples are ordinary entries that can be edited or deleted; the Style menu uses two-level category groups, and no copy action is added. Seeding happens once, so deleted samples do not reappear; custom styles remain under Custom.
- **Multi-shot FL2VA prompt expansion**: FL2VA prompt expansion no longer prefers a single shot. It may use one or more shots; `[Shot 1]` still has no timestamp, later shots use `[Shot N] At MM:SS.mmm, ...`, and a supplied last frame must still be reached by the final `[Shot N]` at the end of the clip. The fixed-rule display and documentation were updated to match.

### 中文

- **草稿-视频模式自动停止空闲引擎**：提交草稿-视频模式（`POST /jobs` 携带 `earlyStopEnabled`）时，如果生成引擎空闲，现在会先自动停止 serve 引擎再启动两段 `tela render` CLI 早停接力，与普通提交的体验一致，不再要求手动点「停止引擎」。如果有生成、图片、超分或早停任务正在使用显卡，或引擎仍在启动，返回 409 拒绝提交，避免中断正在运行的任务。片段卡片仍保留手动「停止引擎」按钮，并提示提交时会自动停止引擎。
- **图片画风**：文生图、图生图、重绘三个页面共用一份「画风」库，各模式分别记住选中的画风。AI 扩写会发送选中的画风，并在页面 H3-Image 规则之后把它作为从属视觉引导追加；未选择画风时行为不变。模板仍是按模式保存的整段提示词，不受影响。画风只保存在本地，不会写入提示词框，也不会改动已生成图片。
- **内置示例画风**：图片画风库首次启用时一次性导入 6 个分类共 30 个中英双语示例画风。示例是普通画风，可直接编辑或删除；画风菜单按二级分类展开，不增加复制功能。删除后不会再次自动导入，自定义画风仍放在「自定义」分组。
- **FL2VA 扩写支持多镜头**：FL2VA 提示词扩写不再偏好单镜头，可以使用一个或多个镜头；`[Shot 1]` 仍无时间戳，后续镜头使用 `[Shot N] At MM:SS.mmm, ...`，提供尾帧时仍必须在最后一个 `[Shot N]` 的结尾到达。固定规则展示和文档同步更新。

## v1.9.0 — 2026-12-31

### English

- **EverWorld-Omni Turbo**: a new **EverWorld-Omni** mode (`omni`) with its own model configuration (Omni Turbo checkpoint, the existing H3 Qwen3-VL 32B text encoder, and video/audio VAEs; no LoRA). The two upload areas are optional: anchored keyframes on top and reference images/videos plus optional audio below. All six official input forms are supported: T2VA (text only), I2VA (first frame), FL2VA (first/last frames), Ref2VA (references only), and Compose2VA (keyframes + references, including voice references); only the prompt is required. Tela 0.6.2 numbers reference images first (`<Picture 1..N>`) and appends keyframes; the UI shows the mapping and warns not to call the opening frame `<Picture 1>` when keyframes are used. Defaults follow the official Turbo recipe: 6 steps, `lcm`, CFG 1.0, manual sigma list `1.0,0.972972973,0.923076923,0.8,0.571428571,0.333333333,0.0`. The prompt format and Expansion Skill group follow the inputs: T2VA/I2VA/FL2VA use the H3 three-section format (`fl` group), Ref2VA uses six sections (`ref` group), and Compose2VA uses the official Director single paragraph (3–5 sentences, under 120 words, `omni` group) with labels from the current manifest. Requires Tela 0.6.2 or newer.
- Omni drafts and paste: prompt edits are saved to the draft immediately and a blur commit backs up in-progress input, so switching pages or leaving the workbench no longer drops the EverWorld-Omni prompt. Pasting or dropping a reference video on the Omni page with no slot selected now targets the first empty reference slot instead of being rejected as keyframe-only.
- Engine: after an Omni engine starts, the plugin submits a tiny 5-frame text-only warm-up job and waits for it before accepting generation jobs. This refreshes Tela's host-RAM ledger (upstream tela#635); without it the first request that reads a keyframe or reference reports `0.00 GiB headroom` on Tela 0.6.2/0.6.3.
- Omni input modes and localization: the panel and `POST /jobs` accept all six official Omni input forms and require only a prompt; the panel selects the prompt format and Expansion Skill group from the supplied inputs. The **EverWorld-Omni** page and its prompt rules are localized in English, the default Omni prompt style is named **EverWorld-Omni Director prompt expansion**, and **More → Model downloads** lists the Omni Turbo checkpoint with its license note.
- Reference paste target: clicking an empty reference-image slot (or the reference area) now selects it as the Ctrl+V target and highlights it, so copying an image and pasting it into the reference area no longer replaces the previously selected first frame.
- Docs: README and the English/Chinese INSTALL, MODELS, DETAIL, and AGENT guides now cover EverWorld-Omni Turbo (model file, configuration, all six input forms, prompt format selection, and limitations).
- Naming: the **Same-resolution early-stop handoff** feature is now labeled **Draft video mode** in the panel, error messages, and current documentation. The API fields and the short **Early-stop handoff** label are unchanged, and older release notes keep the original name.
- Omni advanced options: the EverWorld-Omni page now offers **Draft video mode** and **Custom long-video segmentation** under Advanced settings. Draft video mode follows the Omni version's schedule (default six-step Sigma, or an explicit step schedule; k in 1..steps-1) and is mutually exclusive with segmentation; both accept every Omni input form.
- TaoMate-RefVSR 2K reference paste: clicking a reference-image slot (or the reference area) selects it as the Ctrl+V target and highlights it; pasting fills the selected slot, otherwise the first empty slot, or appends a slot up to nine.

### 中文

- **EverWorld-Omni Turbo**：新增独立的「EverWorld-Omni」模式（`omni`）和模型配置（Omni Turbo 主模型、现有 H3 Qwen3-VL 32B 文本编码器、视频/音频 VAE；不使用 LoRA）。两个上传区都可留空：上半部分是画面锚定的首帧/尾帧，下半部分是参考图/参考视频和可选额外音频。支持官方 6 种输入形态：T2VA（纯文本）、I2VA（仅首帧）、FL2VA（首尾帧）、Ref2VA（仅参考素材）、Compose2VA（关键帧 + 参考素材，含语音参考）；只有提示词必填。Tela 0.6.2 先给参考图编号（`<Picture 1..N>`），再把关键帧追加在后面；使用关键帧时界面会显示编号对应关系，并提示不要把首帧写成 `<Picture 1>`。默认采样为官方 Turbo 配方：6 步、`lcm`、CFG 1.0、手动 Sigma `1.0,0.972972973,0.923076923,0.8,0.571428571,0.333333333,0.0`。提示词格式和扩写 Skill 分组随输入选择：T2VA/I2VA/FL2VA 用 H3 三段式（`fl` 组），Ref2VA 用六段式（`ref` 组），Compose2VA 用官方 Director 单段格式（3–5 句、120 词以内，`omni` 组），标签按本次素材清单生成。需要 Tela 0.6.2 以上。
- Omni 草稿与粘贴：提示词每次修改都会立即写入草稿，失焦时还会补写尚未提交的输入，切换页面或离开工作台后不再丢失 EverWorld-Omni 提示词。在 Omni 页未选中槽位时粘贴或拖入参考视频，现在会放进第一个空参考素材槽，不再被误判为只能放关键帧。
- 引擎：启动 Omni 引擎后，插件会先提交一个 5 帧纯文本预热任务并等它完成后才接受生成任务。这会刷新 Tela 的主机内存记录（上游 tela#635）；不做这一步时，Tela 0.6.2/0.6.3 上第一个读取关键帧或参考素材的任务会报 `0.00 GiB headroom`。
- Omni 输入形态与英文文案：面板和 `POST /jobs` 接受官方全部 6 种 Omni 输入形态，只要求提示词必填；面板按实际输入自动选择提示词格式和扩写 Skill 分组。「EverWorld-Omni」页及其提示词规则已补齐英文界面翻译，Omni 默认提示词风格名为「EverWorld-Omni Director 提示词扩写」；「更多 → 模型下载」列出 Omni Turbo 主模型及许可说明。
- 参考图粘贴目标：点击空的参考图槽（或参考图区域）现在会把它设为 Ctrl+V 目标并高亮，复制图片后在参考图区域粘贴不会再把之前选中的首帧替换掉。
- 文档：README 以及中英文 INSTALL、MODELS、DETAIL、AGENT 已补充 EverWorld-Omni Turbo（模型文件、配置、官方 6 种输入形态、提示词格式选择和限制）。
- 更名：「同分辨率早停接力」在界面、报错和当前文档中改名为「草稿-视频模式」；API 字段和界面内的短称「早停接力」保持不变，v1.8.0 及更早的发布记录保留原名。
- Omni 高级选项：EverWorld-Omni 页面高级参数里现在提供「草稿-视频模式」和「自定义长视频分段处理」。草稿-视频模式按 Omni 版本的调度计算总步数（默认 6 步 Sigma，或显式步数；k 为 1..步数-1），并与分段处理互斥；两项都接受全部 Omni 输入形态。
- TaoMate-RefVSR 2K 参考图粘贴：点击参考图槽（或参考图区域）会将其设为 Ctrl+V 目标并高亮；粘贴会填入选中的槽，未选中时填第一个空槽，已满时追加输入框（最多 9 张）。

## v1.8.0 — 2026-12-30

### English

#### Workbench shell and libraries

- Reworked the workbench into a single Tela shell: **Workbench / Videos / Images** navigation on the left; VRAM/GPU caps, the DSH image gen/edit switch, Refresh, Clear draft, the language toggle, and **More** on the right; and a toolbar with the **Mode** and **Model** selectors, **Model configuration**, the system metrics, and the engine start/stop button.
- **More** now holds the read-only Tela and plugin update checks, **Engine settings**, **Engine log**, **Documentation**, **Model downloads**, and **Credits**. The former top-level **Engine log** tab and the engine card were removed; engine logs are available only under **More**. Missing-tela/ffmpeg notices now appear in a top notice bar with **Engine settings** and **Install Tela / Install / repair**; the compact install window closes automatically after installing Tela, choosing an existing `tela.exe`, or installing ffmpeg.
- Video and image libraries use the studio card layout. Video cards show a play tile, one line of metadata (duration, resolution, seed when recorded, size, and date), and compact right-side actions: **Continue from last frame**, **Continue reference**, a folder icon with tooltip, and **Delete**. Empty libraries explain how to save results.
- The Reference page now shows nine labelled reference slots in a 3×3 grid. Image edit keeps two base reference inputs and adds an **Add input** button up to the page limit; old drafts with nine empty cells collapse back to two. TaoMate-RefVSR optional reference images also use two base inputs plus **Add input** (up to nine), and its prompt area offers a **Pure HD upscale** button that fills a generic upscale prompt. Empty asset slots read **Drop / paste** and only **Choose** opens the file dialog; the Reference page accepts PNG/JPEG/WebP images and MP4/MOV/WebM videos.
- Redraw now defaults to denoise 1.0 (old drafts using the previous 0.65 default migrate; manually chosen values are preserved). Generating audio stays the default, old automatic-audio drafts migrate, and the obsolete prompt and footer hints were removed from the image pages.
- Shortened the English header labels to **VRAM**, **GPU**, and **DSH image gen/edit** so the English header fits on one row at the default main-panel width instead of wrapping onto an extra row; the full descriptions remain in the hover titles.

#### Engine reliability

- Stopping the engine now waits for the tela process to exit (and for an adopted engine's port to close) before a replacement can start, with a short settle for VRAM release. This prevents a stop-and-start or a function switch from racing the old engine for its port and VRAM.
- Image edit and Redraw start their serve engines with `--preload-codecs off`. This avoids Tela 0.6.2's reference-loading host-RAM guard failing on 32 GB machines while the 32B text encoder is held in host RAM. It is an automatic workaround for upstream tela#512 (not merged at release time) and needs no user action.

#### Same-resolution early-stop handoff

- Added **Same-resolution early-stop handoff** to each First/Last frame and Reference clip card, with an optional **Early-stop step k** field. It is limited to H3 `standard` and `pika` single-clip FL/Ref versions; Pi-H3 DWD, two-stage (`latent`) versions, Storyboards, and custom long-video windows are not supported.
- The handoff runs two `tela render` CLI passes because `tela serve` denies `--stop-after-step`. Pass 1 writes the step-k latent to a temporary safetensors file with `--stop-after-step k`; pass 2 continues from that file with `--canvas` and `--resume-step k` to the final video. Both passes repeat the same model version, LoRA/quantization, prompt, first/last frames, references and audio references, size, frames, seed, sampler/schedule, CFG, and shift. This requires a Tela build whose `render` command supports `--stop-after-step`, `--resume-step`, and `--stop-preview` (verified on Tela 0.6.0).
- Pass 1 also adds `--stop-preview <cache>/early-stop-previews/<id>.mp4`, so Tela decodes the step-k x0 into a small confirmation video. This adds one VAE decode; a missing preview does not fail the handoff. The preview is a cache file, not a saved output, and is not added to the Video library.
- While a handoff is queued, running, or waiting, its task row shows the status, the pass, and an **Early-stop handoff k/N** fact, with **Pass-1 preview** when available, **Continue pass 2** while waiting, and **Cancel** while it can be canceled. The engine stays stopped and engine start plus new upscales remain blocked. The preview is served by `GET /early-stop-preview?id=` while the job record exists, removed when the task is discarded, and stale preview files older than 24 hours are pruned at plugin startup. Job state includes `pass` and `previewReady`.
- After pass 1 completes, the handoff pauses in a `waiting` state and keeps its exclusive GPU reservation. Pass 2 starts only after **Continue pass 2** (`POST /early-stop/continue`); waiting time is excluded from the elapsed time. While waiting, engine start and new upscales remain blocked. The task row uses an indeterminate progress bar plus pass text while Tela renders, shows 50% while waiting, and 100% when finished, replacing the earlier fake stage jumps.
- k defaults to half the total steps when left blank. Standard H3 totals come from the configured schedule (the steps count, or the Sigma list length minus one); Pika H3 uses Tela's default six-step ladder. k must be between 1 and total-1.
- The job requires the generation engine to be stopped and the current FL/Ref version to pass the existing model-config check. While a handoff is queued, running, or waiting, engine start and new upscales are blocked; while an upscale is running, the handoff cannot be submitted.
- The output video is written directly to the video output folder and appears as saved in the shot's task list, whose facts include "Early-stop handoff k/N"; queued, running, and waiting handoffs can be canceled from the task row. The temporary latent is deleted after the handoff ends. This path saves directly and does not use the global auto-save toggle.
- For generated audio, the same seed is repeated so the audio state can continue exactly. If the Reference page uses locked/forced reference audio, the job keeps that source audio instead of continuing generated audio.
- `POST /jobs` accepts `earlyStopEnabled: true` and an optional `earlyStopStep`; the old serve path still handles normal jobs. `POST /early-stop/continue` resumes a waiting handoff.

#### TaoMate-RefVSR 2K upscale

- Added the `taomate` upscale model-version kind for **TaoMate-RefVSR 2K**. Its version requires a Ref2VA checkpoint, Qwen3-VL 32B text encoder, H3 video VAE, H3 audio VAE, a latent upsampler, and at least one LoRA (the TaoMate adapter).
- The upsampler is recognized by `spatial_residual.*` tensor keys in its safetensors header, not by filename or folder; candidate scanning still finds filename-matching upsamplers under `latent_upscale_models`. Model validation requires at least one LoRA; when LoRAs are present but none of their filenames contain `adapter`, `TaoMate`, or `RefVSR`, it adds a warning (not an error) to confirm the LoRA is the TaoMate adapter. INT4/NVFP4 main models require LoRA apply mode `branch`, while INT8 can use `fold`.
- The Upscale page accepts only video sources for TaoMate and adds a required **Prompt** field and up to 9 optional **Reference images** (1–4 recommended). References are uploaded to the input folder and mapped in order to `<Picture 1>`…; multiple source videos can be queued with the same prompt and references. The source selection and upload controls are video-only.
- Jobs use the existing upscale queue, and the task list shows newest jobs first; they are refused while a serve engine or an early-stop handoff is using the GPU. They run `tela render` with the Ref2VA stack, TaoMate adapter LoRA, `--latent-upscaler <upsampler>:x2`, `--spark on`, the source video as `--canvas`, each reference as `--ref`, the prompt via `--prompt @file`, and an explicit seed. The path is fixed ×2 with a two-step Euler refinement and locked source audio; Tela treats the video as a 24 fps H3 canvas and aligns frame counts to 17k+5. No source images and no per-job scale control.
- Output files use the `_refvsr2x` suffix and are saved directly to the video folder; completed jobs appear in the upscale task list.
- Weights: TaoMate-RefVSR `adapter.safetensors` (about 2.48 GB) and `upsampler.safetensors` (about 1.4 GB) from https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR, suggested under `model\loras\TaoMate-RefVSR\` and `model\latent_upscale_models\TaoMate-RefVSR\`. The regular H3 Ref2VA base stack is also required. Tela added native TaoMate-RefVSR support in 0.5.24; the plugin targets Tela 0.6.x and does not upgrade an existing Tela 0.6.2 install.
- The upstream project declares its weights for academic research and demonstration only, with no commercial use; read its license before use.
- The in-app **More → Model downloads** page now lists TaoMate-RefVSR and the model guide tables describe the new stack and mode. The RelayVSR/SeedVR2 path is unchanged.

### 中文

#### 新的工作台外壳

- 工作台改为单一 Tela 外壳：左侧是「工作台 / 视频库 / 图片库」导航；右侧是显存/GPU 上限、DSH 生图/改图开关、刷新、清空草稿、语言切换和「更多」；下方工具栏提供模式选择、模型选择、模型配置、系统读数和引擎启动/停止按钮。
- 「更多」包含检查 Tela 更新、检查插件更新、引擎设置、引擎日志、说明文档、模型下载和致谢。原来顶部的「引擎日志」页签和旧引擎卡片已移除，引擎日志现在只在「更多」里；缺少 tela.exe 或 ffmpeg 时顶部会显示环境提示条，安装入口和精简后的安装窗口在那里打开，安装 Tela、选择已有 tela.exe 或安装 ffmpeg 成功后窗口会自动关闭。
- 视频库和图片库改成工作室卡片。视频卡片显示播放方块、单行元数据（时长、分辨率、有记录时的种子、大小和日期）以及右侧紧凑操作：续首尾帧、续参考图、带提示的文件夹图标和删除；空列表会说明如何保存结果。
- 参考图页现在是 3×3 共 9 个带标签的参考格；图生图保留 2 个基础参考输入框并用「添加输入框」增加，旧草稿的 9 个空槽会收回到 2 个。TaoMate-RefVSR 的可选参考图也使用 2 个基础输入框加「添加输入框」（最多 9 个），提示词区有「纯高清放大」按钮填入通用放大提示。空素材槽显示「拖入 / 粘贴」，只有「点击选择」会打开文件选择框；参考图页支持 PNG/JPEG/WebP 图片和 MP4/MOV/WebM 视频。
- 重绘默认降噪改为 1（旧草稿里 0.65 的默认值会自动迁移，手动其它值保留）；音频默认生成音频（旧自动值会迁移），图片页底部旧的提示文案已去掉。
- 英文界面的顶栏标签缩短为 **VRAM**、**GPU** 和 **DSH image gen/edit**，默认主面板宽度下不再多占一行；完整说明保留在悬停提示里。

#### 引擎可靠性

- 停止引擎现在会等待 tela 进程退出（以及接管引擎的端口释放）后再允许启动新引擎，并留出短暂的显存释放时间，避免停止后立即启动或切换功能时新旧进程争用端口和显存。
- 图生图和重绘的 serve 引擎改用 `--preload-codecs off` 启动，避免 Tela 0.6.2 在 32GB 内存机器上把 32B 文本编码器常驻主机内存时，参考图加载被主机内存门槛拒绝。这是针对上游 tela#512（发布时尚未合并）的自动绕过，无需手动设置。

#### 同分辨率早停接力

- 首尾帧和参考图的每个片段卡片新增「同分辨率早停接力」复选框和可选的「早停步数 k」。只支持 H3 `standard` 和 `pika` 单段首尾帧 / 参考图版本；Pi-H3 DWD、二采、分镜剧本和自定义长视频分窗不可用。
- 因为 `tela serve` 不允许 `--stop-after-step`，早停接力跑两段 `tela render` 命令行：第 1 段用 `--stop-after-step k` 把第 k 步 latent 写到临时 safetensors 文件，第 2 段在你确认后用 `--canvas <temp.safetensors> --resume-step k` 续跑剩余步数并输出最终视频。两段重复同样的模型版本、LoRA / 量化、提示词、首帧/尾帧、参考素材和参考音频、尺寸、帧数、种子、采样器/调度、CFG 和 shift。这要求 Tela 的 `render` 命令支持 `--stop-after-step`、`--resume-step` 和 `--stop-preview`（已在 Tela 0.6.0 上确认）。
- 第 1 段还追加 `--stop-preview <cache>/early-stop-previews/<id>.mp4`，让 Tela 把第 k 步的 x0 解码成一个小的确认预览视频。这会多一次 VAE 解码；预览缺失不会让接力失败。预览是缓存文件，不是保存的成片，也不会进入视频库。
- 早停接力排队、运行或等待时，片段的任务行会显示状态、阶段和「早停接力 k/N」信息，可用时提供「第 1 段预览」，等待时提供「继续第 2 段」，可取消时提供「取消」。引擎保持停止，启动引擎和新的超分都会被阻止。预览由 `GET /early-stop-preview?id=` 提供，在任务记录存在期间可查看；放弃任务时删除，插件启动时清理超过 24 小时的旧预览文件。任务状态新增 `pass` 和 `previewReady`。
- 第 1 段完成后，任务进入 `waiting` 状态继续保留显卡独占；点「继续第 2 段」（`POST /early-stop/continue`）才启动第 2 段，等待时间不计入耗时。等待期间仍不能启动引擎或开始新超分。渲染中的任务行使用流动进度条加阶段文字，等待确认时显示 50%，完成后显示 100%，不再用假的阶段百分比。
- k 留空时默认取总步数的一半。标准 H3 的总步数来自已配置的调度方案（步数，或 Sigma 列表长度减一）；Pika H3 使用 Tela 默认的六步阶梯。k 必须在 1 到 总步数-1 之间。
- 使用前必须停止生成引擎，当前首尾帧 / 参考图版本也必须通过现有的模型配置检查。早停接力排队、运行或等待期间会阻止启动引擎和新的超分；有超分正在运行时也不能提交早停接力。
- 成片直接写入视频输出目录，并在该片段的任务列表中显示为已保存，任务行带「早停接力 k/N」信息；排队、运行或等待中的早停接力可从任务行取消；临时 latent 在接力结束后删除。这条路径直接保存，不走全局自动保存开关。
- 生成音频时两段使用同一个种子，使音频状态可以精确续接；参考图页若使用锁定/强制沿用参考原声，则保留该原声，不按生成音频续接。
- `POST /jobs` 接受 `earlyStopEnabled: true` 和可选的 `earlyStopStep`；原来的 serve 路径仍处理普通任务。`POST /early-stop/continue` 用于继续处于等待确认状态的早停接力。

#### 超分页的 TaoMate-RefVSR 2K

- 超分模型版本新增 `taomate` 类型（**TaoMate-RefVSR 2K**）。该版本需要 Ref2VA 主模型、Qwen3-VL 32B 文本编码器、H3 视频 VAE、H3 音频 VAE、潜空间放大器，以及至少一个 LoRA（TaoMate adapter）。
- 放大器按 safetensors 头里的 `spatial_residual.*` 张量键识别，不看文件名或所在文件夹；候选扫描仍会在 `latent_upscale_models` 下查找文件名匹配的放大器。模型校验要求至少一个 LoRA；已配置 LoRA 但文件名都不含 `adapter`、`TaoMate` 或 `RefVSR` 时会给出警告（不阻止保存），提醒确认这是 TaoMate adapter。INT4 / NVFP4 主模型上的 LoRA 必须使用 `branch`，INT8 可以使用 `fold`。
- 当前超分版本是 TaoMate 时，超分页只接受视频源，并增加必填的「提示词」和最多 9 个可选「参考图」槽（建议 1–4 张）。参考图上传到输入文件夹，按顺序对应 `<Picture 1>`…；多个源视频可共用同一份提示词和参考图排队。源文件选择和上传控件都只接受视频。
- 任务使用现有超分队列，任务列表按创建时间倒序（新任务在上）；serve 引擎或早停接力占用显卡时拒绝执行。任务通过 `tela render` 运行，传入 Ref2VA 栈、TaoMate adapter LoRA、`--latent-upscaler <upsampler>:x2`、`--spark on`、作为 `--canvas` 的源视频、逐张 `--ref`、`--prompt @file` 和显式种子。固定 ×2、2 步 Euler 精修并锁定源音频；Tela 把视频当作 24 fps H3 画布，帧数对齐到 17k+5。不支持图片源，也没有逐任务倍率控制。
- 输出文件名带 `_refvsr2x` 后缀，直接保存到视频文件夹；完成后出现在超分任务列表。
- 权重：TaoMate-RefVSR 的 `adapter.safetensors`（约 2.48 GB）和 `upsampler.safetensors`（约 1.4 GB），来自 https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR；建议分别放在 `model\loras\TaoMate-RefVSR\` 和 `model\latent_upscale_models\TaoMate-RefVSR\`。还需要常规 H3 Ref2VA 基础模型栈。Tela 0.5.24 加入原生 TaoMate-RefVSR 支持；本插件面向 Tela 0.6.x，不会升级本地的 0.6.2 安装。
- 上游项目声明其权重仅供学术研究和演示、禁止商用；使用前请阅读其许可说明。
- 「更多」→「模型下载」已增加 TaoMate-RefVSR 条目，模型指南表格也补充了这套模型栈和模式。RelayVSR / SeedVR2 路径保持不变。

## v1.7.1 — 2026-12-27

### English

#### DSH 0.4 compatibility

- Widened `engines.dsh` to accept DSH `0.4.0-rc.1` while retaining 0.3 support, so the Tela sidebar entry and host tools load again after updating DSH. The host and client surfaces used by the plugin were reviewed against the DSH 0.4 upgrade guides; no application-code changes were needed.

### 中文

#### DSH 0.4 兼容

- 将 `engines.dsh` 扩展为同时接受 DSH `0.4.0-rc.1` 并保留 0.3 支持，更新 DSH 后 Tela 的侧边栏入口和 Host 工具可重新加载。已核对 DSH 0.4 升级指南中与插件使用的 Host / Client 接口相关的条目，无需修改业务代码。

## v1.7.0 — 2026-12-26

### English

#### Ideogram 4.6 image models

- Text to image and Image edit model versions can now use **Ideogram 4.6** as a main-model type. The image pages validate and start Ideogram's DiT, Qwen3-VL 8B text encoder, and Flux.2 VAE; Image edit does not require an H3 video VAE.
- H3-Image versions remain on the 32B text encoder / H3 image VAE path, and the two model families cannot be mixed in one version.
- The model download list now includes the Ideogram 4.6 INT8/BF16 DiT, Qwen3-VL 8B text encoder, and Flux.2 VAE.

#### Workbench header and language switch

- Removed the "MiniMax-H3 local engine" subtitle from the workbench header.
- The language switch now keeps the native label `中文` in the English UI instead of translating it to "Chinese".

#### In-app documentation cleanup

- Reorganized the Documentation dialog into compact tables for quick start, model selection, existing models/Tela setups, feature usage, prompts, and links.
- Removed redundant prose and the panel-opening instructions; kept the key warnings, model combinations, and refresh/clear-draft behavior.
- Removed the obsolete long-video screenshot from the packaged screenshot manifest and deleted its asset.

#### Model downloads page cleanup

- Replaced the VRAM choice cards and long compatibility paragraphs with tables for VRAM tiers, matching rules, and configuration warnings.
- Grouped model files under category headings and combined the mirror and Hugging Face links into one download column; removed repeated category badges and redundant notes.
- Added English translations for the Ideogram 4.6 model rows.

#### Top bar action buttons

- Gave **Refresh** and **Clear draft** the same solid blue accent fill so both stand out from the neutral utility buttons; removed the ellipsis from the Clear draft label.

#### Separate Tela and plugin update checks

- Replaced the Engine card's ambiguous "Check for updates" button with two top-bar buttons left of the language switch: **Check Tela update** (engine version vs. the latest GitHub release) and **Check plugin update** (Workbench plugin version vs. the latest npm release).
- Results now name the checked component; both checks are read-only and do not install updates.
- Removed the old "tela version v…" label and link from the Engine card header.

#### Engine settings cleanup

- The **Engine settings** and **Free VRAM** buttons now use the same height as the neighboring start/stop engine buttons.
- Reduced the Engine settings modal note to a short pointer to Edit model configuration, and removed the redundant helper text below the tela.exe input.

#### Library copy

- Replaced the log-like "Saving to output\video…" line with a standard **Save location:** label followed by the actual directory.
- Rewrote the empty state as "No saved videos yet. After generation finishes, click Save to see it here." and removed the outdated "素材队列" reference.
- Applied the same **Save location:** label to the Image library and rewrote its empty state to say that generated images are saved here automatically.

#### Feature tab hints

- Rewrote the small hints under all feature tabs in a consistent, formal style, removing implementation details such as output folders and pipeline names; added clearer descriptions for Reference, Image and Image edit, Redraw, Person replacement, Scene replacement, Upscale, and the library/log tabs.

#### First/Last frame labels

- Removed the redundant "首尾帧（FL2VA）" heading from the First/Last frame shot card and dropped "（可选）" from the 首帧 / 尾帧 field labels.

#### Reference slot label

- Removed the redundant "（可选）" suffix from empty reference image/video slots; the label now reads "参考图 / 视频".

#### Image prompt cleanup

- Removed the redundant output-folder suffix from the Text to image, Image edit, and Redraw headers.
- Removed the Fixed base feature (selector, template marking, and automatic prompt prefix). The prompt template library and per-mode prompt settings remain; Fixed base will be redesigned later.
- Removed the duplicate "参考图改图" suffix from the Image edit header, leaving just the model name like Text to image.

#### Expansion Skills and First/Last frame prompt layout

- Upgraded the existing per-function prompt styles to **Expansion Skills** across the UI, menus, error messages, help text, and documentation. Stored `promptProfiles` data, API routes, and the standard profile IDs stay compatible.
- The model-facing user requirements block is now labelled "User expansion skill".
- For First/Last frame, both **AI expand** and **Format prompt** now write each time range in `integrated_multimodal_description` on its own line, with later `[Shot N]` labels starting on a new line. A layout-only Host pass adds the line breaks and indentation without changing wording.
- First/Last frame duration follows the requested value, with no 15- or 60-second cap; long clips use Tela windowing. The manager shows the timeline layout and duration rules as fixed workbench conventions.

#### First/Last frame and Reference custom long-video windows

- Added an optional **Custom long-video windows** control to the First/Last frame and Reference pages. It is off by default; when off, Tela's default long-video handling is used. When enabled, it pre-fills the official recommended values 124 frames / 22 overlap / `warmup:4:5` / `local`, and lets users edit window frames, overlap frames, blend mode and its optional parameters, and RoPE.
- Window settings are sent to Tela through its existing `options` field as `window-frames`, `window-overlap`, `window-blend`, and `window-rope`; prompts keep their existing formats (FL2VA single timeline, Ref2VA six-part prompt) without per-window `||` splitting. Reference images, videos, and audio apply to every window.
- Prompt expansion for First/Last frame and Reference no longer caps the requested duration at 60 seconds, so long clips get a full-duration prompt. DWD and two-stage versions do not support windowing and are blocked in the UI and Host.
- The unsupported custom-window message now names DWD / two-stage model versions consistently.

#### Floating resource sliders

- The Engine card keeps compact VRAM/GPU inputs inline in its header, replacing the dropdown presets and custom mode. Focusing an input opens a floating slider overlay above the page without reflowing the card; dragging it fills the input live.
- VRAM is entered in GB (1–installed VRAM) with the **Auto** button inside the slider popover; GPU is 10–100%. Manual edits are committed only by Done or Enter. Any other way of closing the popover (clicking outside, focus leaving) cancels the edit and restores the saved value; invalid values get a red outline and are not saved.
- The VRAM and GPU inputs are slightly wider so decimal values such as `15.5` remain fully legible.

#### Tela multi-shot storyboards replace the long-video writer

- Replaced the old AI-planned, segment-by-segment long-video feature with Tela native **Multi-Shot Storyboard** support. The two new tabs **Storyboard · First/Last frame** and **Storyboard · Reference** submit one `shots` job containing 1–64 shots; Tela renders the shots in order on one loaded engine, chains the previous shot's actual final frame by default, and concatenates one final video. Intermediate shot files are not saved separately.
- Every shot supports prompt, duration, Tela `chain`, first/last frames, image/video/audio references, seed, CFG, negative prompt, and RefMod. Per-shot media is sent over the Tela HTTP API as data URIs, so no `--allow-local-paths` server flag is needed. The old 2–12 clip / 5–362 frame / 15-second limits and custom segment concatenation were removed.
- Added `POST /storyboard/plan`: the configured DSH chat model writes a complete Tela storyboard in one pass (per-shot prompt, seconds, and chain) before any render. Only the `prompt`, `seconds`, and `chain` fields are generated; media and advanced fields are added in the editor. The selected Storyboard Expansion Skill is applied, with delivery-mode sections ignored. The configured model can write FL2VA or Ref2VA storyboards, and each shot prompt follows the official H3 prompt structure for that pipeline.
- Added `POST /storyboard/jobs`: the whole shots array is submitted once. New job records carry `kind: "storyboard"`, shot count, and pipeline, and the Storyboard page shows its own progress/result list through the shared job panel.
- Removed the old `/long-video/plan`, `/long-film/start`, and `/long-film/cancel` routes, the `longFilm` runtime state and segment runner, `longfilm-harness.js`, and the bundled `skills/long-video/` planning skills. First/Last frame and Reference prompt expansion, custom windows for single long clips, and the existing libraries remain unchanged.
- Replaced `test/longfilm-harness.test.mjs` with `test/storyboard-harness.test.mjs` and `test/storyboard-style.test.mjs`; updated package metadata, in-app help, README, and documentation.
- Simplified the Storyboard UI: removed duplicate technical subtitles, starts with no shots, hides the total duration until all shot durations are filled, explains CFG / RefMod / first and last frame in plain language, aligns the AI expand and Expansion Skill buttons, and shortens the name field.
- Clear draft now also hides completed/failed storyboard job records on both Storyboard pages; running or queued jobs and generated files remain untouched.
- Storyboard rendering requires Tela 0.6.0 or newer. Tela 0.5.26's new multi-shot HTTP path could reset the checkpoint between shots and fall back to the default preset; the upstream fix shipped in Tela 0.6.0. The documented Tela version is now 0.6.1.

### 中文

#### Tela 分镜剧本替换旧长视频

- 旧版 AI 规划、逐段生成的长视频功能已替换为 Tela 原生 **Multi-Shot Storyboard**。新增「分镜·首尾帧」「分镜·参考图」两个页签，整份 `shots`（1–64 镜）一次提交；Tela 在一个已加载的引擎上按顺序渲染，默认用上一镜的实际最后一帧接下一镜，并把所有镜头拼成一条成片。中间镜头文件不单独保存。
- 每镜支持 prompt、时长、Tela `chain`、首帧/尾帧、图片/视频/音频参考素材、种子、CFG、负面提示词和 RefMod。每镜媒体通过 Tela HTTP API 以 data URI 发送，不需要 `--allow-local-paths` 启动参数。旧的 2–12 段 / 5–362 帧 / 15 秒上限以及自定义逐段拼接逻辑已移除。
- 新增 `POST /storyboard/plan`：由 DSH 当前配置的对话模型一次写出完整的 Tela 分镜（每镜 prompt、seconds、chain），渲染前固定；只生成 `prompt` / `seconds` / `chain`，首帧/尾帧、参考素材和其他高级字段在分镜编辑器里补。所选分镜扩写 Skill 会生效，输出模式类章节会被忽略。支持 FL2VA / Ref2VA 分镜，每镜提示词按该管线对应的 H3 官方结构书写。
- 新增 `POST /storyboard/jobs`：整份 `shots` 一次提交。新任务记录带 `kind: "storyboard"`、镜头数和管线标记，分镜页通过共用任务面板单独显示进度和结果。
- 移除 `/long-video/plan`、`/long-film/start`、`/long-film/cancel` 路由、`longFilm` 运行状态和逐段执行器、`longfilm-harness.js` 以及自带的 `skills/long-video/` 规划 skill。首尾帧 / 参考图的提示词扩写、单段长视频的自定义分窗和现有素材库保持不变。
- 用 `test/storyboard-harness.test.mjs` 与 `test/storyboard-style.test.mjs` 替换 `test/longfilm-harness.test.mjs`；同步更新包元数据、说明文档、README 和开发文档。
- 简化分镜页界面：去掉重复的技术性副标题，初始不预建镜头；所有镜头都填写时长后才显示总时长；用易懂的中文说明 CFG / RefMod / 首帧 / 尾帧；统一 AI 扩写与扩写 Skill 按钮大小；缩短名称输入框。
- 清空草稿现在也会隐藏两个分镜页中已完成/已失败的任务记录；正在执行或排队中的任务及已生成的文件保持不变。
- 分镜渲染现在要求 Tela 0.6.0 或更高版本：Tela 0.5.26 的新多镜 HTTP 接口可能在逐镜渲染时重置并回退到默认预设，该问题已在 Tela 0.6.0 修复。文档适配版本更新为 Tela 0.6.1。


#### Ideogram 4.6 图片模型

- 「文生图 / 图生图」的模型版本新增 **Ideogram 4.6** 主模型类型；插件会校验并启动 Ideogram 的 DiT、Qwen3-VL 8B 文本编码器和 Flux.2 VAE，图生图不需要 H3 视频 VAE。
- H3-Image 版本仍然使用 32B 文本编码器和 H3 图片 VAE，两套模型文件不能混用。
- 模型下载列表新增 Ideogram 4.6 的 INT8/BF16 主模型、Qwen3-VL 8B 文本编码器和 Flux.2 VAE。

#### 顶部栏与语言切换

- 移除工作台标题旁的「MiniMax-H3 本地引擎」副标题。
- 英文界面下的语言切换按钮保留原文「中文」，不再翻译成 "Chinese"。

#### 说明文档整理

- 「说明文档」改成表格：快速开始、模型选型、已有模型或 Tela、功能速查、提示词与 AI、相关链接。
- 删除重复的长段落和打开面板说明，只保留关键警告、模型组合和刷新 / 清空草稿行为。
- 从打包截图清单中移除旧长视频截图并删除对应资源。

#### 模型下载页整理

- 把显存档位卡片和长段兼容性说明改成表格：显存档位、配套规则、配置提醒。
- 模型文件按类别标题分组，把国内 / 国外链接合并到「下载」一列；去掉重复的分类徽标和多余说明。
- 补齐 Ideogram 4.6 模型行的英文翻译。

#### 顶栏操作按钮

- 「刷新」和「清空草稿」统一改用同一个实心蓝色强调底色，和其余灰色工具按钮区分开；去掉按钮文字后的省略号。

#### 区分 Tela 与插件更新检查

- 移除引擎卡里含义模糊的「检查更新」按钮；顶栏语言切换按钮左侧新增「检查 Tela 更新」和「检查插件更新」。
- 前者只读比对本地 Tela 引擎与 GitHub 最新 Release，后者只读比对本地工作台插件与 npm 最新版本；结果会明确写出检查对象，暂不自动安装更新。
- 移除引擎卡顶部的「tela 版本 v…」文字和链接。

#### 引擎设置整理

- 「引擎设置」和「释放显存」按钮改为与旁边的启动 / 停止按钮同高。
- 引擎设置弹窗里的说明精简为一句「这里只保存 tela.exe」和一句模型配置指向，并删除 tela.exe 输入框下方重复的提示文字。

#### 图库文案

- 把「输出到 tela 安装文件夹下的 output\video」这种日志式说法改成「保存位置：」加实际目录。
- 空状态改成「还没有保存的视频。生成完成后点击「保存」，即可在这里查看。」，去掉已经不一致的「素材队列」称呼。
- 图片库也改用「保存位置：」加实际目录，并把空状态改成「还没有图片。生成后会自动保存到这里。」

#### 功能页签提示文案

- 统一改写首尾帧及其他功能页签的小字提示，改为更正式的表述，并去掉输出目录、管线名称等实现细节；补充了参考图、文生图、图生图、重绘、人物替换、场景替换、超分以及图库 / 日志页签的说明。

#### 首尾帧标签

- 去掉首尾帧卡片里重复的「首尾帧（FL2VA）」标题，以及首帧、尾帧标签里的「（可选）」。

#### 参考图槽标签

- 参考图页的空槽标签从「参考图 / 视频（可选）」改为「参考图 / 视频」。

#### 文生图提示清理

- 去掉文生图、图生图和重绘标题后面的输出目录说明。
- 移除固定底稿功能（界面选择、模板标记和生成时自动拼接）；提示词模板库和按模式的提示词设置保留，固定底稿之后重做。
- 图生图标题后面重复的「参考图改图」也去掉了，和文生图一样只保留模型名。

#### 扩写 Skill 与首尾帧提示词排版

- 将现有的按功能「提示词风格」统一升级为 **扩写 Skill**，覆盖界面、菜单、报错、帮助和文档。底层 `promptProfiles` 数据、接口路由和标准配置 ID 保持兼容。
- 发给模型的用户要求块改名为「User expansion skill」。
- 首尾帧的 **AI 扩写** 和 **规范提示词** 都会把 `integrated_multimodal_description` 中的每个时间区间写成单独一行，后续 `[Shot N]` 另起一行。Host 返回前只做换行和缩进整理，不改正文。
- 首尾帧时长按界面请求值执行，不再套用 15 秒或 60 秒上限；长视频由 Tela 窗口化生成。管理窗口会将时间线排版和时长规则列为工作台固定约定。

#### 首尾帧和参考图自定义长视频分窗

- 首尾帧和参考图页新增可选的 **自定义长视频分窗**，默认不开启；不开启时由 Tela 按默认方式处理长视频。开启时预填官方推荐值 124 帧 / 22 重叠 / `warmup:4:5` / `local`，可修改窗口帧数、重叠帧数、融合方式及其可选参数，以及 RoPE。
- 窗口参数通过 Tela 已有的 `options` 字段发送为 `window-frames`、`window-overlap`、`window-blend`、`window-rope`；提示词保持原格式（首尾帧一条时间线、参考图六段式），不按窗口生成 `||` 分段；参考图、参考视频和音频会作用于所有窗口。
- 首尾帧和参考图的提示词扩写都不再把请求时长截在 60 秒，长片段也能得到完整时长的提示词；DWD 和二采版本不支持窗口化，界面和 Host 都会拒绝。
- 统一不支持自定义长视频分窗的提示文案，明确指出 DWD / 二采模型版本不支持。

#### 显存 / GPU 滑杆浮层

- 引擎卡顶部保留紧凑的显存 / GPU 输入框，位置不展开；聚焦输入框时才在页面上层弹出滑杆浮层，不改变页面布局；拖动时实时回填输入框。
- 显存按 GB 输入（范围 1–本机显存），「自动」按钮放在滑杆浮层里；GPU 范围 10–100%。手动修改的值只有点确定或回车才提交；其他方式关闭浮层（点击外部、焦点离开）都视为取消，输入框恢复为原来的值。无效值标红且不保存。
- 显存和 GPU 输入框略微加宽，`15.5` 这类带小数点的数值也能完整显示。

## v1.6.0 — 2026-12-24

### English

#### Feature labels renamed

- Renamed the **Person swap** and **Scene change** features to **Person replacement** and **Scene replacement** across the panel, help text, model-download lists, package metadata, and documentation.
- New default job prefixes are `person-replacement-` / `scene-replacement-` (Chinese: `人物替换-` / `场景替换-`). Existing `person-swap-`, `scene-change-`, `换人-`, and `换场景-` prefixes remain recognized for saved jobs. Internal page IDs (`remake` / `scene`), API routes, and the `skills/person-swap` directory are unchanged.
- Documentation tested versions now reference DSH 0.3.0-rc.5 and Tela 0.5.26.

#### Flexible Person replacement reference images

- Person replacement no longer requires reference images in fixed two-image pairs. Upload 1–4 reference images in any combination; each filled image is an independent `<Picture N>`. Slot labels and help text no longer force "face close-up / three-view" roles or "Reference A/B" groups.
- The AI image prompt harness now maps individual reference pictures to targets. The planning stage assigns each picture a role (face, body, outfit, or general) from its visible content, and `POST /remake/prompt` accepts 1–4 images instead of only 2 or 4.
- Person replacement still supports one or two principal target people and requires an explicit target mapping when multiple principal people are involved.
- The target/reference mapping label now recommends one image for close-ups and two for medium/long shots.

### 中文

#### 功能名称更新

- 将「换人」「换场景」功能统一改名为「人物替换」「场景替换」，覆盖面板、帮助文案、模型下载列表、包元数据和文档。
- 新任务的默认文件名前缀为 `person-replacement-` / `scene-replacement-`（中文 `人物替换-` / `场景替换-`）；旧前缀 `person-swap-`、`scene-change-`、`换人-`、`换场景-` 仍被识别。内部页面 ID（`remake` / `scene`）、API 路由和 `skills/person-swap` 目录保持不变。
- 文档测试版本同步为 DSH 0.3.0-rc.5 / Tela 0.5.26。

#### 人物替换参考图不再固定成对

- 人物替换不再要求参考图按固定两张一组上传。可以任意组合放 1–4 张；每张已填图片都是独立的 `<Picture N>`。参考图槽标签和帮助文案不再强制「脸部特写 / 三视图」角色或「参考人物 A/B」分组。
- AI 读图 harness 改为把每张参考图单独映射到目标。规划阶段根据图片内容给每张图标注角色（face、body、outfit 或 general），`POST /remake/prompt` 接受 1–4 张参考图，不再只接受 2 张或 4 张。
- 人物替换仍支持一个或两个主要替换目标；存在多个主要人物时仍需明确写出目标映射。
- 「目标与参考图映射」标签补充建议：近景用一张，中远景用两张。

## v1.5.0 — 2026-12-21

### English

#### AI-planned long videos with per-segment prompt writing

- Long video now defaults to **AI dynamic** mode. A planning stage loads the fixed plan skills under `skills/long-video`, chooses 2–12 clips and each clip's frame count (5–362 frames at 24 fps, `17n+5`; 362 frames ≈ 15.08 s), and returns a validated JSON plan containing characters, setting, lighting, camera, audio, anchors, and each clip's start/beat/end. Validation gets at most one repair.
- Every clip prompt is now written immediately before that clip is generated, using the current plan and the actual start frame: the uploaded first frame for clip 1 in first-frame mode, or the real last frame of the previous clip for later clips. The model records a short start observation and writes the three H3 FL2VA fields. Text-only mode uses no starting image for clip 1. Actual frames take precedence when they differ from planned start states.
- The new `longfilm-harness.js` validates plan and segment output, including H3 field structure, `[Shot 1]` and later `[Shot N] At MM:SS.mmm` timestamps, forbidden `<Picture N>/<Video N>/<Audio N>` tags, and continuity anchors across the H3 fields (visual anchors in the visual field, audible anchors in the sound fields). Each call gets at most one repair. Per-call `maxTokens` budgets are 6000 for both planning and segment writing; the old aggregated single-call limit is gone. Repair after invalid JSON does not echo the malformed output and runs at a lower temperature.
- First-frame mode requires and uses the uploaded first frame for clip 1. The panel keeps the planning button clickable and warns when the frame is missing instead of disabling it or silently downgrading. Text-only mode ignores the uploaded first frame for planning and clip 1. Long-video planning and prompt writing do not check whether the model can read images; failures are reported instead of downgrading.
- The panel shows a read-only AI plan, allows expanding the actual prompts for the run, and displays long-video progress labels in the selected interface language. Manual storyboard mode remains for hand-edited clip workflows; per-clip manual duration inputs are capped at 15 seconds.
- The selected long-video prompt style is applied only while writing segment prompts, not during planning. For that writer context, Markdown sections of the style extra whose headings prescribe output modes/formats or bilingual duplicate delivery (for example Mode A–J) are omitted in memory; the stored style file is unchanged.
- **Breaking:** the legacy single-pass `POST /long-video/prompt` route and the old AI long-text buttons were removed. Use `/long-video/plan` followed by `/long-film/start` with a `dynamic` object. Manual storyboard remains for hand-edited clips.
- Added `test/longfilm-harness.test.mjs` (9 Node tests) and the `npm test` script. Updated Chinese/English user documentation, developer reference documentation, and package metadata.

### 中文

#### AI 规划、逐段写提示词的长视频

- 长视频默认改为「AI 动态」模式。规划阶段加载 `skills/long-video` 的固定规划 skill，决定 2–12 段和每段帧数（24fps、5–362 帧、必须符合 `17n+5`；362 帧约 15.08 秒），输出并校验包含 characters/setting/lighting/camera/audio/anchors 和每段 start/beat/end 的 JSON 计划；校验失败最多修复一次。
- 每段提示词改为在该段生成前才写：使用当前计划和真实起始帧（首帧模式第 1 段使用上传首帧；后续段使用上一段真实末帧）。模型先记录简短起始观察，再写 H3 FL2VA 三段式字段；纯文字模式第 1 段不带起始图。实际画面与计划起始状态冲突时以实际画面为准。
- 新增 `longfilm-harness.js` 校验计划和分段输出，包括 H3 字段结构、`[Shot 1]` 与后续 `[Shot N] At MM:SS.mmm` 时间戳、禁止 `<Picture N>/<Video N>/<Audio N>` 引用标签，以及三个 H3 字段中的计划锚点连续性（视觉锚点写画面字段，声音锚点写声音字段）。每次调用最多修复一次；规划与每段写作的单次 `maxTokens` 都是 6000，旧的聚合单次上限已移除。无效 JSON 的修复不回显坏输出，并降低修复温度。
- 首帧模式要求并让第 1 段使用上传首帧。没有上传首帧时，面板规划按钮仍可点击并提示先上传，不会静默禁用或降级；纯文字模式的规划与第 1 段都忽略上传的首帧。长视频规划和逐段提示词写作不检查模型是否能读图，调用失败时直接报错，不降级为纯文字。
- 面板显示只读 AI 计划，可展开本轮实际提示词；长视频生成阶段和错误提示跟随中英文界面语言。保留「手动分镜」用于手动拆分/编辑；每段手动时长输入上限为 15 秒。
- 所选长视频提示词风格只在逐段写提示词时生效，规划阶段不使用。写入前会把风格 extra 中标题为输出模式/输出格式/双语交付（例如 Mode A–J）的 Markdown 章节从该次上下文剔除；原风格文件不改。
- **破坏性变更：** 旧单次 `POST /long-video/prompt` 路由和旧的 AI 写长文按钮已移除。请使用 `/long-video/plan`，再用带 `dynamic` 对象的 `/long-film/start`。手动分镜仍可用于手动编辑片段。
- 新增 `test/longfilm-harness.test.mjs`（9 个 Node 测试）和 `npm test` 脚本；同步更新中英文用户文档、开发参考文档和包元数据。

## v1.4.0 — 2026-12-20

### English

#### Reliable shared media player

- The shared Tela player now fetches the complete video or audio file into a local Blob before playback and then uses the browser's native `<video controls>` / `<audio controls>`. Seeking no longer depends on whether a streamed file is considered seekable; the v1.3.0 self-drawn timeline is removed. The modal shows loading, media-error, and retry states, and opening another item remounts the player.
- Full-file loading uses temporary memory proportional to file size. Saved clips, temporary results, guide videos, and the video library still share this one player.
- README and player/playback documentation were updated to describe the new loading path.

#### Skill-driven person-replacement prompt harness

- Person replacement now requires each replaced character's reference pair in upload order: a face close-up followed by a three-view. One target uses 2 images; two targets use 4, filled consecutively from slot 1. The Person replacement panel enforces this for both AI image prompt and submission, and `POST /remake/prompt` rejects other reference counts.
- The new **Target and reference mapping** field is authoritative. There is no automatic left/right or upload-order default; AI image prompt stops and asks for an explicit mapping instead of guessing.
- AI image prompt now runs as a bounded harness: a vision preflight identifies the video principal people and validates the mapping, the model loads the fixed base and scenario skills under `skills/person-swap` plus the editable experience field and writes the six MiniMax-H3 section bodies itself, and the harness validates the result and repairs at most once. No tools are exposed to the model.
- The old `targetTraits` fact-extraction and host-rendered prompt path was removed. `POST /remake/prompt` adds `skillNotes`; the generated prompt remains editable. In-panel help and the English/Chinese docs were updated.
- Editable experience is capped at 4000 characters; the UI shows a counter and the server rejects overlong input instead of truncating it silently.
- Running and queued Person replacement jobs now appear in their own section, separate from completed/failed results. Clear draft clears only finished Person replacement results and leaves running/queued jobs alone; the engine cannot interrupt them, and already generated files are not deleted.

### 中文

#### 共用媒体播放器修复

- 共用播放器现在会先把完整视频或音频取回为本地 Blob 再播放，并使用浏览器原生 `<video controls>` / `<audio controls>`；拖动和点击跳转不再依赖流式视频是否被浏览器视为可 seek，v1.3.0 的自绘时间轴已移除。弹窗中加入加载中、媒体错误和重试状态，切换播放项时会重建播放器。
- 完整载入会占用与文件大小成正比的临时内存；已保存成片、临时结果、引导视频和视频库仍共用这一个播放器。
- 同步更新 README 及播放器/播放路径文档。

#### skill 驱动的人物替换提示词 harness

- 人物替换现在要求每个被替换角色按上传顺序放一组参考图：脸部特写在前、三视图在后。一个目标用 2 张，两个目标用 4 张，且从第 1 槽起连续填。人物替换面板在 AI 读图和提交时都检查；`POST /remake/prompt` 会拒绝其他参考图数量。
- 新增的「目标与参考图映射」字段是唯一替换依据。不按左/右或上传顺序自动默认；对应关系不明确时，AI 读图会停下并要求写清，不会猜。
- AI 读图改为有边界的 harness：先用视觉模型做场景规划并校验映射，再加载 `skills/person-swap` 的固定基础 / 场景 skill 和可编辑补充经验，由模型自己写官方 MiniMax-H3 六段式正文，harness 校验后最多自动修复一次。模型不使用工具。
- 移除了旧的 `targetTraits` 抽取与 Host 拼提示词链路。`POST /remake/prompt` 新增 `skillNotes`；生成结果仍可在提示词框编辑。面板帮助和中英文文档同步更新。
- 可编辑经验限制为 4000 字；界面显示字数，服务端会拒绝超长输入，不再静默截断。
- 人物替换页现在把正在执行或排队的任务与已完成/已失败的生成结果分开展示。清空草稿只清空已完成/已失败的人物替换结果，正在执行或排队的任务保留；引擎不支持中断渲染，已经生成的文件也不会被删除。

## v1.3.1 — 2026-12-19

### English

#### Reliable installer downloads

- Installer downloads now prefer the `gh-proxy.com` / `ghproxy.net` mirrors when the GitHub API supplies a SHA-256 digest, falling back to GitHub. Tela is downloaded in 24 parallel chunks, stalled chunks are killed and retried automatically, and a verified cached archive is reused.
- Cancelling the one-click install now aborts the active download promptly, including the automatic ffmpeg step after tela is extracted.
- Updated README and installation/reference docs for the new download and cancellation behavior.

### 中文

#### 安装器下载更可靠

- 当 GitHub API 提供 SHA-256 摘要时，安装器优先走 `gh-proxy.com` / `ghproxy.net` 镜像，再回退到 GitHub；tela 安装包按 24 段并行下载，卡住的分块会自动终止并重试，校验通过的缓存安装包会复用。
- 取消一键安装现在会快速中止当前下载，包括 tela 解压完成后自动安装 ffmpeg 的阶段。
- README 和安装/参考文档同步更新了下载和取消说明。

## v1.3.0 — 2026-12-19

### English

#### Video prompt language

- All video-mode AI prompt expansion, long-video script drafting, and Person replacement's AI image prompt now write English prose. Only content that belongs in the video in its native language—narration/voice-over, dialogue, lyrics, signage, and on-screen text—is kept in its original language and wording. Custom prompt styles can no longer change the prose language; Format prompt also preserves those native-language elements.

#### Upscale documentation

- Corrected README, installation tables, and in-panel help that still said only RelayVSR was supported; the Upscale feature supports both RelayVSR and SeedVR2.

#### Person replacement AI image prompt

- The Person replacement **AI image prompt** now also extracts the original target person's visible appearance and writes it into the prompt. The generated `retention_analysis` explicitly removes the original target and places `<Subject 1>` in that position, while `detailed_description` describes the target video and states that the original person's face, hair, clothing, and body never appear. Retention labels now use the official `(appears in [Shot 1])` form. This follows Viggle Remake's guidance that `retention_analysis` is obeyed literally and that prompts should describe the target video.

#### Video playback

- Fixed video seeking in the DSH panel by replacing the native control bar with a self-drawn timeline on the shared video player. The player now supports play/pause, click-and-drag seeking, elapsed/total time, mute, and fullscreen, and keeps using the range-capable `/clip` endpoint.

### 中文

#### 视频提示词语言

- 所有视频模式的 AI 扩写、长视频脚本和人物替换「AI 读图生成」正文固定为英文；旁白/画外音、对白、歌词、招牌和画面文字等需要在视频中用原生语言呈现的内容保留原文。自定义提示词风格不能再改变正文语言；「规范提示词」同样保留这些原生语言内容。

#### 超分说明

- 修正 README、安装说明和面板帮助中“仅接入 RelayVSR”的过时说明；超分功能同时支持 RelayVSR 和 SeedVR2。

#### 人物替换 AI 读图提示词

- 人物替换「AI 读图生成」现在会额外提取原目标人物的可见外观，并写进生成的提示词；`retention_analysis` 明确写原目标被移除、由 `<Subject 1>` 占据该位置，`detailed_description` 改为描述目标视频，并声明原人物的脸、头发、服装和身体不再出现。保留段标签同步为官方 `(appears in [Shot 1])` 形式。这遵循 Viggle Remake 的说明：`retention_analysis` 会按字面执行，提示词应按目标视频来描述。

#### 视频播放

- 修复 DSH 面板里的视频拖动问题：共用播放器关闭原生 control bar，改为自绘时间轴；支持播放/暂停、点击或拖动进度、当前时间/总时长、静音和全屏，并继续通过支持 Range 的 `/clip` 播放。

## v1.2.0 — 2026-12-18

### English

#### Person-replacement prompt generation

- **AI prompts in the official six-section format:** the Person replacement page's **AI image prompt** action now uses the current vision-capable DSH chat model to read the reference images and guide-video frames, and writes an editable official MiniMax-H3 prompt with `subject_definitions`, `summary`, `retention_analysis`, `detailed_description`, `overall_soundscape`, and `non_diegetic_music`. Write the target instruction in the prompt box first; the generated text replaces the box content. The prompt content follows the UI language (Chinese or English).
- **Preserve other people:** every other clearly visible person in the guide frames is extracted as a separate `<Subject N>` entry and marked `fully_preserved` in `retention_analysis`; the replaced target is `<Subject 1>`. The guide-video duration is passed through for the `[Shot 1]` time window. A vision-capable DSH chat model is required.
- **Template buttons removed:** the standalone **Natural language template** and **Six-part template** buttons were removed from the Person replacement page. Manual prompt editing remains available, while the AI read-image action is now the only built-in prompt generator.
- **Documentation and API:** added `POST /remake/prompt` to the documented panel API and updated the Chinese and English detail docs, agent reference, package metadata, and in-panel help for the new flow.

#### Upscale

- **Newest-first task list:** upscale tasks are now sorted by creation time in descending order, matching the other completed task lists. Running, queued, completed, failed, and recovered tasks share this ordering.

#### Packaging

- **Storefront icon:** finalized the 512-pixel reduced-depth "T" icon used for the plugin listing.

### 中文

#### 人物替换提示词生成

- **AI 读图生成官方六段式：** 人物替换页的「AI 读图生成」现在使用当前 DSH 读图模型读取参考图和引导视频抽帧，生成可编辑的官方 MiniMax-H3 六段式提示词（`subject_definitions`、`summary`、`retention_analysis`、`detailed_description`、`overall_soundscape`、`non_diegetic_music`）。需要先在提示词框写目标说明；生成结果会替换提示词框内容，提示词语言跟随界面语言（中文或英文）。
- **保留其他人物：** 引导帧中其他清晰可见人物会提取为单独的 `<Subject N>`，并在 `retention_analysis` 中标记为 `fully_preserved`；被替换目标是 `<Subject 1>`。引导视频时长会填入 `[Shot 1]` 的时间范围。需要支持读图的 DSH 对话模型。
- **移除模板按钮：** 人物替换页移除了「自然语言模板」和「六段式模板」两个手动按钮；仍可手写提示词，AI 读图生成成为内置的提示词生成入口。
- **文档与 API：** 面板 API 文档新增 `POST /remake/prompt`；中英文详细文档、AGENT 参考、包元数据和面板帮助都更新了这套流程。

#### 超分

- **任务列表倒序：** 超分任务按创建时间倒序显示，新的在上，与其他已完成任务一致；运行中、排队中、完成、失败和恢复的任务都使用同一顺序。

#### 打包

- **商店图标：** 最终确定插件列表使用的 512px 浅深度 T 图标。

## v1.1.0 — 2026-12-18

### English

#### Model configuration and discovery

- **Tela download fallback:** when the official archive download fails, the installer tries the `gh-proxy.com` / `ghproxy.net` mirrors and verifies the archive against the SHA-256 digest from the GitHub API before extraction.
- **Model-folder scanning is back:** the model-config page scans the Tela model folder and an optional ComfyUI `models` folder, with candidate dropdowns and a rescan button. Candidates are suggestions only and are never selected or saved automatically.
- **Fresh installs start clean:** new configurations no longer pre-create empty placeholder model versions.
- **Separate image model pages:** **文生图** (`image`) and **图生图** (`imgedit`) have independent version lists, active versions, and LoRAs. The old combined image configuration migrates automatically once: the existing version remains **文生图**, while **图生图** receives a copy of the base files, parameters, and the old video VAE selection (if any); LoRAs are not copied, and no copy button is added. **文生图** no longer exposes a video VAE field.
- **DSH image tools:** both image pages must now validate before the local image switch can register `tela_generate_image` and `tela_edit_image`; the switch rechecks after edits to either page, and error details identify the relevant page. Image-to-image now passes the selected video VAE to Tela.
- **Tela version tested:** the documented tested version is now 0.5.24.

#### Audio and Tela compatibility

- **First/last-frame audio defaults:** removed the redundant **自动（生成音频）** choice. First/last-frame shots expose only **生成音频 / 无音频**, defaulting to generated audio; old drafts using `auto` migrate to the explicit value.
- **Long video audio:** long-video shots also use **生成音频 / 无音频** with generated audio as the default, and saved drafts with unexpected values fall back to it. Reference-image jobs keep **自动（按素材）** (which preserves a single guide video's audio when available); person-replacement and scene-replacement jobs keep the guide video's original audio.
- **Tela `/v1/videos` multipart compatibility:** all plugin video jobs (first/last frame, reference, long video, person replacement, scene replacement) now send the audio mode through Tela's `options` field instead of the multipart `audio` field. Tela 0.5.22+ treats `audio` / `audios` form fields as media references, which caused `local file paths are not allowed over HTTP for 'audio'`.
- **Explicit video VAE decoder:** video engine launch now passes `--video-vae-decode` with the same configured video VAE and picks int8 / int4 / fp16 decode precision from the file name. This avoids Tela falling back to a bare filename in its own model root and fixes nested ComfyUI model folders.

#### English UI and documentation

- **Complete English panel localization:** added the missing English translations for 986 static panel and Host messages, including older model-configuration, overlay-mask, prompt-style, and help-dialog copy, plus common labels; intentional markers such as `片段1：` remain.
- **English documentation and screenshots:** added `docs/en/INSTALL.md`, `docs/en/MODELS.md`, `docs/en/DETAIL.md`, and `docs/en/AGENT.md`; linked both documentation languages from the README; refreshed the README screenshots for the current UI, including model configuration and text-to-image.

### 中文

#### 模型配置与发现

- **Tela 下载回退：** 官方安装包下载失败时会尝试 `gh-proxy.com` / `ghproxy.net` 镜像，并在解压前用 GitHub API 返回的 SHA-256 摘要校验文件。
- **恢复模型目录扫描：** 模型配置页可扫描 Tela 模型目录和可选的 ComfyUI `models` 目录，提供候选下拉和「重新扫描」；扫描结果只作为候选，不会自动选中或保存。
- **全新安装不再预建空版本：** 新配置不再生成占位的空模型版本。
- **文生图 / 图生图拆分：** `image`（文生图）和 `imgedit`（图生图）使用独立的版本列表、当前版本和 LoRA。旧合并图片配置首次加载时自动一次性拆分：原版本保留给文生图，图生图得到基础文件、参数和旧版本已选的视频 VAE（如有）副本；LoRA 不复制，也不提供复制按钮；文生图页不再有视频 VAE 字段。
- **DSH 生图工具：** 顶部「DSH 本地生图 / 改图能力」开关现在要求文生图和图生图两个页面的当前版本都通过配置检查，才能注册 `tela_generate_image` 和 `tela_edit_image`；任一页面修改后会重新检查，错误会指出对应的页面。图生图现在会把已选视频 VAE 传给 Tela。
- **测试版本：** 文档中的测试版本更新为 Tela 0.5.24。

#### 音频与 Tela 兼容

- **首尾帧音频默认值：** 去掉多余的「自动（生成音频）」选项；首尾帧只保留「生成音频 / 无音频」，默认生成音频；旧草稿中的 `auto` 会迁移为显式值。
- **长视频音频：** 长视频同样使用「生成音频 / 无音频」并默认生成音频，旧草稿中的非法值会回退到生成音频。参考图保留「自动（按素材）」（只有一个带原声的参考视频且没有额外音频时沿用原声）；人物替换 / 场景替换固定沿用引导视频原声。
- **Tela `/v1/videos` multipart 兼容：** 首尾帧、参考图、长视频、人物替换、场景替换等所有插件视频任务改为通过 Tela 的 `options` 字段传音频模式，不再发送 multipart `audio` 字段。Tela 0.5.22 起会把 `audio` / `audios` 表单字段当作媒体参考，导致 `local file paths are not allowed over HTTP for 'audio'`。
- **显式视频 VAE 解码器：** 视频引擎启动时会把已配置的视频 VAE 同时传给 `--video-vae` 和 `--video-vae-decode`，并按文件名选择 int8 / int4 / fp16 解码精度；避免 Tela 回退到它自己模型根目录下的平铺文件名，支持 ComfyUI 嵌套目录。

#### 英文界面与文档

- **补全英文界面：** 补齐 986 条此前缺少的英文界面和 Host 文案翻译，包括旧的模型配置、遮罩编辑、提示词风格和帮助弹窗，以及常用标签；`片段1：` 等有意使用的格式标记保留。
- **英文文档与截图：** 新增 `docs/en/INSTALL.md`、`docs/en/MODELS.md`、`docs/en/DETAIL.md` 和 `docs/en/AGENT.md` 四份英文文档；README 同时链接中英文文档；更新 README 截图以匹配当前界面，并加入模型配置页和文生图页截图。

## v1.0.1 — 2026-12-18

### English

- **npm distribution:** published the plugin on npm as `dsh-tela`; install with `dsh plugin add dsh-tela`.
- **Complete release notes:** added this changelog, filled in the full cumulative v1.0.0 change list in the README and GitHub Release notes, and refreshed the install links for v1.0.1.
- **Package maintenance:** included this changelog in the published package. Runtime code is unchanged from v1.0.0.

### 中文

- **npm 发布：** 插件以 `dsh-tela` 发布到 npm，可直接用 `dsh plugin add dsh-tela` 安装。
- **完整更新说明：** 新增本变更记录，在 README 和 GitHub Release 中补齐 v1.0.0 以来的累计改动，并更新 v1.0.1 安装链接。
- **包维护：** 发布包包含本文件；运行时代码与 v1.0.0 相同。

## v1.0.0 — 2026-12-18

### English

#### Model configuration and migration

- Per-function model versions: each version stores explicit absolute paths for its checkpoint, text encoder, video/audio/image VAEs, optional DWD adapter, LoRAs and sampling parameters.
- New three-level **function → model version → files and parameters** dialog, with file-role checks, save validation, draft saving, version switching beside the active tab, and automatic engine switching before the next job.
- Old presets migrate into per-function versions with `tela-workbench.v1-backup-*.json` backups. Migrated versions must be confirmed before they can start the engine.

#### Still images (MiniMax-H3-Image)

- Text-to-image, image-to-image and canvas redraw with Ref2VA; results are saved to the new image library.
- Image prompt template library, per-mode prompt settings, a fixed-base prompt, seed/aspect-ratio/count controls, and a redraw mask editor.
- Optional local DSH image generation and image editing tools.

#### Reference media and prompt labels

- Reference slots accept images and videos; the extra-audio area is folded by default and can be added explicitly.
- Audio modes: auto, keep the reference video's original audio, generate audio, or no audio. Reference-video original sound and extra audio are shown with distinct, clear numbering.
- `规范提示词` turns colloquial references into canonical `<Picture N>` / `<Video N>` / `<Audio N>` labels; AI prompt expansion receives the same media-label manifest.

#### Prompt styles

- Per-function prompt styles with a manager to create, copy, edit and delete styles; selectable beside AI expand.
- The standard H3 style follows the official h3-prompt-writing requirements, with fixed H3 structure, labels and original-language rules. Custom styles can add requirements, including language and shot preferences; format normalization does not apply a style.

#### Video workflows

- Viggle reference image slots share drag/drop, paste, upload, replace, zoom and clear interactions with the first/last-frame page; task rows are shared too.
- Person replacement supports natural-language and six-section prompts, and reference images without pinned frames. Scene replacement explains when target frames should be pinned to source frames.
- Existing first/last-frame, reference, long-video, Viggle Remake and RelayVSR workflows remain available.

#### Model downloads and documentation

- New `docs/MODELS.md` and the in-panel **模型下载 / Model downloads** page: 29 model files grouped by component and feature, with separate domestic (`hf-mirror.com`) and international (Hugging Face) links in tables.
- Tela compatibility warning: ordinary ComfyUI / Comfy-Org NVFP4 H3-Image main weights are not Tela-compatible. Use Tela-supported Comfy-Org H3-Image INT8 `convrot`, Sfumato INT4/W4A8, or Sfumato NVFP4 (Blackwell only).
- Covers H3-Image, FL2VA, Ref2VA, Viggle Remake, RelayVSR, text encoders, VAEs, LoRA and DWD adapters, with a note that models can also be downloaded from ModelScope.
- README, INSTALL, DETAIL and AGENT documentation updated; package descriptions and English/Chinese metadata refreshed.
- UI consistency: unified button and disabled states, reorganized prompt toolbars, clearer module labels and help content.

### 中文

#### 模型配置与迁移

- 每个功能可保存多个**模型版本**：每个版本明确记录主模型、文本编码器、视频/音频/图片 VAE、可选 DWD 适配器、LoRA 和采样参数的绝对路径。
- 新的三级配置窗口：**功能 → 模型版本 → 文件与参数**，带文件角色校验、保存检查、草稿保存、页签旁的版本切换，以及任务前自动切换引擎。
- 旧预设会迁移为按功能的模型版本，并备份为 `tela-workbench.v1-backup-*.json`；迁移版本需要确认后才能启动引擎。

#### 静态图像（MiniMax-H3-Image）

- 新增文生图、参考图改图和底图重绘（Ref2VA）；结果保存到图片库。
- 图片提示词模板库、按模式的提示词设置、固定底稿、种子/比例/张数设置、重绘遮罩编辑器。
- 可选的 DSH 本地生图和改图工具。

#### 参考素材与提示词标签

- 参考图槽支持图片和视频；额外音频区默认收起，需要时再点「添加额外音频」。
- 音频模式：自动 / 沿用参考视频原声 / 生成 / 无音频。参考视频自带的声音和额外音频分别显示，并明确编号。
- 「规范提示词」把口语化引用改成规范的 `<Picture N>` / `<Video N>` / `<Audio N>` 标签；AI 扩写使用同一份素材标签清单。

#### 提示词风格

- 按功能的提示词风格：可以新建、复制、编辑和删除；从 AI 扩写旁的提示词风格按钮选择。
- 标准 H3 风格遵循官方 h3-prompt-writing；H3 字段、结构和原文保留规则固定。自定义风格可以追加要求，包括正文语言和镜头偏好；「规范提示词」不套用风格。

#### 视频功能

- 人物替换/场景替换的参考图槽与首尾帧共用拖动、粘贴、上传、更换、放大和清除操作；任务结果也使用同一套任务行。
- 人物替换支持自然语言和六段式提示词，参考图可以不钉帧；场景替换会说明何时应把目标帧钉到来源帧。
- 首尾帧、参考图、长视频、人物替换/场景替换和 RelayVSR 超分等原有流程继续可用。

#### 模型下载和文档

- 新增 `docs/MODELS.md` 和面板里的「模型下载」页：按组件和功能分区，用表格列出 29 个模型文件的国内（hf-mirror.com 镜像）和国外（Hugging Face）直链。
- 明确生图兼容性：普通 ComfyUI / Comfy-Org NVFP4 H3-Image 主模型不能用于 Tela；请用 Tela 支持的 Comfy-Org H3-Image INT8 `convrot`、Sfumato INT4/W4A8，或 Sfumato NVFP4（仅 Blackwell）。
- 覆盖 H3-Image、FL2VA、Ref2VA、Viggle Remake、RelayVSR、文本编码器、VAE、LoRA 和 DWD 适配器，并提示也可以去魔搭自行下载。
- 更新 README、INSTALL、DETAIL、AGENT 文档，以及包描述和中英文元数据。
- 界面细节：统一按钮和禁用状态，重新整理提示词工具栏，模块名称和说明文案更清楚。

## v0.1.0 — 2026-12-15

Initial public release. See the [v0.1.0 release notes](https://github.com/gjunyoung/dsh-tela/releases/tag/v0.1.0).
