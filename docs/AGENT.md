# 给 AI 的配置与排错手册（Tela 工作台）

读者是**代替用户操作的智能体**。这里只写可验证的事实、命令和判定标准。
面向人的步骤见 `INSTALL.md`；模型下载地址见 `MODELS.md`；面板接口与实现见 `DETAIL.md`。

界面显示名是 **Tela 工作台**；npm 包名和客户端模块 ID 为 `dsh-tela`。面板 ID、右侧页签 ID、API 路由、profile 配置文件名和草稿 localStorage key 仍沿用 `dsh-tela-workbench`；这些内部标识不要改，否则会丢 profile 配置或草稿数据。

界面里把模型配置页统一称为「功能」；内部代码、配置字段和 API 参数仍沿用 `page` / `pageId`。

---

## 1. 这个插件做什么

把本地 `tela`（MiniMax-H3 / H3-Image / Ideogram 4.6 的 C++/CUDA 推理引擎）接进 DSH：
安装/探测引擎、按功能管理模型版本（显式绝对路径 + LoRA + 参数）、启动引擎、提交首尾帧 / 参考图 / EverWorld-Omni / Tela 分镜剧本 / 文生图 / 图生图（H3-Image 或 Ideogram 4.6）/ 重绘 / 人物替换 / 场景替换 / 超分（含 TaoMate-RefVSR 2K）和草稿-视频模式任务、保存成片和图片、管理视频库和图片库。

界面入口：左侧边栏「Tela」图标打开主面板；对话顶部「Tela 工作台」按钮通过 `sidebarRight.openTab('tela-workbench')` 在右侧边栏打开同一个工作台。右侧页签类型注册依赖客户端插件注入 `sidebarRightTabs` 与 `sidebarRight`（详见 `DETAIL.md` 的「界面入口与右侧边栏」）。

界面支持中英文切换：面板顶部右侧的语言按钮在 `English` / `中文` 间切换，只影响插件面板，不修改 DSH 的语言设置（不要调用 `locale.setLocale`）；左侧边栏名称固定为 `Tela`。语言选择存 `localStorage['tela-workbench.lang.v1']`，英文文案字典内嵌在 `client.js` 的 `EN_DICT`；宿主返回的中文错误/状态也会经过同一套翻译（精确匹配 + 动态规则 + 片段回退），文件名和路径受保护不改写。

英文界面下新建任务的默认文件名用英文前缀（`first-last-frame-`、`reference-`、`everworld-omni-`、`storyboard-`、`person-replacement-`、`scene-replacement-`、`long-video-`、`last-frame-`），中文界面使用 `首尾帧-` / `参考图-` / `EverWorld-Omni-` / `分镜-` / `人物替换-` / `场景替换-` / `长视频-` / `尾帧-`；按名称分组/识别任务时还兼容旧前缀 `person-swap-` / `scene-change-` / `换人-` / `换场景-`。相关请求会把当前 `lang` 或默认 `name` 传给宿主，宿主生成中间帧/合并文件时也按该语言命名。

**已经可以自动完成**：下载安装 tela（镜像优先、分块卡住自动重试、已验证缓存复用）、自动安装 ffmpeg/ffprobe、下载缓存目录、抽尾帧、合并视频。
**仍需用户手动**：下载模型权重（「更多」→「模型下载」和 `MODELS.md` 提供国内/国外链接）、在功能的「模型配置」里为新版本选择模型文件。

对用户的副作用（必须先征得同意）：
- 启动引擎会占用显存与 10–20 GB 内存，并使 GPU 满载数分钟；EverWorld-Omni 引擎启动后还会额外提交一个 5 帧纯文本预热任务（256×256、`audio=none`），等它完成后才进入就绪
- 一键安装会下载并写入所选安装目录（约 500 MB 压缩包，解压后约 1.5 GB；ffmpeg 约 35 MB 压缩包）；下载 tela 或自动安装 ffmpeg 的阶段都可以取消
- 写 profile 配置 `%DSH_PROFILE_DIR%\tela-workbench.json`
- 删除成片会真的删磁盘文件
- 分镜剧本会在同一个引擎上按顺序渲染 1–64 个镜头，可能运行很久
- 草稿-视频模式和超分（含 TaoMate-RefVSR 2K）会启动独立的 `tela render` 子进程，需要独占显卡；草稿-视频模式在没有活动任务时提交会自动停止 serve 引擎，有活动任务时拒绝；早停接力会写临时 latent（结束后删除）和第 1 段预览缓存（任务记录存在期间可查看），插件启动时清理超过 24 小时的旧预览

---

## 2. 环境事实

以用户选的 **`<tela 安装目录>`** 为基准（默认示例 `D:\Tela`）：

| 项 | 值 |
|---|---|
| 插件配置 | `%DSH_PROFILE_DIR%\tela-workbench.json` |
| 引擎二进制 | `<安装目录>\bin\tela.exe`（`TELA_WORKBENCH_EXE` 覆盖） |
| 模型目录 | `<安装目录>\model`（未检测到 tela 时显示「未设置」，不自动建 C 盘目录） |
| 输出 / 输入 | `<安装目录>\output` / `<安装目录>\input` |
| 缓存 | `<安装目录>\cache`；spill 为 `<安装目录>\cache\spill` |
| 日志 / 索引 | `<安装目录>\tela-workbench.log` / `library.json` |
| 模型版本配置 | `%DSH_PROFILE_DIR%\tela-workbench.json` → `schemaVersion: 2`、`pageConfigs` |
| 扩写 Skill | `%DSH_PROFILE_DIR%\tela-prompt-profiles.json`（保存后的完整 Skill 数组） |
| 旧固定预设 | `<安装目录>\presets\dsh-{fl2va,ref2va,viggle-swap,viggle-edit}.txt`（只作为迁移来源） |
| ffmpeg / ffprobe | `<安装目录>\bin\ffmpeg.exe` / `ffprobe.exe` |
| 服务端口 | `127.0.0.1:8765`（`TELA_WORKBENCH_PORT` 覆盖） |
| 面板 API 前缀 | `/api/tela-workbench` |

子进程环境由插件注入：`TELA_MODELS=<模型目录>`、有 ComfyUI 目录时 `COMFYUI_MODELS=<comfyDir>`、`TELA_CACHE=<缓存目录>`、`TELA_SPILL_DIR=<spill 目录>`，并把 `<安装目录>\bin` 放到 `PATH` 前面（Windows 上的 tela 通过 PATH 找 ffmpeg/ffprobe；当前适配 0.6.2，分镜需要 0.6.0+，EverWorld-Omni 需要 0.6.2+）。

没有 tela 时工作目录回退到 profile 下的 `tela-workbench`；检测到 tela 后自动切到安装目录。

---

## 3. 检测流程

### 3.1 找 tela

顺序：profile 配置里的 `exe` → 环境变量 `TELA_WORKBENCH_EXE` → `where tela`（PATH） → 常见目录（`<安装目录>\bin`、`D:\tela\bin`、`%LOCALAPPDATA%\tela\bin`、`~\tela\bin` 等）。
对候选跑 `tela --version`，第一个成功的选中并写回配置；`POST /scan` 可手动触发。

### 3.2 模型版本检查（替代旧 doctor 模型判定）

环境检测只负责找到 tela / ffmpeg 并读取版本。模型是否可用由每个功能版本的显式文件校验决定（`GET /model-config?page=<id>` 或 `/state` 的 `modelPages`）：

- 每个版本必须有所需角色（checkpoint、text encoder、video VAE、audio VAE；DWD 版本用 DWD Adapter 替代 video VAE；RelayVSR / SeedVR2 超分用 upscaler + upscalerVae；TaoMate-RefVSR 2K 超分用 checkpoint（Ref2VA）、text encoder、video VAE、audio VAE、latentUpscaler，并且至少一个 LoRA；EverWorld-Omni 用 Omni Turbo checkpoint、text encoder、video VAE、audio VAE，不需要也不能有 LoRA）
- 文件必须是绝对路径、存在且可读取 safetensors 头
- 角色明显错误不能通过确认；无法识别角色的文件可勾选确认
- TaoMate-RefVSR 2K 的潜空间放大器按 safetensors 头的 `spatial_residual.*` 张量键校验；不要求放在 `latent_upscale_models`，也不按文件名判断。LoRA 应为 TaoMate adapter（`adapter.safetensors`，建议强度 1.0）；至少需要一个 LoRA，已有 LoRA 但文件名都不含 `adapter` / `TaoMate` / `RefVSR` 时只产生警告、仍可保存（请确认没有误用其它 LoRA）；INT4 / NVFP4 主模型上的 LoRA 必须用 `branch`，INT8 可用 `fold`
- 迁移出来的版本还带 `migrationPending`，需要用户勾选确认
- EverWorld-Omni 的主模型文件名必须同时包含 `everworld` 和 `omni`；`kind=omni` 版本的 LoRA 会在规范化时清空；`/engine/start` 或 `/engine/ensure` 目标为 `omni` 且 Tela 低于 0.6.2 时返回 400
- 当前适配 tela 0.6.2；分镜需要 0.6.0+；EverWorld-Omni 需要 0.6.2+；低于 0.5.20 → 参数可能对不上，先升级

