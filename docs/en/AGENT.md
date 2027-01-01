# Configuration and troubleshooting manual for AI (Tela Workbench)

> English | [中文](../AGENT.md)

The reader is an **agent acting on behalf of the user**. Only verifiable facts, commands, and decision criteria are written here.
For human-oriented steps, see `INSTALL.md`; for model download links, see `MODELS.md`; for the panel API and implementation, see `DETAIL.md`.

The UI display name is **Tela Workbench**; the npm package name and client module ID are `dsh-tela`. The panel ID, right-side tab ID, API route, profile configuration filename, and draft localStorage key still use `dsh-tela-workbench`; do not change these internal identifiers, or profile configuration or draft data will be lost.

The UI uniformly calls model configuration pages "features"; internal code, configuration fields, and API parameters still use `page` / `pageId`.

---

## 1. What this plugin does

Brings local `tela` (the C++/CUDA inference engine for MiniMax-H3 / H3-Image / Ideogram 4.6) into DSH:
install/detect the engine, manage model versions per feature (explicit absolute paths + LoRA + parameters), start the engine, submit First/Last frame / Reference / EverWorld-Omni / Tela storyboard / Text to image / Image edit / Redraw / Person replacement / Scene replacement / Upscale (including TaoMate-RefVSR 2K) and draft video mode jobs, save finished clips and images, and manage the Video library and Image library.

UI entry points: the "Tela" icon in the left sidebar opens the main panel; the "Tela Workbench" button at the top of the conversation opens the same workbench in the right sidebar through `sidebarRight.openTab('tela-workbench')`. Registering the right-side tab type depends on the client plugin injecting `sidebarRightTabs` and `sidebarRight` (see "UI entry points and the right sidebar" in `DETAIL.md`).

The UI supports switching between Chinese and English: the language button at the top right of the panel toggles between `English` / `中文` and affects only the plugin panel, not DSH's language setting (do not call `locale.setLocale`); the left sidebar name is fixed to `Tela`. The language choice is stored in `localStorage['tela-workbench.lang.v1']`, and the English copy dictionary is embedded in `client.js` as `EN_DICT`; Chinese errors/status returned by the Host also go through the same translation pipeline (exact match + dynamic rules + fragment fallback), while filenames and paths are protected from rewriting.

In the English UI, new jobs' default filenames use English prefixes (`first-last-frame-`, `reference-`, `everworld-omni-`, `storyboard-`, `person-replacement-`, `scene-replacement-`, `long-video-`, `last-frame-`), while the Chinese UI uses `首尾帧-` / `参考图-` / `EverWorld-Omni-` / `分镜-` / `人物替换-` / `场景替换-` / `长视频-` / `尾帧-`; grouping/identifying jobs by name also recognizes the legacy prefixes `person-swap-` / `scene-change-` / `换人-` / `换场景-`. Relevant requests pass the current `lang` or default `name` to the Host, and the Host also names intermediate frames/merged files according to that language.

**Can already be done automatically**: downloading and installing tela (mirror-first, automatic retries for stalled chunks, reuse of verified cached archives), automatically installing ffmpeg/ffprobe, downloading cache directories, extracting the last frame, and merging videos.
**Still requires manual user action**: downloading model weights (**More → Model downloads** and `MODELS.md` provide domestic/international links), and selecting model files for a new version in the feature's **Model configuration**.

Side effects for the user (consent must be obtained first):
- Starting the engine uses VRAM and 10–20 GB of RAM and keeps the GPU fully loaded for several minutes; after an EverWorld-Omni engine starts, the plugin also submits a 5-frame text-only warm-up job (256×256, `audio=none`) and waits for it before reporting ready
- One-click installation downloads and writes to the chosen installation folder (an archive of about 500 MB, about 1.5 GB after extraction; ffmpeg is an archive of about 35 MB); both the tela download and the automatic ffmpeg install can be cancelled
- Writes the profile configuration `%DSH_PROFILE_DIR%\tela-workbench.json`
- Deleting finished clips really deletes files from disk
- Storyboards render 1–64 shots serially on one engine and may run for a long time
- Draft video mode and upscales (including TaoMate-RefVSR 2K) start independent `tela render` child processes, requiring exclusive GPU access; draft video mode stops an idle serve engine automatically on submit and refuses while active work is running; early-stop handoff writes a temporary latent (removed afterwards) and a pass-1 preview cache (viewable while the job record exists), and files older than 24 hours are pruned at plugin startup

---

## 2. Environment facts

Based on the user-selected **`<tela installation folder>`** (default example `D:\Tela`):

| Item | Value |
|---|---|
| Plugin configuration | `%DSH_PROFILE_DIR%\tela-workbench.json` |
| Engine binary | `<installation folder>\bin\tela.exe` (`TELA_WORKBENCH_EXE` overrides) |
| Model directory | `<installation folder>\model` (displays "Not set" when tela is not detected; does not automatically create a C: drive directory) |
| Output / input | `<installation folder>\output` / `<installation folder>\input` |
| Cache | `<installation folder>\cache`; spill is `<installation folder>\cache\spill` |
| Log / index | `<installation folder>\tela-workbench.log` / `library.json` |
| Model version configuration | `%DSH_PROFILE_DIR%\tela-workbench.json` → `schemaVersion: 2`, `pageConfigs` |
| Expansion Skills | `%DSH_PROFILE_DIR%\tela-prompt-profiles.json` (the full Skill array after saving) |
| Legacy fixed presets | `<installation folder>\presets\dsh-{fl2va,ref2va,viggle-swap,viggle-edit}.txt` (migration source only) |
| ffmpeg / ffprobe | `<installation folder>\bin\ffmpeg.exe` / `ffprobe.exe` |
| Service port | `127.0.0.1:8765` (`TELA_WORKBENCH_PORT` overrides) |
| Panel API prefix | `/api/tela-workbench` |

The plugin injects the child process environment: `TELA_MODELS=<model directory>`, `COMFYUI_MODELS=<comfyDir>` when a ComfyUI directory is set, `TELA_CACHE=<cache directory>`, and `TELA_SPILL_DIR=<spill directory>`, and prepends `<installation folder>\bin` to `PATH` (tela on Windows finds ffmpeg/ffprobe through PATH; currently targets 0.6.2, with storyboards requiring 0.6.0+ and EverWorld-Omni requiring 0.6.2+).

Without tela, the working directory falls back to `tela-workbench` under the profile; once tela is detected, it automatically switches to the installation folder.

---

## 3. Detection flow

### 3.1 Find tela

Order: `exe` in the profile configuration → the `TELA_WORKBENCH_EXE` environment variable → `where tela` (PATH) → common directories (`<installation folder>\bin`, `D:\tela\bin`, `%LOCALAPPDATA%\tela\bin`, `~\tela\bin`, etc.).
Run `tela --version` on the candidates; the first successful one is selected and written back to the configuration; `POST /scan` can trigger this manually.

### 3.2 Model version checks (replacing the old doctor model determination)

Environment detection is only responsible for finding tela / ffmpeg and reading their versions. Model availability is determined by explicit file validation for each feature version (`GET /model-config?page=<id>` or `modelPages` in `/state`):

- Each version must have the required roles (checkpoint, text encoder, video VAE, audio VAE; DWD versions use DWD Adapter instead of video VAE; RelayVSR / SeedVR2 upscales use upscaler + upscalerVae; TaoMate-RefVSR 2K upscales use checkpoint (Ref2VA), text encoder, video VAE, audio VAE, latentUpscaler, and at least one LoRA; EverWorld-Omni uses an Omni Turbo checkpoint, text encoder, video VAE, and audio VAE, and neither needs nor allows LoRAs)
- Files must use absolute paths, exist, and have readable safetensors headers
- Clearly wrong roles cannot be bypassed through confirmation; files with unrecognizable roles can be confirmed with a checkbox
- A TaoMate-RefVSR 2K latent upscaler is validated by the `spatial_residual.*` tensor keys in its safetensors header, not by filename or folder and not by requiring a `latent_upscale_models` parent; the LoRA should be the TaoMate adapter (`adapter.safetensors`, strength 1.0 recommended); at least one LoRA is required, and when LoRAs exist but none of their filenames contain `adapter` / `TaoMate` / `RefVSR`, validation only adds a warning and saving remains allowed (confirm no other LoRA was selected by mistake); LoRAs on INT4 / NVFP4 main models must use `branch`, while INT8 may use `fold`
- Migrated versions also carry `migrationPending` and require the user to check a confirmation
- The EverWorld-Omni main model filename must contain both `everworld` and `omni`; LoRAs on a `kind=omni` version are cleared during normalization; `/engine/start` or `/engine/ensure` returns 400 for an `omni` target when Tela is below 0.6.2
- Currently targets tela 0.6.2; storyboards require 0.6.0+; EverWorld-Omni requires 0.6.2+; below 0.5.20 → parameters may not match, so upgrade first

