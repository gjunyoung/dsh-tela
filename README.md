# Tela Workbench

Unofficial Windows plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) that installs, configures, and drives the local [tela](https://github.com/sfumato-ai/tela) (MiniMax-H3 and H3-Image) engine from a DSH panel.

> **Unofficial community project.** This plugin is not affiliated with, sponsored by, or endorsed by Sfumato AI / ScrapeGraphAI Inc. "tela", "MiniMax-H3", and other names are the property of their respective owners. The plugin does not include tela source code, tela binaries, or model weights.

English | [中文](#中文)

Repository: <https://github.com/gjunyoung/dsh-tela> · Latest release: [v1.10.0](https://github.com/gjunyoung/dsh-tela/releases/tag/v1.10.0) · npm: [dsh-tela](https://www.npmjs.com/package/dsh-tela)

## Features

- Install or update tela and ffmpeg into a folder you choose, and detect an existing tela installation
- Configure the engine and per-function model versions with explicit absolute paths, saved LoRAs, and sampling parameters
- Single Tela workbench shell with **Workbench / Videos / Images** navigation, **More** for update checks, engine settings, engine logs, documentation, model downloads, and credits, plus Mode/Model selectors, Model configuration, system metrics, and engine start/stop in the workbench toolbar
- Scan the Tela model folder and an optional ComfyUI models folder; candidate dropdowns and **重新扫描** refresh suggestions without selecting or saving paths automatically, while every path can still be pasted or picked directly
- Choose the function with the **Mode** selector and the model version with the **Model** selector; **Model configuration** opens a three-level dialog: function → model version → files and parameters
- **文生图** and **图生图** use separate model-version lists (each can use H3-Image or Ideogram 4.6) with independent LoRAs; H3-Image **图生图** can add a video VAE for reference-image encoding. Existing combined image configs migrate automatically without copying LoRAs, and a fresh install starts with no placeholder model versions
- Generate clips with:
  - first/last-frame conditioning
  - reference images, videos, and audio
  - **EverWorld-Omni Turbo**: a separate **EverWorld-Omni** mode and model version (Omni Turbo checkpoint, H3 text encoder, video/audio VAEs; no LoRA). Uploads are split into two optional areas — first/last frames on top and reference images/videos plus optional audio below. All six official input forms are accepted: T2VA (text only), I2VA (first frame), FL2VA (first/last frames), Ref2VA (references only), and Compose2VA (keyframes + references, including voice references). Prompts follow the inputs: T2VA/I2VA/FL2VA use the H3 three-section format, Ref2VA uses six sections, and Compose2VA uses the Director single paragraph (3–5 sentences, under 120 words): the opening frame is anchored as frame 0 and must not be called `<Picture 1>`; references start at `<Picture 1>` and Tela appends keyframes. Defaults are the official Turbo recipe (6 steps, `lcm`, CFG 1.0, manual six-interval sigmas). Requires Tela 0.6.2 or newer; starting an Omni engine also runs a tiny text-only warm-up job to work around Tela's host-RAM ledger bug (upstream tela#635)
  - Tela multi-shot storyboards: choose **Storyboard · First/Last frame** or **Storyboard · Reference** from the **Mode** selector to edit each shot's prompt, duration, chain flag, first/last frames, references, seed, CFG, negative prompt, and RefMod. Submit the whole storyboard as one Tela job; Tela renders the shots in order, chains the previous shot's final frame by default, and concatenates one video. AI can write the entire Tela storyboard from an idea, and all prompts are fixed before rendering. Intermediate shot files are not kept separately. Storyboards require Tela 0.6.0 or newer
  - person replacement (Viggle Remake): a bounded AI prompt harness for the official MiniMax-H3 six-section prompt. Upload 1–4 reference images in any combination (no fixed face close-up / three-view pairing); write which person each image replaces, and the current vision-capable DSH chat model loads the selected fixed person-replacement skill plus your editable experience notes to write the sections, which the harness validates with at most one repair. The generated prompt stays editable; no tools are used; identity references work without pinned frames
  - scene replacement (Viggle Edit): pin target frames to their source frames when composition must be locked; unpinned images are references only, and the model chooses where they land
  - draft video mode in each single-clip First/Last frame, Reference, and EverWorld-Omni card: tick **Draft video mode** and optionally enter **Early-stop step k**; the plugin runs pass 1 to step k and pauses, keeping its GPU slot, so you can inspect the pass-1 preview and choose **Continue pass 2** or cancel; pass 2 then continues from the same latent at the same resolution and saves the result directly. The shot's task row shows the status, pass, and **Early-stop handoff k/N** fact, with **Pass-1 preview**, **Continue pass 2**, and **Cancel** as appropriate; pass 1 also decodes a temporary preview video that can be opened from the task row. It is available for single-clip H3 standard, Pika H3, and EverWorld-Omni versions; Pi-H3 DWD, two-stage versions, and storyboards are not available, and it cannot be combined with custom long-video windows. If the serve engine is idle, submitting stops it automatically; if a generation, image, or upscale job is active, submission is refused until it finishes. While the handoff is queued, running, or waiting, engine start and new upscales are blocked. It requires a Tela build whose `render` command supports `--stop-after-step`, `--resume-step`, and `--stop-preview` (verified on Tela 0.6.0)
- Audio controls: first/last-frame and storyboard jobs choose between generating audio and no audio and default to generating audio; reference jobs keep **自动** (reuse the guide video's audio when possible), forced original audio, generate, and no audio; person-replacement and scene-replacement jobs keep the guide video's original audio
- Text-to-image and reference-image editing with H3-Image or Ideogram 4.6, plus canvas redraw with Ref2VA; results are saved in the image library
- Image prompt styles: Text to image, Image edit, and Redraw share one **Style** library, while each mode remembers its own selected style. A selected style is sent only with image AI expansion as subordinate visual guidance; it never replaces the prompt box, templates, or the user's explicit content, reference/base-image constraints, edit scope, output language, or H3-Image rules. On first use, 30 sample styles across 6 categories are seeded once into the shared library with Chinese and English names/descriptions; they are ordinary styles that can be edited or deleted, and the Style menu groups them into two levels by category (plus a Custom group for user-created styles)
- Enable the **DSH image gen/edit** switch at the top right of the Tela workbench, next to the VRAM / GPU controls, to expose `tela_generate_image` (using **文生图**) and `tela_edit_image` (using **图生图**); both image features must pass model validation
- Viggle reference slots and result task lists use the same image-slot and job-row behavior as the first/last-frame page
- Upscale existing clips with RelayVSR or SeedVR2; the model version includes the upscaler and its matched VAE, and the task list shows newest jobs first
- **TaoMate-RefVSR 2K** on the Upscale page: a video-only, reference-guided 2K upscale with a required **Prompt**, up to 9 optional **Reference images** (1–4 recommended), fixed ×2, a 2-step Euler refinement, and locked source audio. Its version uses the H3 Ref2VA stack (checkpoint, Qwen3-VL 32B text encoder, video and audio VAEs), the TaoMate adapter LoRA, and a spatial-residual latent upsampler; validation requires at least one LoRA, and if none of the LoRA filenames contain adapter, TaoMate, or RefVSR it adds a warning without blocking saving; jobs reuse the existing upscale queue and are refused while the engine or an early-stop handoff is using the GPU. Image sources and per-job scale controls are not supported. Requires Tela 0.5.24 or newer (the plugin targets Tela 0.6.x). The upstream project declares its weights for academic research and demonstration only, with no commercial use; read its license. The RelayVSR/SeedVR2 path is unchanged
- Video library: studio cards with a play tile, a compact metadata line, reveal, delete, merge selected clips, continue from the last frame, continue as reference, auto-save, and run metadata; playback uses the shared player (the complete file is loaded before playback and uses browser-native controls for reliable seeking)
- AI prompt expansion and Tela storyboard script writing through your configured DSH chat model, with per-function Expansion Skills. The storyboard writer writes all shot prompts before rendering; the selected Expansion Skill is applied to the storyboard, and Skill sections whose headings prescribe output modes, output formats, or bilingual duplicate delivery (for example Mode A–J) are ignored for that call without modifying the Skill file. For every video mode the expanded prompt prose is fixed to English (quoted narration, dialogue, signage, and on-screen text stay verbatim in their original language); the standard H3 Skill follows the official h3-prompt-writing rules, while custom Skills can add their own requirements and shot preferences; format conversion does not apply Skill content; for First/Last frame, both AI expand and format conversion put each time range on its own line and follow the requested duration
- First/Last frame, Reference, and EverWorld-Omni long clips can use Tela context windows: an optional **Custom long-video windows** block (off by default; when off, Tela's default long-video handling applies) pre-fills the official recommended 124 / 22 / warmup:4:5 / local and passes window frames, overlap, blend mode, and RoPE to Tela. Prompts keep their existing formats and are not split per window; reference assets apply to all windows. DWD and two-stage versions do not support windowing
- Expansion Skills are selected from the Expansion Skill button beside AI expand; the Skill menu bottom opens the manager for creating, editing, copying, and deleting per-function Skills. H3 structure, labels and original-language preservation are read-only, and no extra optional requirements are preloaded into the standard Skill
- Model-config saves check before writing; passing checks save and close, while failures let you return to editing or save a draft and close
- English / 中文 interface; new generated files use default names in the selected language
- Two read-only update checks under **More**: **Check Tela update** compares the engine with the latest GitHub release, and **Check plugin update** compares the Workbench plugin with the latest npm release
- Clear draft resets the workbench forms and hides completed/failed upscale, Person replacement, and Storyboard records; running or queued jobs and generated files remain untouched
- Engine logs are under **More → Engine log**; VRAM/GPU/temperature/RAM metrics, running jobs, and progress are shown in the workbench toolbar and task rows

## Changelog

Full release notes and history are in [CHANGELOG.md](CHANGELOG.md).

- **v1.10.0** — Image prompt styles: Text to image, Image edit, and Redraw share one Style library and seed 30 editable bilingual sample styles across 6 categories, and image AI expansion uses the selected style as subordinate visual guidance. Draft video mode now stops an idle serve engine on submission and refuses active work or a starting engine. FL2VA prompt expansion supports multiple shots without a single-shot preference.
- **v1.9.0** — EverWorld-Omni Turbo: a new **EverWorld-Omni** mode with its own model configuration, all six official input forms (T2VA, I2VA, FL2VA, Ref2VA, Compose2VA, and Compose2VA voice), automatic prompt format and Expansion Skill selection, the official 6-step Turbo recipe, engine-start warm-up, and draft video mode/custom long-video windows. Same-resolution early-stop handoff is now labeled **Draft video mode**; Omni drafts keep their prompt across page switches, Omni video paste/drop targets a reference slot, reference slots support paste targeting, and image-edit empty slots are selectable. Omni requires Tela 0.6.2 or newer.
- **v1.8.0** — Reworked workbench shell with Workbench/Videos/Images navigation, Mode/Model selectors, a compact More menu, studio-style library cards, refreshed reference and image-edit inputs, and same-resolution early-stop handoff, plus TaoMate-RefVSR 2K; image edit and Redraw avoid Tela 0.6.2's host-RAM reference guard by starting with codec preloading off, and engine restarts now wait for the old process to exit. Tela 0.6.2 is the documented version.
- **v1.7.1** — DSH 0.4 compatibility: `engines.dsh` now accepts DSH `0.4.0-rc.1` while retaining 0.3 support, so the Tela sidebar entry and host tools load again after updating DSH.
- **v1.7.0** — Tela native multi-shot storyboards replace the segmented long-video writer: AI-written or manual 1–64 shot storyboards render in one Tela job, chain frames, and concatenate into one video; per-shot references, first/last frames, seed, CFG, negative prompt, and RefMod are supported. Adds Ideogram 4.6 image models, optional custom long-video windows, floating resource sliders, clearer Clear draft behavior, and a reorganized help/documentation UI. Storyboards require Tela 0.6.0 or newer; Tela 0.6.1 is the documented version.
- **v1.6.0** — Person replacement (formerly Person swap) now accepts 1–4 independent reference images instead of fixed two-image pairs, maps each picture to a target, and recommends one image for close-ups and two for medium/long shots; Scene replacement (formerly Scene change) is the new label; documentation tested versions were updated to DSH 0.3.0-rc.5 and Tela 0.5.26.
- **v1.5.0** — Long video now defaults to an AI-planned, dynamic tail-frame workflow: the harness chooses 2–12 clips and each clip's frame count (5–362, `17n+5`), writes every segment prompt from the real start frame just before generation, validates plan/segment output, and shows actual prompts; first-frame warnings, prompt-style output-format isolation, audio-anchor checks, English progress labels, and Node tests are included. Chinese/English user docs and developer docs were refreshed. The old single-pass `/long-video/prompt` route and AI long-text buttons are removed; Manual storyboard remains available.
- **v1.4.0** — the shared media player now loads the full file first and uses browser-native controls for reliable seeking; Person replacement AI prompt generation is now a bounded, skill-driven harness with fixed two-image reference pairs, explicit target mapping, and one validation repair; running/queued Person replacement jobs are shown separately from completed/failed results, and Clear draft removes only finished Person replacement results.
- **v1.3.1** — installer downloads are more reliable: SHA-256-verified mirrors are tried first, tela is fetched in parallel chunks, stalled chunks retry automatically, verified cached archives are reused, and cancellation now stops both the tela download and the automatic ffmpeg step.
- **v1.3.0** — video playback now uses a self-drawn seekable timeline in the shared DSH player; video-mode prompt prose is fixed to English while native-language spoken/on-screen text stays verbatim; Person replacement AI prompts record the original target's visible traits and remove that target; SeedVR2 upscaling is documented alongside RelayVSR.
- **v1.2.0** — AI read-image generation of the official MiniMax-H3 six-section person-replacement prompt, with other visible people preserved as `<Subject N>`; standalone person-replacement template buttons removed; upscale task list sorted newest first; English/Chinese docs, panel help, and package metadata updated.
- **v1.1.0** — model scanning and candidate pickers; placeholder-free fresh configs; separate **文生图** / **图生图** model versions with automatic migration; DSH image-tool validation across both image pages; first/last-frame audio-default cleanup; Tela 0.5.22+ multipart `audio` workaround and explicit video-VAE decoder paths; completed English panel localization, English editions of all four detailed docs, and refreshed README screenshots.
- **v1.0.1** — npm publication (`dsh-tela`), complete changelog and release notes, README install updates; runtime code is unchanged from v1.0.0.
- **v1.0.0** — per-function model versions and migration; H3-Image text-to-image, image-to-image and redraw plus the image library; reference-audio labels and extra audio; prompt normalization and per-function prompt styles; model download guide with the H3-Image NVFP4 warning; UI and documentation updates.

## Screenshots

English UI:

![Tela Workbench first/last-frame panel in English](assets/screenshots/01-first-last-frame-en.png)

![Tela Workbench model configuration in English](assets/screenshots/03-model-settings-en.png)

![Tela Workbench video library in English](assets/screenshots/04-video-library-en.png)

![Tela Workbench text-to-image panel in English](assets/screenshots/06-text-to-image-en.png)

Chinese UI:

![Tela Workbench first/last-frame panel in Chinese](assets/screenshots/05-first-last-frame-zh.png)

> The model-configuration and video-library screenshots include paths and files created during development. Existing files keep their names; new files generated in the current UI language use its default name prefix.

## Requirements

- **Windows only** at the moment. The plugin uses Windows PowerShell and built-in Windows commands.
- DSH `^0.3.0-rc.2 || ^0.4.0-rc.1` (tested with DSH 0.4.0-rc.1)
- A supported NVIDIA GPU and driver; see tela's hardware requirements
- tela 0.6.2 (storyboards require 0.6.0 or newer; TaoMate-RefVSR 2K requires 0.5.24 or newer; the EverWorld-Omni page requires 0.6.2 or newer), ffmpeg/ffprobe, and model files
- Enough disk space for tela and the MiniMax-H3 / H3-Image / EverWorld-Omni model files

## Model downloads

Open **More → Model downloads** in the Tela workbench, or use [docs/MODELS.md](docs/MODELS.md). Every required model is listed with both a domestic mirror link (`hf-mirror.com`) and a Hugging Face link, grouped by feature. File names must stay unchanged.

**Still images (H3-Image / Ideogram 4.6): use only Tela-supported weights.** For H3-Image, the ordinary ComfyUI / Comfy-Org NVFP4 H3-Image DiT (`Comfy-Org/MiniMax-H3-Image` → `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors`, and community ComfyUI NVFP4 image packs) is **not compatible with Tela**. Use the Comfy-Org H3-Image INT8 `convrot` DiT, or the Sfumato INT4/W4A8 or NVFP4 models listed in the download page. Tela NVFP4 requires a Blackwell GPU (RTX 50-series / RTX PRO 6000 / GB10); RTX 30/40 must use INT8 or INT4. Ideogram 4.6 is a separate image family: use `ideogram_4.6_int8_convrot.safetensors` with `qwen3vl_8b_int8_convrot.safetensors` and `flux2-vae.safetensors`.

**Reference-guided upscaling (optional): TaoMate-RefVSR 2K.** Download `adapter.safetensors` (about 2.48 GB) for `model\loras\TaoMate-RefVSR\` and `upsampler.safetensors` (about 1.4 GB) for `model\latent_upscale_models\TaoMate-RefVSR\` from [TaoLiveAIGC/TaoMate-RefVSR](https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR), and use the normal H3 Ref2VA base stack. Tela added native TaoMate-RefVSR support in 0.5.24; the plugin targets Tela 0.6.x and does not upgrade an existing Tela 0.6.2 installation. The upstream project declares its weights for academic research and demonstration only, with no commercial use; read its license before use. The in-app **More → Model downloads** page lists both files with mirror and Hugging Face links. Draft video mode needs no additional weights; it reuses the current First/Last frame, Reference, or EverWorld-Omni model version.

**EverWorld-Omni Turbo (Compose2VA, optional).** Download `everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors` (19.68 GiB) from [EverWorld/EverWorld-Omni-1.0-ComfyUI](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI) (also listed in **More → Model downloads**) and place it in your model folder. Reuse your H3 Qwen3-VL 32B text encoder and the H3 video/audio VAEs; the plugin's **EverWorld-Omni** page does not use LoRA. Do not stack external LightX2V / PDD Turbo LoRAs: the Turbo checkpoint is already distilled for the fixed 6-step `lcm` recipe. Requires Tela 0.6.2 or newer. The upstream weight license excludes the EU, UK, Republic of Korea, and the USA; read its license before downloading.

## Install

1. Install DSH on Windows.
2. Install the plugin with one of these methods:

   ```bash
   # npm package
   dsh plugin add dsh-tela

   # Or prebuilt GitHub Release package
   dsh plugin add https://github.com/gjunyoung/dsh-tela/releases/download/v1.10.0/dsh-tela-1.10.0.tgz

   # Or install directly from the GitHub repository
   dsh plugin add github:gjunyoung/dsh-tela
   ```

   You can also paste `dsh-tela`, the Release tarball URL, or the repository URL into **Plugins → Add plugin**.
   The npm package is [`dsh-tela`](https://www.npmjs.com/package/dsh-tela); `dsh plugin add dsh-tela` installs the latest npm release.
3. Enable the plugin if it is not enabled yet. Open the **Tela** entry in the left sidebar.
4. When tela or ffmpeg is missing, use **Install Tela / Install · repair** in the notice bar at the top of the Tela workbench to install them; **More → Engine settings** can point at an existing `tela.exe`. The installer downloads tela in parallel chunks, prefers the SHA-256-verified `gh-proxy.com` / `ghproxy.net` mirrors (GitHub is the fallback), retries stalled chunks, reuses a verified cached archive, and can be cancelled during both the tela download and the automatic ffmpeg stage. The install window closes automatically after a successful install, file pick, or ffmpeg install.
5. Open **More → Model downloads** (or [docs/MODELS.md](docs/MODELS.md)) and download the required models. You can place them anywhere you prefer; an existing ComfyUI folder is fine for compatible files.
6. In the workbench toolbar, use the **Model** selector to choose a version or **Model configuration** to add/edit versions. A fresh installation starts with no model versions: open **Model configuration**, click **＋ Add version**, and enter its name, type and file paths. At the top of **Model configuration**, use **Add ComfyUI directory** to add an existing ComfyUI `models` folder and **Rescan** to refresh candidates from the Tela model folder and that ComfyUI folder. The dialog walks through **function → model version → files and parameters**. Each model file has a path input, a file picker and a candidate dropdown; any path can still be entered manually. Version names are yours to choose, for example Pika H3 / Pi H3. **文生图** and **图生图** now have separate model-version lists (each can use H3-Image or Ideogram 4.6), so they can have different LoRAs; an H3-Image **图生图** version can also set a video VAE for reference-image encoding. Existing combined configurations migrate automatically: the **文生图** version is kept and **图生图** receives a copy of its base model files plus the old video VAE selection (if one was set), without any LoRA; no copy button is added.
   The **EverWorld-Omni** page uses its own version type **Omni Turbo (Compose2VA)**: select the Omni Turbo checkpoint plus the regular H3 text encoder and video/audio VAEs; no LoRA field is shown.

Detailed documentation is available in English ([INSTALL](docs/en/INSTALL.md), [MODELS](docs/en/MODELS.md), [DETAIL](docs/en/DETAIL.md), [AGENT](docs/en/AGENT.md)) and Chinese ([INSTALL](docs/INSTALL.md), [MODELS](docs/MODELS.md), [DETAIL](docs/DETAIL.md), [AGENT](docs/AGENT.md)).

## First-run notes

- Runtime model selection is explicit: every version stores absolute paths for its checkpoint, text encoder, VAEs, LoRA files, and optional extra files. VAE files may stay in nested ComfyUI folders; they do not need to be copied into a flat `vae` folder.
- The **模型配置** page scans the Tela model folder and an optional user-added ComfyUI models folder. Candidates are suggestions only: they are never selected or saved automatically, and paths can still be pasted directly or picked with the file picker. Ordinary ComfyUI / Comfy-Org NVFP4 H3-Image main models remain visible as candidates and trigger a compatibility warning instead of being filtered out.
- A fresh installation does not pre-create placeholder model versions. Add the first version from **Model configuration → ＋ Add version**. Existing old presets still migrate automatically.
- The old combined image configuration also splits once automatically: the existing image version stays **文生图**; **图生图** gets the base files and the old video VAE selection (if any), while LoRAs are not copied. **文生图** no longer exposes a video VAE field.
- The workbench toolbar shows the current **Mode** and **Model** (for example **First/Last frame** and **Pika H3**); the model dropdown switches versions and **Model configuration** opens the config dialog.
- Upgrading from the previous schema migrates the old presets into per-function versions and saves a backup (`tela-workbench.v1-backup-*.json`). Migrated versions are marked for confirmation; review them, tick the migration confirmation, and save before they can start the engine.
- Model files are not bundled. The **模型下载** page links to the official and mirror model files, and the plugin can reuse compatible files already available under a ComfyUI installation (H3-Image NVFP4 compatibility is limited as described above).
- The **EverWorld-Omni** page accepts all six official input forms; only the prompt is required, and every keyframe and reference slot is optional. Starting the Omni engine runs a short text-only warm-up before the engine reports ready.

## Network and data

The plugin itself runs on your machine and starts tela/ffmpeg locally. It uses the network for:

- loading tela release information from the GitHub API for update checks and downloading tela archives from the `gh-proxy.com` / `ghproxy.net` mirrors or GitHub Releases when you request an install/update; every archive is checked against the SHA-256 digest returned by the GitHub API, stalled chunks are retried, and a verified cached archive is reused
- checking the Workbench plugin version against the npm registry (`registry.npmjs.org`) when you click **More → Check plugin update**
- downloading ffmpeg/ffprobe from their upstream download sources when you request the ffmpeg install
- opening the model download links you choose (Hugging Face and other upstream pages)
- prompt expansion and storyboard script writing through the chat model configured in DSH; the selected prompt text, overall idea, attached reference frames/images, and storyboard JSON may be sent to that model provider

The plugin implements no separate analytics or telemetry service. Generated videos, logs, input files, and caches are stored in the folders selected in the plugin.

The plugin exposes local routes under `/api/tela-workbench` on the DSH Web server and talks to a local tela HTTP server. Review the code before running it on a shared machine.

## Limitations

- Windows only (see above)
- tela and model licenses are separate from this plugin's license
- Switching functions, versions, or model-content changes requires an engine restart (about 30 seconds); the panel shows when the running engine differs from the current function and switches automatically before the next generation when no job is running
- Some operations (model validation, upscaling, engine start) can take a long time and depend on the local GPU and files
- Draft video mode and TaoMate-RefVSR 2K use `tela render` CLI runs that need exclusive use of the GPU. Submitting draft video mode stops an idle serve engine automatically; if a generation, image, or upscale job is active, submission is refused until it finishes. TaoMate-RefVSR 2K still requires the serve engine to be stopped first. While a handoff is queued, running, or waiting for confirmation, engine start and new upscales are blocked; while an upscale is running, a handoff cannot start. Tela CLI has no per-step percentages in a pipe, so active early-stop passes show an indeterminate bar and pass text; after pass 1 the bar shows 50% while waiting for confirmation, and 100% on completion. Pass 1 also decodes a temporary preview (cache only, not a library item).
- TaoMate-RefVSR 2K accepts video sources only, runs at a fixed ×2 scale, and has no per-job scale control or image-source support.
- The **EverWorld-Omni** page supports all official input forms and selects the prompt format from the supplied inputs. Draft video mode and custom long-video windows follow the same rules as the First/Last frame and Reference pages (including their mutual exclusion), Omni versions do not accept LoRAs, and the first engine start after selecting an Omni version waits for a 5-frame text-only warm-up copy before accepting jobs.

## License and upstream notices

- The plugin code in this repository is available under the **MIT License**. See [LICENSE](LICENSE).
- [tela](https://github.com/sfumato-ai/tela) is a separate project by ScrapeGraphAI Inc. (Sfumato AI). Its source and releases are distributed under the Business Source License 1.1 (BUSL-1.1); see [tela's LICENSE](https://github.com/sfumato-ai/tela/blob/main/LICENSE). Your use of tela is governed by that license and its additional use grant.
- MiniMax-H3 model weights and other model files are distributed separately by their respective publishers under their own licenses. Do not redistribute model files unless the applicable license allows it.
- This repository does not redistribute tela, its binaries, or model weights. When the plugin downloads them, it obtains them from the upstream sources.

This is an unofficial community integration. If you are unsure whether your use of tela meets its license terms, review the upstream license or contact Sfumato AI.

## 中文

**Tela 工作台**是一个非官方 Windows DSH 插件，用来在 DSH 面板里安装、配置并驱动本地 [tela](https://github.com/sfumato-ai/tela)（MiniMax-H3 / H3-Image）引擎。

> 本项目是社区作品，与 Sfumato AI / ScrapeGraphAI Inc. 没有关联，也未获得其赞助或背书。仓库不包含 tela 源码、tela 二进制或模型权重。

最新发布：[v1.10.0](https://github.com/gjunyoung/dsh-tela/releases/tag/v1.10.0) · npm：[dsh-tela](https://www.npmjs.com/package/dsh-tela)

### 功能

- 一键安装/更新 tela 和 ffmpeg，或指定已有的 `tela.exe`
- **EverWorld-Omni Turbo**：独立的「EverWorld-Omni」模式和模型配置（Omni Turbo 主模型 + H3 文本编码器 + 视频/音频 VAE，不使用 LoRA）。上传区分成两个可选区域：上半部分是首帧/尾帧，下半部分是参考图/参考视频和可选额外音频。支持官方 6 种输入形态：T2VA（纯文本）、I2VA（仅首帧）、FL2VA（首尾帧）、Ref2VA（仅参考素材）、Compose2VA（关键帧 + 参考素材，含语音参考）。提示词随输入自动选择：T2VA/I2VA/FL2VA 用 H3 三段式，Ref2VA 用六段式，Compose2VA 用 Director 单段格式（3–5 句、120 词以内）：首帧已锚定为视频第 0 帧，不能写成 `<Picture 1>`；参考图从 `<Picture 1>` 开始，Tela 会把关键帧追加在参考图之后编号。默认使用官方 Turbo 配方：6 步、`lcm`、CFG 1.0、手动六个 Sigma。需要 Tela 0.6.2 以上；启动 Omni 引擎后还会自动跑一个极小的纯文本预热任务，规避 Tela 的主机内存记录缺陷（上游 tela#635）
- 配置引擎；每个功能可保存多个模型版本，版本里明确记录所有文件绝对路径、LoRA 和采样参数
- 单一 Tela 工作台外壳：顶部是「工作台 / 视频库 / 图片库」导航，「更多」里提供更新检查、引擎设置、引擎日志、说明文档、模型下载和致谢；工作台工具栏提供模式选择、模型选择、模型配置、系统读数和引擎启动/停止
- 用「模式选择」切换功能，用「模型选择」切换模型版本；「模型配置」打开三级窗口：功能 → 模型版本 → 文件与参数
- 模型配置页顶部可扫描 Tela 模型目录，并可添加 ComfyUI 的 `models` 目录后「重新扫描」；每个模型文件有候选下拉、路径输入框和「选择文件」按钮，扫描只提供候选，不会自动选中或保存
- 「文生图」和「图生图」使用各自独立的模型版本页（主模型可选 H3-Image 或 Ideogram 4.6），LoRA 分开配置；H3-Image 图生图可以另配视频 VAE 来编码参考图。旧的合并图片配置会自动一次性拆分，不提供「从文生图复制」按钮；全新安装不会预建空的模型版本
- 生成首尾帧、参考图、Tela 分镜剧本、人物替换和场景替换视频；人物替换支持由 harness 驱动的 AI 读图：放 1–4 张参考图（不要求固定分组或脸部特写/三视图配对），在「目标与参考图映射」中写清每张参考图对应哪个人，模型读取固定 skill 和可编辑补充经验后自己写官方 MiniMax-H3 六段式，harness 校验并最多修复一次（模型不调用工具，需要支持图片输入的模型）；人物替换参考图可不钉帧，场景替换目标帧建议钉帧
- 草稿-视频模式：首尾帧 / 参考图 / EverWorld-Omni 每个片段卡片内可勾选「草稿-视频模式」并可选填「早停步数 k」；第 1 段跑到第 k 步后暂停并继续占用显卡，此时可以查看第 1 段预览，再点「继续第 2 段」或取消；第 2 段从同一 latent 续跑剩余步数，结果直接保存到视频库。片段的任务行会显示状态、阶段和「早停接力 k/N」，并按情况提供「第 1 段预览」「继续第 2 段」和「取消」；第 1 段还会解码一个临时预览视频，可在任务行打开。支持首尾帧、参考图和 EverWorld-Omni 的单段版本（H3 标准 / Pika H3 / EverWorld-Omni），不兼容 Pi-H3 DWD、二采和分镜剧本，并且不能和自定义长视频分窗同时开启；提交时会自动停止空闲的生成引擎，有生成 / 图片 / 超分等任务正在运行时仍会拒绝；排队、运行或等待确认时不能启动引擎或开始超分。需要 `tela render` 支持 `--stop-after-step`、`--resume-step` 和 `--stop-preview`（已在 Tela 0.6.0 上确认）
- 分镜剧本：从「模式选择」中选择「分镜·首尾帧」或「分镜·参考图」，按 Tela Multi-Shot Storyboard 编辑整份 `shots`（每镜提示词、时长、chain、首帧/尾帧、参考素材、种子、CFG、负面提示词、RefMod）；一次提交，由 Tela 在同一个引擎上顺序渲染并自动接帧拼接成一条成片，中间镜头不单独保存。AI 可在提交前按 Tela 分镜和 H3 提示词要求写好整份分镜；AI 生成会替换当前镜头，并先确认。分镜需要 Tela 0.6.0 或更高版本
- 文生图、参考图改图（H3-Image / Ideogram 4.6）和底图重绘：结果保存到图片库；参考图改图最多支持 16 张参考图
- 图片页「画风」：文生图、图生图、重绘共用一份画风库，每个模式各自记住选中的画风；画风只在「AI 扩写」时作为从属视觉引导发送，不写入提示词框，也不改变模板或已生成图片；用户明确内容、参考图 / 底图约束、编辑范围、输出语言和 H3-Image 规则优先于画风。首次启用时向画风库一次性导入 6 个分类共 30 个中英双语示例画风；示例和自定义画风一样可以编辑、删除，画风菜单按二级分类展开（另有「自定义」分组）
- Tela 工作台右上角（「刷新」左边）的「DSH 生图/改图」开关打开后，DSH 对话中提供 `tela_generate_image`（使用文生图）和 `tela_edit_image`（使用图生图）；两个图片模型功能都必须通过配置检查
- 参考图页音频可选“自动 / 沿用参考视频原声 / 生成 / 无音频”；自动在只有一个带原声的参考视频且没有额外音频时沿用原声。参考图、参考视频画面、参考原声、额外音频都会显示引用标签；额外音频区默认收起，需要时再点“添加额外音频”。参考视频自带的声音和额外音频的编号关系会明确显示；写完提示词后可用“规范提示词”把口语化的素材引用改成正确标签，AI 扩写也使用同一份标签清单
- 首尾帧的音频只有“生成音频 / 无音频”两个显式选项，默认生成音频（不再提供“自动”）；分镜剧本也只提供“生成音频 / 无音频”，人物替换 / 场景替换固定沿用引导视频原声
- 人物替换 / 场景替换的参考图槽与首尾帧共用拖动、粘贴、上传、更换和放大逻辑；下方任务结果也与首尾帧使用同一套任务行
- 超分：支持 **RelayVSR** 和 **SeedVR2**，超分模型和配套 VAE 都保存在超分功能的模型版本里；超分任务列表按创建时间倒序显示，新任务在上
- 超分页还支持 **TaoMate-RefVSR 2K**：只接受视频源，需填写「提示词」，可放最多 9 张「参考图」（建议 1–4 张，按顺序对应 `<Picture 1>`…），固定 ×2、2 步 Euler 精修并保留源音频。模型版本使用 H3 Ref2VA 栈（主模型、Qwen3-VL 32B 文本编码器、视频/音频 VAE）+ TaoMate adapter LoRA + 空间残差潜空间放大器；模型校验要求至少一个 LoRA，若 LoRA 文件名都不含 adapter / TaoMate / RefVSR 会给出警告（仍可保存）；沿用现有超分队列，运行前需停止生成引擎，且不能与其它超分或早停接力同时占用显卡。需要 Tela 0.5.24+；上游声明权重仅供学术研究和演示、禁止商用
- 视频库：工作室卡片显示播放方块、单行元数据和右侧操作（续首尾帧、续参考图、打开文件夹、删除），支持合并所选和自动保存；播放使用共用播放器，完整载入后使用浏览器原生控制条（可靠拖动和点击跳转）
- 用 DSH 已配置的对话模型做 AI 扩写和 Tela 分镜剧本写作：按功能选择扩写 Skill；分镜写作一次写出整份 Tela 分镜，在渲染前固定所有镜头提示词；所选分镜扩写 Skill 的正文需求会用于该次生成（Skill extra 中标题写明输出模式、输出格式或双语交付的章节，例如 Mode A–J 路由，在分镜写作时会被忽略，不修改 Skill 文件）；所有视频模式的扩写正文固定为英文（旁白、对白、招牌、画面文字等原文保留），自定义 Skill 可以追加自己的要求并调整内容、风格和镜头偏好，但不能改变正文语言；标准 H3 按官方 h3-prompt-writing，标准 Skill 不预置额外的可选要求；「规范提示词」不套用 Skill 内容；首尾帧的 AI 扩写和规范提示词把每个时间区间单独成行，时长按界面请求值执行
- 首尾帧、参考图和 EverWorld-Omni 长视频可使用 Tela 上下文窗口：**自定义长视频分窗**（默认不开启；不开启时由 Tela 按默认方式处理长视频）预填官方推荐值 124 / 22 / warmup:4:5 / local，可设置窗口帧数、重叠帧数、融合方式和 RoPE。提示词保持原格式，不按窗口拆分；参考素材作用于所有窗口；DWD 和二采版本不支持
- 主提示词区和分镜页都从扩写 Skill 菜单底部进入“管理扩写 Skill…”；按功能列出 Skill，可以新建、复制、删除并进入详情编辑。H3 字段、结构、标签和原文保留规则固定，其余要求由用户添加
- 模型配置保存先检查再决定是否写盘；检查通过后保存并关闭，发现问题可返回修改，或保存为草稿并关闭
- 中英文界面切换；新生成文件的默认文件名跟随当前界面语言
- 「更多」里提供两个只读更新检查：「检查 Tela 更新」对比本机引擎和 GitHub 最新 Release，「检查插件更新」对比当前工作台插件和 npm 最新版本
- 清空草稿会重置工作台表单，并隐藏已完成/已失败的超分、人物替换和分镜生成记录；运行中或排队中的任务及已生成文件保持不变

### 更新记录

完整列表见 [CHANGELOG.md](CHANGELOG.md)。

- **v1.10.0** — 图片画风：文生图、图生图、重绘共用一份画风库，首次导入 6 类 30 个可编辑的中英双语示例画风；AI 扩写会把选中的画风作为从属视觉引导。草稿-视频模式提交时自动停止空闲引擎，有活动任务或引擎启动中时拒绝。FL2VA 提示词扩写支持多镜头，不再偏好单镜头。
- **v1.9.0** — 新增 EverWorld-Omni Turbo：独立的「EverWorld-Omni」模式与模型配置，支持官方 6 种输入形态（T2VA、I2VA、FL2VA、Ref2VA、Compose2VA、Compose2VA voice），提示词格式和扩写 Skill 随输入自动选择，内置官方 6 步 Turbo 配方、引擎启动预热、草稿-视频模式和自定义长视频分窗；「同分辨率早停接力」更名为「草稿-视频模式」；Omni 提示词切换页面后不再丢失，Omni 粘贴/拖入参考视频会进入参考素材槽，参考图槽支持选中粘贴目标，图生图空槽也可选中。Omni 需要 Tela 0.6.2 以上。
- **v1.8.0** — 重构工作台外壳：「工作台 / 视频库 / 图片库」导航、「模式选择 / 模型选择」、精简「更多」菜单、工作室风格的视频库和图片库卡片、参考图和图生图参考输入整理，以及同分辨率早停接力和 TaoMate-RefVSR 2K；图生图和重绘以关闭 codec 预加载启动以避开 Tela 0.6.2 的主机内存参考图检查，重启引擎时会等待旧进程退出。文档适配 Tela 0.6.2。
- **v1.7.1** — DSH 0.4 兼容：`engines.dsh` 现在同时接受 DSH `0.4.0-rc.1` 并保留 0.3 支持，更新 DSH 后 Tela 侧边栏入口和 Host 工具重新加载。
- **v1.7.0** — Tela 原生多镜分镜剧本替换旧的分段长视频：支持 AI 一次写出或手动编辑 1–64 个镜头，一次提交由 Tela 顺序渲染、接帧并拼接成一条视频；每镜支持参考素材、首尾帧、种子、CFG、负面提示词和 RefMod。新增 Ideogram 4.6 图片模型、可选的自定义长视频分窗、浮动资源滑块、更清晰的分镜草稿清理行为和整理后的帮助/文档界面。分镜需要 Tela 0.6.0 或更高版本；文档适配 Tela 0.6.1。
- **v1.6.0** — 人物替换（原换人）改为支持 1–4 张独立参考图，不再固定两张一组；新增逐张目标映射，并在目标映射标签中建议近景用一张、中远景用两张；场景替换（原换场景）同步改名；文档测试版本同步为 DSH 0.3.0-rc.5 / Tela 0.5.26。
- **v1.5.0** — 长视频默认改为 AI 规划、动态尾帧续写：harness 决定 2–12 段和每段帧数（5–362，`17n+5`），在每段生成前按真实起始帧写该段提示词，校验计划/分段结果并显示实际提示词；包含首帧缺图提醒、提示词风格输出格式隔离、声音锚点校验、英文进度提示、Node 测试以及中英文和开发文档更新。旧的单次 `/long-video/prompt` 路由和 AI 写长文按钮已移除；保留手动分镜。
- **v1.4.0** — 共用播放器改为先完整载入文件再使用浏览器原生控制条，拖动与跳转更可靠；人物替换 AI 读图改为 skill 驱动的有边界 harness，固定每组两张参考图、要求用户明确映射，并在校验后最多修复一次；正在执行或排队的人物替换任务与已完成/已失败的生成结果分开展示，清空草稿只清空已完成/已失败的人物替换结果。
- **v1.3.1** — 安装器下载更稳定：优先使用经 SHA-256 校验的镜像，tela 安装包按 24 段并发下载并在分块卡住时自动重试，校验通过的缓存安装包会复用；取消安装会中止当前 tela 下载以及自动安装 ffmpeg 的阶段。
- **v1.3.0** — 共用播放器改用自绘时间轴，支持在 DSH 面板内拖动和点击跳转；视频模式扩写正文固定为英文并保留旁白/画面文字原文；人物替换 AI 提示词会记录原目标外观并明确移除原目标；SeedVR2 超分与 RelayVSR 一并更新到文档。
- **v1.2.0** — 人物替换新增 AI 读图生成官方 MiniMax-H3 六段式提示词，并把其他可见人物写为保留主体；移除人物替换页独立的自然语言/六段式模板按钮；超分任务列表改为按创建时间倒序；同步中英文文档、面板帮助和包元数据。
- **v1.1.0** — 模型扫描和候选选择、全新安装不建空版本、文生图 / 图生图拆分与一次性迁移、DSH 生图工具双页检查、首尾帧音频默认值整理、Tela 0.5.22+ 的 multipart `audio` 字段兼容与显式视频 VAE 解码路径修复；补全英文界面、新增四份英文详细文档并更新 README 截图。
- **v1.0.1** — npm 发布（`dsh-tela`），补齐完整更新记录、README 和 Release 说明；运行时代码与 v1.0.0 相同。
- **v1.0.0** — 按功能保存模型版本与迁移；H3-Image 文生图/图生图/重绘和图片库；参考音频标签与额外音频；规范提示词和提示词风格；带 H3-Image NVFP4 警告的模型下载页；界面与文档更新。

### 要求

- 目前**仅支持 Windows**
- DSH `^0.3.0-rc.2 || ^0.4.0-rc.1`（已在 DSH 0.4.0-rc.1 上测试）
- 支持 tela 的 NVIDIA 显卡和驱动
- tela 0.6.2（分镜需要 0.6.0 或更高版本；TaoMate-RefVSR 2K 需要 0.5.24 或更高版本；EverWorld-Omni 页需要 0.6.2 或更高版本）、ffmpeg/ffprobe 和 MiniMax-H3 / H3-Image / EverWorld-Omni 模型文件

### 模型下载

点 Tela 工作台的 **更多 → 模型下载**，或直接看 [docs/MODELS.md](docs/MODELS.md)。每个模型都列出国内（`hf-mirror.com` 镜像）和国外（Hugging Face）两个直链，按功能分组。**文件名不要改。**

**生图模型特别说明：** H3-Image 与 Ideogram 4.6 是两套模型，不能混用文件。H3-Image 文生图/图生图必须使用 Tela 支持的 H3-Image 主模型。**普通的 ComfyUI / Comfy-Org NVFP4 H3-Image 主模型不能用于 Tela**，例如 `Comfy-Org/MiniMax-H3-Image` 里的 `diffusion_models/minimax_h3_image_pruned_nvfp4.safetensors` 和社区 ComfyUI NVFP4 生图包；它们即使文件名里有 `nvfp4` 也不能填进 Tela。请使用下载页列出的 Comfy-Org H3-Image INT8 convrot、Sfumato INT4/W4A8 或 Sfumato NVFP4（仅 Blackwell）模型。NVFP4 只支持 Blackwell（RTX 50 系 / RTX PRO 6000 / GB10）；RTX 30/40 请用 INT8 或 INT4。Ideogram 4.6 固定使用 `ideogram_4.6_int8_convrot.safetensors`（或 BF16 大显存版）+ `qwen3vl_8b_int8_convrot.safetensors` + `flux2-vae.safetensors`。

**参考图引导超分（可选）：TaoMate-RefVSR 2K。** 下载 `adapter.safetensors`（约 2.48 GB）放 `model\loras\TaoMate-RefVSR\`，`upsampler.safetensors`（约 1.4 GB）放 `model\latent_upscale_models\TaoMate-RefVSR\`，来源 [TaoLiveAIGC/TaoMate-RefVSR](https://huggingface.co/TaoLiveAIGC/TaoMate-RefVSR)；另需常规 H3 Ref2VA 基础模型栈。Tela 0.5.24 起原生支持 TaoMate-RefVSR；本插件面向 Tela 0.6.x，不会升级已有的 Tela 0.6.2 安装。上游项目声明其权重仅供学术研究和演示、禁止商用，使用前请阅读其许可说明。「更多」→「模型下载」已列出这两个文件（含镜像链接）；草稿-视频模式不需要额外权重，复用首尾帧 / 参考图 / EverWorld-Omni 当前版本。

**EverWorld-Omni Turbo（Compose2VA，可选）。** 从 [EverWorld/EverWorld-Omni-1.0-ComfyUI](https://huggingface.co/EverWorld/EverWorld-Omni-1.0-ComfyUI) 下载 `everworld_omni_1.0_turbo_pruned_int8_convrot.safetensors`（19.68 GiB），放到模型目录；「更多」→「模型下载」也已列出该文件。文本编码器和 VAE 复用 H3 的 Qwen3-VL 32B 文本编码器、视频 VAE 和音频 VAE；「EverWorld-Omni」页不使用 LoRA。不要把外部 LightX2V / PDD Turbo LoRA 叠加到 Omni Turbo 上：Turbo 权重已按固定 6 步 `lcm` 配方蒸馏。需要 Tela 0.6.2 或更高版本。上游权重许可排除 EU、UK、韩国和美国，下载前请阅读其许可说明。

### 安装

1. 在 Windows 上安装 DSH。
2. 任选一种方式安装：
   - npm 包：

     ```powershell
     dsh plugin add dsh-tela
     ```

   - GitHub Release 安装包：

     ```powershell
     dsh plugin add https://github.com/gjunyoung/dsh-tela/releases/download/v1.10.0/dsh-tela-1.10.0.tgz
     ```

   - 或直接安装 GitHub 仓库：

     ```powershell
     dsh plugin add github:gjunyoung/dsh-tela
     ```

   - 也可以在 DSH 的 **插件 → 添加插件**里粘贴 `dsh-tela`、Release 包地址或仓库地址。
   - npm 包是 [`dsh-tela`](https://www.npmjs.com/package/dsh-tela)，`dsh plugin add dsh-tela` 会安装 npm 上的最新版本。
3. 启用插件，点击左侧边栏的 **Tela**。
4. 缺少 tela 或 ffmpeg 时，用 Tela 工作台顶部提示条里的「安装 Tela / 安装 · 修复」安装；「更多 → 引擎设置」可以指定已有的 `tela.exe`。安装器会分 24 段并发下载 tela，优先走经 SHA-256 校验的 `gh-proxy.com` / `ghproxy.net` 镜像（GitHub 作为回退），卡住的分块会自动重试，校验通过的缓存包会复用；在下载 tela 或自动安装 ffmpeg 的阶段都可以点击「取消安装」中止。安装成功、选择已有 `tela.exe` 或安装 ffmpeg 成功后，安装窗口会自动关闭。
5. 点 **更多 → 模型下载**（或看 [docs/MODELS.md](docs/MODELS.md)），按自己的显存档位下载模型，放到任意目录；已经在 ComfyUI 里且 Tela 兼容的文件也可以直接用。
6. 在工作台工具栏用「模型选择」切换模型版本，或用「模型配置」添加/编辑版本。全新安装还没有模型版本：打开「模型配置」，点「＋ 新增版本」，填写名称、类型和文件路径。模型配置顶部会自动扫出 Tela 模型目录；如果模型在 ComfyUI 里，先点「添加 ComfyUI 目录」选择 ComfyUI 的 `models` 文件夹，再点「重新扫描」。配置窗口按「功能 → 模型版本 → 文件与参数」三级操作：每个模型文件有地址输入框、「选择文件」按钮和候选下拉，可以从扫描结果里选，也可以直接填写或选择任意路径。版本名称自己填写，例如 Pika H3、Pi H3。「文生图」和「图生图」现在是两个独立的模型版本页（主模型可选 H3-Image 或 Ideogram 4.6），可以分别设置 LoRA；H3-Image 图生图版本还可以单独选择视频 VAE 来编码参考图。旧的合并配置会自动迁移：原图片版本保留给文生图，图生图自动获得一份基础模型文件副本和旧版本选过的视频 VAE（如有），但不会复制 LoRA，也不提供「从文生图复制」按钮。
   「EverWorld-Omni」页使用独立的版本类型「Omni Turbo（Compose2VA）」：选择 Omni Turbo 主模型，再加上常规的 H3 文本编码器、视频 VAE 和音频 VAE；此页不显示 LoRA 字段。

升级说明：旧版本的模型预设会在插件首次加载时迁移为每个功能的版本，并自动备份为 `tela-workbench.v1-backup-*.json`。迁移出的版本带「请确认」标记，需要打开「模型配置」，核对文件并勾选迁移确认后才能启动引擎。所有模型都按绝对路径使用；VAE 可以留在 ComfyUI 的嵌套子文件夹里，不再需要复制到平铺目录。文生图 / 图生图拆分配置是自动的一次性迁移：原图片版本留给文生图，图生图得到基础文件副本和旧版本选过的视频 VAE（如有）；LoRA 不会复制，也没有复制按钮。

全新安装不会预建空的模型版本：先打开「模型配置」，点「＋ 新增版本」，再填写名称、类型和文件路径。

「EverWorld-Omni」页支持官方 6 种输入形态；只有提示词必填，首帧、尾帧和参考素材槽都可以留空。启动 Omni 引擎后会先跑一个短的纯文本预热任务，完成前引擎保持「启动中」。

完整的安装、模型目录和排错说明提供英文版（[docs/en/INSTALL.md](docs/en/INSTALL.md)、[docs/en/MODELS.md](docs/en/MODELS.md)、[docs/en/DETAIL.md](docs/en/DETAIL.md)、[docs/en/AGENT.md](docs/en/AGENT.md)）和中文版（[docs/INSTALL.md](docs/INSTALL.md)、[docs/MODELS.md](docs/MODELS.md)、[docs/DETAIL.md](docs/DETAIL.md)）；版本历史见 [CHANGELOG.md](CHANGELOG.md)。

模型文件不随仓库分发；tela 和模型权重分别遵守它们自己的许可证。tela 当前使用 Business Source License 1.1，使用前请阅读[上游许可证](https://github.com/sfumato-ai/tela/blob/main/LICENSE)。

GitHub 仓库是 `gjunyoung/dsh-tela`，npm 包是 [`dsh-tela`](https://www.npmjs.com/package/dsh-tela)。

## Development

The plugin source is plain JavaScript for the DSH Host and Client:

- `index.js` — Host plugin (engine setup, local HTTP routes, jobs, files, tela integration)
- `client.js` — Client plugin (DSH panel, slots, forms, video library)
- `storyboard-harness.js` — Tela storyboard JSON parsing and validation plus Expansion-Skill section filtering
- `prompt-format.js` — layout-only First/Last frame timeline formatting
- `prompt-rules.js` — shared H3 shot and timing rules for prompt expansion and format prompts
- `image-style.js` — shared image-prompt style guidance appended only to image AI expansion
- `window-options.js` — Tela window-option builder for First/Last frame, Reference, and EverWorld-Omni long clips
- `compose2va.js` — EverWorld-Omni constants, the Tela version gate, input-form prompt selection, and Director prompt helpers
- `early-stop.js` — draft video mode page support, total-step planning, and idle-engine disposition shared by the host and tests
- `locale/` — DSH plugin-manager metadata
- `docs/` — detailed documentation (English in `docs/en/`, Chinese in `docs/`)

The plugin has no npm runtime dependencies and no install-time build scripts. Check syntax with:

```bash
node --check index.js
node --check client.js
node --check storyboard-harness.js
node --check prompt-format.js
node --check prompt-rules.js
node --check image-style.js
node --check window-options.js
node --check compose2va.js
node --check early-stop.js
node --test test/storyboard-harness.test.mjs test/storyboard-style.test.mjs test/prompt-format.test.mjs test/window-options.test.mjs test/compose2va.test.mjs test/early-stop.test.mjs test/image-style.test.mjs test/prompt-rules.test.mjs
```
