# 模型下载地址（Tela 工作台）

本页列出 Tela 工作台各功能用到的模型文件。模型文件由上游发布，不随本插件分发；请遵守各自的许可证。

- **国内地址**：`hf-mirror.com`（Hugging Face 镜像）
- **国外地址**：`huggingface.co`
- 同一行两边是同一个文件的镜像，选一个下载即可。
- 也可以去魔搭上自行下载，不过魔搭上有些只是原版或社区量化仓库，第三方 ComfyUI 量化包不保证 Tela 兼容；请以本页列出的发布者和文件名为准。
- **文件名不要改**。除 TaoMate-RefVSR 2K 的潜空间放大器按权重内容（`spatial_residual.*`）识别而非文件名外，插件和 Tela 通常都依赖这些文件名判断角色和量化类型。
- 下面的 `model\...` 是建议目录（默认 `<tela 安装目录>\model\`）；插件不要求扫描目录，也可以直接在「模型配置」里选择 ComfyUI 或任意位置的兼容文件。

> 本文里的“Tela 支持”以 [Tela 官方模型说明](https://github.com/sfumato-ai/tela/blob/main/docs/cli.md) 为准。模型地址是官方仓库和其 `hf-mirror.com` 镜像。

## 先选显存档位

| 显卡 / 显存 | 推荐档位 | 说明 |
|---|---|---|
| RTX 30 / 40 / 50，24GB 左右 | **INT8** | 画质最好，文件最大；16GB 也能跑一部分任务 |
| RTX 30 / 40 / 50，16GB 或更低 | **INT4（W4A8）** | Sfumato 4-bit 权重，显存占用更低 |
| RTX 50 系 Blackwell / RTX PRO 6000 / GB10 | 可用 **NVFP4** | 必须使用本页列出的 Sfumato Tela 校准版；RTX 30/40 不能运行 NVFP4 |

同一套模型的主模型、文本编码器要配套：

- INT8 主模型 + `qwen3vl_32b_minimax_h3_int8_convrot.safetensors`
- INT4（W4A8）主模型 + `qwen3vl_32b_minimax_h3_int4.safetensors`
- NVFP4 主模型 + `qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors`（仅 Blackwell）
- VAE 三套通用；LoRA 是可选项。
- Ideogram 4.6 单独使用 `ideogram_4.6_int8_convrot.safetensors` + `qwen3vl_8b_int8_convrot.safetensors` + `flux2-vae.safetensors`，不能与 H3-Image 混用。
- EverWorld-Omni Turbo 使用自己的 INT8 ConvRot 剪枝主模型（19.68 GiB），复用 H3 的 Qwen3-VL 32B 文本编码器和视频/音频 VAE；它不是 INT4/NVFP4 的替代，也不使用 LoRA。

## ⚠ 「文生图 / 图生图」生图模型特别说明

**普通的 ComfyUI / Comfy-Org NVFP4 H3-Image 主模型不能用于 Tela。**

- 例如 `Comfy-Org/MiniMax-H3-Image` 里的 `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors`，以及社区里各种名字带 NVFP4 的 ComfyUI 生图包，都是给 ComfyUI 用的，不是 Tela 支持的权重。
- 不要因为文件名同样带 `nvfp4` 就直接拿来用；Tela 的 NVFP4 只支持下面列出的 **Sfumato 为 Tela 校准的** H3-Image NVFP4 模型，而且只能在 Blackwell 显卡上运行。
- Comfy-Org 的 H3-Image **INT8 convrot** 主模型在 Tela 支持清单里，可以使用；不要把它和 Comfy-Org 的 NVFP4 包混淆。
- H3-Image 类型的文生图 / 图生图必须选 **H3-Image** 主模型；Ideogram 4.6 类型使用自己的主模型；重绘使用 **Ref2VA** 主模型 + 图片 VAE。
- 图片 VAE 必须是 2D 图片 VAE，不能用视频 VAE 或音频 VAE。
- 插件改配置时的文件名角色检查只能判断文件不是明显选错类型；它不能判断 Tela 量化格式是否兼容。请以本页列出的文件和 Tela 官方清单为准。

## 公共模型：文本编码器

这些模型放在 `model\text_encoders\`（或直接在版本里选择现有路径）。

| 用途 | 来源 → 文件 | 放置目录 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|---|
| 文本编码器 · INT8（默认） | `Comfy-Org/MiniMax-H3` → `text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors`（27.14 GB） | `model\text_encoders\` | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors) |
| 文本编码器 · INT4（低内存） | `sfumato-ai/MiniMax-H3-INT4` → `text_encoders/qwen3vl_32b_minimax_h3_int4.safetensors`（14.73 GB） | `model\text_encoders\` | [国内](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_int4.safetensors) | [国外](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_int4.safetensors) |
| 文本编码器 · NVFP4-AWQ（仅 Blackwell） | `Comfy-Org/MiniMax-H3` → `text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors`（15.69 GB） | `model\text_encoders\` | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors) |
| 文本编码器 · Ideogram 4.6（Qwen3-VL 8B） | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `text_encoders/qwen3vl_8b_int8_convrot.safetensors`（8.8 GB） | `model\text_encoders\` | [国内](https://hf-mirror.com/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/text_encoders/qwen3vl_8b_int8_convrot.safetensors) | [国外](https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/text_encoders/qwen3vl_8b_int8_convrot.safetensors) |

> 首尾帧、参考图、EverWorld-Omni、重绘、人物替换、场景替换和 H3-Image 文生图/图生图都需要 Qwen3-VL 32B 文本编码器；小型编码器还需要 Plato Key，当前插件不替代。Ideogram 4.6 固定使用 Qwen3-VL 8B 文本编码器（上表），不需要 Plato Key。

## 公共模型：VAE

这些模型放在 `model\vae\`。

| 用途 | 来源 → 文件 | 放置目录 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|---|
| 视频 VAE | `Comfy-Org/MiniMax-H3` → `vae/minimax_h3_video_vae_int8_convrot.safetensors` | `model\vae\` | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_int8_convrot.safetensors) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_int8_convrot.safetensors) |
| 音频 VAE | `Comfy-Org/MiniMax-H3` → `vae/minimax_h3_audio_vae_fp32.safetensors` | `model\vae\` | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors) |
| 图片 VAE（推荐，2D） | `ostris/ostris_h3_image_vae` → `ostris_h3_image_vae_fp16.safetensors` | `model\vae\` | [国内](https://hf-mirror.com/ostris/ostris_h3_image_vae/resolve/main/ostris_h3_image_vae_fp16.safetensors) | [国外](https://huggingface.co/ostris/ostris_h3_image_vae/resolve/main/ostris_h3_image_vae_fp16.safetensors) |
| 图片 VAE（官方备用，2D） | `Comfy-Org/MiniMax-H3-Image` → `vae/minimax_h3_image_vae_fp16.safetensors` | `model\vae\` | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3-Image/resolve/main/vae/minimax_h3_image_vae_fp16.safetensors) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3-Image/resolve/main/vae/minimax_h3_image_vae_fp16.safetensors) |
| Flux.2 VAE · Ideogram 4.6 | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `vae/flux2-vae.safetensors`（321 MB） | `model\vae\` | [国内](https://hf-mirror.com/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/vae/flux2-vae.safetensors) | [国外](https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/vae/flux2-vae.safetensors) |

- 视频、音频 VAE 用于视频生成（首尾帧、参考图、EverWorld-Omni、分镜剧本、人物替换/场景替换）。
- 普通视频功能会把选中的视频 VAE 同时传给 Tela 的编码器和解码器；解码精度按文件名选择（int8 / int4 / fp16）。文件可以留在 ComfyUI 的嵌套目录里，插件会传绝对路径。
- 图片 VAE 用于 H3-Image 文生图、图生图和重绘。Ostris 版是 Tela 推荐项，官方版是自动回退项；两个二选一即可。Ideogram 4.6 使用 Flux.2 VAE（上表），不能与 H3 图片 VAE 混用。

## 主模型：首尾帧 / 分镜剧本（FL2VA）

这些模型放在 `model\diffusion_models\`。这是 FL2VA 系列。

| 档位 / 来源 | 文件 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|
| INT8 · `Comfy-Org/MiniMax-H3` | `minimax_h3_fl2va_pruned_int8_convrot.safetensors`（21 GB） | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors) |
| INT4/W4A8 · `sfumato-ai/MiniMax-H3-INT4` | `minimax-h3-fl2va-int4.safetensors`（11.78 GB） | [国内](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-fl2va-int4.safetensors) | [国外](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-fl2va-int4.safetensors) |
| NVFP4 · `sfumato-ai/MiniMax-H3-NVFP4`（仅 Blackwell） | `minimax-h3-fl2va-nvfp4.safetensors`（12.83 GB） | [国内](https://hf-mirror.com/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-fl2va-nvfp4.safetensors) | [国外](https://huggingface.co/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-fl2va-nvfp4.safetensors) |

可选 LoRA（放 `model\loras\`）：`pika_h3_flex_fl2va_v1_bf16.safetensors`。不加 LoRA 也能运行。INT4/NVFP4 主模型配 LoRA 时需要按 Tela 的说明使用对应应用方式；不熟悉时先不加 LoRA。

## 主模型：参考图 / 分镜剧本 / 重绘（Ref2VA）

这些模型放在 `model\diffusion_models\`。这是 Ref2VA 系列。

| 档位 / 来源 | 文件 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|
| INT8 · Tela 官方基础版 · `Comfy-Org/MiniMax-H3` | `minimax_h3_ref2va_pruned_int8_convrot.safetensors`（21 GB） | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors) |
| INT8 · Singularity 社区版 · `WarmBloodAban/Minimax-h3_Singularity` | `Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors`（21 GB） | [国内](https://hf-mirror.com/WarmBloodAban/Minimax-h3_Singularity/resolve/main/Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors) | [国外](https://huggingface.co/WarmBloodAban/Minimax-h3_Singularity/resolve/main/Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors) |
| INT4/W4A8 · `sfumato-ai/MiniMax-H3-INT4` | `minimax-h3-ref2va-int4.safetensors`（11.77 GB） | [国内](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-ref2va-int4.safetensors) | [国外](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-ref2va-int4.safetensors) |
| NVFP4 · `sfumato-ai/MiniMax-H3-NVFP4`（仅 Blackwell） | `minimax-h3-ref2va-nvfp4.safetensors`（12.83 GB） | [国内](https://hf-mirror.com/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-ref2va-nvfp4.safetensors) | [国外](https://huggingface.co/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-ref2va-nvfp4.safetensors) |

- **参考图**：选一个 Ref2VA 主模型；INT8 的官方基础版和 Singularity 版二选一。
- **重绘**：使用 Ref2VA 主模型 + 图片 VAE；它不使用 H3-Image 主模型。
- 可选 LoRA（放 `model\loras\`）：`pika_h3_flex_ref2va_v1_bf16.safetensors`。

## 主模型：EverWorld-Omni Turbo

这是 EverWorld-Omni-1.0 的统一 checkpoint，不是 FL2VA / Ref2VA 主模型。文本编码器、视频 VAE 和音频 VAE 复用上面的 H3 公共模型，不需要 LoRA。需要 Tela 0.6.2 或更高版本。

| 档位 / 来源 | 文件 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|
| Turbo · 6 步 · INT8 ConvRot（推荐） · `EverWorld/EverWorld-Omni-1.0-ComfyUI` | `diffusion_models/everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors`（19.68 GiB） | [国内](https://hf-mirror.com/EverWorld/EverWorld-Omni-1.0-ComfyUI/resolve/main/diffusion_models/everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors) | [国外](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI/resolve/main/diffusion_models/everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors) |

- 放在 `model\diffusion_models\`（也可以留在 ComfyUI 的 `models\diffusion_models\`）；文件名不要改。面板的「模型下载」也列出了这个文件。
- 在「EverWorld-Omni」页配置：版本类型保持「Omni Turbo（Compose2VA）」，主模型选上面的文件，再选 H3 文本编码器和视频/音频 VAE。这个页面没有 LoRA 字段；模型版本检查只接受文件名同时包含 `everworld` 和 `omni` 的主模型。
- **不要叠加外部 LightX2V / PDD Turbo LoRA**：Turbo 权重已按 6 步 `lcm`、CFG 1.0、手动 Sigma 蒸馏。插件默认预填 `lcm`、CFG 1.0、`knots=1.0,0.972972973,0.923076923,0.8,0.571428571,0.333333333,0.0`，并强制 `--lora none`。
- 本插件默认并面向 6 步 Turbo。上游仓库另提供 Base 50 步版本和 FP8 scaled 回退版；它们需要自行调整采样配置，插件没有为这些变体预填配方。
- 支持官方 6 种输入形态，只有提示词必填：无参考素材用 H3 三段式，仅参考素材用 H3 六段式，首帧 + 参考素材用 Compose2VA Director 单段（首帧不写成 `<Picture 1>`，参考图从 `<Picture 1>` 开始）。详见 [INSTALL.md](INSTALL.md)。
- **许可证：** 上游权重许可排除 EU、UK、韩国和美国；下载前请阅读[权重许可](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI/blob/main/LICENSE)。工作流 JSON 和代码使用 Apache-2.0。

## 主模型：人物替换 / 场景替换

这些模型放在 `model\diffusion_models\`。

| 功能 / 档位 | 来源 → 文件 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|
| 人物替换 · INT8（推荐） | `Viggle/Viggle-Remake` → `int8/viggle_remake_swap_pruned_int8_convrot.safetensors` | [国内](https://hf-mirror.com/Viggle/Viggle-Remake/resolve/main/int8/viggle_remake_swap_pruned_int8_convrot.safetensors) | [国外](https://huggingface.co/Viggle/Viggle-Remake/resolve/main/int8/viggle_remake_swap_pruned_int8_convrot.safetensors) |
| 场景替换 · INT8（推荐） | `Viggle/Viggle-Remake` → `int8/viggle_remake_edit_pruned_int8_convrot.safetensors` | [国内](https://hf-mirror.com/Viggle/Viggle-Remake/resolve/main/int8/viggle_remake_edit_pruned_int8_convrot.safetensors) | [国外](https://huggingface.co/Viggle/Viggle-Remake/resolve/main/int8/viggle_remake_edit_pruned_int8_convrot.safetensors) |
| 人物替换 · INT4/W4A8 | `sfumato-ai/Viggle-Remake-INT4` → `dit/viggle-remake-swap-int4.safetensors` | [国内](https://hf-mirror.com/sfumato-ai/Viggle-Remake-INT4/resolve/main/dit/viggle-remake-swap-int4.safetensors) | [国外](https://huggingface.co/sfumato-ai/Viggle-Remake-INT4/resolve/main/dit/viggle-remake-swap-int4.safetensors) |
| 场景替换 · INT4/W4A8 | `sfumato-ai/Viggle-Remake-INT4` → `dit/viggle-remake-edit-int4.safetensors` | [国内](https://hf-mirror.com/sfumato-ai/Viggle-Remake-INT4/resolve/main/dit/viggle-remake-edit-int4.safetensors) | [国外](https://huggingface.co/sfumato-ai/Viggle-Remake-INT4/resolve/main/dit/viggle-remake-edit-int4.safetensors) |
| 人物替换 · NVFP4（仅 Blackwell） | `sfumato-ai/Viggle-Remake-NVFP4` → `dit/viggle-remake-swap-nvfp4.safetensors` | [国内](https://hf-mirror.com/sfumato-ai/Viggle-Remake-NVFP4/resolve/main/dit/viggle-remake-swap-nvfp4.safetensors) | [国外](https://huggingface.co/sfumato-ai/Viggle-Remake-NVFP4/resolve/main/dit/viggle-remake-swap-nvfp4.safetensors) |
| 场景替换 · NVFP4（仅 Blackwell） | `sfumato-ai/Viggle-Remake-NVFP4` → `dit/viggle-remake-edit-nvfp4.safetensors` | [国内](https://hf-mirror.com/sfumato-ai/Viggle-Remake-NVFP4/resolve/main/dit/viggle-remake-edit-nvfp4.safetensors) | [国外](https://huggingface.co/sfumato-ai/Viggle-Remake-NVFP4/resolve/main/dit/viggle-remake-edit-nvfp4.safetensors) |

人物替换/场景替换还需要文本编码器、视频 VAE 和音频 VAE；首次配置选 INT8 那一行即可。如果 Hugging Face 页面要求同意许可证，请先在页面上完成登录和接受。

## 主模型：文生图 / 图生图（H3-Image）

这些模型放在 `model\diffusion_models\`。下面三种是 Tela 支持的 H3-Image 主模型。**NVFP4 选项只适用于 Blackwell。**

| 档位 / 来源 | 文件 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|
| INT8 · `Comfy-Org/MiniMax-H3-Image` | `minimax_h3_image_pruned_int8_convrot.safetensors`（21 GB） | [国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3-Image/resolve/main/diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors) | [国外](https://huggingface.co/Comfy-Org/MiniMax-H3-Image/resolve/main/diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors) |
| INT4/W4A8 · `sfumato-ai/MiniMax-H3-INT4` | `minimax-h3-image-int4.safetensors`（11.78 GB） | [国内](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-image-int4.safetensors) | [国外](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-image-int4.safetensors) |
| NVFP4 · `sfumato-ai/MiniMax-H3-NVFP4`（仅 Blackwell） | `minimax-h3-image-nvfp4.safetensors`（12.83 GB） | [国内](https://hf-mirror.com/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-image-nvfp4.safetensors) | [国外](https://huggingface.co/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-image-nvfp4.safetensors) |

**不要使用：** `Comfy-Org/MiniMax-H3-Image` 的 `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors`（普通 ComfyUI NVFP4）或任何社区 ComfyUI NVFP4 生图权重。它们不在 Tela 支持清单中。NVFP4 H3-Image 请只用上表的 `sfumato-ai/MiniMax-H3-NVFP4` 文件，并且只能用于 Blackwell 显卡。

文生图和图生图是两个独立的模型配置页，两者都需要 [文本编码器](#公共模型文本编码器) 和 [图片 VAE](#公共模型vae)，并可以分别设置 LoRA。**H3-Image 图生图（带参考图）还需要一个 H3 视频 VAE** 来编码输入图片；请在图生图版本的「视频 VAE」一栏选择它（`minimax_h3_video_vae_int8_convrot.safetensors` 或 fp16 版都可以，若文件在 ComfyUI 的嵌套子文件夹里也能选）。文生图版本不需要视频 VAE；图生图缺视频 VAE 时 Tela 的 latent 参考图编辑会报 video VAE encoder not found。Ideogram 4.6 不需要视频 VAE。

## 主模型：文生图 / 图生图（Ideogram 4.6）

这些模型放在 `model\diffusion_models\`。Ideogram 4.6 是独立图片模型家族，需配合 Qwen3-VL 8B 文本编码器、Flux.2 VAE 和内置 tokenizer 使用，不能与 H3-Image 的 32B 编码器或 H3 图片 VAE 混用。下载前需在 Hugging Face 接受模型许可证。

| 档位 / 来源 | 文件 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|
| INT8 ConvRot（推荐） · `ideogram-ai/Ideogram-4.6-dev-Comfy` | `ideogram_4.6_int8_convrot.safetensors`（9.0 GB） | [国内](https://hf-mirror.com/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/diffusion_models/ideogram_4.6_int8_convrot.safetensors) | [国外](https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/diffusion_models/ideogram_4.6_int8_convrot.safetensors) |
| BF16（80GB 显存，可选） · `ideogram-ai/Ideogram-4.6-dev-Comfy` | `ideogram_4.6_bf16.safetensors`（18 GB） | [国内](https://hf-mirror.com/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/diffusion_models/ideogram_4.6_bf16.safetensors) | [国外](https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/diffusion_models/ideogram_4.6_bf16.safetensors) |

文生图和图生图都可以把模型类型选为 **Ideogram 4.6**；图生图最多支持 16 张参考图。Tela 的 Ideogram 4.6 说明见 [ideogram-4.6.md](https://github.com/sfumato-ai/tela/blob/main/skills/tela/models/ideogram-4.6.md)。

## 超分：RelayVSR 2x（可选）

模型放 `model\upscale_models\`，VAE 放 `model\vae\`。超分功能的模型版本需要同时选择模型和匹配的 VAE（2x 配 2x）。

| 用途 | 来源 → 文件 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|
| 超分模型 | `Comfy-Org/RelayVSR` → `diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors` | [国内](https://hf-mirror.com/Comfy-Org/RelayVSR/resolve/main/diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors) | [国外](https://huggingface.co/Comfy-Org/RelayVSR/resolve/main/diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors) |
| 超分 VAE | `Comfy-Org/RelayVSR` → `vae/relayvsr_flash_vae_x2_fp32.safetensors` | [国内](https://hf-mirror.com/Comfy-Org/RelayVSR/resolve/main/vae/relayvsr_flash_vae_x2_fp32.safetensors) | [国外](https://huggingface.co/Comfy-Org/RelayVSR/resolve/main/vae/relayvsr_flash_vae_x2_fp32.safetensors) |

## 超分：TaoMate-RefVSR 2K（可选）

TaoMate-RefVSR 2K 在超分功能里是一种模型版本类型，不是单独的图片或视频主模型：它复用上面的 Ref2VA 主模型、Qwen3-VL 32B 文本编码器、H3 视频 VAE 和 H3 音频 VAE，再叠加下表两个文件。超分版本里至少需要选一个 TaoMate adapter LoRA。

| 用途 | 来源 → 文件 | 建议位置 | 国内（HF 镜像） | 国外（Hugging Face） |
|---|---|---|---|---|
| TaoMate adapter LoRA | `TaoLiveAIGC/TaoMate-RefVSR` → `adapter.safetensors`（约 2.48 GB，建议强度 1.0） | `model\loras\TaoMate-RefVSR\` | [国内](https://hf-mirror.com/TaoLiveAIGC/TaoMate-RefVSR/resolve/main/adapter.safetensors) | [国外](https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR/resolve/main/adapter.safetensors) |
| TaoMate latent upsampler | `TaoLiveAIGC/TaoMate-RefVSR` → `upsampler.safetensors`（约 1.4 GB） | `model\latent_upscale_models\TaoMate-RefVSR\` | [国内](https://hf-mirror.com/TaoLiveAIGC/TaoMate-RefVSR/resolve/main/upsampler.safetensors) | [国外](https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR/resolve/main/upsampler.safetensors) |

- 超分版本需要：Ref2VA 主模型、文本编码器、视频 VAE、音频 VAE、潜空间放大器和至少一个 LoRA。插件按放大器 safetensors 头里的 `spatial_residual.*` 张量键识别它，不依赖文件名或文件夹；候选扫描仍只在 `latent_upscale_models` 下按文件名查找。
- 模型校验要求至少一个 LoRA；已配置 LoRA 但文件名都不含 `adapter`、`TaoMate` 或 `RefVSR` 时会给出警告（仍可保存），请确认没有误用其它 LoRA。
- 超分页使用 TaoMate 时只接受视频源，需要填写提示词，可放最多 9 张参考图（建议 1–4 张）；固定 ×2、2 步 Euler 精修并保留源音频。
- Tela 0.5.24 起原生支持 TaoMate-RefVSR；本插件面向 Tela 0.6.x，不会升级已有的 Tela 0.6.2 安装。
- INT4 / NVFP4 主模型上的 TaoMate adapter LoRA 需要把应用方式选为 `branch`；INT8 主模型可以用 `fold`。
- **许可证警告：** 上游项目声明这两个权重仅供学术研究和演示、禁止商用；使用前请阅读仓库中的许可说明（[LICENSE](https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR/blob/main/LICENSE)）。

## 草稿-视频模式（不需要新模型）

草稿-视频模式不需要额外的模型文件；它复用首尾帧、参考图或 EverWorld-Omni 当前版本已经配置的主模型、文本编码器和视频/音频 VAE（以及该版本配置的 LoRA，若有；EverWorld-Omni 不使用 LoRA）。它要求 Tela 的 `render` 命令支持 `--stop-after-step`、`--resume-step` 和 `--stop-preview`（已在 Tela 0.6.0 上确认）；第 1 段预览只是缓存视频，不需要额外权重。

## 可选：LoRA 和 DWD 适配器

首次跑通可以先不下载这些。

- 首尾帧 / 分镜剧本 6 步 LoRA：`Comfy-Org/MiniMax-H3` → `loras/pika_h3_flex_fl2va_v1_bf16.safetensors`（[国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/loras/pika_h3_flex_fl2va_v1_bf16.safetensors) / [国外](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/loras/pika_h3_flex_fl2va_v1_bf16.safetensors)）
- 参考图 / 分镜剧本 6 步 LoRA：`Comfy-Org/MiniMax-H3` → `loras/pika_h3_flex_ref2va_v1_bf16.safetensors`（[国内](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/loras/pika_h3_flex_ref2va_v1_bf16.safetensors) / [国外](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/loras/pika_h3_flex_ref2va_v1_bf16.safetensors)）
- Pi-H3 1.5 DWD 适配器（首尾帧配置选 DWD 类型时需要）：`Lakonik/pi-H3` → `pi_h3_1_5_4step_dwd_adapter_int8_convrot.safetensors` 或 `pi_h3_1_5_2step_dwd_adapter_int8_convrot.safetensors`（[4 步国内](https://hf-mirror.com/Lakonik/pi-H3/resolve/main/pi_h3_1_5_4step_dwd_adapter_int8_convrot.safetensors) / [4 步国外](https://huggingface.co/Lakonik/pi-H3/resolve/main/pi_h3_1_5_4step_dwd_adapter_int8_convrot.safetensors)；[2 步国内](https://hf-mirror.com/Lakonik/pi-H3/resolve/main/pi_h3_1_5_2step_dwd_adapter_int8_convrot.safetensors) / [2 步国外](https://huggingface.co/Lakonik/pi-H3/resolve/main/pi_h3_1_5_2step_dwd_adapter_int8_convrot.safetensors)）

## 用法速查

1. 先确定显存档位，下载对应的一套主模型、文本编码器、VAE；需要某一个功能时再下载它的专用主模型。
2. 把文件放到上面的建议目录；也可以保留在 ComfyUI 原目录。**不要改文件名**。
3. 在「模型配置」里逐个选择文件。**不要把 H3-Image 主模型选成 Ref2VA，也不要把 Ref2VA 选成 H3-Image。** EverWorld-Omni 页要选 `everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors`，不是 FL2VA / Ref2VA 主模型。
4. 如果下载慢，使用表格里的“国内”链接；用 `hf` 命令时也可以先设 `$env:HF_ENDPOINT = "https://hf-mirror.com"`。
5. 用 Tela 原生命令时，模型清单来源见 [Tela CLI 文档](https://github.com/sfumato-ai/tela/blob/main/docs/cli.md)。
