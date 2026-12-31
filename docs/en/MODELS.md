# Model download links (Tela Workbench)

> English | [中文](../MODELS.md)

This page lists the model files used by each Tela Workbench feature. Model files are published upstream and are not distributed with this plugin; follow their respective licenses.

- **Mirror link**: `hf-mirror.com` (Hugging Face mirror)
- **Hugging Face link**: `huggingface.co`
- The two links on the same row are mirrors of the same file; download either one.
- You can also download from ModelScope yourself, but some repositories there are only the original or community-quantized ones, and third-party ComfyUI quantized packages are not guaranteed to be Tela-compatible; use the publishers and file names listed on this page as the reference.
- **Do not rename the files.** Except for the TaoMate-RefVSR 2K latent upscaler, which is identified by weight contents (`spatial_residual.*`) rather than by filename, the plugin and Tela normally rely on these file names for model roles and quantization types.
- The `model\...` paths below are suggested directories (the default is `<tela installation folder>\model\`); the plugin does not require a scanned directory, and compatible files from ComfyUI or any other location can also be selected directly in **Model configuration**.

> In this document, "Tela-supported" is defined by the [official Tela model documentation](https://github.com/sfumato-ai/tela/blob/main/docs/cli.md). Model links point to the official repositories and their `hf-mirror.com` mirrors.

## Choose a VRAM tier first

| GPU / VRAM | Recommended tier | Notes |
|---|---|---|
| RTX 30 / 40 / 50, around 24 GB | **INT8** | Best image quality and largest files; 16 GB can also run some jobs |
| RTX 30 / 40 / 50, 16 GB or lower | **INT4 (W4A8)** | Sfumato 4-bit weights with lower VRAM use |
| RTX 50-series Blackwell / RTX PRO 6000 / GB10 | **NVFP4** available | You must use the Sfumato Tela-calibrated versions listed on this page; RTX 30/40 cannot run NVFP4 |

Within a set, the main model and text encoder must match:

- INT8 main model + `qwen3vl_32b_minimax_h3_int8_convrot.safetensors`
- INT4 (W4A8) main model + `qwen3vl_32b_minimax_h3_int4.safetensors`
- NVFP4 main model + `qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` (Blackwell only)
- The VAEs are shared across all three sets; LoRA is optional.
- Ideogram 4.6 is a separate set: `ideogram_4.6_int8_convrot.safetensors` + `qwen3vl_8b_int8_convrot.safetensors` + `flux2-vae.safetensors`. Do not mix it with H3-Image files.
- EverWorld-Omni Turbo has its own INT8 ConvRot pruned main model (19.68 GiB) and reuses the H3 Qwen3-VL 32B text encoder and video/audio VAEs. It is not a substitute for INT4/NVFP4 models and does not use LoRA.

## ⚠ Special notes on "Text to image / Image edit" image models

**Ordinary ComfyUI / Comfy-Org NVFP4 H3-Image main models cannot be used with Tela.**

- For example, `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors` in `Comfy-Org/MiniMax-H3-Image`, as well as various community ComfyUI image-generation packages with NVFP4 in their names, are intended for ComfyUI and are not Tela-supported weights.
- Do not use a file just because its name also contains `nvfp4`; Tela's NVFP4 supports only the H3-Image NVFP4 models **calibrated by Sfumato for Tela** listed below, and they can run only on Blackwell GPUs.
- The Comfy-Org H3-Image **INT8 convrot** main model is on the Tela-supported list and can be used; do not confuse it with Comfy-Org's NVFP4 package.
- H3-Image Text to image / Image edit versions must select an **H3-Image** main model; Ideogram 4.6 versions use their own main model; Redraw uses a **Ref2VA** main model + Image VAE.
- The image VAE must be a 2D image VAE; you cannot use a video VAE or an audio VAE.
- The plugin's file-name role check when editing a configuration can only tell that a file is not an obviously wrong type; it cannot determine whether a Tela quantization format is compatible. Rely on the files listed on this page and the official Tela list.

## Shared models: Text encoder

Put these models in `model\text_encoders\` (or select an existing path directly in the version).

| Purpose | Source → file | Directory | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|---|
| Text encoder · INT8 (default) | `Comfy-Org/MiniMax-H3` → `text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors` (27.14 GB) | `model\text_encoders\` | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors) |
| Text encoder · INT4 (low memory) | `sfumato-ai/MiniMax-H3-INT4` → `text_encoders/qwen3vl_32b_minimax_h3_int4.safetensors` (14.73 GB) | `model\text_encoders\` | [Mirror](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_int4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_int4.safetensors) |
| Text encoder · NVFP4-AWQ (Blackwell only) | `Comfy-Org/MiniMax-H3` → `text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` (15.69 GB) | `model\text_encoders\` | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors) |
| Text encoder · Ideogram 4.6 (Qwen3-VL 8B) | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `text_encoders/qwen3vl_8b_int8_convrot.safetensors` (8.8 GB) | `model\text_encoders\` | [Mirror](https://hf-mirror.com/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/text_encoders/qwen3vl_8b_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/text_encoders/qwen3vl_8b_int8_convrot.safetensors) |

> First/Last frame, Reference, EverWorld-Omni, Redraw, Person replacement, Scene replacement, and H3-Image Text to image/Image edit all need a Qwen3-VL 32B text encoder; smaller encoders also need a Plato Key, which the plugin does not currently substitute. Ideogram 4.6 always uses the Qwen3-VL 8B encoder above and does not need a Plato Key.

## Shared models: VAE

Put these models in `model\vae\`.

| Purpose | Source → file | Directory | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|---|
| Video VAE | `Comfy-Org/MiniMax-H3` → `vae/minimax_h3_video_vae_int8_convrot.safetensors` | `model\vae\` | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_video_vae_int8_convrot.safetensors) |
| Audio VAE | `Comfy-Org/MiniMax-H3` → `vae/minimax_h3_audio_vae_fp32.safetensors` | `model\vae\` | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/vae/minimax_h3_audio_vae_fp32.safetensors) |
| Image VAE (recommended, 2D) | `ostris/ostris_h3_image_vae` → `ostris_h3_image_vae_fp16.safetensors` | `model\vae\` | [Mirror](https://hf-mirror.com/ostris/ostris_h3_image_vae/resolve/main/ostris_h3_image_vae_fp16.safetensors) | [Hugging Face](https://huggingface.co/ostris/ostris_h3_image_vae/resolve/main/ostris_h3_image_vae_fp16.safetensors) |
| Image VAE (official fallback, 2D) | `Comfy-Org/MiniMax-H3-Image` → `vae/minimax_h3_image_vae_fp16.safetensors` | `model\vae\` | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3-Image/resolve/main/vae/minimax_h3_image_vae_fp16.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3-Image/resolve/main/vae/minimax_h3_image_vae_fp16.safetensors) |
| Flux.2 VAE · Ideogram 4.6 | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `vae/flux2-vae.safetensors` (321 MB) | `model\vae\` | [Mirror](https://hf-mirror.com/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/vae/flux2-vae.safetensors) | [Hugging Face](https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/vae/flux2-vae.safetensors) |

- Video and audio VAEs are used for video generation (First/Last frame, Reference, EverWorld-Omni, Storyboards, Person replacement/Scene replacement).
- Regular video features pass the selected Video VAE to Tela as both encoder and decoder; decode precision is chosen by file name (int8 / int4 / fp16). Files can stay in nested ComfyUI directories; the plugin passes absolute paths.
- Image VAEs are used for H3-Image Text to image, Image edit, and Redraw. The Ostris version is Tela's recommended option, and the official version is the automatic fallback; choose either one. Ideogram 4.6 uses the Flux.2 VAE above and cannot share the H3 Image VAE.

## Main models: First/Last frame / Storyboard (FL2VA)

Put these models in `model\diffusion_models\`. This is the FL2VA series.

| Tier / Source | File | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|
| INT8 · `Comfy-Org/MiniMax-H3` | `minimax_h3_fl2va_pruned_int8_convrot.safetensors` (21 GB) | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors) |
| INT4/W4A8 · `sfumato-ai/MiniMax-H3-INT4` | `minimax-h3-fl2va-int4.safetensors` (11.78 GB) | [Mirror](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-fl2va-int4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-fl2va-int4.safetensors) |
| NVFP4 · `sfumato-ai/MiniMax-H3-NVFP4` (Blackwell only) | `minimax-h3-fl2va-nvfp4.safetensors` (12.83 GB) | [Mirror](https://hf-mirror.com/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-fl2va-nvfp4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-fl2va-nvfp4.safetensors) |

Optional LoRA (in `model\loras\`): `pika_h3_flex_fl2va_v1_bf16.safetensors`. You can run without LoRA. When using a LoRA with an INT4/NVFP4 main model, use the corresponding application method described by Tela; if you are not familiar with it, run without LoRA first.

## Main models: Reference / Storyboard / Redraw (Ref2VA)

Put these models in `model\diffusion_models\`. This is the Ref2VA series.

| Tier / Source | File | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|
| INT8 · Tela official base · `Comfy-Org/MiniMax-H3` | `minimax_h3_ref2va_pruned_int8_convrot.safetensors` (21 GB) | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors) |
| INT8 · Singularity community edition · `WarmBloodAban/Minimax-h3_Singularity` | `Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors` (21 GB) | [Mirror](https://hf-mirror.com/WarmBloodAban/Minimax-h3_Singularity/resolve/main/Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors) | [Hugging Face](https://huggingface.co/WarmBloodAban/Minimax-h3_Singularity/resolve/main/Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors) |
| INT4/W4A8 · `sfumato-ai/MiniMax-H3-INT4` | `minimax-h3-ref2va-int4.safetensors` (11.77 GB) | [Mirror](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-ref2va-int4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-ref2va-int4.safetensors) |
| NVFP4 · `sfumato-ai/MiniMax-H3-NVFP4` (Blackwell only) | `minimax-h3-ref2va-nvfp4.safetensors` (12.83 GB) | [Mirror](https://hf-mirror.com/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-ref2va-nvfp4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-ref2va-nvfp4.safetensors) |

- **Reference**: select one Ref2VA main model; for INT8, choose either the official base version or the Singularity version.
- **Redraw**: use a Ref2VA main model + Image VAE; it does not use an H3-Image main model.
- Optional LoRA (in `model\loras\`): `pika_h3_flex_ref2va_v1_bf16.safetensors`.

## Main models: EverWorld-Omni Turbo

This is the EverWorld-Omni-1.0 unified checkpoint, not an FL2VA / Ref2VA main model. It reuses the H3 shared text encoder and video/audio VAEs above and needs no LoRA. Requires Tela 0.6.2 or newer.

| Tier / Source | File | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|
| Turbo · 6-step · INT8 ConvRot (recommended) · `EverWorld/EverWorld-Omni-1.0-ComfyUI` | `diffusion_models/everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors` (19.68 GiB) | [Mirror](https://hf-mirror.com/EverWorld/EverWorld-Omni-1.0-ComfyUI/resolve/main/diffusion_models/everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI/resolve/main/diffusion_models/everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors) |

- Place it in `model\diffusion_models\` (or leave it in ComfyUI's `models\diffusion_models\`); do not rename it. The in-app **Model downloads** page also lists this file.
- Configure it on the **EverWorld-Omni** page: keep the version type **Omni Turbo (Compose2VA)**, select the file above as the main model, then select the H3 text encoder and video/audio VAEs. The page has no LoRA field; model validation accepts only a main model whose filename contains both `everworld` and `omni`.
- **Do not stack external LightX2V / PDD Turbo LoRAs**: the Turbo checkpoint is already distilled for the 6-step `lcm` recipe with CFG 1.0 and manual Sigma. The plugin pre-fills `lcm`, CFG 1.0, and `knots=1.0,0.972972973,0.923076923,0.8,0.571428571,0.333333333,0.0`, and forces `--lora none`.
- This plugin defaults to and targets the 6-step Turbo file. The upstream repository also provides a Base 50-step version and an FP8 scaled fallback; those need their own sampling configuration, and the plugin does not pre-fill recipes for them.
- Supports all six official input forms, and only the prompt is required: no references use the H3 three-section format, references only use the H3 six-section format, and a first frame + references use the Compose2VA Director single paragraph (do not call the first frame `<Picture 1>`, and reference images start at `<Picture 1>`). See [INSTALL.md](INSTALL.md).
- **License:** the upstream weight license excludes the EU, UK, Republic of Korea, and the USA; read the [weight license](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI/blob/main/LICENSE) before downloading. The workflow JSONs and code are Apache-2.0.

## Main models: Person replacement / Scene replacement

Put these models in `model\diffusion_models\`.

| Feature / Tier | Source → file | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|
| Person replacement · INT8 (recommended) | `Viggle/Viggle-Remake` → `int8/viggle_remake_swap_pruned_int8_convrot.safetensors` | [Mirror](https://hf-mirror.com/Viggle/Viggle-Remake/resolve/main/int8/viggle_remake_swap_pruned_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/Viggle/Viggle-Remake/resolve/main/int8/viggle_remake_swap_pruned_int8_convrot.safetensors) |
| Scene replacement · INT8 (recommended) | `Viggle/Viggle-Remake` → `int8/viggle_remake_edit_pruned_int8_convrot.safetensors` | [Mirror](https://hf-mirror.com/Viggle/Viggle-Remake/resolve/main/int8/viggle_remake_edit_pruned_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/Viggle/Viggle-Remake/resolve/main/int8/viggle_remake_edit_pruned_int8_convrot.safetensors) |
| Person replacement · INT4/W4A8 | `sfumato-ai/Viggle-Remake-INT4` → `dit/viggle-remake-swap-int4.safetensors` | [Mirror](https://hf-mirror.com/sfumato-ai/Viggle-Remake-INT4/resolve/main/dit/viggle-remake-swap-int4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/Viggle-Remake-INT4/resolve/main/dit/viggle-remake-swap-int4.safetensors) |
| Scene replacement · INT4/W4A8 | `sfumato-ai/Viggle-Remake-INT4` → `dit/viggle-remake-edit-int4.safetensors` | [Mirror](https://hf-mirror.com/sfumato-ai/Viggle-Remake-INT4/resolve/main/dit/viggle-remake-edit-int4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/Viggle-Remake-INT4/resolve/main/dit/viggle-remake-edit-int4.safetensors) |
| Person replacement · NVFP4 (Blackwell only) | `sfumato-ai/Viggle-Remake-NVFP4` → `dit/viggle-remake-swap-nvfp4.safetensors` | [Mirror](https://hf-mirror.com/sfumato-ai/Viggle-Remake-NVFP4/resolve/main/dit/viggle-remake-swap-nvfp4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/Viggle-Remake-NVFP4/resolve/main/dit/viggle-remake-swap-nvfp4.safetensors) |
| Scene replacement · NVFP4 (Blackwell only) | `sfumato-ai/Viggle-Remake-NVFP4` → `dit/viggle-remake-edit-nvfp4.safetensors` | [Mirror](https://hf-mirror.com/sfumato-ai/Viggle-Remake-NVFP4/resolve/main/dit/viggle-remake-edit-nvfp4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/Viggle-Remake-NVFP4/resolve/main/dit/viggle-remake-edit-nvfp4.safetensors) |

Person replacement/Scene replacement also need a text encoder, a video VAE, and an audio VAE; for the first setup, just choose the INT8 row. If a Hugging Face page requires accepting a license, log in on the page and accept it first.

## Main models: Text to image / Image edit (H3-Image)

Put these models in `model\diffusion_models\`. The three below are the H3-Image main models supported by Tela. **The NVFP4 option applies only to Blackwell.**

| Tier / Source | File | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|
| INT8 · `Comfy-Org/MiniMax-H3-Image` | `minimax_h3_image_pruned_int8_convrot.safetensors` (21 GB) | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3-Image/resolve/main/diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3-Image/resolve/main/diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors) |
| INT4/W4A8 · `sfumato-ai/MiniMax-H3-INT4` | `minimax-h3-image-int4.safetensors` (11.78 GB) | [Mirror](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-image-int4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/resolve/main/dit/minimax-h3-image-int4.safetensors) |
| NVFP4 · `sfumato-ai/MiniMax-H3-NVFP4` (Blackwell only) | `minimax-h3-image-nvfp4.safetensors` (12.83 GB) | [Mirror](https://hf-mirror.com/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-image-nvfp4.safetensors) | [Hugging Face](https://huggingface.co/sfumato-ai/MiniMax-H3-NVFP4/resolve/main/dit/minimax-h3-image-nvfp4.safetensors) |

**Do not use:** `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors` from `Comfy-Org/MiniMax-H3-Image` (ordinary ComfyUI NVFP4) or any community ComfyUI NVFP4 image-generation weights. They are not on the Tela-supported list. For NVFP4 H3-Image, use only the `sfumato-ai/MiniMax-H3-NVFP4` file in the table above, and only on Blackwell GPUs.

Text to image and Image edit are two independent model configuration pages. Both need a [text encoder](#shared-models-text-encoder) and an [Image VAE](#shared-models-vae), and LoRA can be set separately. **H3-Image Image edit (with reference images) also needs an H3 video VAE** to encode input images; select it in the "Video VAE" field of the Image edit version (`minimax_h3_video_vae_int8_convrot.safetensors` or the fp16 version both work, and files in nested ComfyUI subfolders can also be selected). The Text to image version does not need a Video VAE; if Image edit is missing a Video VAE, Tela's latent reference-image editing reports `video VAE encoder not found`. Ideogram 4.6 does not need a Video VAE.

## Main models: Text to image / Image edit (Ideogram 4.6)

Put these models in `model\diffusion_models\`. Ideogram 4.6 is a separate image model family: use it with the Qwen3-VL 8B text encoder, the Flux.2 VAE, and Tela's built-in tokenizer. Do not mix it with the 32B H3-Image encoder or the H3 Image VAE. Accept the model license on Hugging Face before downloading.

| Tier / Source | File | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|
| INT8 ConvRot (recommended) · `ideogram-ai/Ideogram-4.6-dev-Comfy` | `ideogram_4.6_int8_convrot.safetensors` (9.0 GB) | [Mirror](https://hf-mirror.com/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/diffusion_models/ideogram_4.6_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/diffusion_models/ideogram_4.6_int8_convrot.safetensors) |
| BF16 (80GB VRAM, optional) · `ideogram-ai/Ideogram-4.6-dev-Comfy` | `ideogram_4.6_bf16.safetensors` (18 GB) | [Mirror](https://hf-mirror.com/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/diffusion_models/ideogram_4.6_bf16.safetensors) | [Hugging Face](https://huggingface.co/ideogram-ai/Ideogram-4.6-dev-Comfy/resolve/main/diffusion_models/ideogram_4.6_bf16.safetensors) |

Both Text to image and Image edit can use the **Ideogram 4.6** model type; Image edit supports up to 16 reference images. See Tela's [ideogram-4.6.md](https://github.com/sfumato-ai/tela/blob/main/skills/tela/models/ideogram-4.6.md).

## Upscale: RelayVSR 2x (optional)

Put models in `model\upscale_models\` and the VAE in `model\vae\`. The model version in the Upscale feature needs both a model and a matching VAE (2x with 2x).

| Purpose | Source → file | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|
| Upscale model | `Comfy-Org/RelayVSR` → `diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors` | [Mirror](https://hf-mirror.com/Comfy-Org/RelayVSR/resolve/main/diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/RelayVSR/resolve/main/diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors) |
| Upscale VAE | `Comfy-Org/RelayVSR` → `vae/relayvsr_flash_vae_x2_fp32.safetensors` | [Mirror](https://hf-mirror.com/Comfy-Org/RelayVSR/resolve/main/vae/relayvsr_flash_vae_x2_fp32.safetensors) | [Hugging Face](https://huggingface.co/Comfy-Org/RelayVSR/resolve/main/vae/relayvsr_flash_vae_x2_fp32.safetensors) |

## Upscale: TaoMate-RefVSR 2K (optional)

TaoMate-RefVSR 2K is a model version type in the Upscale feature, not a separate image or video main model: it reuses the Ref2VA main model, Qwen3-VL 32B text encoder, H3 Video VAE, and H3 Audio VAE above, plus the two files below. The Upscale version needs at least one TaoMate adapter LoRA.

| Purpose | Source → file | Suggested location | Mirror (HF mirror) | Hugging Face |
|---|---|---|---|---|
| TaoMate adapter LoRA | `TaoLiveAIGC/TaoMate-RefVSR` → `adapter.safetensors` (about 2.48 GB, strength 1.0 recommended) | `model\loras\TaoMate-RefVSR\` | [Mirror](https://hf-mirror.com/TaoLiveAIGC/TaoMate-RefVSR/resolve/main/adapter.safetensors) | [Hugging Face](https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR/resolve/main/adapter.safetensors) |
| TaoMate latent upscaler | `TaoLiveAIGC/TaoMate-RefVSR` → `upsampler.safetensors` (about 1.4 GB) | `model\latent_upscale_models\TaoMate-RefVSR\` | [Mirror](https://hf-mirror.com/TaoLiveAIGC/TaoMate-RefVSR/resolve/main/upsampler.safetensors) | [Hugging Face](https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR/resolve/main/upsampler.safetensors) |

- The Upscale version needs a Ref2VA main model, text encoder, Video VAE, Audio VAE, latent upscaler, and at least one LoRA. The plugin recognizes the upscaler by `spatial_residual.*` tensor keys in its safetensors header, not by filename or folder; candidate scanning still only looks for filename matches under `latent_upscale_models`.
- Model validation requires at least one LoRA; when LoRAs are present but none of their filenames contain `adapter`, `TaoMate`, or `RefVSR`, it adds a warning (saving is still allowed), so confirm that no other LoRA was selected by mistake.
- On the Upscale page, TaoMate accepts video sources only, requires a prompt, and allows up to 9 reference images (1–4 recommended); it runs at a fixed ×2 with a two-step Euler refinement and preserves source audio.
- Tela natively supports TaoMate-RefVSR starting with 0.5.24; this plugin targets Tela 0.6.x and does not upgrade an existing Tela 0.6.2 installation.
- On INT4 / NVFP4 main models, the TaoMate adapter LoRA must use apply mode `branch`; an INT8 main model may use `fold`.
- **License warning:** the upstream project declares these weights for academic research and demonstration only, with no commercial use; read the repository's license notes before use ([LICENSE](https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR/blob/main/LICENSE)).

## Draft video mode (no new models)

Draft video mode needs no additional model files; it reuses the main model, text encoder, and video/audio VAEs already configured in the current First/Last frame, Reference, or EverWorld-Omni version (plus any configured LoRAs; EverWorld-Omni uses none). It requires a Tela `render` command that supports `--stop-after-step`, `--resume-step`, and `--stop-preview` (verified on Tela 0.6.0); the pass-1 preview is only a cache video and needs no extra weights.

## Optional: LoRA and DWD adapter

You can skip downloading these for your first successful run.

- First/Last frame / Storyboard 6-step LoRA: `Comfy-Org/MiniMax-H3` → `loras/pika_h3_flex_fl2va_v1_bf16.safetensors` ([Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/loras/pika_h3_flex_fl2va_v1_bf16.safetensors) / [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/loras/pika_h3_flex_fl2va_v1_bf16.safetensors))
- Reference / Storyboard 6-step LoRA: `Comfy-Org/MiniMax-H3` → `loras/pika_h3_flex_ref2va_v1_bf16.safetensors` ([Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3/resolve/main/loras/pika_h3_flex_ref2va_v1_bf16.safetensors) / [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3/resolve/main/loras/pika_h3_flex_ref2va_v1_bf16.safetensors))
- Pi-H3 1.5 DWD adapter (needed when the First/Last frame configuration selects the DWD type): `Lakonik/pi-H3` → `pi_h3_1_5_4step_dwd_adapter_int8_convrot.safetensors` or `pi_h3_1_5_2step_dwd_adapter_int8_convrot.safetensors` ([4-step Mirror](https://hf-mirror.com/Lakonik/pi-H3/resolve/main/pi_h3_1_5_4step_dwd_adapter_int8_convrot.safetensors) / [4-step Hugging Face](https://huggingface.co/Lakonik/pi-H3/resolve/main/pi_h3_1_5_4step_dwd_adapter_int8_convrot.safetensors); [2-step Mirror](https://hf-mirror.com/Lakonik/pi-H3/resolve/main/pi_h3_1_5_2step_dwd_adapter_int8_convrot.safetensors) / [2-step Hugging Face](https://huggingface.co/Lakonik/pi-H3/resolve/main/pi_h3_1_5_2step_dwd_adapter_int8_convrot.safetensors))

## Quick usage reference

1. First choose a VRAM tier and download the corresponding set of main model, text encoder, and VAE; when you need a particular feature, download its dedicated main model as well.
2. Put the files in the suggested directories above; they can also stay in their original ComfyUI directories. **Do not rename the files.**
3. Select the files one by one in **Model configuration**. **Do not select an H3-Image main model as Ref2VA, or a Ref2VA model as H3-Image.** On the EverWorld-Omni page, select `everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors`, not an FL2VA / Ref2VA main model.
4. If downloads are slow, use the "Mirror" links in the tables; when using the `hf` command, you can also set `$env:HF_ENDPOINT = "https://hf-mirror.com"` first.
5. When using tela's native commands, see the [Tela CLI documentation](https://github.com/sfumato-ai/tela/blob/main/docs/cli.md) for the model list source.