### 3.3 验证服务

- `GET /api/tela-workbench/model-config?page=fl` 看当前版本、默认参数和逐版本校验
- `GET /api/tela-workbench/state` 看 `engine.status`、`engine.session`、`modelPages`、`jobs`（分镜任务带 `kind: 'storyboard'`、`shotsCount`、`storyboardPipeline`）
- `POST /api/tela-workbench/engine/ensure { page: "fl" }` 后等 `engine.status === "ready"`；配置未通过会返回 `code: "MODEL_CONFIG_INVALID"`

---

## 4. 模型清单（精确文件名）

模型可以留在原有目录（包括 ComfyUI 的嵌套目录），但必须在功能的版本配置里明确选择绝对路径。文件名会影响角色识别，不建议随意改名；无法识别的文件可以让用户确认。

完整的国内（`hf-mirror.com`）/ 国外（`huggingface.co`）文件直链见 `docs/MODELS.md`。

### 主模型

| 用途 | 文件 | 大小 | 来源 |
|---|---|---|---|
| 首尾帧 INT8 | `minimax_h3_fl2va_pruned_int8_convrot.safetensors` | 21 GB | `Comfy-Org/MiniMax-H3` → `diffusion_models/` |
| 参考图 INT8（官方基础版） | `minimax_h3_ref2va_pruned_int8_convrot.safetensors` | 21 GB | `Comfy-Org/MiniMax-H3` → `diffusion_models/` |
| 参考图 INT8（Singularity 社区版，二选一） | `Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors` | 21 GB | `WarmBloodAban/Minimax-h3_Singularity` |
| 首尾帧 INT4 | `minimax-h3-fl2va-int4.safetensors` | 11.78 GB | `sfumato-ai/MiniMax-H3-INT4` → `dit/` |
| 参考图 INT4 | `minimax-h3-ref2va-int4.safetensors` | 11.77 GB | `sfumato-ai/MiniMax-H3-INT4` → `dit/` |
| 首尾帧 NVFP4（仅 Blackwell） | `minimax-h3-fl2va-nvfp4.safetensors` | 12.83 GB | `sfumato-ai/MiniMax-H3-NVFP4` → `dit/` |
| 参考图 NVFP4（仅 Blackwell） | `minimax-h3-ref2va-nvfp4.safetensors` | 12.83 GB | `sfumato-ai/MiniMax-H3-NVFP4` → `dit/` |
| 文生图/图生图 INT8（H3-Image） | `minimax_h3_image_pruned_int8_convrot.safetensors` | 21 GB | `Comfy-Org/MiniMax-H3-Image` → `diffusion_models/` |
| 文生图/图生图 INT4（H3-Image） | `minimax-h3-image-int4.safetensors` | 11.78 GB | `sfumato-ai/MiniMax-H3-INT4` → `dit/` |
| 文生图/图生图 NVFP4（H3-Image，仅 Blackwell） | `minimax-h3-image-nvfp4.safetensors` | 12.83 GB | `sfumato-ai/MiniMax-H3-NVFP4` → `dit/` |
| 文生图/图生图 INT8 ConvRot（Ideogram 4.6） | `ideogram_4.6_int8_convrot.safetensors` | 9.0 GB | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `diffusion_models/` |
| 文生图/图生图 BF16（Ideogram 4.6，80GB 显存） | `ideogram_4.6_bf16.safetensors` | 18 GB | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `diffusion_models/` |
| EverWorld-Omni Turbo 6 步 INT8 ConvRot | `everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors` | 19.68 GiB | `EverWorld/EverWorld-Omni-1.0-ComfyUI` → `diffusion_models/` |

#### EverWorld-Omni（T2VA / I2VA / FL2VA / Ref2VA / Compose2VA）

- 主模型必须是 `EverWorld/EverWorld-Omni-1.0-ComfyUI` 的 Turbo INT8 ConvRot 剪枝文件（上面的精确文件名）；它不是 FL2VA / Ref2VA 主模型。
- 文本编码器、视频 VAE、音频 VAE 复用 H3 的 Qwen3-VL 32B 编码器、`minimax_h3_video_vae_int8_convrot.safetensors` 和 `minimax_h3_audio_vae_fp32.safetensors`；不使用 LoRA。
- 不要把外部 LightX2V / PDD Turbo LoRA 叠加到 Omni Turbo 上；Turbo 权重已按 6 步 `lcm`、CFG 1.0、手动 Sigma 蒸馏。版本默认参数是 `sampler=lcm`、`cfg=1.0`、`knots=1.0,0.972972973,0.923076923,0.8,0.571428571,0.333333333,0.0`、`spark=on`，启动时强制 `--lora none`。
- 需要 Tela 0.6.2 或更高版本。上游仓库另有 Base 50 步和 FP8 scaled 回退版；插件默认并验证的是 6 步 Turbo INT8，其他变体需要自行调整采样参数。
- 上游权重许可排除 EU、UK、韩国和美国；下载前必须让用户阅读并接受[权重许可](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI/blob/main/LICENSE)。工作流 JSON 和代码为 Apache-2.0。

### H3-Image 兼容性

- Tela 支持的 H3-Image 主模型以 `docs/MODELS.md` 和 Tela 官方清单为准：`Comfy-Org/MiniMax-H3-Image` 的 INT8 convrot、`sfumato-ai/MiniMax-H3-INT4` 的 INT4/W4A8、`sfumato-ai/MiniMax-H3-NVFP4` 的 NVFP4（仅 Blackwell）。
- **普通 ComfyUI / Comfy-Org 的 NVFP4 H3-Image 主模型（如 `Comfy-Org/MiniMax-H3-Image` → `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors`，或社区 ComfyUI NVFP4 生图包）不能用于 Tela。**
- 不能只根据文件名的角色检查判断 Tela 量化兼容性：插件可能只确认“主模型”角色，真正的 Tela 加载仍需要匹配的 Tela 权重。
- “重绘”使用 Ref2VA 主模型 + 2D 图片 VAE；“文生图”和“图生图”现在是两个独立的 `image` / `imgedit` 模型配置页，每个版本的主模型类型可选择 **H3-Image** 或 **Ideogram 4.6**，LoRA 分别配置；H3-Image 图生图版本可另外设置视频 VAE 来编码参考图。H3-Image 与 Ideogram 4.6 两套文件不能混用，也不能与重绘混用。
- Ideogram 4.6 使用 `ideogram_4.6_int8_convrot.safetensors`（或 BF16）+ `qwen3vl_8b_int8_convrot.safetensors` + `flux2-vae.safetensors`；不需要视频 VAE，文本编码器是 Qwen3-VL 8B（不是 32B）。

### Viggle Remake 主模型

| 用途 | 文件 | 来源 |
|---|---|---|
| 人物替换 INT8（推荐） | `viggle_remake_swap_pruned_int8_convrot.safetensors` | `Viggle/Viggle-Remake` → `int8/` |
| 场景替换 INT8（推荐） | `viggle_remake_edit_pruned_int8_convrot.safetensors` | `Viggle/Viggle-Remake` → `int8/` |
| 人物替换 / 场景替换 INT4（可选） | `viggle-remake-swap-int4.safetensors` / `viggle-remake-edit-int4.safetensors` | `sfumato-ai/Viggle-Remake-INT4` → `dit/` |
| 人物替换 / 场景替换 NVFP4（可选，仅 Blackwell） | `viggle-remake-swap-nvfp4.safetensors` / `viggle-remake-edit-nvfp4.safetensors` | `sfumato-ai/Viggle-Remake-NVFP4` → `dit/` |

### 文本编码器

| 配套 | 文件 | 大小 | 来源 |
|---|---|---|---|
| INT8 主模型 | `qwen3vl_32b_minimax_h3_int8_convrot.safetensors` | 27.14 GB | `Comfy-Org/MiniMax-H3` → `text_encoders/` |
| INT4 主模型 | `qwen3vl_32b_minimax_h3_int4.safetensors` | 14.73 GB | `sfumato-ai/MiniMax-H3-INT4` → `text_encoders/` |
| NVFP4 主模型（仅 Blackwell） | `qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` | 15.69 GB | `Comfy-Org/MiniMax-H3` → `text_encoders/` |
| Ideogram 4.6（Qwen3-VL 8B） | `qwen3vl_8b_int8_convrot.safetensors` | 8.8 GB | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `text_encoders/` |

每个功能版本单独保存文本编码器路径。H3 视频功能（含 EverWorld-Omni）需要 Qwen3-VL 32B；小型编码器需要 Plato Key，当前插件未支持，应在版本检查中报错。Ideogram 4.6 固定使用 Qwen3-VL 8B，这是其专用编码器，不需要 Plato Key。

### VAE

