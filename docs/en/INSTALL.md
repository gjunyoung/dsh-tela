# Install and Quick Start (Tela Workbench)

> English | [中文](../INSTALL.md)

Tela Workbench integrates the local [tela](https://github.com/sfumato-ai/tela) (the local video and image generation engine for MiniMax-H3 / H3-Image) into DSH.
Once installed, you can install the engine, configure models, generate videos and images, use EverWorld-Omni Turbo Compose2VA, upscale (including TaoMate-RefVSR 2K reference-guided upscaling), use draft video mode, and save and manage finished clips and images with a few mouse clicks in the panel, without typing commands.

The complete model download links are listed separately in [MODELS.md](MODELS.md); **More → Model downloads** at the top right of the panel opens the same list.

> About the name: the display name in the interface is **Tela Workbench**, and the npm package is `dsh-tela`. The panel ID, API routes, configuration file names, and draft keys still use `dsh-tela-workbench`; do not modify these internal identifiers, or you may lose configurations or drafts.
>
> To install the plugin: run `dsh plugin add dsh-tela` (npm), or use a GitHub Release package / repository URL; for version changes, see [CHANGELOG.md](../../CHANGELOG.md).

**Open the panel**:

- Click the "Tela" icon in the left sidebar → opens the full panel in the main area
- Click the "Tela Workbench" button at the top of the chat → opens the same workbench in the right sidebar (you can watch the conversation and generate at the same time)
- The guide page in the right sidebar also has a "Tela Workbench" card; after you close the tab, you can reopen it
- The `English / 中文` button at the top right of the panel switches the plugin interface language (it only affects the plugin panel and does not change DSH language settings); your choice is remembered automatically

---

## Step 1: Install tela and ffmpeg

Open Tela Workbench. The notice bar at the top reports that `tela.exe` was not found; click **Install Tela**, then **"Download and install in one click"**, and choose an installation folder (**required**; drive D is recommended, for example `D:\Tela`).

The plugin will:

1. Download the latest tela zip (mirrors first, GitHub as fallback; parallel chunks with automatic retries for stalled chunks), verify it against the SHA-256 digest from the GitHub API, and cache it in the `tela-install` folder next to the installation folder; a verified cached archive is reused
2. Extract it into the selected folder (`<installation folder>\bin\tela.exe`)
3. Automatically download `ffmpeg.exe` and `ffprobe.exe` to `<installation folder>\bin`

> tela release packages do not include ffmpeg/ffprobe, so the plugin installs them automatically. You can also manually select an existing `tela.exe` under **More → Engine settings**.
>
> The installer tries the third-party mirrors `gh-proxy.com` and `ghproxy.net` first and falls back to the official GitHub asset; every archive must still pass the SHA-256 verification returned by the GitHub API before extraction. You can cancel during both the tela download and the automatic ffmpeg install.
>
> Currently targets tela 0.6.2; storyboards require tela 0.6.0 or newer (0.5.26's new multi-shot HTTP path could fall back to the default preset); the EverWorld-Omni page requires tela 0.6.2 or newer.
>
> GPU requirement: NVIDIA RTX 30 / 40 / 50 series (20 series and older are not supported).
>
> After installation, models, inputs, outputs, caches, and logs are all stored under the installation folder you chose; no large caches are created in the C: drive user directory.

---

## Step 2: Download models

See **[MODELS.md](MODELS.md)** for the complete file list: grouped by feature, with two direct links for each file:

- **Mirror link**: `hf-mirror.com` (Hugging Face mirror)
- **Hugging Face link**: `huggingface.co`

**More → Model downloads** at the top right of the panel opens the same list. Model files are not distributed with the plugin or the repository.

### Choose a set first

| GPU / VRAM | Recommended tier | Notes |
|---|---|---|
| RTX 30 / 40 / 50, around 24 GB | INT8 | Best image quality; main model about 21 GB, text encoder 27.14 GB |
| RTX 30 / 40 / 50, 16 GB or lower | INT4 (W4A8) | Lower VRAM use; main model about 11.8 GB, text encoder 14.73 GB |
| RTX 50-series Blackwell / RTX PRO 6000 / GB10 | NVFP4 | Only the NVFP4 main models calibrated by Sfumato for Tela can be used; RTX 30/40 cannot run them |

Within a set, the main model and text encoder must match:

- INT8 main model + `qwen3vl_32b_minimax_h3_int8_convrot.safetensors`
- INT4 main model + `qwen3vl_32b_minimax_h3_int4.safetensors`
- NVFP4 main model + `qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` (Blackwell only)
- The Video/Audio VAE and Image VAE are shared across all three sets; LoRA is optional.

### Models needed for each feature

| Feature | Main model | Other required files |
|---|---|---|
| First/Last frame / Storyboard (FL2VA) | FL2VA | Qwen3-VL 32B text encoder, Video VAE, Audio VAE; optional FL2VA LoRA |
| Reference / Storyboard (Ref2VA) | Ref2VA | Text encoder, Video VAE, Audio VAE; optional Ref2VA LoRA |
| EverWorld-Omni (Compose2VA) | EverWorld-Omni Turbo | Qwen3-VL 32B text encoder, Video VAE, Audio VAE; no LoRA |
| Redraw | Ref2VA | Text encoder, Image VAE (2D), Video VAE (to encode the base image) |
| Text to image | H3-Image | Text encoder, Image VAE (2D) |
| Image edit | H3-Image | Text encoder, Image VAE (2D); optionally add a Video VAE to encode reference images |
| Person replacement | Viggle Remake Swap | Text encoder, Video VAE, Audio VAE |
| Scene replacement | Viggle Remake Edit | Text encoder, Video VAE, Audio VAE |
| Upscale (RelayVSR / SeedVR2) | RelayVSR 2x / SeedVR2 | VAE matching the selected upscaler (RelayVSR 2x or SeedVR2) |
| Upscale (TaoMate-RefVSR 2K) | Ref2VA | Qwen3-VL 32B text encoder, Video VAE, Audio VAE, TaoMate adapter LoRA, latent upscaler; no upscale VAE |

### ⚠ Special notes on image generation (H3-Image)

**Ordinary ComfyUI / Comfy-Org NVFP4 H3-Image main models cannot be used with Tela.** For example, `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors` in `Comfy-Org/MiniMax-H3-Image`, as well as the various community ComfyUI NVFP4 image-generation weights, cannot be entered in Tela's H3-Image main model slot.

Use the Tela-supported versions listed in [MODELS.md](MODELS.md):

- the INT8 convrot main model from `Comfy-Org/MiniMax-H3-Image`;
- `minimax-h3-image-int4.safetensors` from `sfumato-ai/MiniMax-H3-INT4`;
- `minimax-h3-image-nvfp4.safetensors` from `sfumato-ai/MiniMax-H3-NVFP4` (Blackwell only).

Text to image and Image edit are two independent model configuration pages, and both need a Qwen3-VL 32B text encoder and a 2D image VAE (recommended: `ostris_h3_image_vae_fp16.safetensors`; official fallback: `minimax_h3_image_vae_fp16.safetensors`); LoRA can be set separately on each page. **Image edit / image editing also needs an H3 video VAE encoder** (the Image VAE cannot replace it). The Image edit version has an optional "Video VAE" field; select `minimax_h3_video_vae_int8_convrot.safetensors` or the fp16 version. Text-only Text to image does not need it. Redraw uses a Ref2VA main model + Image VAE; do not select H3-Image for it.

If an older version used a combined image configuration, upgrading splits it automatically once: the original image version is kept for "Text to image", while "Image edit" receives a copy of the base model files, parameters, and the video VAE selected in the old version (if any); LoRAs are not copied, and there is no "Copy configuration from Text to image" button.

### TaoMate-RefVSR 2K upscale (optional)

TaoMate-RefVSR 2K reuses the H3 Ref2VA stack rather than a separate H3-Image main model. It needs:

- a Ref2VA main model (see above) plus the Qwen3-VL 32B text encoder, H3 Video VAE, and H3 Audio VAE
- TaoMate-RefVSR `adapter.safetensors` (about 2.48 GB; place it in `model\loras\TaoMate-RefVSR\` as a LoRA, strength 1.0 recommended)
- TaoMate-RefVSR `upsampler.safetensors` (about 1.4 GB; place it in `model\latent_upscale_models\TaoMate-RefVSR\` as the latent upscaler)

Download links are in [MODELS.md](MODELS.md) and **More → Model downloads**. Tela natively supports TaoMate-RefVSR starting with 0.5.24; this plugin targets Tela 0.6.x and does not upgrade an existing Tela 0.6.2 installation. **The upstream project declares these weights for academic research and demonstration only, with no commercial use; read its license notes before use.**

On the Upscale page, **Prompt** is required; **Reference images** are optional (1–4 recommended, up to 9), mapped in order to `<Picture 1>`…. Video sources only. The plugin confirms the spatial-residual latent upscaler by weight contents (`spatial_residual.*`), not by filename or folder; LoRA apply mode must be `branch` for INT4 / NVFP4 main models, while INT8 can use `fold`.

A TaoMate version needs at least one LoRA; if LoRAs are configured but none of their filenames contain `adapter`, `TaoMate`, or `RefVSR`, the configuration check adds a warning (saving is still allowed), so confirm that no other LoRA was selected by mistake.

### EverWorld-Omni Turbo (T2VA / I2VA / FL2VA / Ref2VA / Compose2VA)

EverWorld-Omni Turbo is a separate main model and a separate feature page, not an FL2VA / Ref2VA main model. It needs:

- the `diffusion_models/everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors` file (19.68 GiB, 6-step Turbo pruned INT8 ConvRot) from `EverWorld/EverWorld-Omni-1.0-ComfyUI`; **More → Model downloads** lists it
- the existing H3 Qwen3-VL 32B text encoder, H3 Video VAE, and H3 Audio VAE; **this page does not use a LoRA** (its model configuration shows no LoRA field)
- Tela 0.6.2 or newer. After the Omni engine starts, the plugin submits a tiny 5-frame text-only warm-up job and waits for it to finish before reporting ready.

Do not stack external LightX2V / PDD Turbo LoRAs on Omni Turbo: the checkpoint is already distilled for the fixed 6-step `lcm` recipe with CFG 1.0 and a manual sigma list. The plugin's Omni version pre-fills that official recipe and forces LoRAs off. The upstream weight license excludes the EU, UK, Republic of Korea, and the USA; read the [weight license](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI/blob/main/LICENSE) before downloading.

All inputs are optional, and all six official input forms are supported: T2VA (text only), I2VA (first frame only), FL2VA (first/last frames), Ref2VA (references only), and Compose2VA (keyframes + references, including voice references). The prompt format follows the inputs: T2VA/I2VA/FL2VA use the H3 three-section format, Ref2VA uses six sections, and Compose2VA uses the Director single-paragraph format (3–5 sentences, under 120 words; the opening frame is anchored as video frame 0 and is not called `<Picture 1>`, and reference images start at `<Picture 1>`). Only the prompt is required. Audio choices match the Reference page (Auto, keep reference audio, Generate, or No audio).

### Where to put files

The default model directory is **`<tela installation folder>\model`** (for example, `D:\Tela\model`), and the plugin automatically creates subfolders such as `vae`, `text_encoders`, and `upscale_models`. The table below lists suggested locations. When you open **Model configuration**, the top of the window automatically scans the Tela model directory; you can also click "Add ComfyUI directory" to choose ComfyUI's `models` folder, then click "Rescan". Scan results are candidates only; every feature version can still use an absolute path in any location, and compatible files already in ComfyUI can be reused directly.

| Type | Suggested location |
|---|---|
| Main model (FL2VA / Ref2VA / EverWorld-Omni / H3-Image / Viggle) | `model\diffusion_models\` |
| Text encoder | `model\text_encoders\` |
| Video / Audio / Image VAE | `model\vae\` |
| Optional LoRA, DWD adapter (not used by EverWorld-Omni) | `model\loras\` |
| Upscale model | `model\upscale_models\` |
| TaoMate adapter LoRA | `model\loras\TaoMate-RefVSR\` |
| TaoMate latent upscaler | `model\latent_upscale_models\TaoMate-RefVSR\` |

**Do not rename the files.** Except for the TaoMate-RefVSR 2K latent upscaler, which is identified by weight contents (`spatial_residual.*`) rather than by filename, the plugin and Tela normally determine model roles and quantization types from file names; candidate scanning still suggests upscalers by file name.

### Repository entry points (direct file links in MODELS.md)

| Model repository | Mirror (HF mirror) | Hugging Face |
|---|---|---|
| Comfy-Org/MiniMax-H3 (INT8 video, text encoder, VAE, LoRA) | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3) |
| Comfy-Org/MiniMax-H3-Image (H3-Image INT8, fallback image VAE) | [Mirror](https://hf-mirror.com/Comfy-Org/MiniMax-H3-Image) | [Hugging Face](https://huggingface.co/Comfy-Org/MiniMax-H3-Image) |
| EverWorld/EverWorld-Omni-1.0-ComfyUI (EverWorld-Omni Turbo main model) | [Mirror](https://hf-mirror.com/EverWorld/EverWorld-Omni-1.0-ComfyUI) | [Hugging Face](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI) |
| sfumato-ai/MiniMax-H3-INT4 (INT4 video/image generation, INT4 text encoder) | [Mirror](https://hf-mirror.com/sfumato-ai/MiniMax-H3-INT4) | [Hugging Face](https://huggingface.co/sfumato-ai/MiniMax-H3-INT4) |
| sfumato-ai/MiniMax-H3-NVFP4 (NVFP4 video/image generation, Blackwell only) | [Mirror](https://hf-mirror.com/sfumato-ai/MiniMax-H3-NVFP4) | [Hugging Face](https://huggingface.co/sfumato-ai/MiniMax-H3-NVFP4) |
| ostris/ostris_h3_image_vae (recommended image VAE) | [Mirror](https://hf-mirror.com/ostris/ostris_h3_image_vae) | [Hugging Face](https://huggingface.co/ostris/ostris_h3_image_vae) |
| Viggle/Viggle-Remake (Person replacement / Scene replacement) | [Mirror](https://hf-mirror.com/Viggle/Viggle-Remake) | [Hugging Face](https://huggingface.co/Viggle/Viggle-Remake) |
| Comfy-Org/RelayVSR (Upscale) | [Mirror](https://hf-mirror.com/Comfy-Org/RelayVSR) | [Hugging Face](https://huggingface.co/Comfy-Org/RelayVSR) |
| TaoLiveAIGC/TaoMate-RefVSR (TaoMate-RefVSR 2K upscale) | [Mirror](https://hf-mirror.com/TaoLiveAIGC/TaoMate-RefVSR) | [Hugging Face](https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR) |

When downloading from the command line, you can set the mirror first:

```powershell
$env:HF_ENDPOINT = "https://hf-mirror.com"
```

---

## Step 3: Configure a model version for each feature

The top of the workbench has three entries, **Workbench / Videos / Images**; engine logs live under **More → Engine log**. In Workbench, use the **Mode** selector on the toolbar to choose the feature (First/Last frame / Reference / EverWorld-Omni / Text to image / Image edit / Redraw / Storyboard · First/Last frame / Storyboard · Reference / Person replacement / Scene replacement / Upscale), use the **Model** selector to switch that feature's model version, and click **Model configuration** to open the configuration window. In any feature:

1. Click the **Model** selector on the toolbar (for example, **Pika H3**) to open the version dropdown, or click **Model configuration**. A fresh installation has no model versions yet; click "＋ Add version" first to create the first version
2. The configuration window is organized into three levels:
   - **Level 1: Feature** — First/Last frame / Reference / EverWorld-Omni / Text to image / Image edit / Redraw / Person replacement / Scene replacement / Upscale; the two Storyboard modes share the First/Last frame and Reference versions
   - **Level 2: Model version** — for example, `Pika H3`, `Pi H3`, and `＋ Add model version`. You enter the new version name yourself; technical names are no longer generated automatically
   - **Level 3: Files and parameters** — version name, model type, model files, LoRA, and sampling parameters
3. Each model file has a path input, a "Choose file" button, and a candidate dropdown; you can paste an absolute path directly, click the button to choose a file, or select from the scanned candidates. The plugin scans the Tela / ComfyUI model directories listed at the top, but scanning only provides candidates and does not save automatically.
4. The version type for the First/Last frame feature is "Standard" or "Pi H3 (DWD)". DWD versions do not use a Video VAE but need a DWD Adapter; Standard versions use the Video / Audio VAE. Text to image and Image edit each use an H3-Image main model + text encoder + Image VAE; the Image edit version adds a "Video VAE" encoder, and LoRA is set separately for each page. Redraw uses a Ref2VA main model + text encoder + Image VAE + "Video VAE"; **do not mix them up**. Upscale can use RelayVSR, SeedVR2, or TaoMate-RefVSR 2K: RelayVSR / SeedVR2 need an Upscale model and a matching Upscale VAE; TaoMate-RefVSR 2K needs a Ref2VA main model, text encoder, Video VAE, Audio VAE, latent upscaler, and at least one LoRA (`adapter.safetensors`, strength 1.0 recommended; use `branch` for LoRAs on INT4 / NVFP4 main models, `fold` is fine for INT8). The plugin identifies the TaoMate upscaler by `spatial_residual.*` weights, not by filename or folder; candidate scanning still looks for filename-matching upscalers under `latent_upscale_models`. The EverWorld-Omni page fixes the version type to "Omni Turbo (Compose2VA)": configure an Omni Turbo main model + text encoder + Video VAE + Audio VAE, with no LoRA, and require Tela 0.6.2 or newer
5. Click "Save and check". Before saving, checks are run first: if they pass, the configuration is saved and the window closes automatically; a new version that passes the checks is automatically set as the current version. If problems are found, a dialog appears and you can choose "Back to edit" or "Save as draft and close"; if you are modifying the version currently in use, there is an extra warning before saving. For an existing version, to make it current after saving, switch to it in the **Model** dropdown, or reopen its configuration and click "Set as active"

The engine uses the version currently selected for each feature. **You do not need to start the engine manually first**: generation jobs, Storyboards, and the toolbar's **Start engine** all use the current feature's version and start or restart the engine automatically when needed.

"Engine settings" now keeps only **tela.exe**. Model directory scanning is at the top of the **Model configuration** window: the Tela model directory is filled in automatically, and a ComfyUI model directory can be added manually; model files are still entered one by one under each feature version's "Configuration".

---

## Step 4: Generate

Just submit from the feature. If the engine is not running, the feature version differs from the engine's current version, or model content has changed, the plugin automatically starts / switches and restarts the engine (about 30 seconds). Switching is blocked while a job is running.

The **"Expansion Skill" button** beside AI expand selects the Expansion Skill used by the current feature; "Manage Expansion Skills…" at the bottom of the menu lists Skills by feature, where you can create, copy, and delete Skills and open a Skill for detailed editing. Standard H3 follows the official video skill `h3-prompt-writing`; the standard Skill does not preload extra optional requirements. For every video mode, expanded prompt prose is fixed to English (quoted narration, dialogue, signage, and on-screen text stay verbatim in their original language); custom Skills can add their own requirements and adjust content, style, and shot preferences, but cannot change the prose language. H3 fields, structure, labels, and original-text preservation rules are fixed; skill requirements in custom Skills can be pasted into "Extra requirements". "Format prompt" does not apply those Skill requirements. First/Last frame AI expand and Format prompt put each time range on its own line; First/Last frame and Reference durations follow the UI value, with no 15- or 60-second cap; long clips use Tela windowing. EverWorld-Omni AI expand and Format prompt use the Compose2VA Director single-paragraph rules (3–5 sentences, under 120 words) instead of H3 six-section fields, with tags from the current reference manifest. The image pages (Text to image, Image edit, and Redraw) also have a shared **Style** menu: a style is used only as visual guidance during AI expansion, is not written into the prompt box, and does not affect the mode-specific **Templates**; templates remain full prompt text and fill the prompt box when applied. A style never overrides the user's explicit content, reference/base-image constraints, or output language. On first use, 30 bilingual sample styles across 6 categories are imported and can be edited or deleted; open **Style** and choose a category before choosing a style.

The First/Last frame, Reference, and EverWorld-Omni pages also have an optional "Custom long-video windows" control, off by default; when off, Tela's default long-video handling applies. When enabled, it accepts window frames, overlap, blend mode, and RoPE (pre-filled with the official recommended 124 / 22 / warmup:4:5 / local). DWD and two-stage versions are not supported; EverWorld-Omni requires Tela 0.6.2+.

Each First/Last frame, Reference, and EverWorld-Omni clip card also has **Draft video mode**: tick it and optionally enter **Early-stop step k** (blank uses half the total steps). It supports H3 standard / Pika H3 / EverWorld-Omni single-clip versions and cannot be combined with Pi-H3 DWD, two-stage, Storyboards, or custom long-video windows. It first runs pass 1 of `tela render` (stop at step k to save the latent) and decodes a temporary preview, then pauses for confirmation while keeping the exclusive GPU reservation; pass 2 resumes the remaining steps from that latent only after you click **Continue pass 2** in the clip task row. The preview can be opened from the clip task row (not a Video library item). Submitting stops an idle generation engine automatically; if a generation, image, upscale, or early-stop job is using the GPU, submission is refused until it finishes, and an engine that is starting is also refused. The current version must pass the model-config check, and while it is queued, running, or waiting for confirmation, engine start and new upscales are blocked (the card still offers a manual **Stop engine** button). The result is saved directly to the video library; active passes show an indeterminate bar and stage text, waiting shows 50%, and completion shows 100%. Requires a `tela render` that supports `--stop-after-step`, `--resume-step`, and `--stop-preview` (verified on Tela 0.6.0).

- **First/Last frame**: Enter a prompt; you can provide a first/last frame or text only; click "Format prompt" to tidy the prompt, then submit the job
- **Reference**: Add reference images/videos/audio, write a six-part prompt, and submit the job
- **EverWorld-Omni**: First frame / last frame / reference slots are all optional, and all six official input forms are supported; the prompt format follows the inputs (H3 three-section without references, six-section with references only, and Compose2VA Director single paragraph with a first frame + references; the opening frame is anchored at frame 0 and is not called `<Picture 1>`, and reference images start at `<Picture 1>`); defaults are 6 steps `lcm`, CFG 1.0, and manual Sigma; do not stack Turbo LoRAs
- **Text to image / Image edit**: Two independent model configuration pages, both using an H3-Image main model to generate or edit images; **you must use a Tela-supported H3-Image model; ordinary ComfyUI NVFP4 image-generation weights cannot be used**
- **Redraw**: Use a Ref2VA main model + Image VAE to redraw a base image; image editing needs a "Video VAE" to encode the base image; it uses a different main model from Text to image / Image edit
- **Storyboard · First/Last frame / Storyboard · Reference**: Tela Multi-Shot Storyboard with up to 64 shots. Each shot supports a full prompt, duration, chaining, first/last frames, references, seed, CFG, negative prompt, and RefMod. AI can write the whole storyboard first; after editing, submit it once. Tela renders the shots in order on one engine, chains them according to `chain`, and concatenates one final video; intermediate shots are not saved separately
- **Person replacement / Scene replacement**: Person replacement uses a guide video + 1–4 reference images (no fixed pairing; assign roles as needed) + a prompt, with pinned frames optional; Scene replacement uses a source video + target frames + a prompt, and target frames should be pinned to the source frame number they were taken from, especially when there are cuts or when the composition must be locked; when frames are not pinned, reference images are only appearance references and the model decides placement. The reference image slots on both pages support dragging, pasting, uploading/replacing, zooming, and clearing; the results below are displayed as a job list, just like First/Last frame
- **Upscale**: In the Upscale feature, select video/image source files → select a model → start (the main engine must be stopped first). RelayVSR / SeedVR2 upscale directly; TaoMate-RefVSR 2K accepts videos only, asks for a **Prompt** and optional **Reference images** beneath, uses a fixed ×2, preserves source audio, and reuses the existing upscale queue
- **Video library**: Play, open folder, delete, and merge selected clips; each row offers "Continue from last frame" and "Continue reference" to connect the last frame to a new shot

For audio: First/Last frame and Storyboards offer only "Generate audio / No audio", with audio generated by default; Reference and EverWorld-Omni offer "Auto (by source)", keeping the reference video audio, generating audio, or using no audio; Person replacement / Scene replacement always keep the guide video's original audio.

The **DSH image gen/edit** switch at the top right of the workbench (left of **Refresh**) enables local image generation/editing in DSH. When it is on, DSH conversations provide `tela_generate_image` (using the current version of Text to image) and `tela_edit_image` (using the current version of Image edit); the models in both the Text to image and Image edit features must pass checks, otherwise the switch stays off and tells you which feature needs fixing.

By default, completed jobs are saved automatically to `<installation folder>\output`; videos appear in the video library and images appear in the image library (files are in `output\image`).

---

## How the three types of users get started

### 1. New users

```
Tela Workbench → Install Tela in the top notice bar → Download and install in one click (choose a folder such as D:\Tela)
→ Follow Step 2 to download models and put them in D:\Tela\model
→ Choose First/Last frame in Mode, then use the Model selector or Model configuration to select the model files and save
→ Submit your first video directly (the engine starts automatically)
```

### 2. ComfyUI users

1. Open the **Model** dropdown or **Model configuration**, and directly enter / select the model file paths in ComfyUI
2. The main model, LoRA, text encoder, and VAE can all stay in their original ComfyUI directories without copying; VAEs can be selected directly from nested subdirectories
3. The file picker starts near the directory of the current path, making it convenient to select files from the same model folder one after another
4. Save and check (closes automatically after the checks pass); the engine starts or switches automatically when generating
5. **Reuse only weights supported by Tela**: ordinary Comfy-Org / ComfyUI NVFP4 H3-Image main models cannot be used with Tela; see the image-generation notes in [MODELS.md](MODELS.md)

### 3. Existing tela users

1. In the `tela.exe` field under **More → Engine settings**, select your existing `tela.exe`
2. After upgrading and reloading the plugin, the first use of the new version automatically migrates old presets into model versions for each feature and backs up the old configuration as `tela-workbench.v1-backup-*.json`
3. Migrated versions carry a "Needs confirmation" mark; open **Model configuration** for each feature, verify the files, and check the migration confirmation before using them
4. The same feature can store multiple versions (for example, `Pika H3` and `Pi H3`), switched in the **Model** dropdown; old fixed preset files are not overwritten
5. Old combined image configurations are additionally split automatically into two version pages, "Text to image" and "Image edit"; the original image version is kept for Text to image, while Image edit receives a copy of the base files and the old Video VAE (if any); LoRAs are not copied

---

## Directory check

Using `D:\Tela` as an example (use the folder you actually chose):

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
│   ├── upscale_models\
│   └── latent_upscale_models\
├── presets\
│   ├── dsh-fl2va.txt
│   ├── dsh-ref2va.txt
│   ├── dsh-viggle-swap.txt
│   └── dsh-viggle-edit.txt
├── output\          ← finished clips
├── input\           ← uploaded assets, extracted frames, last frames
├── cache\           ← tela cache (text_encoders/prompts/spill)
├── spill\
├── library.json
└── tela-workbench.log
```

VAEs can be placed in any directory (including ComfyUI's nested `vae` subdirectories); simply select or enter the file path in the feature version configuration.

---

## Command-line batch download (optional)

```powershell
$root = "D:\Tela\model"
mkdir "$root\diffusion_models", "$root\text_encoders", "$root\vae", "$root\loras" -Force

# Video INT8 (First/Last frame + Reference share the text encoder and VAEs)
hf download Comfy-Org/MiniMax-H3 `
  diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors `
  diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors `
  text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors `
  vae/minimax_h3_video_vae_int8_convrot.safetensors `
  vae/minimax_h3_audio_vae_fp32.safetensors `
  loras/pika_h3_flex_fl2va_v1_bf16.safetensors `
  loras/pika_h3_flex_ref2va_v1_bf16.safetensors `
  --local-dir "$root"

# EverWorld-Omni Turbo (Compose2VA; reuses the H3 text encoder and video/audio VAEs above)
hf download EverWorld/EverWorld-Omni-1.0-ComfyUI `
  diffusion_models/everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors `
  --local-dir "$root"

# H3-Image generation INT8 main model + recommended 2D Image VAE
hf download Comfy-Org/MiniMax-H3-Image `
  diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors `
  --local-dir "$root"
hf download ostris/ostris_h3_image_vae `
  ostris_h3_image_vae_fp16.safetensors `
  --local-dir "$root\vae"
```

If the `hf` command is not installed: `pip install -U "huggingface_hub[cli]"`. This only demonstrates INT8 video and H3-Image; for INT4, NVFP4, Reference, Person replacement/Scene replacement, Upscale, and direct file links, see [MODELS.md](MODELS.md).

---

## Frequently asked questions

| Issue | Solution |
|---|---|
| Cannot find tela / buttons are grayed out | Run the one-click install first (click **Install Tela** on the top notice bar), or select `tela.exe` under **More → Engine settings** |
| Missing ffmpeg / playback shows no duration | Click **Install / repair** on the top notice bar to install ffmpeg automatically, or download it manually from https://www.gyan.dev/ffmpeg/builds/ and place it in `<installation folder>\bin` |
| Missing text encoder | In the corresponding feature's **Model configuration**, select the text encoder file (a Qwen3-VL 32B encoder is required; smaller encoders need a Plato Key, which the plugin does not currently substitute) |
| Missing VAE | In the corresponding feature's **Model configuration**, select the VAE file directly; no flat copying is needed |
| EverWorld-Omni reports that Tela 0.6.2 or newer is required | Upgrade Tela to 0.6.2 or newer; the plugin targets that version, and the Omni engine does not start when its version check fails |
| EverWorld-Omni prompt format does not match the inputs | Use AI expand / Format prompt to switch formats automatically from the inputs; no references use the H3 three-section format, references only use six sections, and a first frame + references use the Director single paragraph |
| EverWorld-Omni configuration check says it is not an EverWorld-Omni main model | Select `everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors` from `EverWorld/EverWorld-Omni-1.0-ComfyUI`; do not use an FL2VA, Ref2VA, or H3-Image main model, and do not stack Turbo LoRAs |
| The first EverWorld-Omni job reports `0.00 GiB headroom` / fails to read a reference asset | The plugin runs a 5-frame text-only warm-up after starting the Omni engine; wait until the engine is ready before submitting. If it still fails, check the Compose2VA host-RAM warm-up lines under **More → Engine log** and confirm the Tela version |
| EverWorld-Omni prompt tags are easy to confuse | The first frame is anchored as video frame 0 and must not be called `<Picture 1>`; reference images start at `<Picture 1>`, reference videos use `<Video N>`, and reference audio uses `<Audio N>`; Tela appends keyframes after the reference images when numbering them |
| Image generation error / model fails to load | If you are using an ordinary ComfyUI NVFP4 H3-Image main model, Tela does not support it; switch to a Tela-supported version listed in [MODELS.md](MODELS.md) (INT8 / INT4 / NVFP4) |
| NVFP4 fails to start | NVFP4 is supported only on Blackwell (RTX 50 series / RTX PRO 6000 / GB10); on RTX 30/40, use INT8 or INT4 and make sure the main model and text encoder match |
| Engine starts slowly | Loading weights for the first time takes 30–120 seconds; check **More → Engine log** to confirm progress |
| Storyboard submission says the engine and page model differ | A storyboard mode uses the version currently selected for First/Last frame or Reference; switch to that storyboard mode, start the engine, and submit again |
| Storyboard job reports checkpoint not found or a missing default preset | Tela 0.5.26's new multi-shot HTTP endpoint could fall back to the default preset between shots; upgrade Tela to 0.6.0 or newer |
| Cannot start after legacy configuration migration | Open **Model configuration** for the feature, verify the files, check the migration confirmation, save, and try again |
| Image edit reports `video VAE encoder not found` | Open **Model configuration** for the Image edit feature and select an H3 Video VAE in the current "Image edit" version (the Image VAE cannot replace it) |
| Video reports `video VAE decoder not found` | Update the plugin; make sure the version for the corresponding video feature has a valid Video VAE selected. The plugin now passes the same file to Tela as both encoder and decoder |
| `local file paths are not allowed over HTTP for 'audio'` | This is a change in how Tela 0.5.22+ handles the multipart `audio` field; after updating the plugin, video jobs pass the audio mode through `options` |
| The DSH image gen/edit switch cannot be turned on | Text to image and Image edit must each have a current version that passes validation; open **Model configuration** for both features to view the specific errors |
| TaoMate upscale configuration reports a missing LoRA / not a spatial-residual upscaler | The upscale version has no TaoMate adapter LoRA, or the latent upscaler is not a weight with `spatial_residual.*` keys. Add `adapter.safetensors` (LoRA, strength 1.0 recommended; use `branch` on INT4 / NVFP4 main models) and select TaoMate's `upsampler.safetensors` as the latent upscaler in the version under Upscale |
| Early-stop handoff reports active GPU work / an engine that is starting | Early-stop handoff does not interrupt running generation, image, or upscale jobs, and cannot start while the engine is still starting; wait for the current job or engine start to finish, then submit. An idle engine is stopped automatically on submission, or you can stop it manually from the clip card or toolbar. A running or waiting handoff still blocks engine start and new upscales |
| The early-stop progress bar moves continuously instead of showing a percentage | Tela CLI has no per-step percentages when piped. Pass 1 pauses at 50% after it finishes; click **Continue pass 2** in the task row to continue, and completion shows 100% |
| TaoMate configuration check warns that LoRA filenames contain none of adapter / TaoMate / RefVSR | LoRAs are configured, but no filename indicates that it is the TaoMate adapter. This is a warning and saving is still allowed; confirm the selected file is `adapter.safetensors`, or switch to the correct TaoMate adapter |
| Changes to the engine/model do not take effect | Select or save the version in the feature; it switches automatically before generation. You can also stop the engine and start it again from the toolbar |
| You want to clear what you entered | **Clear draft** at the top right of the workbench clears the feature forms, Person replacement and Storyboard results, and completed/failed upscale task records; running or queued Person replacement / Storyboard jobs stay, while configurations and generated files are untouched |
| You want to free space on the C: drive | Models, caches, and outputs are already under the installation folder; if `C:\Users\<you>\.cache\tela` was left over from earlier, you can delete it yourself |

See [MODELS.md](MODELS.md) for the complete model links; see `DETAIL.md` for more implementation details and `AGENT.md` for the troubleshooting manual. The **More** menu also provides "Documentation", "Model downloads", and "Credits" for documentation, download addresses, and project links.