### 3.3 Verify the service

- `GET /api/tela-workbench/model-config?page=fl` to see the current version, default parameters, and per-version validation
- `GET /api/tela-workbench/state` to see `engine.status`, `engine.session`, `modelPages`, and `jobs` (storyboard jobs include `kind: 'storyboard'`, `shotsCount`, and `storyboardPipeline`)
- `POST /api/tela-workbench/engine/ensure { page: "fl" }`, then wait for `engine.status === "ready"`; failed configuration returns `code: "MODEL_CONFIG_INVALID"`

---

## 4. Model list (exact filenames)

Models can remain in their original directories (including nested ComfyUI directories), but their absolute paths must be explicitly selected in the feature's version configuration. Filenames affect role detection, so renaming them arbitrarily is not recommended; files that cannot be recognized can be confirmed by the user.

For complete domestic (`hf-mirror.com`) / international (`huggingface.co`) direct file links, see `docs/MODELS.md`.

### Main models

| Purpose | File | Size | Source |
|---|---|---|---|
| First/Last frame INT8 | `minimax_h3_fl2va_pruned_int8_convrot.safetensors` | 21 GB | `Comfy-Org/MiniMax-H3` → `diffusion_models/` |
| Reference INT8 (official base version) | `minimax_h3_ref2va_pruned_int8_convrot.safetensors` | 21 GB | `Comfy-Org/MiniMax-H3` → `diffusion_models/` |
| Reference INT8 (Singularity community version, choose either) | `Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors` | 21 GB | `WarmBloodAban/Minimax-h3_Singularity` |
| First/Last frame INT4 | `minimax-h3-fl2va-int4.safetensors` | 11.78 GB | `sfumato-ai/MiniMax-H3-INT4` → `dit/` |
| Reference INT4 | `minimax-h3-ref2va-int4.safetensors` | 11.77 GB | `sfumato-ai/MiniMax-H3-INT4` → `dit/` |
| First/Last frame NVFP4 (Blackwell only) | `minimax-h3-fl2va-nvfp4.safetensors` | 12.83 GB | `sfumato-ai/MiniMax-H3-NVFP4` → `dit/` |
| Reference NVFP4 (Blackwell only) | `minimax-h3-ref2va-nvfp4.safetensors` | 12.83 GB | `sfumato-ai/MiniMax-H3-NVFP4` → `dit/` |
| Text to image/Image edit INT8 (H3-Image) | `minimax_h3_image_pruned_int8_convrot.safetensors` | 21 GB | `Comfy-Org/MiniMax-H3-Image` → `diffusion_models/` |
| Text to image/Image edit INT4 (H3-Image) | `minimax-h3-image-int4.safetensors` | 11.78 GB | `sfumato-ai/MiniMax-H3-INT4` → `dit/` |
| Text to image/Image edit NVFP4 (H3-Image, Blackwell only) | `minimax-h3-image-nvfp4.safetensors` | 12.83 GB | `sfumato-ai/MiniMax-H3-NVFP4` → `dit/` |
| Text to image/Image edit INT8 ConvRot (Ideogram 4.6) | `ideogram_4.6_int8_convrot.safetensors` | 9.0 GB | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `diffusion_models/` |
| Text to image/Image edit BF16 (Ideogram 4.6, 80GB VRAM) | `ideogram_4.6_bf16.safetensors` | 18 GB | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `diffusion_models/` |
| EverWorld-Omni Turbo 6-step INT8 ConvRot | `everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors` | 19.68 GiB | `EverWorld/EverWorld-Omni-1.0-ComfyUI` → `diffusion_models/` |

#### EverWorld-Omni (T2VA / I2VA / FL2VA / Ref2VA / Compose2VA)

- The main model must be the Turbo INT8 ConvRot pruned file from `EverWorld/EverWorld-Omni-1.0-ComfyUI` (the exact filename above); it is not an FL2VA / Ref2VA main model.
- The text encoder, video VAE, and audio VAE reuse the H3 Qwen3-VL 32B encoder, `minimax_h3_video_vae_int8_convrot.safetensors`, and `minimax_h3_audio_vae_fp32.safetensors`; no LoRA is used.
- Do not stack external LightX2V / PDD Turbo LoRAs on Omni Turbo; the Turbo checkpoint is already distilled for the 6-step `lcm` recipe with CFG 1.0 and manual Sigma. Version defaults are `sampler=lcm`, `cfg=1.0`, `knots=1.0,0.972972973,0.923076923,0.8,0.571428571,0.333333333,0.0`, and `spark=on`, and startup forces `--lora none`.
- Requires Tela 0.6.2 or newer. The upstream repository also has a Base 50-step version and an FP8 scaled fallback; the plugin defaults to and validates the 6-step Turbo INT8 file, while other variants need their own sampling configuration.
- The upstream weight license excludes the EU, UK, Republic of Korea, and the USA; the user must read and accept the [weight license](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI/blob/main/LICENSE) before downloading. The workflow JSONs and code are Apache-2.0.

### H3-Image compatibility

- H3-Image main models supported by Tela are defined by `docs/MODELS.md` and Tela's official list: INT8 convrot from `Comfy-Org/MiniMax-H3-Image`, INT4/W4A8 from `sfumato-ai/MiniMax-H3-INT4`, and NVFP4 from `sfumato-ai/MiniMax-H3-NVFP4` (Blackwell only).
- **Ordinary ComfyUI / Comfy-Org NVFP4 H3-Image main models (such as `Comfy-Org/MiniMax-H3-Image` → `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors`, or community ComfyUI NVFP4 image-generation packs) cannot be used with Tela.**
- Tela quantization compatibility cannot be judged by filename role checks alone: the plugin may only confirm the "main model" role, while actual Tela loading still requires matching Tela weights.
- "Redraw" uses the Ref2VA main model + 2D Image VAE; "Text to image" and "Image edit" are now two independent `image` / `imgedit` model configuration pages, and each version's main model type can be **H3-Image** or **Ideogram 4.6**, with LoRA configured separately; an H3-Image Image edit version can additionally set a Video VAE to encode reference images. H3-Image and Ideogram files cannot be mixed, and neither can be mixed with Redraw.
- Ideogram 4.6 uses `ideogram_4.6_int8_convrot.safetensors` (or BF16) + `qwen3vl_8b_int8_convrot.safetensors` + `flux2-vae.safetensors`; it does not need a Video VAE, and its text encoder is Qwen3-VL 8B (not 32B).

### Viggle Remake main models

| Purpose | File | Source |
|---|---|---|
| Person replacement INT8 (recommended) | `viggle_remake_swap_pruned_int8_convrot.safetensors` | `Viggle/Viggle-Remake` → `int8/` |
| Scene replacement INT8 (recommended) | `viggle_remake_edit_pruned_int8_convrot.safetensors` | `Viggle/Viggle-Remake` → `int8/` |
| Person replacement / Scene replacement INT4 (optional) | `viggle-remake-swap-int4.safetensors` / `viggle-remake-edit-int4.safetensors` | `sfumato-ai/Viggle-Remake-INT4` → `dit/` |
| Person replacement / Scene replacement NVFP4 (optional, Blackwell only) | `viggle-remake-swap-nvfp4.safetensors` / `viggle-remake-edit-nvfp4.safetensors` | `sfumato-ai/Viggle-Remake-NVFP4` → `dit/` |

### Text encoders

| Paired with | File | Size | Source |
|---|---|---|---|
| INT8 main model | `qwen3vl_32b_minimax_h3_int8_convrot.safetensors` | 27.14 GB | `Comfy-Org/MiniMax-H3` → `text_encoders/` |
| INT4 main model | `qwen3vl_32b_minimax_h3_int4.safetensors` | 14.73 GB | `sfumato-ai/MiniMax-H3-INT4` → `text_encoders/` |
| NVFP4 main model (Blackwell only) | `qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` | 15.69 GB | `Comfy-Org/MiniMax-H3` → `text_encoders/` |
| Ideogram 4.6 (Qwen3-VL 8B) | `qwen3vl_8b_int8_convrot.safetensors` | 8.8 GB | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `text_encoders/` |

Each feature version stores its text encoder path separately. H3 video features (including EverWorld-Omni) need Qwen3-VL 32B; smaller encoders need a Plato Key, which the plugin currently does not support; such encoders should be reported as an error during version validation. Ideogram 4.6 always uses Qwen3-VL 8B; that is its dedicated encoder and needs no Plato Key.