| 用途 | 文件 | 来源 |
|---|---|---|
| 视频 | `minimax_h3_video_vae_int8_convrot.safetensors` | `Comfy-Org/MiniMax-H3` → `vae/` |
| 音频 | `minimax_h3_audio_vae_fp32.safetensors` | 同上 |
| 图像（静帧才需要，推荐） | `ostris_h3_image_vae_fp16.safetensors` | `ostris/ostris_h3_image_vae` |
| 图像（官方备用，2D） | `minimax_h3_image_vae_fp16.safetensors` | `Comfy-Org/MiniMax-H3-Image` → `vae/` |
| Ideogram 4.6 | `flux2-vae.safetensors` | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `vae/` |

### 超分权重

- 模型权重放任意目录；超分文件可以直接填写路径，或从已扫描出的模型目录候选里选择
- RelayVSR / SeedVR2 版本分别保存 `upscaler` 和 `upscalerVae` 的绝对路径；提交前校验两者倍率一致
- RelayVSR 的倍率写在 checkpoint 里：2x 权重只能配 2x VAE；超分功能可配置 RelayVSR、SeedVR2 或 TaoMate-RefVSR 2K
- TaoMate-RefVSR 2K：`TaoLiveAIGC/TaoMate-RefVSR` → `adapter.safetensors`（约 2.48 GB，放 `model\loras\TaoMate-RefVSR\`，作为必选 LoRA，建议强度 1.0）和 `upsampler.safetensors`（约 1.4 GB，放 `model\latent_upscale_models\TaoMate-RefVSR\`，作为 `latentUpscaler`）；还需要 Ref2VA 主模型、Qwen3-VL 32B 文本编码器、视频 VAE 和音频 VAE。完整链接见 `docs/MODELS.md`。Tela 0.5.24+ 原生支持；本插件面向 Tela 0.6.x，不升级已有的 Tela 0.6.2 安装。INT4 / NVFP4 主模型上的 LoRA 用 `branch`，INT8 可用 `fold`。**上游声明仅供学术研究和演示、禁止商用；使用前请阅读其许可说明。**

### 加速 LoRA（可选）

| 管线 | 文件 | 来源 |
|---|---|---|
| 首尾帧 6 步 | `pika_h3_flex_fl2va_v1_bf16.safetensors` | `Comfy-Org/MiniMax-H3` → `loras/` |
| 参考图 6 步 | `pika_h3_flex_ref2va_v1_bf16.safetensors` | 同上 |
| 首尾帧 comfy 版 | `pika_h3_flex_fl2va_comfy_bf16.safetensors` | `Pika-Labs/Pika-H3-Flex` 的 `comfy/loras/` |
| 参考图 comfy 版 | `pika_h3_flex_ref2va_comfy_bf16.safetensors` | 同上 |

版本里的 LoRA 路径必须是绝对路径。不加 LoRA 是 25 步原版，质量最好但慢 3–4 倍。

Pi-H3 1.5（DWD）还需要 DWD Adapter：`Lakonik/pi-H3` → `pi_h3_1_5_4step_dwd_adapter_int8_convrot.safetensors`（或 2 步版）；只有 `kind=dwd` 版本需要它。

---

## 5. 文件放置与检查规则

- **运行时不再依赖平铺目录**：tela 的扁平 VAE 自动发现限制不影响本插件，因为插件将每个版本选中的 `--video-vae`、`--video-vae-decode`、`--audio-vae`、`--text-encoder` 等作为显式参数传给 `tela serve`（或超分时传给 `tela render`）
- VAE 可以放在 ComfyUI 的任意嵌套目录；用户只需在版本配置里选项中选中对应文件
- 模型配置页顶部可扫描 Tela 模型目录，并可添加 ComfyUI 模型目录后「重新扫描」；每个模型文件都有候选下拉、“路径输入框 + 选择文件”按钮，也支持直接粘贴绝对路径。扫描不排除普通 NVFP4 H3-Image 主模型，生图主模型字段会显示兼容性提醒
- 迁移旧预设时，查找器会递归扫描 tela 与 ComfyUI 模型根，并为各功能选择常见文件；找不到的文件会留在对应版本里并触发错误，等用户修正
- 旧预设文件本身不会被修改；它们是迁移来源，不是运行时配置
- Tela 0.5.22+ 的 `/v1/videos` multipart 会把表单字段 `audio` / `audios` 优先当成音频参考素材。插件的所有视频入口共用 `submitJob`，音频模式通过 `options` 字段发（如 `audio=generate`），音频素材通过 `ref` 上传；不要把音频模式改回 `audio` 字段
- TaoMate-RefVSR 2K 的潜空间放大器可以放在任意文件夹，校验按权重内容；但候选扫描只在 `latent_upscale_models` 下按文件名查找。它的超分提交同样要求 serve 引擎停止。
- EverWorld-Omni 的主模型可以放任意目录；文件名必须同时包含 `everworld` 和 `omni`。它不加载 LoRA；启动 Omni 引擎时插件会传 `--preload-codecs off` 和 `--lora none`，就绪前先提交 5 帧、256×256、`audio=none` 纯文本预热并等待完成（最长 120 秒）。预热只在插件新建引擎进程时执行，接管已有引擎不预热

---

## 6. 模型版本配置（schema 2）

配置在 `%DSH_PROFILE_DIR%\tela-workbench.json`；每个功能都有 `activeVersionId` 和 `versions[]`。版本字段：

```json
{
  "id": "v...",
  "name": "Pika H3",
  "kind": "standard",
  "files": { "checkpoint": "", "textEncoder": "", "videoVae": "", "audioVae": "", "imageVae": "", "dwdAdapter": "", "latentUpscaler": "", "upscaler": "", "upscalerVae": "" },
  "loras": [{ "path": "", "strength": 1, "apply": "fold" }],
  "params": { "sampler": "euler", "steps": "", "cfg": "", "knots": "", "shift": "", "spark": "on" },
  "confirmations": {},
  "migrationPending": false
}
```

相关 API：

- `GET /model-config?page=<fl|ref|omni|image|imgedit|repaint|remake|scene|upscale>`：返回版本、默认参数、每版本校验、扫描候选（`candidates`）与扫描目录（`scanDirs`）
- `GET /model-candidates` / `POST /model-candidates`：返回 / 强制重新扫描模型候选；ComfyUI 模型目录通过 `POST /settings { comfyDir }` 保存
- `POST /model-config/check`：与 save 相同的请求体，只做检查、不写盘；返回 `version.validation`
- `POST /model-config/save`：保存版本；允许存草稿/未通过版本，返回校验。`confirmMigration`、`confirmRoles`、`activate` 为可选控制
- `POST /model-config/active`、`/model-config/delete`、`/model-config/duplicate`：版本管理；有任务运行时 active/delete 返回 409
- `/engine/start` 或 `/engine/ensure`：`{ page, versionId? }`；会使用该功能的激活版本；模型配置错误返回 `MODEL_CONFIG_INVALID` 和结构化详情
- `GET /image-tools` / `POST /image-tools { enabled }`：读取 / 设置 DSH 本地生图与改图开关；开启时会同时检查 `image` 和 `imgedit`

旧 `presets\*.txt` 仍可由旧 `/preset-config` / `/preset-save` 兼容接口读取，但新界面不调用；旧 `textEncoder` 全局字段只用于迁移。当前界面是：工具栏的「模型选择」下拉 + 三级「模型配置」弹窗（功能 → 版本 → 文件/参数），DWD Adapter 在配置里显示并在引擎预检时检查。模型版本名必填且同一功能内不能重复。

版本改名规则：`Pika FL2VA` / `Pika Ref2VA` 自动变为 `Pika H3`，`pi-H3 DWD` 变为 `Pi H3`，用户自定义的版本名保留。

全新安装直接写入空配置（`schemaVersion: 2`，各功能的 `versions` 为空），不预建占位模型版本；只有旧配置才需要迁移。

TaoMate-RefVSR 2K 超分版本的 `kind` 为 `taomate`，`files` 使用 `checkpoint`、`textEncoder`、`videoVae`、`audioVae`、`latentUpscaler`，且 `loras` 至少有一个 TaoMate adapter。

EverWorld-Omni 版本的 `kind` 为 `omni`，`files` 使用 `checkpoint`（EverWorld-Omni 主模型）、`textEncoder`、`videoVae`、`audioVae`，`loras` 为空（规范化时强制清空）；`scheduleMode` 可为 `sigma` 或 `steps`，默认 `sigma` 和上面的 Turbo 配方；需要 Tela 0.6.2+。

### 文生图 / 图生图拆分与本地生图工具

- 旧配置只有一个合并的 `image` 页面；首次加载时自动一次性拆分。原 `image` 页面保留给文生图；`imgedit`（图生图）得到当前版本副本，保留名称和类型，复制 `checkpoint`、`textEncoder`、`imageVae`、旧版本已选的 `videoVae`、参数、`migrationPending` 和对应确认，清空 `loras`，生成新版本 id。标记为顶层 `imageEditSplitDone: true`；`imgedit` 已有版本或旧 image 为空时不复制，但仍写标记。没有「从文生图复制」按钮
- `image`（文生图）不再有 `videoVae` 字段；`imgedit`（图生图）和 `repaint` 的 `videoVae` 仍是编码参考图/底图时的可选字段
- `image` 和 `imgedit` 的版本支持 `kind: 'image'`（H3-Image）和 `kind: 'ideogram'`（Ideogram 4.6）；Ideogram 类型校验其 DiT、Qwen3-VL 8B 和 Flux.2 VAE，图生图不显示/不使用视频 VAE。启动 Tela 时 Ideogram 版本传 `--vae`，H3-Image 仍传 `--image-vae` / `--video-vae`。
- DSH 本地生图 / 改图开关对应顶层配置 `imageToolsEnabled` 和接口 `GET/POST /image-tools`。开启时 `checkImageToolsConfig` 同时检查 `image` 与 `imgedit` 当前版本，两个都通过才注册 `tela_generate_image`（文生图）和 `tela_edit_image`（图生图）；任一页面配置改动后会重新检查，失败时错误里的 `pageId` 指向对应页面

### 扩写 Skill（AI 扩写）

- `promptProfiles` 是功能级“扩写 Skill”，不再叫“预设”。分 `fl` / `ref` / `omni` / `long` 四组；Skill 可由用户新建、修改、复制、删除；保存后在 profile 目录的 `tela-prompt-profiles.json`。文件不存在时提供可编辑的初始 Skill：`fl` / `ref` / `long` 为「标准 H3 提示词扩写」，`omni` 为「EverWorld-Omni Director 提示词扩写」（ID 为 `default-{fl,ref,omni,long}-standard`），首次保存写入。每个分组至少保留一个 Skill。EverWorld-Omni 页不固定用 `omni` 组：无参考素材时用 `fl` 组（H3 三段式），仅参考素材时用 `ref` 组（H3 六段式），首帧 + 参考素材时才用 `omni` 组（Compose2VA Director）。
- 标准 H3 与官方视频 skill [h3-prompt-writing](https://github.com/MiniMax-AI/MiniMax-H3/blob/main/skills/h3-prompt-writing/SKILL.md) 对齐：字段名/顺序、`[Shot N]`/时间记法、参考标签、原文保留、英文官方正文规则等。FL2VA 和 Ref2VA 都可以使用一个或多个镜头（后续镜头写 `[Shot N]`）。标准 Skill 不预置插件自定的可选要求；旧的插件默认要求（`fl-time-beats` 等）在读取默认 Skill 时被清理，自定义 Skill 保留。
- 所有视频模式的扩写正文固定为英文（旁白、对白、招牌、画面文字等原文保留）；自定义 Skill 的要求条目/额外要求可调整内容、风格和镜头偏好，但不能覆盖正文语言、H3 字段名、结构、标签、时间记法和原文保留。读取时默认 Skill 内的旧默认可选要求会被清理，下一次保存写回。
- EverWorld-Omni 的扩写/规范提示词按输入形态选择：T2VA / I2VA / FL2VA 走 H3 三段式（`fl` 组），Ref2VA 走 H3 六段式（`ref` 组），首帧 + 参考素材（Compose2VA，含 voice）走 Compose2VA Director 单段（`omni` 组；3–5 句、120 词内、无 H3 六段式字段；首帧锚定为第 0 帧、不写成 `<Picture 1>`；参考图从 `<Picture 1>` 开始、参考视频 `<Video N>`、参考音频 `<Audio N>`；对白用 `(S1) says <d>[语言] ...</d>`）。映射由 `compose2va.js` 的 `compose2vaPromptPipeline` 决定，Director 规则在 `compose2vaPromptSystem` 中，并与界面 `omni` 固定要求一致
- FL2VA 的 AI 扩写和「规范提示词」都要求 `integrated_multimodal_description` 内每个时间区间单独一行，后续 `[Shot N]` 另起一行；Host 在返回前用 `formatFl2vaTimeline` 做纯排版整理（只改变换行和缩进，不改正文）。普通视频时长按界面请求值执行，不再套用 15 秒或 60 秒限制；长视频由 Tela 窗口化处理。
- 首尾帧、参考图和 EverWorld-Omni 页有可选的「自定义长视频分窗」，默认不开启。不开启时不发送窗口参数，由 Tela 使用默认长视频处理（单次优先，显存不足时自动分窗）。开启时预填官方推荐值 124 / 22 / warmup:4:5 / local，可编辑窗口帧数、重叠帧数、融合方式（auto / average / pin / warmup，pin / warmup 可追加官方参数）和 RoPE（local / global）。
- 自定义分窗对 page=fl、page=ref 和 page=omni 生效（Omni 页要求 Tela 0.6.2+，输入形态不被分窗限制）。Host 的 `window-options.js` 将字段转换为 Tela `options` 项 `window-frames=…`、`window-overlap=…`、`window-blend=…`、`window-rope=…`；窗口帧数必须为正整数，重叠帧数必须为非负整数，融合方式按 Tela 语法校验。DWD 和二采（latent）版本不支持窗口化，客户端和 Host 都会拒绝。参考页和 EverWorld-Omni 的参考图/视频/音频会作用于所有窗口（未实现 Tela 的 `:wN` 按窗口限定）。
- 窗口化不改变提示词形态：FL2VA 仍只输出一条时间线，参考图仍使用六段式，EverWorld-Omni 仍按输入形态选择三段式 / 六段式 / Director 单段，不按窗口生成 `||` 分段；`/prompt` 对 FL2VA 和 Ref2VA 的 `seconds` 都不再限制 60 秒。
- 首尾帧的时间线逐行格式、时长与窗口化约定，参考图的时长与窗口化约定，以及分镜剧本的 Tela shots / 每镜单 [Shot 1] / chain 接帧约定，属于插件固定约定，不冒充 H3 官方要求；提示词管理详情中单独显示。
- `GET /state` 返回 `promptProfiles`；`GET /prompt-profiles` 也可读取；`POST /prompt-profiles/save { profiles[] }` 保存完整 Skill 列表。主提示词区和分镜模式都从扩写 Skill 菜单底部进入「管理扩写 Skill…」；管理器结构是「功能页签 → Skill 列表 → Skill 详情」。
- 当前选择仍在 AI 扩写旁的扩写 Skill 按钮里切换，只存 `localStorage['tela-workbench.prompt-prefs.v1']` 中每组 `profileId`。视频模式扩写的正文语言固定为官方英文，不再跟随界面或所选 Skill 的语言要求；旁白、对白、招牌、画面文字等原文仍原样保留；`mode=format` 不套用 Skill 内容，但同样遵循对应功能的固定约定。
- 图片页画风：文生图 / 图生图 / 重绘共用画风库，保存于 `localStorage['tela-workbench.image-prompt-styles.v1']`；条目字段为 `{ id, category, name, nameEn, text, textEn }`，每个模式在 `localStorage['tela-workbench.image-prompt-settings.v1']` 中单独保存 `styleId`（`language` / `templates` 仍按模式保存）。客户端在 `tela-workbench.image-prompt-styles-seeded.v1` 未标记时，用 `IMAGE_STYLE_PRESETS` 一次性导入 6 个分类共 30 个示例画风（按 ID 和名称去重，保留自定义画风）并写入标记；示例就是普通可编辑、可删除条目，删除后不会重新导入。画风菜单 `ImageStyleMenu` 按分类展开二级列表；菜单和编辑器按界面语言显示名称/描述并回退另一种语言，编辑器同时编辑中英文名称和描述字段。模板仍是按模式保存的整段提示词；画风只在图片 AI 扩写时通过 `/prompt` 的 `style` 字段发送（取当前输出语言对应的文本），Host 在图片 system prompt 末尾追加 `image-style.js` 的 `imageStylePromptRule()`，未选画风时不追加。规则只把画风作为视觉引导，优先级低于用户明确内容、参考图/底图约束、编辑范围、输出语言/格式和 H3-Image 规则；用户明确要求其他画风时按用户要求；画风不写入提示词框，也不影响模板或已生成图片。没有复制为自定义画风的操作。
- 镜头规则：`prompt-rules.js` 的 `promptShotRules()` 统一生成 `[Shot 1]` 无时间戳、后续 `[Shot N] At MM:SS.mmm, ...`、切点严格递增且留在片长内、不得发明其他镜头标签；FL2VA 额外要求提供的尾帧在最后一个 `[Shot N]` 结尾到达。FL2VA 和 Ref2VA 都允许一个或多个镜头，不再偏好单镜头。

---

## 7. 提交参数

`POST /api/tela-workbench/jobs`

| 字段 | 说明 |
|---|---|
| `prompt` | 提示词。H3 用三段式 / 六段式；EverWorld-Omni 按输入形态选择：无参考素材用 H3 三段式、仅参考素材用 H3 六段式、首帧 + 参考素材用 Compose2VA Director 单段（3–5 句、120 词内，不使用 H3 六段式字段）；人物替换的 AI 读图由 harness 和模型读取 skill 写出官方 H3 六段式，也可手写 |
| `first` / `last` | 首帧 / 尾帧图片的本地绝对路径（插件 multipart 上传） |
| `refs` | 参考素材数组，最多 9 个；图片或视频，逐个 multipart `ref` 上传 |
| `pins` | 可选，逗号分隔的帧号（与已填参考图顺序对应），全部留空则整个字段省略；人物替换通常不钉，场景替换建议钉帧（见 7.1） |
| `audios` | 参考音频数组（wav/mp3/flac/ogg/m4a）；不再无条件改成 `generate`，由下面的参考页音频规则解析 |
| `size` | 宽x高，或面板算出的 `WxH` / `0.92mp` |
| `frames` | 必须是 `17n+5`：5、22、39、…、124≈5s、362≈15s（24 fps） |
| `audio` | `auto` / `generate` / `forced` / `none`；`auto` 在 Host 解析后提交引擎 |
| `page` | 主面板视频页必填 `fl` / `ref` / `omni`；`page=ref` 用于校验音频模式，`page=omni` 用于音频解析和 Tela 0.6.2+ 版本门槛；其它调用可不传 |
| `seed` | 空、`0`、`-1` 或 `random` → 插件抽一个具体正整数种子并记录；正整数原样提交；其它值报错 |
| `name` | 保存文件名；非法字符替换，重名自动加 `_2` |
| `source` | 面板用来把任务归属到某个镜头/片段的 id |
| `windowEnabled` | 首尾帧 / 参考图 / EverWorld-Omni 页可选；true 时启用自定义长视频分窗 |
| `windowFrames` / `windowOverlap` | 窗口帧数 / 窗口重叠帧数；启用时必填，分别为正整数、非负整数；Tela 会吸附/换算 |
| `windowBlend` / `windowRope` | Tela 窗口融合方式（如 `warmup:4:5`）与窗口 RoPE（`local` / `global`） |
| `earlyStopEnabled` | 可选；`true` 或字符串 `'true'` 时，本次 `POST /jobs` 走草稿-视频模式（只限 `page=fl/ref` 的 `standard` / `pika` 和 `page=omni` 的 `omni` 单段版本），不走 serve |
| `earlyStopStep` | 可选；早停步数 k，留空时取总步数的一半，显式值必须是 `1..totalSteps-1` 的整数；只在早停接力启用时生效 |

参考页（`page=ref`）的音频规则：恰好一个参考视频、该视频有声音、且没有额外音频时，`auto` 提交 `forced`；否则提交 `generate`。显式 `forced` 不满足这些条件时返回 400 并说明原因。`none` 和 `generate` 原样提交。

EverWorld-Omni（`page=omni`）使用与参考页相同的音频解析规则：`auto` 在恰好一个带声音的参考视频且没有额外音频时提交 `forced`，否则提交 `generate`；显式 `forced` 不满足条件时返回 400。`none` 和 `generate` 原样提交。

当前界面的音频默认值：首尾帧和分镜剧本只有 `generate` / `none`，默认 `generate`（首尾帧旧草稿里的 `auto` 会加载为 `generate`）；参考图默认 `auto`；人物替换 / 场景替换固定提交 `forced`；EverWorld-Omni 新建镜头默认 `generate`，可选 `auto` / `forced` / `generate` / `none`，Host 按参考页规则解析 `auto`。Host 仍接受旧调用方发来的 `auto`：参考页与 Omni 页按上面的规则解析，非参考页按 `generate` 处理（有额外音频时也是 `generate`）。所有视频入口的 Host 提交都通过 `options` 传音频模式，不发送 multipart `audio` 字段。

EverWorld-Omni 的输入形态：`POST /jobs` 不再要求 `page=omni` 必须带首帧或参考素材，面板只强制提示词非空；支持官方 6 种形态（T2VA 纯文本、I2VA 仅首帧、FL2VA 首尾帧、Ref2VA 仅参考素材、Compose2VA 关键帧 + 参考素材、Compose2VA voice 首帧 + 独立音频参考）。Tela 还会接受仅尾帧、仅尾帧 + 参考素材等额外组合。

早停接力：当 `earlyStopEnabled` 为 `true` 或 `'true'` 时，`POST /jobs` 转入两段 CLI 早停接力，不走 serve；其余字段沿用首尾帧 / 参考图 / EverWorld-Omni，可带 `earlyStopStep`（留空允许）。要求 `page` 为 `fl` / `ref` / `omni`（Omni 页版本 `kind` 必须为 `omni`）、当前版本 `kind` 为 `standard` / `pika` / `omni`、`windowEnabled` 未启用、提示词非空；serve 引擎正在运行且没有活动任务时会先自动停止再提交，有活动任务或引擎正在启动时返回 409；不能与排队/运行中的超分共存。细节见第 10 节。

参考编号与提示词清单：Tela 按图片、视频、额外音频分别从 1 编号；参考视频自带的声音先占用 `<Audio N>`，额外音频接在其后。界面输入槽号不是 Tela 标签，每个已填槽位显示“槽 N → 引用标签”。额外音频区默认收起，没有额外音频时不显示，点“添加额外音频”才展开；展开后写明参考视频已占用哪些编号以及下面第一个额外音频的标签。参考视频的声音和额外音频使用不同的标签，转写规则会明确要求不要把下面第一个额外音频默认写成 `<Audio 1>`。`/prompt` 接收 `refItems` / `audioItems`（含 `slot`、`slotIndex`）和 `audioMode`，把清单传给模型，并在返回前校验不存在的标签、残留的界面说法，以及 `forced` 模式下误用的新对白标签；这些检查只发生在“规范提示词”/AI 扩写动作里，提交任务时不检查提示词语法。`/clip-meta` 返回视频 `hasAudio`。

EverWorld-Omni 的编号：有首帧时，它锚定为视频第 0 帧，不占用 `<Picture N>`；参考图仍从 `<Picture 1>` 开始，参考视频 `<Video N>`、参考音频 `<Audio N>`；Tela 在内部把关键帧追加在参考图之后编号，`compose2vaKeyframeLabelPlan` 只用于验证模型输出没有非法标签。`/prompt` 的 `pipeline=compose2va` 使用 `compose2vaPromptSystem` 和 `omni` 分组的 Skill；`first`/`last` 作为关键帧说明和图片附件发送，但不加入参考标签。客户端或 API 旧调用方发 `pipeline=compose2va` 时，Host 会按实际输入改用 `fl2va`（无参考素材）或 `ref2va`（没有首帧、仅有参考素材），只有首帧 + 参考素材才保留 `compose2va`。

`POST /storyboard/jobs` 接收 `page`、`name`、`source`、`size`、`audio`、`seed` 和 `shots[]`（每项含 `prompt`、`seconds`、`chain`、`first`、`last`、`refs[]`、`seed`、`cfg`、`promptNeg`、`refmod`）。Host 把 `seconds` 吸附到 `17n+5` 帧、媒体转 data URI，并以顶层 `shots` JSON 提交给 Tela；整份任务只生成一条成片。

### 7.1 人物替换 / 场景替换（Viggle Remake）

- 参考图槽复用首尾帧的 `ImageSlot` / `ImageBox`：点击选中后粘贴、拖入、上传/更换、放大、清除；人物替换固定 4 个槽、场景替换固定 2 个槽，读取旧草稿时补齐，空槽不参与编号也不提交；已填槽按已填顺序显示并提交为 `<Picture N>`。人物替换可放 1–4 张参考图，不要求成对或固定角色；AI 读图和提交都会检查至少有 1 张参考图。
- 根节点 `onPaste` / `onDrop` 优先当前选中槽，其次下一个空槽，槽满时最后一个槽；引导视频拖放和 `ImageBox` 拖放都会阻止冒泡，避免重复处理。
- 人物替换页使用「AI 读图生成」：在「目标与参考图映射」里写清每张参考图替换视频中的哪个人（不会按左/右或上传顺序猜），再调用 `POST /remake/prompt`（`idea`、`guide`、`refs[]`、`language`、`seconds`、`skillNotes`，其中 `skillNotes` 最多 4000 字）。Harness 先用当前 DSH 视觉模型做场景规划，识别视频主人物、把每张参考图映射到目标并标注参考角色（face / body / outfit / general）；再加载 `skills/person-swap` 中固定的基础 / 场景 skill 和用户补充经验；由模型自己写官方 MiniMax-H3 六段式正文；随后校验字段、标签、参考图角色、目标 / 保留主体和禁止项，失败时最多自动修复一次。模型不调用工具。生成正文固定为英文（`language` 只影响界面提示/错误消息语言）。不再提取或注入原目标的 `targetTraits`。需要支持图片输入的模型；参考图顺序对应 `<Picture 1>`…，场景替换当前仍用六段式模板。
- 钉帧由 API 的 `pins` 逐个参考图传递，API 可省略。官方 [Viggle Remake PROMPTING.md](https://huggingface.co/Viggle/Viggle-Remake/blob/main/PROMPTING.md) 说明：无 pin 时参考图只是外观参考，模型自行决定位置；有切镜或构图重要时应钉帧。因此人物替换通常不必钉帧，场景替换目标帧建议钉到来源帧；Tela 的 [`--pins`](https://github.com/sfumato-ai/tela/blob/main/docs/cli.md) 同样是可选项，当前提交校验尚未强制场景替换至少一个 pin。界面中人物替换钉帧在「帧锁定」折叠内，场景替换钉帧直接显示在目标帧下方。
- 结果区复用 `renderTaskPanel` / `JobRow`，提供与首尾帧相同的任务操作；人物替换任务按 `人物替换|换人|person-replacement-|person-swap-`、场景替换任务按 `场景替换|换场景|scene-replacement-|scene-change-` 名称前缀筛选，首尾帧仍按 `source` 归属片段。
- 人物替换页把正在执行或排队的任务与已完成/已失败的生成结果分开展示；清空草稿调用 `POST /jobs/clear`（`kind: 'remake'`），只隐藏已完成/已失败的人物替换结果，正在执行或排队的任务保留。引擎不能中断渲染，但保留的任务不受影响；已经生成的文件不会被删除。

---

## 8. Tela 分镜剧本（当前实现）

- 「分镜·首尾帧」「分镜·参考图」两种模式，分别使用当前 FL2VA / Ref2VA 模型版本；草稿按管线分别存 `localStorage['tela-workbench.storyboard.v1']` 的 `fl` / `ref`，旧的 `tela-workbench.long.v1` 不再读取并在首次加载时清理。
- 表单包含全片设置（名称、画面比例、MP、音频 `generate`/`none`、基础种子）和 1–64 个镜头。每镜字段：`prompt`、`seconds`、`chain`、`first`、`last`、`refs[]`、`seed`、`cfg`、`promptNeg`、`refmod`。种子的 Tela 语义是基础种子 + 镜头序号，分镜单独设置时覆盖；首帧存在时以首帧为准。
- 分镜 AI：
  - `POST /storyboard/plan { pipeline: 'fl2va'|'ref2va', idea, targetSeconds?, promptProfileId?, language? }` 使用当前 DSH 对话模型和 `long` 扩写 Skill，一次生成 `{shots:[{prompt,seconds,chain}]}`，最多 64 镜。`targetSeconds` 只用于指导 AI 分配镜头数/时长，不写入 Tela shots。
  - 每个 `prompt` 必须是完整的 H3 提示词：FL2VA 包含 `integrated_multimodal_description` → `overall_soundscape` → `non_diegetic_music`，Ref2VA 包含六段式 `subject_definitions` → `summary` → `retention_analysis` → `detailed_description` → `overall_soundscape` → `non_diegetic_music`；每镜内部只允许 `[Shot 1]`，不允许 `[Shot 2]` 或更多内部切镜。`storyboard-harness.js` 校验 JSON 和上述 H3 结构，失败最多修复一次；FL2VA 返回前经过 `formatFl2vaTimeline` 排版整理。
  - AI 只生成 `prompt` / `seconds` / `chain`，不生成媒体、种子、CFG、负面提示词、window 等字段；规划阶段不向模型发送媒体。所选 `long` 扩写 Skill 生效；Skill extra 中标题为输出模式/输出格式/双语交付的章节会被忽略，不修改 Skill 文件。
  - 固定规划 skill 和 `longfilm-harness.js` 已移除。`skills/long-video/` 不再随插件分发。
- 提交：
  - `POST /storyboard/jobs { page: 'fl'|'ref', name, source, size, audio, seed, shots[] }`。Host 校验后把每镜转成 Tela shots：`frames`（按 24fps、`17n+5` 吸附）、`chain`、可选 `seed` / `cfg` / `prompt_neg` / `refmod`、`ref`、`first_frame`、`last_frame`；每镜媒体读取为 data URI。Host 通过 multipart 向 Tela `/v1/videos` 发送 `shots` JSON，顶层带 `size`、`frames=73`、`seed`、`options`（音频模式），不发送顶层 `prompt`。
  - Tela 在同一引擎上按镜头顺序渲染、自动接帧并拼接；插件不逐段提交、不抽帧、不单独保存中间镜头。最长的镜头数 64、每条镜头帧数不设插件的 5–362 / 15 秒上限。
- 任务记录带 `kind: 'storyboard'`、`shotsCount`、`storyboardPipeline`；`/state`、SSE 和 `/events` 都带这些字段。分镜模式按 `kind` 和管线筛选共用任务面板。
- 清空草稿会调用 `POST /jobs/clear { kind: 'storyboard' }`，隐藏两种分镜模式中已完成/已失败的任务记录；正在执行或排队中的分镜任务保留，已生成的文件不会被删除。
  - 分镜渲染需要 Tela 0.6.0 或更高版本；0.5.26 的新多镜 HTTP 接口可能在逐镜渲染时回退到默认预设，该问题已在 Tela 0.6.0 修复。
  - latent 二采版本不支持分镜：前端显示提示并禁用提交，Host 返回错误。DWD 版本让 Tela 实际校验；自定义窗口仍只属于首尾帧 / 参考图的单段长片流程，不与分镜混用。
  - 已移除 `/long-video/plan`、`/long-film/start`、`/long-film/cancel`、`longFilm` 状态和逐段执行器；`/concat` 的通用视频合并仍保留。
- 分镜媒体只接受 PNG / JPEG / WebP、MP4 / MOV / WebM、WAV / MP3 / FLAC / OGG；经 data URI 走 Tela HTTP，不需要 `--allow-local-paths`。RefMod 只是透传 Tela `refmod` 语法，插件不管理 RefMod 文件。

---

## 9. 续拍、合并与播放

- `POST /extract-last-frame { path }`：抽真正最后一帧到 `input\尾帧-<时间>-<原名>.png`
- 视频库/已保存任务的「续首尾帧」「续参考图」：新建镜头放到对应队列**最上面**（有首帧或参考图 1），切页并滚到顶部
- `POST /concat { paths[] }`：只允许输出目录内的文件；按传入顺序合并；结果 `长视频-MMDD-HHmm.mp4`，先 copy 后 reencode；返回 `{ path, name, mode }`
- 统一播放器：所有播放都走 `/clip?path=...`（未保存临时结果用 `/preview?id=...`；早停第 1 段预览用 `/early-stop-preview?id=...`）；`/file`、`/open-presets` 已移除；播放器先用 `fetch` 把完整视频/音频取回为 Blob，再用浏览器原生 `<video controls>` / `<audio controls>` 播放，拖动和点击跳转不再依赖流式 Range 缓存状态。加载中、媒体错误和重试都在 `VideoModal` 中处理，切换播放项会重建播放器
- 视频库分页接口 `/outputs` 会附带 `probe` 与 `meta`（index 记录）

---

## 10. 超分与草稿-视频模式

### 超分：RelayVSR / SeedVR2

- 独立 `tela render` 进程，不在 `tela serve` 内部

```
tela render -i <源片> --upscaler <权重绝对路径>:x<倍率>:vae=<版本 VAE 路径> -o <输出> [--vram-budget ...]
```

- 主引擎运行时 `POST /upscale` 返回 409；已有遗留 render 时也 409
- RelayVSR / SeedVR2 的模型和 VAE 来自「超分」功能当前版本；在超分功能的「模型配置」里选择。倍率必须一致（RelayVSR x2 配 Flash VAE x2 等）
- 提交前会校验版本；迁移未确认/缺文件会返回预检错误，不会先入队
- 输出 `<源名>_upscale<N>x.mp4`；界面源名过长会截到 28 字符；重名加 `_2`
- 失败/取消会删除半截输出；状态存 `<安装目录>\tela-upscale-run.json`，插件重载后可认出遗留进程
- 任务列表按创建时间倒序显示，新的在上；运行中、排队中、完成、失败和恢复的任务共用这一顺序

### TaoMate-RefVSR 2K

- 只接受视频源；超分页必填「提示词」，可放最多 9 张「参考图」（可选，建议 1–4 张，PNG / JPEG / WebP）；参考图上传到 `input`，按顺序作为 `--ref`，对应 `<Picture 1>`…；多个源视频共用同一份提示词和参考图排队
- 版本角色：Ref2VA 主模型、Qwen3-VL 32B 文本编码器、视频 VAE、音频 VAE、潜空间放大器、至少一个 LoRA；主模型文件名要能识别为 Ref2VA；潜空间放大器按 `spatial_residual.*` 权重识别，不要求目录；LoRA 由用户提供 TaoMate adapter，至少需要一个；已有 LoRA 但文件名都不含 `adapter` / `TaoMate` / `RefVSR` 时校验只产生警告、不阻止保存；INT4 / NVFP4 主模型上的 LoRA 用 `branch`，INT8 可用 `fold`
- 任务使用现有超分队列，任务列表按创建时间倒序；serve 引擎或早停接力占用显卡时返回 409，早停排队/运行期间也会拒绝新超分
- 命令：

```
tela render --checkpoint <Ref2VA> --quant text=auto --quant vae-video-dec=<...>
           --video-vae <...> --video-vae-decode <...> --audio-vae <...> --text-encoder <...>
           --lora none --lora <TaoMate adapter>
           --latent-upscaler <upsampler>:x2 --spark on --canvas <源视频>
           [--ref <参考图> ...] --prompt @<prompt 文件> --seed <显式种子> -o <输出>.mp4
