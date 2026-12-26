# 安装与快速开始（Tela 工作台）

Tela 工作台把本地 [tela](https://github.com/sfumato-ai/tela)（MiniMax-H3 / H3-Image 的本地视频和图片生成引擎）接进 DSH。
装好后可以在面板里点鼠标完成安装引擎、配置模型、生成视频和图片、超分、保存和管理成片与图片，不用敲命令。

模型的完整下载地址单独放在 [MODELS.md](MODELS.md)，面板顶栏「说明文档」旁边也有 **模型下载** 按钮。

> 名字说明：界面显示名是 **Tela 工作台**，npm 包为 `dsh-tela`。面板 ID、API 路由、配置文件名和草稿 key 仍沿用 `dsh-tela-workbench`，不要修改这些内部标识，以免丢配置或草稿。
>
> 安装插件：运行 `dsh plugin add dsh-tela`（npm），或使用 GitHub Release 安装包 / 仓库地址；版本变化见 [CHANGELOG.md](../CHANGELOG.md)。

**打开面板**：

- 左侧边栏点「Tela」图标 → 在主区域打开完整面板
- 对话顶部点「Tela 工作台」按钮 → 在右侧边栏打开同一个工作台（可一边看对话一边生成）
- 右侧边栏的引导页里也有「Tela 工作台」卡片；页签关掉后可以重新打开
- 顶栏的 `English / 中文` 按钮可以切换插件界面的语言（只影响插件面板，不改 DSH 语言设置）；选择会自动记住

---

## 第 1 步：安装 tela 和 ffmpeg

打开 Tela 工作台，在引擎区域点 **「一键下载并安装」**，选一个安装文件夹（**必须选**，建议 D 盘，例如 `D:\Tela`）。

插件会：

1. 下载最新版 tela zip（镜像优先，GitHub 回退；分块并发下载，卡住的分块自动重试），通过 GitHub API 返回的 SHA-256 校验后，缓存在安装目录旁边的 `tela-install` 文件夹里；已有校验通过的缓存包时直接复用
2. 解压到所选目录（`<安装目录>\bin\tela.exe`）
3. 自动下载 `ffmpeg.exe` 和 `ffprobe.exe` 到 `<安装目录>\bin`

> tela 的发行包不自带 ffmpeg/ffprobe，插件会自动安装。也可以在「引擎设置」里手动选择已有的 `tela.exe`。
>
> 安装器优先尝试第三方镜像 `gh-proxy.com`、`ghproxy.net`，GitHub 官方包作为回退；无论哪个来源，安装包都必须通过 GitHub API 返回的 SHA-256 校验，校验不通过不会解压。在下载 tela 或自动安装 ffmpeg 的阶段都可以点击「取消安装」中止。
>
> 当前适配 tela 0.6.1；分镜需要 tela 0.6.0 或更高版本（0.5.26 的新多镜 HTTP 接口存在回退到默认预设的问题）。
>
> 显卡要求：NVIDIA RTX 30 / 40 / 50 系（20 系及更老不支持）。
>
> 安装完成后，模型、输入、输出、缓存、日志都放在你选的安装目录下，不会在 C 盘用户目录里生成大缓存。

---

## 第 2 步：下载模型

完整文件清单见 **[MODELS.md](MODELS.md)**：按功能分组，每个文件同时给两个直链：

- **国内地址**：`hf-mirror.com`（Hugging Face 镜像）
- **国外地址**：`huggingface.co`

面板顶栏「说明文档」旁边的 **模型下载** 按钮打开同一份地址。模型文件不随插件或仓库分发。

### 先选一套

| 显卡 / 显存 | 推荐档位 | 说明 |
|---|---|---|
| RTX 30 / 40 / 50，24GB 左右 | INT8 | 画质最好；主模型约 21 GB，文本编码器 27.14 GB |
| RTX 30 / 40 / 50，16GB 或更低 | INT4（W4A8） | 省显存；主模型约 11.8 GB，文本编码器 14.73 GB |
| RTX 50 系 Blackwell / RTX PRO 6000 / GB10 | NVFP4 | 只能使用 Sfumato 为 Tela 校准的 NVFP4 主模型；RTX 30/40 不能运行 |

同一套里主模型和文本编码器要配套：

- INT8 主模型 + `qwen3vl_32b_minimax_h3_int8_convrot.safetensors`
- INT4 主模型 + `qwen3vl_32b_minimax_h3_int4.safetensors`
- NVFP4 主模型 + `qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors`（仅 Blackwell）
- 视频/音频 VAE 和图片 VAE 三套通用；LoRA 可选。

### 每个功能要哪些模型

| 功能 | 主模型 | 还需要的文件 |
|---|---|---|
| 首尾帧 / 分镜剧本（FL2VA） | FL2VA | Qwen3-VL 32B 文本编码器、视频 VAE、音频 VAE；可选 FL2VA LoRA |
| 参考图 / 分镜剧本（Ref2VA） | Ref2VA | 文本编码器、视频 VAE、音频 VAE；可选 Ref2VA LoRA |
| 重绘 | Ref2VA | 文本编码器、图片 VAE（2D）、视频 VAE（编码底图） |
| 文生图 | H3-Image | 文本编码器、图片 VAE（2D） |
| 图生图 | H3-Image | 文本编码器、图片 VAE（2D）；可再配视频 VAE 编码参考图 |
| 人物替换 | Viggle Remake Swap | 文本编码器、视频 VAE、音频 VAE |
| 场景替换 | Viggle Remake Edit | 文本编码器、视频 VAE、音频 VAE |
| 超分 | RelayVSR 2x / SeedVR2 | 与所选超分模型匹配的 VAE（RelayVSR 2x 或 SeedVR2） |

### ⚠ 生图（H3-Image）特别说明

**普通的 ComfyUI / Comfy-Org NVFP4 H3-Image 主模型不能用于 Tela。** 例如 `Comfy-Org/MiniMax-H3-Image` 的 `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors`，以及社区里各种 ComfyUI NVFP4 生图权重，都不能填进 Tela 的 H3-Image 主模型位置。

请使用 [MODELS.md](MODELS.md) 里列出的 Tela 支持版本：

- `Comfy-Org/MiniMax-H3-Image` 的 INT8 convrot 主模型；
- `sfumato-ai/MiniMax-H3-INT4` 的 `minimax-h3-image-int4.safetensors`；
- `sfumato-ai/MiniMax-H3-NVFP4` 的 `minimax-h3-image-nvfp4.safetensors`（仅 Blackwell）。

文生图和图生图是两个独立的模型配置页，都需要 Qwen3-VL 32B 文本编码器和 2D 图片 VAE（推荐 `ostris_h3_image_vae_fp16.safetensors`，官方备用 `minimax_h3_image_vae_fp16.safetensors`）；两个页面可以分别设置 LoRA。**图生图 / 改图还需要一个 H3 视频 VAE 编码器**（图片 VAE 不能代替它），图生图版本里会有一个「视频 VAE」可选字段，选择 `minimax_h3_video_vae_int8_convrot.safetensors` 或 fp16 版即可；纯文字文生图不需要它。重绘使用 Ref2VA 主模型 + 图片 VAE，不要选成 H3-Image。

如果旧版本使用的是合并图片配置，升级后会自动一次性拆分：原图片版本保留给「文生图」，「图生图」得到基础模型文件、参数和旧版本选过的视频 VAE（如有）的副本；LoRA 不会复制，也没有「从文生图复制配置」按钮。

### 放哪里和文件放置

默认模型目录是 **`<tela 安装目录>\model`**（例如 `D:\Tela\model`），插件会自动建好 `vae`、`text_encoders`、`upscale_models` 等子文件夹。下表是建议位置。打开「修改模型配置」时，顶部会自动扫描 Tela 模型目录；也可以点「添加 ComfyUI 目录」选择 ComfyUI 的 `models` 文件夹，再点「重新扫描」。扫描结果只作为候选，每个功能版本仍然可以使用任意位置的绝对路径，ComfyUI 里已经有的兼容文件也可以直接复用。

| 类型 | 建议位置 |
|---|---|
| 主模型（FL2VA / Ref2VA / H3-Image / Viggle） | `model\diffusion_models\` |
| 文本编码器 | `model\text_encoders\` |
| 视频 / 音频 / 图片 VAE | `model\vae\` |
| 可选 LoRA、DWD 适配器 | `model\loras\` |
| 超分模型 | `model\upscale_models\` |

**文件名不要改**。插件和 Tela 都会用文件名判断模型角色和量化类型。

### 仓库入口（文件直链见 MODELS.md）

| 模型仓库 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|
| Comfy-Org/MiniMax-H3（INT8 视频、文本编码器、VAE、LoRA） | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3) |
| Comfy-Org/MiniMax-H3-Image（H3-Image INT8、图片 VAE 备用） | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3-Image) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3-Image) |
| sfumato-ai/MiniMax-H3-INT4（INT4 视频/生图、INT4 文本编码器） | [国内](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4) | [国外](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4) |
| sfumato-ai/MiniMax-H3-NVFP4（NVFP4 视频/生图，仅 Blackwell） | [国内](https://hf-mirror.com/sfumato-ai/MiniMax-H3-NVFP4) | [国外](https://huggingface.co/sfumato-ai/MiniMax-H3-NVFP4) |
| ostris/ostris_h3_image_vae（推荐图片 VAE） | [国内](https://hf-mirror.com/ostris/ostris_h3_image_vae) | [国外](https://huggingface.co/ostris/ostris_h3_image_vae) |
| Viggle/Viggle-Remake（人物替换 / 场景替换） | [国内](https://hf-mirror.com/Viggle/Viggle-Remake) | [国外](https://huggingface.co/Viggle/Viggle-Remake) |
| Comfy-Org/RelayVSR（超分） | [国内](https://hf-mirror.com/Comfy-Org/RelayVSR) | [国外](https://huggingface.co/Comfy-Org/RelayVSR) |

用命令行下载时，国内镜像可以先设：

```powershell
$env:HF_ENDPOINT = "https://hf-mirror.com"
```

---

## 第 3 步：配置每个功能的模型版本

主界面包含「首尾帧 / 参考图 / 文生图 / 图生图 / 重绘 / 分镜·首尾帧 / 分镜·参考图 / 人物替换 / 场景替换 / 超分 / 图片库 / 视频库 / 引擎日志」等页签。在「首尾帧 / 参考图 / 文生图 / 图生图 / 重绘 / 人物替换 / 场景替换 / 超分」任一功能：

1. 点当前页签右侧的模型版本（例如 **首尾帧 | Pika H3**）打开版本下拉，或点页签栏右侧的 **「修改配置」**。全新安装还没有模型版本，先点「＋ 新增版本」创建第一个版本
2. 配置窗口按三级操作：
- **第一级：功能** — 首尾帧 / 参考图 / 文生图 / 图生图 / 重绘 / 人物替换 / 场景替换 / 超分；分镜剧本两个页签分别共用首尾帧 / 参考图版本
   - **第二级：模型版本** — 例如 `Pika H3`、`Pi H3`，以及 `＋ 新增模型版本`。新版本名称由你填写，不再自动生成技术性名字
   - **第三级：文件与参数** — 版本名称、模型类型、模型文件、LoRA 和采样参数
3. 每个模型文件有地址输入框、「选择文件」按钮和候选下拉；可以直接粘贴绝对路径、点按钮选择文件，或从扫描出的候选里选择。插件会扫描顶部列出的 Tela / ComfyUI 模型目录，但扫描只提供候选，不会自动保存。
4. 首尾帧功能的版本类型是「标准」或「Pi H3（DWD）」。DWD 版本不使用视频 VAE，但需要 DWD Adapter；标准版本使用视频 / 音频 VAE。文生图、图生图各自使用 H3-Image 主模型 + 文本编码器 + 图片 VAE；图生图版本再补一个「视频 VAE」编码器，LoRA 按页面分别设置。重绘选择 Ref2VA 主模型 + 文本编码器 + 图片 VAE +「视频 VAE」，**不要选反**
5. 点「保存并检查」。保存前会先检查：通过后保存并自动关闭窗口；新版本检查通过后会自动设为当前版本。发现问题会弹窗，可「返回修改」，或「保存为草稿并关闭」；如果改的是当前正在使用的版本，保存前会额外提醒。已有版本保存后如需设为当前，可在页签旁的版本下拉里切换，或重新打开配置点「设为当前」

引擎会使用每个功能当前选中的版本。**不需要先手动启动引擎**：生成任务、分镜剧本和手动「启动当前功能引擎」都会使用当前功能的版本，并在需要时自动启动或重启引擎。

「引擎设置」里现在只保留 **tela.exe**。模型目录扫描在「修改模型配置」页顶部：Tela 模型目录自动带出，ComfyUI 模型目录可手动添加；模型文件仍在每个功能版本的「配置」里逐个填写。

---

## 第 4 步：生成

在功能里直接提交即可。如果引擎没有启动、功能版本和引擎当前版本不一致，或者模型内容有变化，插件会自动启动 / 切换并重启引擎（约 30 秒）。有任务运行时会阻止切换。

AI 扩写旁边的**「扩写 Skill」按钮**用来选择当前功能使用的扩写 Skill；菜单底部「管理扩写 Skill…」按功能列出 Skill，可新建、复制、删除并进入详情编辑。标准 H3 按官方视频 skill `h3-prompt-writing`，标准 Skill 不预置额外的可选要求；所有视频模式的扩写正文固定为英文（旁白、对白、招牌、画面文字等原文保留），自定义 Skill 可以追加自己的要求并调整内容、风格和镜头偏好，但不能改变正文语言。H3 字段、结构、标签和原文保留规则固定；自定义 Skill 里的 skill 要求可以粘贴在「额外要求」中。「规范提示词」不套用这些 Skill。首尾帧的 AI 扩写和规范提示词都会把每个时间区间单独成行；首尾帧和参考图的时长按界面请求值执行，不套用 15 秒或 60 秒限制；长视频由 Tela 窗口化生成。分镜剧本由分镜页的 AI 扩写一次生成整份 Tela shots，每镜提示词在提交前固定，所选 `分镜剧本` 扩写 Skill 生效；Skill 中负责输出模式/输出格式/双语交付的章节会被忽略。

首尾帧和参考图页下方有「自定义长视频分窗」，默认不开启；不开启时由 Tela 按默认方式处理长视频，开启后可设置窗口帧数、重叠帧数、融合方式和 RoPE（预填官方推荐值 124 / 22 / `warmup:4:5` / local）。DWD 和二采版本不支持。

- **首尾帧**：填提示词，可给首帧/尾帧或纯文字；可点「规范提示词」整理提示词，提交任务
- **参考图**：放参考图/视频/音频，写六段式提示词，提交任务
- **文生图 / 图生图**：两个独立模型配置页，均用 H3-Image 主模型生成或修改图片；**必须使用 Tela 支持的 H3-Image 模型，不能用普通 ComfyUI NVFP4 生图权重**
- **重绘**：用 Ref2VA 主模型 + 图片 VAE 对底图重绘，改图需要「视频 VAE」编码底图；它与文生图 / 图生图使用不同的主模型
- **分镜·首尾帧 / 分镜·参考图**：Tela Multi-Shot Storyboard，最多 64 镜；每镜可设完整提示词、时长、接帧方式、首帧/尾帧、参考素材、种子、CFG、负面提示词和 RefMod。AI 可先写出整份分镜，再编辑并一次提交；Tela 在同一个引擎上顺序渲染、按 `chain` 接帧，并拼成一条成片，中间镜头不单独保存
- **人物替换 / 场景替换**：人物替换用引导视频 + 1–4 张参考图（不要求固定配对，按需要分配角色）+ 提示词，钉帧可选；场景替换用源视频 + 目标帧 + 提示词，目标帧建议钉到它取自的源帧号，尤其是有切镜或需要锁定构图时；不钉帧时参考图只作为外观参考，位置由模型决定。两页的参考图框都支持拖动、粘贴、上传/更换、放大和清除；下方结果与首尾帧一样显示为任务列表
- **超分**：在超分功能里选择视频库里的源文件 → 选模型 → 开始（需要先停主引擎）
- **视频库**：播放、打开文件夹、删除、合并所选；每行可「续首尾帧」「续参考图」把最后一帧接到新镜头

音频方面：首尾帧和分镜剧本只有「生成音频 / 无音频」，默认生成音频；参考图默认「自动（按素材）」，也可选沿用参考视频原声、生成或无音频；人物替换 / 场景替换固定沿用引导视频原声。

顶部硬件状态行还有「DSH 本地生图 / 改图能力」开关。打开后，DSH 对话中提供 `tela_generate_image`（使用文生图当前版本）和 `tela_edit_image`（使用图生图当前版本）；文生图和图生图两个页面的模型都必须通过检查，否则开关会保持关闭并提示要修哪个页面。

任务完成后默认自动保存到 `<安装目录>\output`，视频在视频库里出现，图片在图片库里出现（文件在 `output\image`）。

---

## 三类用户怎么开始

### 1. 全新用户

```
Tela 工作台 → 一键下载并安装（选 D:\Tela 之类的目录）
→ 按第 2 步下载模型放到 D:\Tela\model
→ 在首尾帧页签旁点版本或点「修改配置」，选择模型文件并保存
→ 直接提交第一条视频（引擎会自动启动）
```

### 2. ComfyUI 用户

1. 打开页签旁的版本下拉或「修改配置」，直接填写 / 选择 ComfyUI 里的模型文件路径
2. 主模型、LoRA、文本编码器和 VAE 都可以留在 ComfyUI 原来的目录里，不需要复制；VAE 可以直接选择嵌套子目录里的文件
3. 文件选择器会从当前路径所在目录附近开始，方便连续选择同一个模型文件夹里的文件
4. 保存并检查（检查通过后自动关闭）；生成时引擎会自动启动或切换
5. **只复用 Tela 支持的权重**：Comfy-Org / ComfyUI 的普通 NVFP4 H3-Image 生图主模型不能用于 Tela，详见 [MODELS.md](MODELS.md) 的生图说明

### 3. 原来就用 tela 的用户

1. 在「引擎设置」的 `tela.exe` 一格选择你现有的 `tela.exe`
2. 升级插件并重新加载后，首次使用新版本时会自动把旧预设迁移成各功能的模型版本，并备份旧配置为 `tela-workbench.v1-backup-*.json`
3. 迁移出的版本带「请确认」标记；打开各功能的「修改配置」，核对文件并勾选迁移确认后再使用
4. 同一功能可以保存多个版本（例如 `Pika H3` 和 `Pi H3`），在页签旁的下拉框切换；旧的固定预设文件不会被改写
5. 旧合并图片配置会额外自动拆分为「文生图」和「图生图」两个版本页；原图片版本保留给文生图，图生图得到基础文件副本和旧视频 VAE（如有），LoRA 不复制

---

## 目录检查

以 `D:\Tela` 为例（实际用你选的目录）：

```
D:\Tela\
├── bin\
│   ├── tela.exe
│   ├── ffmpeg.exe
│   └── ffprobe.exe
├── model\
│   ├── diffusion_models\
│   ├── text_encoders\
│   ├── vae\
│   ├── loras\
│   └── upscale_models\
├── presets\
│   ├── dsh-fl2va.txt
│   ├── dsh-ref2va.txt
│   ├── dsh-viggle-swap.txt
│   └── dsh-viggle-edit.txt
├── output\          ← 成片
├── input\           ← 上传素材、抽帧、尾帧
├── cache\           ← tela 缓存（text_encoders/prompts/spill）
├── spill\
├── library.json
└── tela-workbench.log
```

VAE 可以放在任意目录（包括 ComfyUI 的嵌套 `vae` 子目录）；在功能版本配置里直接选择/填写文件路径即可。

---

## 命令行批量下载（可选）

```powershell
$root = "D:\Tela\model"
mkdir "$root\diffusion_models", "$root\text_encoders", "$root\vae", "$root\loras" -Force

# 视频 INT8（首尾帧 + 参考图共用文本编码器和 VAE）
hf download Comfy-Org/MiniMax-H3 `
  diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors `
  diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors `
  text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors `
  vae/minimax_h3_video_vae_int8_convrot.safetensors `
  vae/minimax_h3_audio_vae_fp32.safetensors `
  loras/pika_h3_flex_fl2va_v1_bf16.safetensors `
  loras/pika_h3_flex_ref2va_v1_bf16.safetensors `
  --local-dir "$root"

# H3-Image 生图 INT8 主模型 + 推荐 2D 图片 VAE
hf download Comfy-Org/MiniMax-H3-Image `
  diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors `
  --local-dir "$root"
hf download ostris/ostris_h3_image_vae `
  ostris_h3_image_vae_fp16.safetensors `
  --local-dir "$root\vae"
```

没装 `hf` 命令：`pip install -U "huggingface_hub[cli]"`。这里只演示 INT8 视频和 H3-Image；其余 INT4、NVFP4、参考图、人物替换/场景替换、超分和文件直链见 [MODELS.md](MODELS.md)。

---

## 常见问题

| 问题 | 处理 |
|---|---|
| 找不到 tela / 按钮灰 | 先一键安装，或在「引擎设置」里选 `tela.exe` |
| 缺 ffmpeg / 播放没时长 | 引擎区点自动安装 ffmpeg，或从 https://www.gyan.dev/ffmpeg/builds/ 手动下载后放到 `<安装目录>\bin` |
| 缺文本编码器 | 在对应功能版本里点「修改配置」，选择文本编码器文件（需要 Qwen3-VL 32B；小型编码器需要 Plato Key，当前不替代） |
| 缺 VAE | 在对应功能版本里点「修改配置」，直接选择 VAE 文件；不需要平铺复制 |
| 生图报错 / 模型加载失败 | 如果是普通 ComfyUI NVFP4 H3-Image 主模型，Tela 不支持；改用 [MODELS.md](MODELS.md) 列出的 Tela 支持版本（INT8 / INT4 / NVFP4） |
| NVFP4 无法启动 | NVFP4 只支持 Blackwell（RTX 50 系 / RTX PRO 6000 / GB10）；RTX 30/40 请用 INT8 或 INT4，并确认主模型和文本编码器配套 |
| 引擎启动慢 | 首次加载权重需要 30–120 秒，看「引擎日志」确认进度 |
| 分镜提交提示引擎与页面模型不一致 | 分镜页使用首尾帧或参考图当前选中的版本；回到当前分镜页启动引擎后再提交 |
| 分镜任务报 checkpoint not found 或默认预设缺失 | 旧版 Tela 0.5.26 的新多镜 HTTP 接口可能在逐镜渲染时回退到默认预设；升级 Tela 到 0.6.0 或更高版本 |
| 旧配置迁移后不能启动 | 打开功能「修改配置」，核对文件并勾选迁移确认，保存后再试 |
| 图生图报 `video VAE encoder not found` | 打开图生图功能的「修改配置」，在「图生图」当前版本中选择 H3 视频 VAE（图片 VAE 不能替代） |
| 视频报 `video VAE decoder not found` | 更新插件；确认对应视频功能的版本里选了有效的视频 VAE。插件现在会把同一文件同时作为编码器和解码器传给 Tela |
| `local file paths are not allowed over HTTP for 'audio'` | 这是 Tela 0.5.22+ 对 multipart `audio` 字段的处理变化；更新插件后视频任务会通过 `options` 传音频模式 |
| DSH 本地生图 / 改图开关打不开 | 文生图和图生图必须各有一个校验通过的当前版本；打开这两个页面的「修改配置」查看具体错误 |
| 改了引擎/模型不生效 | 在功能里选择/保存版本；生成前会自动切换，也可点摘要里的「切换并重启」 |
| 想清理填写的内容 | 顶栏「清空草稿」会清掉功能表单、人物替换和分镜页的生成结果，以及已完成/已失败的超分任务记录；正在执行或排队中的人物替换 / 分镜任务保留，配置和已生成的文件不动 |
| 想释放 C 盘空间 | 模型、缓存、输出已经都在安装目录下；如以前留过 `C:\Users\<你>\.cache\tela` 可自行删除 |

模型地址完整见 [MODELS.md](MODELS.md)；更多实现细节见 `DETAIL.md`，排错手册见 `AGENT.md`。面板顶栏的「说明文档」「模型下载」「致谢」也能看到说明、下载地址和项目链接。