### VAE

| Purpose | File | Source |
|---|---|---|
| Video | `minimax_h3_video_vae_int8_convrot.safetensors` | `Comfy-Org/MiniMax-H3` → `vae/` |
| Audio | `minimax_h3_audio_vae_fp32.safetensors` | Same as above |
| Image (needed only for still frames, recommended) | `ostris_h3_image_vae_fp16.safetensors` | `ostris/ostris_h3_image_vae` |
| Image (official fallback, 2D) | `minimax_h3_image_vae_fp16.safetensors` | `Comfy-Org/MiniMax-H3-Image` → `vae/` |
| Ideogram 4.6 | `flux2-vae.safetensors` | `ideogram-ai/Ideogram-4.6-dev-Comfy` → `vae/` |

### Upscale weights

- Model weights can be placed in any directory; upscale files can be entered directly as paths or selected from scanned model-directory candidates
- RelayVSR / SeedVR2 versions store the absolute paths of `upscaler` and `upscalerVae` separately; submission validates that their scales match
- RelayVSR's scale is stored in the checkpoint: 2x weights can only be paired with a 2x VAE; Upscale can be configured with RelayVSR, SeedVR2, or TaoMate-RefVSR 2K
- TaoMate-RefVSR 2K: `TaoLiveAIGC/TaoMate-RefVSR` → `adapter.safetensors` (about 2.48 GB; place in `model\loras\TaoMate-RefVSR\` as the required LoRA, strength 1.0 recommended) and `upsampler.safetensors` (about 1.4 GB; place in `model\latent_upscale_models\TaoMate-RefVSR\` as `latentUpscaler`); also needs a Ref2VA main model, Qwen3-VL 32B text encoder, Video VAE, and Audio VAE. Complete links are in `docs/MODELS.md`. Tela 0.5.24+ natively supports it; this plugin targets Tela 0.6.x and does not upgrade an existing Tela 0.6.2 installation. Use `branch` for LoRAs on INT4 / NVFP4 main models; INT8 may use `fold`. **The upstream project declares the weights for academic research and demonstration only, with no commercial use; read its license notes before use.**

### Acceleration LoRA (optional)

| Pipeline | File | Source |
|---|---|---|
| First/Last frame 6-step | `pika_h3_flex_fl2va_v1_bf16.safetensors` | `Comfy-Org/MiniMax-H3` → `loras/` |
| Reference 6-step | `pika_h3_flex_ref2va_v1_bf16.safetensors` | Same as above |
| First/Last frame comfy version | `pika_h3_flex_fl2va_comfy_bf16.safetensors` | `comfy/loras/` in `Pika-Labs/Pika-H3-Flex` |
| Reference comfy version | `pika_h3_flex_ref2va_comfy_bf16.safetensors` | Same as above |

LoRA paths in versions must be absolute. Without LoRA it is the original 25-step version, with the best quality but 3–4× slower.

Pi-H3 1.5 (DWD) also requires a DWD Adapter: `Lakonik/pi-H3` → `pi_h3_1_5_4step_dwd_adapter_int8_convrot.safetensors` (or the 2-step version); only `kind=dwd` versions need it.

---

## 5. File placement and validation rules

- **Runtime no longer relies on flat directories**: tela's flat VAE auto-discovery limitation does not affect this plugin, because the plugin passes each version's selected `--video-vae`, `--video-vae-decode`, `--audio-vae`, `--text-encoder`, etc. as explicit parameters to `tela serve` (or to `tela render` for Upscale)
- VAEs can be placed in any nested ComfyUI directory; the user only needs to select the corresponding file from the options in the version configuration
- The top of the model configuration page can scan the Tela model directory and, after adding a ComfyUI model directory, "Rescan"; every model file has a candidate dropdown, a "path input + Choose file" button, and also supports pasting an absolute path directly. Scanning does not exclude ordinary NVFP4 H3-Image main models, and the image-generation main model field displays a compatibility warning
- When migrating legacy presets, the finder recursively scans the tela and ComfyUI model roots and selects common files for each feature; files that cannot be found remain in the corresponding version and trigger errors until the user corrects them
- Legacy preset files themselves are not modified; they are migration sources, not runtime configuration
- In Tela 0.5.22+, multipart requests to `/v1/videos` prioritize the form fields `audio` / `audios` as audio reference assets. All of the plugin's video entry points share `submitJob`; the audio mode is sent through the `options` field (such as `audio=generate`) and audio assets are uploaded through `ref`; do not change the audio mode back to the `audio` field
- A TaoMate-RefVSR 2K latent upscaler may live in any folder and is validated by weight contents, but candidate scanning only looks for filename matches under `latent_upscale_models`. Its upscale submission also requires the serve engine to be stopped.
- An EverWorld-Omni main model can live in any directory, but its filename must contain both `everworld` and `omni`. It loads no LoRA; when starting an Omni engine the plugin passes `--preload-codecs off` and `--lora none` and, before reporting ready, submits a 5-frame, 256×256, `audio=none` text-only warm-up and waits for it (up to 120 seconds). The warm-up runs only when the plugin creates a new engine process; an adopted engine is not warmed

---

## 6. Model version configuration (schema 2)

The configuration lives in `%DSH_PROFILE_DIR%\tela-workbench.json`; each feature has an `activeVersionId` and `versions[]`. Version fields:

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

Related APIs:

- `GET /model-config?page=<fl|ref|omni|image|imgedit|repaint|remake|scene|upscale>`: returns versions, default parameters, per-version validation, scan candidates (`candidates`), and scan directories (`scanDirs`)
- `GET /model-candidates` / `POST /model-candidates`: return / force a rescan of model candidates; the ComfyUI model directory is saved through `POST /settings { comfyDir }`
- `POST /model-config/check`: same request body as save, only checks and does not write to disk; returns `version.validation`
- `POST /model-config/save`: saves the version; drafts/unvalidated versions are allowed and validation is returned. `confirmMigration`, `confirmRoles`, and `activate` are optional controls
- `POST /model-config/active`, `/model-config/delete`, `/model-config/duplicate`: version management; active/delete return 409 while jobs are running
- `/engine/start` or `/engine/ensure`: `{ page, versionId? }`; uses the feature's active version; model configuration errors return `MODEL_CONFIG_INVALID` and structured details
- `GET /image-tools` / `POST /image-tools { enabled }`: read / set the DSH local image generation and editing switch; enabling checks both `image` and `imgedit`

Legacy `presets\*.txt` can still be read by the legacy `/preset-config` / `/preset-save` compatibility endpoints, but the new UI does not call them; the legacy global `textEncoder` field is used only for migration. The current UI is: a **Model** dropdown on the toolbar + a three-level **Model configuration** dialog (feature → version → files/parameters); the DWD Adapter is shown in configuration and checked during engine preflight. Model version names are required and must be unique within the same feature.

Version renaming rules: `Pika FL2VA` / `Pika Ref2VA` automatically become `Pika H3`, `pi-H3 DWD` becomes `Pi H3`, and user-defined version names are kept.

A fresh installation writes an empty configuration directly (`schemaVersion: 2`, each feature's `versions` is empty) without pre-creating placeholder model versions; only legacy configurations need migration.

A TaoMate-RefVSR 2K upscale version has `kind: "taomate"`; its `files` use `checkpoint`, `textEncoder`, `videoVae`, `audioVae`, and `latentUpscaler`, and `loras` contains at least one TaoMate adapter.

An EverWorld-Omni version has `kind: "omni"`; its `files` use `checkpoint` (EverWorld-Omni main model), `textEncoder`, `videoVae`, and `audioVae`, and `loras` is empty (cleared during normalization); `scheduleMode` can be `sigma` or `steps`, defaulting to `sigma` with the Turbo recipe above; requires Tela 0.6.2+.

### Text to image / Image edit split and local image tools

- Legacy configurations have only one combined `image` page; on first load it is split automatically once. The original `image` page remains for Text to image; `imgedit` (Image edit) gets a copy of the current version, preserving the name and type and copying `checkpoint`, `textEncoder`, `imageVae`, the `videoVae` selected by the old version, parameters, `migrationPending`, and the corresponding confirmations, while clearing `loras` and generating a new version id. It is marked at the top level as `imageEditSplitDone: true`; if `imgedit` already has versions or the old image page is empty, nothing is copied, but the marker is still written. There is no "Copy from Text to image" button
- `image` (Text to image) no longer has a `videoVae` field; `videoVae` on `imgedit` (Image edit) and `repaint` remains an optional field for encoding reference images/base images
- `image` and `imgedit` versions support `kind: 'image'` (H3-Image) and `kind: 'ideogram'` (Ideogram 4.6); the Ideogram type validates its DiT, Qwen3-VL 8B, and Flux.2 VAE, and Image edit neither shows nor uses a Video VAE. Tela starts Ideogram versions with `--vae`; H3-Image still uses `--image-vae` / `--video-vae`.
- The DSH local image generation / editing switch corresponds to the top-level configuration `imageToolsEnabled` and the `GET/POST /image-tools` endpoints. When enabling, `checkImageToolsConfig` checks the current versions of both `image` and `imgedit`; only when both pass are `tela_generate_image` (Text to image) and `tela_edit_image` (Image edit) registered. Changing configuration on either page triggers a recheck, and on failure the `pageId` in the error points to the corresponding page

### Expansion Skills (AI expand)

- `promptProfiles` are feature-level "Expansion Skills" and are no longer called "presets". They are split into four groups: `fl` / `ref` / `omni` / `long`; users can create, modify, copy, and delete Skills; they are saved to `tela-prompt-profiles.json` in the profile directory. When the file does not exist, editable initial Skills are provided: `fl` / `ref` / `long` use "Standard H3 prompt expansion", while `omni` uses "EverWorld-Omni Director prompt expansion" (IDs `default-{fl,ref,omni,long}-standard`), written on the first save. Each group keeps at least one Skill. The EverWorld-Omni page does not always use the `omni` group: inputs without references use `fl` (H3 three-section), references only use `ref` (H3 six-section), and only a first frame + references use `omni` (Compose2VA Director).
- Standard H3 aligns with the official video skill [h3-prompt-writing](https://github.com/MiniMax-AI/MiniMax-H3/blob/main/skills/h3-prompt-writing/SKILL.md): field names/order, `[Shot N]`/time notation, reference tags, original-text retention, official English body rules, and so on. Both FL2VA and Ref2VA may use one or more shots (later shots use `[Shot N]`). The standard Skill does not preset plugin-defined optional requirements; old plugin default requirements (such as `fl-time-beats`) are cleaned up when the default Skill is read, while custom Skills are preserved.
- For every video mode, expanded prompt prose is fixed to English (quoted narration, dialogue, signage, and on-screen text stay verbatim); requirement items/extra requirements in custom Skills can adjust content, style, and shot preference, but cannot override the prose language, H3 field names, structure, tags, time notation, or original-text retention. When reading, old default optional requirements inside the default Skill are cleaned up and written back on the next save.
- EverWorld-Omni expansion / Format prompt follows the input form: T2VA / I2VA / FL2VA use the H3 three-section format (`fl` group), Ref2VA uses the H3 six-section format (`ref` group), and first frame + references (Compose2VA, including voice) use the Compose2VA Director single paragraph (`omni` group; 3–5 sentences, under 120 words, no H3 six-section fields; the opening frame is anchored at frame 0 and is not written as `<Picture 1>`; reference images start at `<Picture 1>`, reference videos use `<Video N>`, and reference audio uses `<Audio N>`; dialogue uses `(S1) says <d>[language] ...</d>`). The mapping is defined by `compose2vaPromptPipeline` in `compose2va.js`, the Director rules live in `compose2vaPromptSystem`, and both match the UI's fixed `omni` requirements
- For FL2VA, both AI expand and Format prompt must put each time range inside `integrated_multimodal_description` on its own line, with later `[Shot N]` labels starting on new lines; before returning, the Host runs `formatFl2vaTimeline` as a layout-only pass (line breaks and indentation only, no wording changes). Ordinary video duration follows the requested value, with no 15- or 60-second cap; long clips use Tela windowing.
- The First/Last frame, Reference, and EverWorld-Omni pages have an optional "Custom long-video windows" toggle, off by default. When off, no window options are sent and Tela uses its default long-video handling (single-pass first, automatic windowing when VRAM is insufficient). When enabled, it pre-fills the official recommended values 124 / 22 / warmup:4:5 / local and exposes window frames, overlap frames, blend mode (auto / average / pin / warmup, with optional official parameters for pin / warmup), and RoPE (local / global).
- Custom windowing applies to page=fl, page=ref, and page=omni (the Omni page requires Tela 0.6.2+, and windowing does not restrict its input forms). The Host's `window-options.js` converts the fields into Tela `options` entries `window-frames=…`, `window-overlap=…`, `window-blend=…`, and `window-rope=…`; window frames must be a positive integer, overlap must be a non-negative integer, and the blend mode is validated against Tela syntax. DWD and two-stage (latent) versions do not support windowing and are rejected by both the client and Host. Reference images, videos, and audio on the Reference and EverWorld-Omni pages apply to every window (Tela's `:wN` per-window scoping is not implemented).
- Windowing does not change the prompt shape: FL2VA still emits one timeline, Ref2VA still uses the six-part format, and EverWorld-Omni still selects the three-section / six-section / Director format from its inputs, with no per-window `||` segments; `/prompt` no longer clamps either FL2VA or Ref2VA `seconds` to 60.
- The First/Last frame timeline layout, duration, and windowing convention, the Reference duration and windowing convention, together with the storyboard's Tela shots / single `[Shot 1]` per shot / `chain` continuation convention, are fixed plugin workflow conventions and do not masquerade as official H3 requirements; they are shown separately in the prompt management details.
- `GET /state` returns `promptProfiles`; `GET /prompt-profiles` can also read them; `POST /prompt-profiles/save { profiles[] }` saves the full Skill list. Both the main prompt area and the Storyboard modes open "Manage Expansion Skills…" from the bottom of the Expansion Skill menu; the manager structure is "feature tabs → Skill list → Skill details".
- The current selection is still switched with the Expansion Skill button next to AI expand, and only each group's `profileId` is stored in `localStorage['tela-workbench.prompt-prefs.v1']`. Video-mode expansion prose is fixed to official English and no longer follows the UI language or language requirements in the selected Skill; quoted narration, dialogue, signage, and on-screen text remain verbatim in their original language; `mode=format` does not apply Skill content, but follows the same fixed conventions for the current feature.
- Image-page styles: Text to image, Image edit, and Redraw share a style library stored in `localStorage['tela-workbench.image-prompt-styles.v1']`; entries have `{ id, category, name, nameEn, text, textEn }`, and each mode stores its own `styleId` in `localStorage['tela-workbench.image-prompt-settings.v1']` (alongside its `language` / `templates`). When `tela-workbench.image-prompt-styles-seeded.v1` is unset, the client imports 30 sample styles across 6 categories from `IMAGE_STYLE_PRESETS` once (deduplicating by ID/name and preserving custom styles) and writes the marker; samples are ordinary editable/deletable entries and are not reimported after deletion. The `ImageStyleMenu` shows a two-level category list; the menu and editor display names/descriptions in the UI language with fallback to the other language, and the editor provides both Chinese and English name/description fields. Templates remain mode-specific full prompt text. A style is sent only with image AI expansion through `/prompt`'s `style` field (using the text for the current output language), and the Host appends `imageStylePromptRule()` from `image-style.js` to the image system prompt; no selected style adds nothing. The rule makes the style visual guidance only, subordinate to the user's explicit content, reference/base-image constraints, edit scope, output language/format, and H3-Image rules; an explicit different style in the user's request wins. Styles are not written into the prompt box and do not affect templates or generated images. There is no copy-to-custom action.
- Shot rules: `promptShotRules()` in `prompt-rules.js` produces the shared rules for `[Shot 1]` having no timestamp, later `[Shot N] At MM:SS.mmm, ...` labels, strictly increasing cut times inside the clip, and no invented shot labels; FL2VA additionally requires a supplied last frame to be reached at the end of the final `[Shot N]`. Both FL2VA and Ref2VA may use one or more shots and no longer prefer a single shot.

---

## 7. Submission parameters

`POST /api/tela-workbench/jobs`

| Field | Description |
|---|---|
| `prompt` | Prompt. H3 uses the three-part / six-part format; EverWorld-Omni follows its inputs: H3 three-section without references, H3 six-section with references only, and the Compose2VA Director single paragraph (3–5 sentences, under 120 words, no H3 six-section fields) with a first frame + references; the Person replacement AI image prompt has the harness and model read a skill and write the official H3 six-section format, while manual writing is also allowed |
| `first` / `last` | Local absolute paths to first-frame / last-frame images (uploaded by the plugin as multipart) |
| `refs` | Array of reference assets, up to 9; images or videos, each uploaded as multipart `ref` |
| `pins` | Optional, comma-separated frame numbers (corresponding to the order of filled reference images); if all are left blank, the entire field is omitted; Person replacement usually doesn't pin frames, while Scene replacement is recommended to pin frames (see 7.1) |
| `audios` | Array of reference audio files (wav/mp3/flac/ogg/m4a); no longer unconditionally changed to `generate`, but resolved by the Reference page audio rules below |
| `size` | Width x height, or `WxH` / `0.92mp` calculated by the panel |
| `frames` | Must be `17n+5`: 5, 22, 39, …, 124≈5s, 362≈15s (24 fps) |
| `audio` | `auto` / `generate` / `forced` / `none`; `auto` is resolved by the Host before being submitted to the engine |
| `page` | Required on the main panel's video pages as `fl` / `ref` / `omni`; `page=ref` validates the audio mode, while `page=omni` resolves audio and enforces the Tela 0.6.2+ version gate; other callers may omit it |
| `seed` | Empty or `-1` → the plugin picks a concrete seed and records it; other values are submitted as-is |
| `name` | Saved filename; invalid characters are replaced, and a name collision automatically adds `_2` |
| `source` | ID used by the panel to attribute a job to a specific shot/clip |
| `windowEnabled` | Optional on the First/Last frame, Reference, and EverWorld-Omni pages; true enables custom long-video windowing |
| `windowFrames` / `windowOverlap` | Window frames / overlap frames; required when windowing is enabled, as a positive integer / non-negative integer; Tela snaps and converts them |
| `windowBlend` / `windowRope` | Tela window blend mode (for example `warmup:4:5`) and window RoPE (`local` / `global`) |
| `earlyStopEnabled` | Optional; when `true` or the string `'true'`, this `POST /jobs` uses draft video mode (only `page=fl/ref` `standard` / `pika` and `page=omni` `omni` single-clip versions) instead of serve |
| `earlyStopStep` | Optional early-stop step k; blank uses half the total steps, and an explicit value must be an integer from `1..totalSteps-1`; only used when early-stop handoff is enabled |

Audio rules for the Reference page (`page=ref`): when there is exactly one reference video, that video has sound, and there is no extra audio, `auto` submits `forced`; otherwise it submits `generate`. If an explicit `forced` does not meet these conditions, the request returns 400 with an explanation. `none` and `generate` are submitted as-is.

EverWorld-Omni (`page=omni`) uses the same audio-resolution rules as Reference: `auto` submits `forced` when there is exactly one reference video with sound and no extra audio, otherwise `generate`; an explicit `forced` that does not meet the conditions returns 400. `none` and `generate` are submitted as-is.

Current UI audio defaults: First/Last frame and Storyboards offer only `generate` / `none`, with `generate` as the default (an `auto` in old First/Last frame drafts loads as `generate`); Reference defaults to `auto`; Person replacement / Scene replacement always submit `forced`; new EverWorld-Omni shots default to `generate`, and `auto` / `forced` / `generate` / `none` are available, with the Host resolving `auto` by the Reference rules. The Host still accepts `auto` from legacy callers: the Reference and Omni pages resolve it by the rules above, while non-Reference pages treat it as `generate` (including when extra audio is present). All Host submissions for video entry points send the audio mode through `options` and never send a multipart `audio` field.

EverWorld-Omni input forms: `POST /jobs` no longer requires a first frame or reference material for `page=omni`; the panel requires only a non-empty prompt. All six official forms are supported: T2VA (text only), I2VA (first frame only), FL2VA (first/last frames), Ref2VA (references only), Compose2VA (keyframes + references), and Compose2VA voice (first frame + standalone audio reference). Tela also accepts extra combinations such as a last frame alone or a last frame with references.

Early-stop handoff: when `earlyStopEnabled` is `true` or `'true'`, `POST /jobs` enters the two-pass CLI early-stop handoff instead of serve; the other fields follow First/Last frame / Reference / EverWorld-Omni and may include `earlyStopStep` (blank allowed). It requires `page` to be `fl` / `ref` / `omni` (the Omni page's version `kind` must be `omni`), the current version `kind` to be `standard` / `pika` / `omni`, `windowEnabled` to be off, and a nonempty prompt; if the serve engine is running with no active work, `POST /jobs` stops it automatically before submitting, while active work or an engine that is still starting returns 409; it cannot coexist with queued/running upscales. See section 10 for details.

Reference numbering and the prompt manifest: Tela numbers images, videos, and extra audio separately starting from 1; audio built into reference videos occupies `<Audio N>` first, and extra audio follows. UI input slot numbers are not Tela tags; each filled slot displays "Slot N → reference tag". The extra audio section is collapsed by default and is not shown when there is no extra audio; it expands only after clicking "Add extra audio". Once expanded, it states which numbers the reference videos already occupy and the tag of the first extra audio below. Audio built into reference videos and extra audio use different tags, and the transcription rules explicitly require not defaulting the first extra audio below to `<Audio 1>`. `/prompt` accepts `refItems` / `audioItems` (including `slot`, `slotIndex`) and `audioMode`, passes the manifest to the model, and before returning validates nonexistent tags, leftover UI wording, and new dialogue tags misused in `forced` mode; these checks occur only in "Format prompt" / AI expand actions, and prompt syntax is not checked when submitting a job. `/clip-meta` returns the video's `hasAudio`.

EverWorld-Omni numbering: when a first frame is supplied, it is anchored as video frame 0 and does not take a `<Picture N>` tag; reference images still start at `<Picture 1>`, reference videos use `<Video N>`, and reference audio uses `<Audio N>`. Internally Tela appends keyframes after the reference images when numbering them, and `compose2vaKeyframeLabelPlan` is used only to validate that model output does not reference illegal tags. `/prompt` with `pipeline=compose2va` uses `compose2vaPromptSystem` and the `omni` group's Skill; `first`/`last` are sent as keyframe descriptions and image attachments but are not added to the reference tags. When the client or an API caller still sends `pipeline=compose2va`, the Host switches to `fl2va` when there are no references or to `ref2va` when there is no first frame and only references are present; only a first frame + references keeps `compose2va`.

`POST /storyboard/jobs` accepts `page`, `name`, `source`, `size`, `audio`, `seed`, and `shots[]` (each with `prompt`, `seconds`, `chain`, `first`, `last`, `refs[]`, `seed`, `cfg`, `promptNeg`, and `refmod`). The Host snaps `seconds` to `17n+5` frames, turns media into data URIs, and submits the whole job to Tela as a top-level `shots` JSON job; the result is one final video.

### 7.1 Person replacement / Scene replacement (Viggle Remake)

- Reference slots reuse First/Last frame's `ImageSlot` / `ImageBox`: click to select and paste, drag in, upload/replace, enlarge, and clear; Person replacement has a fixed set of 4 slots and Scene replacement a fixed set of 2 slots, filled out when old drafts are loaded; empty slots are neither numbered nor submitted; filled slots are displayed in filled order and submitted as `<Picture N>`. Person replacement accepts 1–4 reference images with no fixed pairing or fixed roles; both AI image prompt and submission require at least one image.
- The root node's `onPaste` / `onDrop` prefers the currently selected slot, then the next empty slot, and the last slot when full; both the guide video drop zone and `ImageBox` drops stop event bubbling to avoid duplicate handling.
- Person replacement uses “AI image prompt”: state which person each reference image replaces under Target and reference mapping (left/right or upload order is never used as a default), then call `POST /remake/prompt` (`idea`, `guide`, `refs[]`, `language`, `seconds`, `skillNotes`; `skillNotes` is capped at 4000 characters). The harness first asks the current DSH vision model to plan, identify the video principal people, map each reference image to a target, and label each reference role (face / body / outfit / general); it then loads the fixed base / scenario skills under `skills/person-swap` plus the user's editable notes, and the model writes the official MiniMax-H3 six-section bodies itself. The harness validates sections, tags, reference roles, target / preserved subjects, and prohibited instructions, with at most one automatic repair. The model is not given tools. The generated prose is always English (`language` only affects user-facing messages). The original target's `targetTraits` are no longer extracted or injected. A vision-capable model is required. Reference images keep their `<Picture N>` upload order, and Scene replacement still uses the six-part template.
- Pin frames are passed per reference image through the API's `pins`, which is optional. The official [Viggle Remake PROMPTING.md](https://huggingface.co/Viggle/Viggle-Remake/blob/main/PROMPTING.md) explains that without a pin the reference image is only an appearance reference and the model decides placement; pin frames when there is a shot cut or composition matters. Person replacement therefore usually doesn't need pin frames, while Scene replacement target frames are recommended to be pinned to their source frame; Tela's [`--pins`](https://github.com/sfumato-ai/tela/blob/main/docs/cli.md) is likewise optional, and current submission validation does not yet require at least one pin for Scene replacement. In the UI, Person replacement pin frames are inside the "Frame lock" collapsible section, while Scene replacement pin frames are shown directly below the target frame.
- The results area reuses `renderTaskPanel` / `JobRow` and offers the same job actions as First/Last frame; Person replacement jobs are filtered by the `人物替换|换人|person-replacement-|person-swap-` name prefix and Scene replacement jobs by `场景替换|换场景|scene-replacement-|scene-change-`, while First/Last frame still attributes results to clips by `source`.
- The Person replacement page shows running or queued jobs separately from completed/failed results. Clear draft calls `POST /jobs/clear` (`kind: 'remake'`) to hide only completed/failed Person replacement results; running or queued jobs stay. The engine cannot interrupt rendering, but retained jobs are unaffected; already generated files are not deleted.

---

## 8. Tela storyboards (current implementation)

- **Storyboard · First/Last frame** and **Storyboard · Reference** are two modes that use the current FL2VA and Ref2VA model versions respectively. Drafts are stored per pipeline in `localStorage['tela-workbench.storyboard.v1']` under `fl` / `ref`; the old `tela-workbench.long.v1` is no longer read and is removed on first load.
- A form has shared output settings (name, aspect ratio, MP, audio `generate`/`none`, base seed) and 1–64 shots. Each shot supports `prompt`, `seconds`, `chain`, `first`, `last`, `refs[]`, `seed`, `cfg`, `promptNeg`, and `refmod`. Tela seeds a shot from base seed + shot index unless the shot overrides it; an explicit first frame overrides chain.
- Storyboard AI:
  - `POST /storyboard/plan { pipeline: 'fl2va'|'ref2va', idea, targetSeconds?, promptProfileId?, language? }` uses the configured DSH chat model and the `long` Expansion Skill to produce `{shots:[{prompt,seconds,chain}]}` in one pass, up to 64 shots. `targetSeconds` only guides shot count/durations; it is not written to Tela shots.
  - Each prompt must be a complete H3 prompt. FL2VA requires `integrated_multimodal_description` → `overall_soundscape` → `non_diegetic_music`; Ref2VA requires the six sections `subject_definitions` → `summary` → `retention_analysis` → `detailed_description` → `overall_soundscape` → `non_diegetic_music`. Each shot prompt may contain only `[Shot 1]`, with no `[Shot 2]` or farther internal cuts. `storyboard-harness.js` validates the JSON and this H3 structure and allows one repair; FL2VA results pass through `formatFl2vaTimeline` before they are returned.
  - AI emits only `prompt`, `seconds`, and `chain`; media, seeds, CFG, negative prompts, windows, and similar fields come from the editor. Planning sends no media to the model. The active `long` Expansion Skill applies, while Skill extra sections headed as output modes, output formats, or bilingual delivery are omitted from that call without modifying the Skill file.
  - The old fixed planning skills and `longfilm-harness.js` are removed; `skills/long-video/` is no longer shipped.
- Submission:
  - `POST /storyboard/jobs { page: 'fl'|'ref', name, source, size, audio, seed, shots[] }`. The Host validates the shots and builds Tela shots with `frames` snapped to 24fps `17n+5`, `chain`, optional `seed`/`cfg`/`prompt_neg`/`refmod`, `ref`, `first_frame`, and `last_frame`; per-shot media is read into data URIs. The whole job is submitted to Tela `/v1/videos` as multipart with the `shots` JSON and top-level `size`, `frames=73`, `seed`, and `options` (audio mode), without a top-level prompt.
  - Tela renders the shots in order on one engine, chains the previous shot's final frame by default, and concatenates the result. The plugin does not submit clips separately, extract frames, or save intermediate clips. There is no plugin-side 5–362 frame or 15-second limit; Tela's per-shot frame rules apply.
  - Job records include `kind: 'storyboard'`, `shotsCount`, and `storyboardPipeline`; `/state`, SSE, and `/events` expose them. Storyboard modes filter the shared job panel by kind and pipeline.
  - Clear draft calls `POST /jobs/clear { kind: 'storyboard' }` to hide completed/failed storyboard records on both Storyboard modes; running or queued storyboard jobs stay, and generated files are not deleted.
  - Storyboard rendering requires Tela 0.6.0 or newer; Tela 0.5.26's new multi-shot HTTP path could fall back to the default preset between shots, which was fixed in Tela 0.6.0.
  - Latent two-stage versions do not support storyboards: the UI warns and disables submission, and the Host rejects them. DWD versions are left to Tela validation. Custom windows remain specific to single long clips on the First/Last frame and Reference pages and are not combined with storyboards.
  - Removed the `/long-video/plan`, `/long-film/start`, and `/long-film/cancel` routes, the `longFilm` state and segment runner, and the old dynamic prompt writer. The generic `/concat` merge remains.
- Per-shot media accepts PNG/JPEG/WebP, MP4/MOV/WebM, and WAV/MP3/FLAC/OGG. It reaches Tela HTTP as data URIs and does not require `--allow-local-paths`. RefMod is passed through using Tela's own `refmod` syntax; the plugin does not manage RefMod files.

---

## 9. Continuation, merging, and playback

- `POST /extract-last-frame { path }`: extracts the real last frame to `input\尾帧-<time>-<original name>.png`
- "Continue from last frame" / "Continue reference" in the Video library/saved jobs: creates a new shot at the **top** of the corresponding queue (with the first frame or reference image 1), switches pages, and scrolls to the top
- `POST /concat { paths[] }`: only allows files in the output directory; merges in the given order; the result is `长视频-MMDD-HHmm.mp4`, with copy first and re-encode on failure; returns `{ path, name, mode }`
- Unified player: all playback goes through `/clip?path=...` (unsaved temporary results use `/preview?id=...`; an early-stop pass-1 preview uses `/early-stop-preview?id=...`); `/file` and `/open-presets` have been removed. The player first fetches the complete video/audio into a Blob and hands playback to native `<video controls>` / `<audio controls>`, so click/drag seeking no longer depends on streamed Range/cache state. Loading, media errors, and retry are handled in `VideoModal`, and switching items remounts the player
- The Video library pagination endpoint `/outputs` includes `probe` and `meta` (the index record)

---

## 10. Upscale and draft video mode

### Upscale: RelayVSR / SeedVR2

- A separate `tela render` process, not inside `tela serve`

```
tela render -i <source video> --upscaler <absolute weight path>:x<scale>:vae=<version VAE path> -o <output> [--vram-budget ...]
```

- While the main engine is running, `POST /upscale` returns 409; a leftover render also returns 409
- RelayVSR / SeedVR2 models and VAEs come from the current version of the "Upscale" feature and are selected in the Upscale feature's **Model configuration**. Scales must match (RelayVSR x2 with Flash VAE x2, etc.)
- The version is validated before submission; unconfirmed migration/missing files return a preflight error instead of being queued first
- Output is `<source name>_upscale<N>x.mp4`; the UI truncates overly long source names to 28 characters; name collisions get `_2`
- Failure/cancellation deletes the partial output; state is stored in `<installation folder>\tela-upscale-run.json`, so leftover processes are recognized after the plugin reloads
- The task list is ordered newest first by creation time; running, queued, completed, failed, and recovered tasks share this order

### TaoMate-RefVSR 2K

- Accepts video sources only; the Upscale page requires a **Prompt** and allows up to 9 **Reference images** (optional; 1–4 recommended; PNG / JPEG / WebP). References are uploaded to `input` and passed as `--ref` in order, mapping to `<Picture 1>`…; multiple source videos share the same prompt and references in the queue
- Version roles: Ref2VA main model, Qwen3-VL 32B text encoder, Video VAE, Audio VAE, latent upscaler, and at least one LoRA. The main model filename must be recognizable as Ref2VA; the latent upscaler is recognized by `spatial_residual.*` weights and does not require a specific folder; the user provides the TaoMate adapter LoRA, and at least one is required; when LoRAs exist but none of their filenames contain `adapter` / `TaoMate` / `RefVSR`, validation only adds a warning and does not block saving; use `branch` for LoRAs on INT4 / NVFP4 main models, while INT8 may use `fold`
- Jobs use the existing upscale queue, and the task list is ordered newest first by creation time; a serve engine or an early-stop handoff using the GPU returns 409, and new upscales are rejected while a handoff is queued/running
- Command:

```
tela render --checkpoint <Ref2VA> --quant text=auto --quant vae-video-dec=<...>
           --video-vae <...> --video-vae-decode <...> --audio-vae <...> --text-encoder <...>
           --lora none --lora <TaoMate adapter>
           --latent-upscaler <upsampler>:x2 --spark on --canvas <source video>
           [--ref <image> ...] --prompt @<prompt file> --seed <explicit seed> -o <output>.mp4
```

- Fixed ×2 with a two-step Euler refinement and locked source audio; Tela treats the video as a 24 fps H3 canvas and snaps frames to `17k+5`; no source-image support and no per-job scale/step control
- Output is `<source name>_refvsr2x.mp4` (source names truncated to 28 characters, collisions get `_2`); written directly to the video output folder. Tela 0.5.24+ natively supports it; this plugin targets Tela 0.6.x and does not upgrade an existing Tela 0.6.2 installation. See `MODELS.md` for weights and license (upstream declares academic research and demonstration only, with no commercial use)

### Draft video mode

- The entry exists only inside First/Last frame / Reference / EverWorld-Omni single-clip cards, not as a separate page; Storyboard modes do not have it
- Only `page=fl` / `ref` with `kind=standard` / `pika`, and `page=omni` with `kind=omni`, and mutually exclusive with `windowEnabled`. For `standard` and `omni`, total steps come from `scheduleMode=steps` (`steps`) or `scheduleMode=sigma` (Sigma list length minus one, at least 2; 6 by default for Omni); `pika` uses Tela's default 6 steps. A blank `k` uses `floor(totalSteps/2)`; an explicit value must be `1..totalSteps-1`; the UI disables the option when the total is invalid
- The current version must pass the model-config check (otherwise `MODEL_CONFIG_INVALID`); submission automatically stops an idle serve engine and requires no queued/running upscales, image jobs, or serve jobs; an engine that is still starting returns 409; while a handoff is queued, running, or waiting for confirmation, engine start/switching and new upscales are blocked
- Two CLI passes (`tela render`): the command shape matches a normal First/Last frame / Reference / EverWorld-Omni submission; both passes use the same runtime preset, model version files and LoRAs, prompt, first/last frames, references (including reference audio), size, frames, and seed, and repeat sampler/schedule, CFG, shift, and other version parameters. LoRAs are applied after `--lora none`
  - Pass 1 adds `--stop-after-step k --stop-preview <cache>/early-stop-previews/<id>.mp4 -o <cache>/render-jobs/<id>/early-stop.safetensors`
  - Pass 2 adds `--canvas <that latent> --resume-step k -o <video output folder>/<name>.mp4`
- After pass 1 the job enters `waiting`, keeps the latent/prompt under `render-jobs/<id>` and the pass-1 preview, and keeps its exclusive GPU reservation; pass 2 starts only through `POST /early-stop/continue` (the UI's **Continue pass 2**). Waiting time is excluded from `elapsed_s`; `/discard` while waiting cancels, cleans the temporary directory, marks the job failed, and keeps the pass-1 preview. While waiting, engine start and new upscales are still blocked
- The pass-1 preview is generated by `--stop-preview` decoding the step-k x0 and is a cache video; `GET /early-stop-preview?id=` serves it while the job record exists, and it is not added to the Video library. It is removed when the task is discarded, and files older than 24 hours are pruned at plugin startup
- Audio: generated audio uses the same seed in both passes; if the Reference or EverWorld-Omni page resolves to `forced` (locked/reference source audio), that source audio is kept rather than continued as generated audio
- Output is written directly to the video output folder and index; the task row shows `Early-stop handoff k/N`, the pass (`pass x/2`), and Saved; queued, running, and waiting early-stop handoffs can be canceled from the task row; once pass 1 is done, the task row can open the pass-1 preview and shows **Continue pass 2** while waiting. The temporary latent/directory is removed afterwards; the global auto-save switch does not apply. Active passes show an indeterminate progress bar and stage text; waiting shows 50% and completion shows 100%, with no fake stage percentages
- `POST /jobs` carries `earlyStopEnabled` / `earlyStopStep`; `/state` jobs carry `earlyStop` (`{ step, totalSteps }`), `pass`, and `previewReady`, and their status can be `waiting`; `POST /early-stop/continue` with an `id` releases a waiting handoff (non-waiting jobs return 409). Requires a Tela `render` that supports `--stop-after-step` / `--resume-step` / `--stop-preview` (verified on Tela 0.6.0)

---

## 11. Error reference table

| Symptom | Cause | Fix |
|---|---|---|
| `spawn ENOENT` | tela.exe not found | Click **Install Tela / Install / repair** on the top notice bar, or select the exe under **More → Engine settings**; if needed, call `POST /scan` |
| `MODEL_CONFIG_INVALID` | The feature version is missing files, a file role is wrong, or migration is unconfirmed | Open the feature's **Model configuration** and fix/confirm according to the returned `details` |
| Cannot see the model file you want to choose | The directory to scan has not been added, or the file is not in the subdirectory for its role | Add the ComfyUI directory at the top of the Model configuration window and click "Rescan", or paste the path directly in the version configuration and click "Choose file" |
| Stays in `starting` for a long time after launch | First-time weight loading | Wait 30–120 seconds; check **More → Engine log** |
| Rendering is extremely slow | Insufficient VRAM / model too large | Switch to INT4, or set the VRAM/GPU limits (restart to apply) |
| Submission returns 409 | The engine is not started/loading, or switching is not allowed while a job is running | The client calls ensure automatically; wait for the current job to finish before switching; do not change the active version while jobs are running |
| Missing text encoder warning | The current version has no text encoder configured or has a disallowed one | Select a Qwen3-VL 32B file in the version configuration; smaller encoders require a Plato Key |
| EverWorld-Omni reports Tela X or newer is required (current Y) | Tela is below 0.6.2 | Upgrade Tela to 0.6.2 or newer; the plugin targets that version |
| EverWorld-Omni prompt format does not match the inputs | The input form and prompt format disagree (for example, references only with a Director single paragraph) | Use AI expand / Format prompt; no references use the H3 three-section format, references only use six sections, and a first frame + references use the Director single paragraph |
| EverWorld-Omni configuration check says it is not an EverWorld-Omni main model / cannot confirm from the filename | An FL2VA, Ref2VA, or H3-Image main model was selected, or the filename does not contain both `everworld` and `omni` | Select `everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors` from `EverWorld/EverWorld-Omni-1.0-ComfyUI`; do not stack Turbo LoRAs |
| The first EverWorld-Omni job that reads keyframes or reference assets reports `0.00 GiB headroom` / the warm-up fails | The engine warm-up has not finished or failed, or an old Omni engine was adopted (adoption does not warm it) | Wait for `engine.status=ready` before submitting; if it still fails after adoption, stop the engine and start it through the plugin; check the Compose2VA host-RAM warm-up lines in the engine log |
| EverWorld-Omni prompts call the opening frame `<Picture 1>` or shift tags | ComfyUI / SDK example numbering was used | The first frame is anchored at frame 0 and is not written as `<Picture 1>`; reference images start at `<Picture 1>`. AI expand / Format prompt generates legal tags from the current manifest |
| Storyboard submission says the engine and page model differ | The engine is not using this storyboard mode's model version | Return to the storyboard mode, start the engine with the toolbar's **Start engine** button, and submit after it is ready |
| Storyboard job reports checkpoint not found or a missing default preset | Tela 0.5.26's new multi-shot HTTP endpoint could fall back to the default preset between shots | Upgrade Tela to 0.6.0 or newer; storyboards require 0.6.0+ |
| Storyboard AI prompt fails validation | The model did not output the complete H3 structure | Retry or simplify the idea after the automatic repair; check that the selected storyboard Skill does not demand output outside the H3 structure |
| No visible change after Continue from last frame / Continue reference | The new shot is at the top of the list, and the view was scrolled down | The new version scrolls to the top automatically; look for the notice at the top |
| Prompt AI did not read images | The current DSH model does not support image input, or there were no images yet | Check the `note`/`images` returned by the endpoint; if unsupported, describe manually or switch to a model that supports images |
| Editing the text encoder has no effect | You edited a version other than the current feature version, or the engine is running a job | Save the correct version; when idle, the next generation/start restarts automatically; switching is not possible during jobs |
| `local file paths are not allowed over HTTP for 'audio'` | Tela 0.5.22+ treats the multipart `audio` field as audio material | Use the fixed plugin version; video jobs should pass the audio mode via `options`, not the `audio` form field |
| `video VAE decoder not found: ...\minimax_h3_video_vae_int8_convrot.safetensors` | The engine did not receive an explicit `--video-vae-decode` and fell back to Tela's own flat model directory | Update the plugin; a video version needs a valid `videoVae`, which the plugin passes to both the encoder and decoder |
| Image edit reports `video VAE encoder not found` | The `imgedit` version has not selected a video VAE | Select an H3 video VAE in the model version under "Image edit"; the Image VAE cannot replace it |
| Early-stop handoff says the model version is unsupported / cannot be combined with custom windows | The current version is DWD or two-stage, the total step count is invalid, or custom windows are enabled | Switch to a standard H3 / Pika H3 / EverWorld-Omni single-clip version, fill in a valid schedule, and turn off custom long-video windows; Storyboard modes have no early-stop entry |
| Early-stop handoff reports active GPU work / an engine that is starting | Early-stop handoff does not interrupt running generation, image, or upscale jobs, and cannot start while the engine is still starting | Wait for the current job to finish or the engine to finish starting before submitting; an idle serve engine is stopped automatically and does not need manual action |
| TaoMate configuration reports a missing LoRA / not a spatial-residual upscaler | The upscale version has no TaoMate adapter LoRA, or the latent upscaler lacks `spatial_residual.*` weights | Add `adapter.safetensors` as a LoRA (use `branch` on INT4 / NVFP4 main models) and select `upsampler.safetensors` as the latent upscaler |
| TaoMate configuration check warns that LoRA filenames contain none of adapter / TaoMate / RefVSR | LoRAs exist, but no filename indicates that it is the TaoMate adapter | This is a warning and saving is still allowed; confirm the file is TaoMate's `adapter.safetensors` (strength 1.0 recommended) |
| TaoMate upscale reports that only videos can be upscaled | An image source was selected | TaoMate supports video sources only; use a RelayVSR / SeedVR2 version for images |

---

## 12. Known limitations (Tela 0.6.2)

- `tela serve` does not provide upscaling; Upscale must use a separate render
- `/v1/videos` does not accept local paths; assets must be uploaded as multipart
- `DELETE /v1/videos/{id}` supports only queued/completed/failed; **in_progress cannot be canceled**
- In serve mode, finished clips are in the engine temporary directory with an `expires_at` (about 70 minutes) and are not automatically written to disk
- The Reference and First/Last frame features each use their own current version; the old notice that determined the pipeline by preset name has been removed, and the feature summary shows whether the engine is currently using the same configuration
- Storyboards support both FL2VA and Ref2VA. Latent two-stage versions are unsupported and DWD versions are validated by Tela; custom windows for single long clips are available on the First/Last frame, Reference, and EverWorld-Omni pages.
- External audio tracks (specifying a piece of music as the video's audio track) are not supported by the HTTP API; reference audio is only used as a voice-timbre reference
- Upscale can be configured with RelayVSR, SeedVR2, or TaoMate-RefVSR 2K; RelayVSR / SeedVR2 model and VAE scales must match; TaoMate accepts video sources only, uses a fixed ×2 with two-step Euler refinement, and has no image-source support or per-job scale control
- Draft video mode supports single-clip First/Last frame, Reference, and EverWorld-Omni versions (H3 standard / Pika H3 / EverWorld-Omni); Pi-H3 DWD, two-stage versions, and Storyboards are not available, and it cannot be combined with custom windows; submitting stops an idle serve engine and takes exclusive GPU access, while active generation, image, or upscale jobs are refused; after pass 1 it pauses for confirmation while keeping its exclusive GPU slot, and pass 2 runs only after confirmation; active passes show an indeterminate bar and stage text; the task row provides the pass, the pass-1 preview, and Continue/Cancel; the result is saved directly (the auto-save switch does not apply). A plugin reload loses the waiting job record
- Custom windowing is available on the First/Last frame, Reference, and EverWorld-Omni pages; DWD and two-stage (latent) versions are not supported; `average` / `warmup` also require a 0-history sampler.
- EverWorld-Omni supports all six official input forms (T2VA text only, I2VA first frame only, FL2VA first/last frames, Ref2VA references only, Compose2VA keyframes + references, and Compose2VA voice with a first frame + audio reference); only the prompt is required, and first frame / last frame / reference slots are all optional. The prompt format follows the inputs automatically; `kind=omni`, no LoRA; draft video mode and custom long-video windows follow the same rules as the First/Last frame and Reference pages (the two are mutually exclusive, and draft video mode stops an idle engine and takes exclusive GPU access); requires Tela 0.6.2+. An adopted Omni engine is not warmed automatically; the warm-up runs only when the plugin creates a new engine process. Main model detection only checks that the filename contains both `everworld` and `omni`; Base 50-step, FP8 scaled, and other variants have no pre-filled recipe

---

## 13. Verification checklist (do in order after changing configuration)

1. `GET /api/tela-workbench/model-config?page=fl` → the current version has `validation.ok === true` (after migration, save with `confirmMigration` first)
2. `GET /api/tela-workbench/state` → `modelPages.fl` has the version list and current version; `engine.session` records the current version and fingerprint
3. While idle, submit a minimal job directly (`size=320x576`, `frames=5`, no images) → the client calls `/engine/ensure` first, and after the job finishes, wait for `engine.status === 'ready'`
4. `POST /save` → the file appears in `output` and is visible in the Video library `/outputs`
5. Click "Continue from last frame" in the Video library → a new shot with a first frame appears at the top of the First/Last frame feature
6. Run a storyboard in each mode: enter an idea → generate with AI or add shots manually → check per-shot fields → submit `/storyboard/jobs` → wait for Tela to render the shots in order and confirm there is one final video
7. Try switching the feature version/deleting while a job is running → returns 409 and the job is unaffected
8. `POST /engine/stop` → VRAM is released
9. With the serve engine running and no active work, tick early-stop handoff in a First/Last frame, Reference, or EverWorld-Omni card and submit a short job → the engine should stop automatically and the job should be submitted; the task row shows `Early-stop handoff k/N` and the pass; after pass 1 the job waits for confirmation and the preview can be opened; click **Continue pass 2** to finish, the result appears directly in the Video library / `output\video`, and the temporary directory is cleaned up; active generation or upscale jobs should be refused
10. Configure a TaoMate-RefVSR 2K upscale version and confirm `validation.ok`, then submit a video job with the engine stopped → output ends with `_refvsr2x` and appears in the upscale task list after completion; confirm the required prompt and reference-image behavior in advance
11. EverWorld-Omni: `GET /api/tela-workbench/model-config?page=omni` returns `validation.ok === true`; starting on Tela below 0.6.2 returns 400; `POST /jobs { page: "omni" }` accepts any nonempty prompt (test text only, first frame only, references only, and first frame + references); after `/engine/ensure { page: "omni" }` wait for `engine.status === "ready"` (including the 5-frame warm-up); use `/prompt` to verify the three system prompts (`fl2va` / `ref2va` / `compose2va`) and tag validation

## 14. Local testing and release

- Automated tests: `npm test` (equivalent to `node --test test/storyboard-harness.test.mjs test/storyboard-style.test.mjs test/prompt-format.test.mjs test/window-options.test.mjs test/compose2va.test.mjs test/early-stop.test.mjs test/image-style.test.mjs test/prompt-rules.test.mjs`). They cover storyboard JSON extraction and field validation, H3 structure validation, Skill output-format section filtering, FL2VA timeline line splitting, window option construction and validation, Compose2VA constants/version gate/keyframe label plan/input-form-to-prompt-pipeline mapping/Director prompt and blank-Skill rule filtering, draft-video-mode page support, total-step planning, reference-audio rules, and idle-engine auto-stop disposition, plus image-style subordinate guidance and length normalization, and the FL2VA / Ref2VA shot and timing rules.
- After any code change run at least `node --check index.js client.js compose2va.js early-stop.js image-style.js prompt-rules.js storyboard-harness.js prompt-format.js window-options.js` and `npm test`; before a release use `npm pack --dry-run` to confirm `files` includes `compose2va.js`, `early-stop.js`, `image-style.js`, `prompt-rules.js`, `storyboard-harness.js`, `prompt-format.js`, `window-options.js`, `skills`, and `docs`.
- Release flow: update the version in `package.json`, `CHANGELOG.md`, and the README Latest release / Release package URLs; commit and tag (for example `Release v1.5.0` / `v1.5.0`); push to GitHub; run `npm publish`; run `npm pack` and create the GitHub Release with `gh release create <tag> dsh-tela-<version>.tgz --title "vX.Y.Z — dsh-tela" --notes-file <notes> --verify-tag --latest`. Release notes must list breaking changes and removed APIs.