```

- 固定 ×2、2 步 Euler 精修并锁定源音频；Tela 把视频当作 24 fps H3 画布并吸附到 `17k+5`；不支持图片源，也没有逐任务倍率/步数控制
- 输出 `<源名>_refvsr2x.mp4`（源名截到 28 字符，重名加 `_2`）；直接写入视频输出目录。Tela 0.5.24+ 原生支持；本插件面向 Tela 0.6.x，不升级已有的 Tela 0.6.2 安装。权重与许可见 `MODELS.md`（上游声明仅供学术研究和演示、禁止商用）

### 草稿-视频模式

- 入口只存在于首尾帧 / 参考图 / EverWorld-Omni 的单段片段卡片内，不是独立页面；分镜模式没有该入口
- 仅 `page=fl` / `ref` 的 `kind=standard` / `pika` 以及 `page=omni` 的 `kind=omni`，并与 `windowEnabled` 互斥。`standard` 和 `omni` 总步数取 `scheduleMode=steps` 的 `steps`，或 `scheduleMode=sigma` 的 Sigma 列表长度减一（至少 2 步；Omni 默认 6 步）；`pika` 固定用 Tela 默认 6 步。`k` 留空取 `floor(totalSteps/2)`，显式值必须是 `1..totalSteps-1`；总步数无效时界面禁用
- 当前版本必须通过模型配置检查（未通过返回 `MODEL_CONFIG_INVALID`）；没有活动任务时提交会自动停止 serve 引擎，且不能有排队/运行中的超分、图片任务或 serve 任务；引擎正在启动时返回 409；早停排队、运行或等待确认期间不能启动/切换引擎，也不能开始新超分
- 两段 CLI（`tela render`）：命令形态与普通首尾帧 / 参考图 / EverWorld-Omni 提交相同；两段都传同一运行时预设、同一模型版本文件和 LoRA、提示词、首帧/尾帧、参考素材（含参考音频）、尺寸、帧数和种子，并重复采样器/调度、CFG、shift 等版本参数。LoRA 用 `--lora none` 清空后逐个追加
  - 第 1 段追加 `--stop-after-step k --stop-preview <cache>/early-stop-previews/<id>.mp4 -o <cache>/render-jobs/<id>/early-stop.safetensors`
  - 第 2 段追加 `--canvas <该 latent> --resume-step k -o <视频输出目录>/<名称>.mp4`
- 第 1 段完成后任务进入 `waiting` 状态，保留 `render-jobs/<id>` 中的 latent / prompt 和第 1 段预览，继续占用显卡独占名额；必须由 `POST /early-stop/continue`（界面上的「继续第 2 段」）才启动第 2 段。等待时间不计入 `elapsed_s`；等待中 `/discard` 会取消、清理临时目录并标记失败，但保留第 1 段预览。等待期间仍会阻止启动引擎和新的超分
- 第 1 段预览由 `--stop-preview` 解码第 k 步 x0 产生，属于缓存视频；`GET /early-stop-preview?id=` 在任务记录存在时提供，不进入视频库。放弃任务时删除；插件启动时清理超过 24 小时的旧预览
- 音频：生成音频时两段使用同一个 seed；参考图页和 EverWorld-Omni 页若最终按规则解析为 `forced`（锁定/沿用参考原声），则保留该原声，不按生成音频续接
- 输出直接写入视频输出目录并记索引，任务行显示「早停接力 k/N」、阶段（第 x/2 段）和已保存；排队、运行或等待确认中的早停接力可从任务行取消；第 1 段完成后任务行可打开第 1 段预览，等待时出现「继续第 2 段」。临时 latent/目录结束后删除；不受全局自动保存开关影响。渲染中任务行使用流动进度条和阶段文字，等待确认时显示 50%，完成后显示 100%，不再使用假的阶段百分比
- `POST /jobs` 携带 `earlyStopEnabled` / `earlyStopStep`；`/state` 任务带 `earlyStop`（`{ step, totalSteps }`）、`pass`、`previewReady`，状态可为 `waiting`；`POST /early-stop/continue` 用 `id` 放行等待确认的早停接力（非等待状态返回 409）。要求 Tela 的 `render` 支持 `--stop-after-step` / `--resume-step` / `--stop-preview`（已在 Tela 0.6.0 上确认）

---

## 11. 错误对照表

| 现象 | 原因 | 处理 |
|---|---|---|
| `spawn ENOENT` | 找不到 tela.exe | 点击顶部提示条的「安装 Tela」/「安装 / 修复」，或在「更多」→「引擎设置」选 exe；必要时 `POST /scan` |
| `MODEL_CONFIG_INVALID` | 功能版本缺文件、文件角色错误或迁移未确认 | 打开该功能「模型配置」，按返回的 `details` 修正/确认 |
| 看不到想选的模型文件 | 要扫描的目录没有添加，或文件不在对应角色子目录里 | 在「模型配置」窗口顶部添加 ComfyUI 目录并点「重新扫描」，或直接在版本配置里粘贴路径、点「选择文件」 |
| 启动后长时间 `starting` | 首次加载权重 | 等 30–120 秒；看「更多」→「引擎日志」 |
| 出片极慢 | 显存不足/模型太大 | 换 INT4，或设置显存/GPU 上限（重启生效） |
| 提交 409 | 引擎没启动/加载中，或任务运行中不能切换 | 客户端会自动 ensure；等当前任务结束后再切换；不要在有任务时改当前激活版本 |
| 缺文本编码器告警 | 当前版本未配置/不允许的文本编码器 | 在版本配置里选择 Qwen3-VL 32B 文件；小型编码器需要 Plato Key |
| EverWorld-Omni 提示需要 Tela X 或更高版本（当前 Y） | Tela 低于 0.6.2 | 升级 Tela 到 0.6.2 或更高版本；插件面向该版本 |
| EverWorld-Omni 提示词格式不对 | 输入形态与提示词格式不匹配（例如仅参考素材却用了 Director 单段） | 用 AI 扩写 / 规范提示词；无参考素材用 H3 三段式，仅参考素材用六段式，首帧 + 参考素材用 Director 单段 |
| EverWorld-Omni 配置检查提示不是 EverWorld-Omni 主模型 / 无法从文件名确认 | 选了 FL2VA、Ref2VA、H3-Image 主模型，或文件名不同时包含 `everworld` 与 `omni` | 选择 `EverWorld/EverWorld-Omni-1.0-ComfyUI` 的 `everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors`；不要叠加 Turbo LoRA |
| 首个读取关键帧或参考素材的 EverWorld-Omni 任务报 `0.00 GiB headroom` / 预热失败 | 引擎预热尚未完成或失败，或接管了旧的 Omni 引擎（接管不预热） | 等待 `engine.status=ready` 再提交；若接管后仍报错，先停止引擎再通过插件启动；查看引擎日志里的 Compose2VA host-RAM warm-up 行 |
| EverWorld-Omni 提示词把首帧写成 `<Picture 1>` 或标签错位 | 用了 ComfyUI / SDK 示例的首帧编号规则 | 首帧是锚定第 0 帧，不写成 `<Picture 1>`；参考图从 `<Picture 1>` 开始。用 AI 扩写/规范提示词会按当前素材清单生成合法标签 |
| 分镜提交提示「引擎与页面模型不一致」 | 引擎未使用当前分镜模式的模型版本 | 回到当前分镜模式，用工具栏的「启动引擎」启动并等就绪后再提交 |
| 分镜任务报 checkpoint not found 或默认预设缺失 | 旧版 Tela 0.5.26 的新多镜 HTTP 接口可能在逐镜渲染时回退到默认预设 | 将 Tela 升级到 0.6.0 或更高版本；分镜需要 0.6.0+ |
| 分镜 AI 提示校验失败 | 模型没有输出完整的 H3 结构 | 自动修复一次仍失败时重试或简化想法；检查所选分镜 Skill 是否要求了 H3 结构之外的内容 |
| 续首尾帧/续参考图没看到变化 | 新镜头在列表最上面，之前滚动在下方 | 新版本会自动滚到顶部；看顶部提示 |
| 提示词 AI 没读图 | 当前 DSH 模型不支持读图，或当时还没有图 | 检查接口返回 `note`/`images`；不支持就手写描述或换支持图片的模型 |
| 改文本编码器不生效 | 改的不是当前功能版本，或引擎正在任务中 | 保存正确版本；空闲时下次生成/启动会自动重启，任务中不能切换 |
| `local file paths are not allowed over HTTP for 'audio'` | Tela 0.5.22+ 把 multipart `audio` 字段当成音频素材 | 使用已修复的插件版本；视频任务应通过 `options` 传音频模式，不要传 `audio` 表单字段 |
| `video VAE decoder not found: ...\minimax_h3_video_vae_int8_convrot.safetensors` | 引擎没收到显式 `--video-vae-decode`，退回 Tela 自己的平铺模型目录 | 更新插件；视频版本需要有效的 `videoVae`，插件会把它同时传给编码器和解码器 |
| 图生图报 `video VAE encoder not found` | `imgedit` 版本没选视频 VAE | 在「图生图」的模型版本里选择 H3 视频 VAE；图片 VAE 不能替代它 |
| 早停接力提示模型版本不支持 / 不能和自定义分窗同时使用 | 当前版本是 DWD 或二采、总步数无效，或开启了自定义分窗 | 切到标准 H3 / Pika H3 / EverWorld-Omni 单段版本、填写有效调度，并关闭自定义长视频分窗；分镜模式没有早停入口 |
| 早停接力提示有任务使用显卡 / 引擎正在启动 | 早停接力不会中断正在运行的生成、图片或超分任务；引擎仍在启动时也不能提交 | 等当前任务结束或引擎启动完成后再提交；空闲的 serve 引擎会自动停止，不需要手动操作 |
| TaoMate 配置缺少 LoRA / 不是空间残差放大器 | 超分版本没有 TaoMate adapter LoRA，或潜空间放大器不含 `spatial_residual.*` 权重 | 添加 `adapter.safetensors` 为 LoRA（INT4 / NVFP4 主模型用 `branch`），把 `upsampler.safetensors` 填入潜空间放大器 |
| TaoMate 配置检查提示 LoRA 文件名不含 adapter / TaoMate / RefVSR | 有 LoRA，但没有一个文件名能表明它是 TaoMate adapter | 这是警告，仍可保存；确认文件是 TaoMate 的 `adapter.safetensors`（建议强度 1.0） |
| TaoMate 超分提示只能放大视频 | 选了图片源 | TaoMate 只支持视频源；图片请改用 RelayVSR / SeedVR2 版本 |

---

## 12. 已知限制（Tela 0.6.2）

- `tela serve` 不提供放大能力，超分必须走独立 render
- `/v1/videos` 不接受本地路径，素材必须 multipart 上传
- `DELETE /v1/videos/{id}` 只支持 queued/completed/failed，**in_progress 无法取消**
- serve 模式成片在引擎临时目录，有 `expires_at`（约 70 分钟），不会自动落盘
- 参考图与首尾帧功能各自使用自己的当前版本；旧“按预设名称判断管线”的提示条已移除，功能摘要会显示引擎当前是否使用同一配置
- 分镜剧本同时支持 FL2VA / Ref2VA；latent 二采版本不支持，DWD 版本由 Tela 校验；单段长视频的自定义分窗支持首尾帧 / 参考图 / EverWorld-Omni 页
- 外部音频轨（指定一段音乐当作片子音轨）HTTP 接口不支持；参考音频只做音色参考
- 超分可配置 RelayVSR、SeedVR2 或 TaoMate-RefVSR 2K；RelayVSR / SeedVR2 的模型和 VAE 倍率必须匹配；TaoMate 只接受视频源，固定 ×2、2 步 Euler，不提供图片源或逐任务倍率控制
- 草稿-视频模式支持首尾帧、参考图和 EverWorld-Omni 的单段版本（H3 标准 / Pika H3 / EverWorld-Omni）；Pi-H3 DWD、二采和分镜不可用，且不能和自定义分窗同时开启；空闲时提交会自动停止 serve 引擎并独占显卡，有生成/图片/超分任务运行时拒绝；第 1 段完成后会暂停等待确认（等待时仍占用显卡独占），确认后才跑第 2 段；渲染中显示流动进度条和阶段文字，任务行提供阶段、第 1 段预览、继续/取消；成片直接保存（不受自动保存开关影响）。插件重载会丢失等待中的任务记录
- 自定义窗口化支持首尾帧 / 参考图 / EverWorld-Omni；DWD 和二采（latent）版本不支持；`average` / `warmup` 还需要无历史采样器。
- EverWorld-Omni 支持官方 6 种输入形态（T2VA 纯文本、I2VA 仅首帧、FL2VA 首尾帧、Ref2VA 仅参考素材、Compose2VA 关键帧 + 参考素材、Compose2VA voice 首帧 + 音频参考），只有提示词必填，首帧 / 尾帧 / 参考素材均可留空；提示词格式随输入自动选择；`kind=omni`，无 LoRA；支持草稿-视频模式和自定义长视频分窗（与首尾帧 / 参考图使用相同规则，二者互斥，草稿-视频模式会在空闲时自动停止引擎并独占显卡）；需要 Tela 0.6.2+。接管已存在的 Omni 引擎不会自动预热；预热只在插件新建引擎进程时运行。主模型只按文件名同时包含 `everworld` 和 `omni` 识别，Base 50 步、FP8 scaled 等变体没有预填配方

---

## 13. 验证清单（改完配置后按序做）

1. `GET /api/tela-workbench/model-config?page=fl` → 当前版本 `validation.ok === true`（迁移后需先用 `confirmMigration` 保存）
2. `GET /api/tela-workbench/state` → `modelPages.fl` 有版本列表和当前版本；`engine.session` 记录当前版本和指纹
3. 空闲时直接提交最小任务（`size=320x576`、`frames=5`、无图片）→ 客户端先 `/engine/ensure`，任务完成后等 `engine.status === 'ready'`
4. `POST /save` → 文件出现在 `output`，视频库 `/outputs` 能看到
5. 视频库点「续首尾帧」→ 首尾帧功能最上面出现带首帧的新镜头
6. 分镜剧本各走一遍：在两种分镜模式里填写想法 → AI 生成或手动添加镜头 → 检查每镜字段 → 提交 `/storyboard/jobs` → 等 Tela 顺序渲染并确认最终只产出一条成片
7. 有任务运行中尝试切换功能版本/删除 → 返回 409，任务不受影响
8. `POST /engine/stop` → 显存释放
9. 在 serve 引擎运行且没有活动任务时，在首尾帧、参考图或 EverWorld-Omni 卡片勾选早停接力提交短任务 → 应自动停止引擎并提交，任务行带「早停接力 k/N」和阶段；第 1 段完成后任务停在等待确认，可打开预览，点「继续第 2 段」后跑完，成片直接出现在视频库 / `output\video`，临时目录清理；有活动生成/超分任务时应拒绝
10. 配置 TaoMate-RefVSR 2K 超分版本确认 `validation.ok`，停引擎后提交视频源任务 → 输出带 `_refvsr2x`，完成后出现在超分任务列表；提示词必填，参考图可选（建议 1–4 张）
11. EverWorld-Omni：`GET /api/tela-workbench/model-config?page=omni` 返回 `validation.ok === true`；Tela 低于 0.6.2 时启动返回 400；`POST /jobs { page: "omni" }` 只要提示词非空即可提交（可分别验证纯文本、仅首帧、仅参考素材、首帧 + 参考素材）；`/engine/ensure { page: "omni" }` 后等 `engine.status === "ready"`（包含 5 帧预热）；用 `/prompt` 验证三种系统提示（`fl2va` / `ref2va` / `compose2va`）与标签校验

## 14. 本地测试与发布

- 自动化测试：`npm test`（等价于 `node --test test/storyboard-harness.test.mjs test/storyboard-style.test.mjs test/prompt-format.test.mjs test/window-options.test.mjs test/compose2va.test.mjs test/early-stop.test.mjs test/image-style.test.mjs test/prompt-rules.test.mjs`）。当前覆盖分镜 JSON 提取与字段校验、H3 结构校验、Skill 输出格式章节过滤、FL2VA 时间线逐行整理、窗口参数构建与校验，Compose2VA 常量/版本门/关键帧编号计划/输入形态到提示词管线的映射/Director 提示词与空白 Skill 规则过滤，以及草稿-视频模式的页面支持、总步数计划、参考音频规则和空闲引擎自动停止判定，还有图片画风规则的从属边界与长度整理，以及 FL2VA / Ref2VA 的镜头与时间提示规则。
- 任何代码改动后至少运行 `node --check index.js client.js compose2va.js early-stop.js image-style.js prompt-rules.js storyboard-harness.js prompt-format.js window-options.js` 和 `npm test`；发布前用 `npm pack --dry-run` 确认 `files` 包含 `compose2va.js`、`early-stop.js`、`image-style.js`、`prompt-rules.js`、`storyboard-harness.js`、`prompt-format.js`、`window-options.js`、`skills` 和 `docs`。
- 发布流程：更新 `package.json` 版本、`CHANGELOG.md` 和 README 的 Latest release / Release 安装包链接；提交并打 tag（例如 `Release v1.5.0` / `v1.5.0`）；推送到 GitHub；`npm publish`；`npm pack` 生成 tarball，再用 `gh release create <tag> dsh-tela-<version>.tgz --title "vX.Y.Z — dsh-tela" --notes-file <notes> --verify-tag --latest` 创建 GitHub Release。发布说明必须列出破坏性变更和删除的 API。
