# Tela Workbench

> English | [中文](../DETAIL.md)

Brings local [tela](https://github.com/sfumato-ai/tela) (the C++/CUDA inference engine for MiniMax-H3) into DSH as a panel: install and configure the engine, generate First/Last frame / Reference / Storyboard / Person replacement / Scene replacement / Upscale (including TaoMate-RefVSR 2K) and same-resolution early-stop handoff jobs, and manage finished clips and prompts.

For human-oriented installation steps, see `INSTALL.md`; for AI-oriented configuration and troubleshooting, see `AGENT.md`. This document describes the **implementation and current behavior**.

The UI uniformly calls model configuration pages "features"; internal code, configuration fields, and API parameters still use `page` / `pageId`.

## UI entry points and the right sidebar

- **Left sidebar icon**: registered in `sidebar.panellist` with `label` fixed to `Tela`; clicking it shows the full panel in the main area
- **Conversation header button**: registered in `conversation.session.header.utilities`; clicking it calls `ctx.sidebarRight.openTab('tela-workbench')` and opens the same workbench in the right sidebar, so you can watch the conversation and generate at the same time
- **Right sidebar tab**: the type is registered through `ctx.sidebarRightTabs.register({ id: 'dsh-tela-workbench/workbench', kind: 'tela-workbench', title, guide, keepMounted: true })`; the body is registered in `sidebar.right.pane.tab` (the key must equal the definition's `id`)
- The client plugin must declare injection of `['slots', 'sidebarRight', 'sidebarRightTabs']`; without `sidebarRightTabs`, neither the tab type nor the body is registered, and without `sidebarRight`, the header button cannot open
- The right-side guide card uses the current API's `guide` structure: `{ order, title(), description() }`
- The npm package name and client module ID are `dsh-tela`; legacy data/internal identifiers (panel ID, right-side tab ID, API route, configuration file, and draft keys) remain `dsh-tela-workbench`, and the UI display name is uniformly "Tela Workbench"
- **English/Chinese switching**: the language button at the top right of the panel switches between `English` / `中文`; it only switches the plugin panel's own UI language and does not modify DSH's language setting. The choice is saved in `localStorage['tela-workbench.lang.v1']`. All UI copy is translated through the embedded `EN_DICT` and dynamic message rules; in English mode, documentation/dialogs switch accordingly. The left sidebar name is fixed to `Tela`
- **Default filenames follow the UI language**: in the English UI, new jobs use the `first-last-frame-` / `reference-` / `storyboard-` / `person-replacement-` / `scene-replacement-` / `long-video-` / `last-frame-` prefixes; the Chinese UI uses `首尾帧-` / `参考图-` / `分镜-` / `人物替换-` / `场景替换-` / `长视频-` / `尾帧-`. The job list and storyboard detection also recognize the legacy prefixes `person-swap-` / `scene-change-` / `换人-` / `换场景-`

## What it does

- **Installation and discovery**: after the user chooses an installation folder, the plugin downloads the latest tela zip, preferring the `gh-proxy.com` / `ghproxy.net` mirrors when the GitHub API supplies a SHA-256 digest and falling back to GitHub. Tela is fetched in 24 parallel chunks; chunks that stall or fail are retried, and a verified cached archive is reused. The archive is then extracted and `ffmpeg.exe` / `ffprobe.exe` are installed automatically to `<installation folder>\bin`. Cancelling stops the download, including its automatic ffmpeg stage. It also supports manually selecting an existing `tela.exe`.
- **Environment self-check**: discovers tela / ffmpeg and reads their versions; whether models are usable is now determined by the explicit per-version file checks for each feature
- **Start / stop / adopt**: launches `tela serve`; after a DSH restart, it adopts an existing healthy engine on the port; when stopping, it ends the child process (or looks up the adopted engine's PID by port) and waits for the old process to exit and the port to be released before returning, so an immediate restart does not race the old process for the port and VRAM
- **Paths and caches**:
  - The model directory defaults to `<tela installation folder>\model`; when tela is not detected, it displays "Not set"
  - Output / input / logs / index are placed in `<tela installation folder>\output`, `input`, `tela-workbench.log`, and `library.json`
  - Cache directory `<tela installation folder>\cache`, with spill in `<tela installation folder>\cache\spill`; `TELA_CACHE` / `TELA_SPILL_DIR` are passed when starting tela
  - Automatically creates `model\vae`, `model\text_encoders`, and `model\upscale_models`
- **Main generation pipelines**:
  - First/Last frame (FL2VA): text only / first frame only / last frame only / both; audio offers only "Generate audio / No audio", with Generate audio as the default (the "Auto" option is no longer offered)
  - First/Last frame and Reference long clips / custom windows: durations can exceed 60 seconds; the optional "Custom long-video windows" control (off by default; when off, Tela's default long-video handling applies) sends window frames, overlap, blend mode, and RoPE to Tela (pre-filled with 124 / 22 / warmup:4:5 / local). Prompts keep their existing formats (FL2VA one timeline, Ref2VA six-part prompt), and reference assets apply to all windows. DWD and two-stage versions are not supported.
  - Reference (Ref2VA): up to 9 reference images/videos + 4 extra audio tracks; audio for new shots defaults to "Auto": when there is exactly one reference video with sound and no extra audio, it keeps the original audio; otherwise it generates audio. Reference images, reference video frames, reference original audio, and extra audio all display reference tags; the extra audio section is collapsed by default, and you click "Add extra audio" when needed. Audio built into reference videos and extra audio are tagged in Tela order, with an explicit note about the numbering relationship
  - Image (H3-Image / Ideogram 4.6): Text to image and Image edit (reference image editing) each have an independent model version page; each version can use an H3-Image or Ideogram 4.6 main model, with LoRA configured separately; H3-Image Image edit can additionally select a Video VAE to encode reference images, while Ideogram 4.6 does not need one. Redraw always uses the Ref2VA main model + Image VAE to generate a still frame; results go into the Image library
- **Same-resolution early-stop handoff**: an option inside First/Last frame and Reference clip cards (not a separate page). It supports only H3 `standard` / `pika` single-clip versions and stops at step k according to the schedule's total steps. Pass 1 pauses for confirmation while keeping its GPU reservation, then pass 2 runs `tela render` from the same latent to finish the remaining steps. Pass 1 also decodes a preview video; the clip task row shows the status, the pass and `Early-stop handoff k/N`, with **Pass-1 preview** when available, **Continue pass 2** while waiting, and **Cancel** when cancellable. The result enters the Video library and task list directly; it requires the generation engine to be stopped and exclusive GPU access. See the section below
- **Local image generation / editing (DSH tools)**: the **DSH image gen/edit** switch at the top right of the panel controls this capability; when enabled, DSH conversations provide `tela_generate_image` (using the current Text to image version) and `tela_edit_image` (using the current Image edit version). Both image features' current versions must pass checks before the tools are registered; changing either image feature triggers a recheck. Configuration errors point to the corresponding feature
- **Storyboard**: two modes, Storyboard · First/Last frame and Storyboard · Reference. Each holds 1–64 shots; each shot supports a prompt, duration, chain, first/last frame, references, seed, CFG, negative prompt, and RefMod. Submit the whole storyboard as one Tela job; Tela renders the shots in order, chains by default, and concatenates one video, without saving intermediate shots. Audio offers only "Generate audio / No audio", with Generate audio as the default
- **Person replacement / Scene replacement (Viggle Remake)**: guide video + reference images + prompt; Person replacement supports “AI image prompt”: upload 1–4 reference images (no fixed groups or face close-up / three-view pairing), and the user states which person each image replaces first; a harness plans with the current vision-capable DSH model, loads fixed skills plus editable notes to have the model write the official MiniMax-H3 six-section prompt, then validates it and repairs at most once (no tools are exposed to the model). Pin frames are optional; for Scene replacement, the target frame is recommended to be pinned to a source frame (without a pin it only serves as an appearance reference and the model decides the composition). The reference slots and the job results below reuse the First/Last frame image-slot and task-list interactions respectively; up to 4 reference images for Person replacement and 2 target frames for Scene replacement; audio is always the guide video's original audio. Includes ffmpeg utilities (frame rate, trim, transcode, frame count, normalize)
- **Upscale**: a separate `tela render` process, with source files from the Video library; RelayVSR / SeedVR2 use an upscale model and its matched VAE, while TaoMate-RefVSR 2K uses an H3 Ref2VA stack (checkpoint, text encoder, video/audio VAEs), the TaoMate adapter LoRA, and a spatial-residual latent upsampler (video sources only; the Upscale page also collects a prompt and reference images). Model files come from the current version of the Upscale page, and all modes share the existing upscale queue
- **Video library**: unified player (loads the complete media into a local Blob first, then uses native browser controls: play/pause, click or drag to seek, volume/mute, fullscreen; shows loading progress and allows retry on media errors; video/audio go through `/clip` or `/preview`), open folder, single/batch delete, and pagination
- **Continuation and merging**: the Video library and saved jobs can "Continue from last frame" / "Continue reference"; selecting multiple entries enables "Merge selected" with reordering (first `-c copy`, falling back to automatic re-encoding on failure)
- **Prompt tools**: FL2VA three-part / Ref2VA six-part; "Format prompt" organizes the text and converts colloquial asset references into reference tags while preserving narration, dialogue, signage, and on-screen text verbatim; "AI expand" reads images according to the current DSH model's capabilities. The selector next to AI expand is "Expansion Skill"; standard H3 follows the official h3-prompt-writing, and the standard Skill does not preset additional optional requirements; for every video mode, expanded prompt prose is fixed to English (quoted narration, dialogue, signage, and on-screen text stay verbatim), and custom Skills can add optional/extra requirements and shot preference but cannot change the prose language. H3 fields, structure, tags, time notation, and original-text retention cannot be changed; official FL2VA rules usually prefer a single shot, while Ref2VA can still use multiple shots. The Storyboard page AI produces complete Tela shots with one `[Shot 1]` per shot. The prompt management entry is at the bottom of the Expansion Skill menu and is consistent in the main prompt area and the storyboard page; extra requirements can be used to paste skill text
- **Storyboard prompts**: `/storyboard/plan` writes the complete Tela storyboard before rendering, using the current DSH model, the active `long` Expansion Skill, and fixed H3 requirements. AI writes only `prompt`, `seconds`, and `chain` per shot; media and advanced fields are edited in the Storyboard UI. The fixed planning skills and `longfilm-harness.js` are removed. Descriptive prose is always English; dialogue, narration/voice-over, lyrics, signage, and on-screen text keep their original language. The model gets at most one repair. Storyboard planning sends no media, so it does not depend on vision capability
- **Live status**: one long-lived SSE connection pushes engine, job, upscale, and storyboard job progress; the client reads the full `/state` only when needed
- **Top right and More**: VRAM / GPU cap fields, the DSH image gen/edit switch, Refresh (soft-refreshes data without navigating), Clear draft (clears the form, completed/failed upscale task records, and the Person replacement and Storyboard results; running or queued Person replacement / Storyboard jobs stay, while configuration and generated files are untouched), the language toggle, and **More**; **More** contains Check Tela updates / Check plugin updates (read-only version checks: the local engine against the latest GitHub release, the current plugin against the latest npm release), Engine settings, Engine log, and the Documentation / Model downloads / Credits dialogs

## What it does not do

- Does not schedule the GPU itself: `tela serve` already serializes rendering; the plugin only serializes the independent upscale and early-stop handoff CLI processes
- For serve jobs it does not parse rendering progress from engine logs, instead reading the HTTP `progress` field; early-stop handoff shows an indeterminate bar and pass text while rendering, 50% while waiting for confirmation, and 100% on completion
- Does not download models automatically; download links are in **More → Model downloads**, the installation guide, and `docs/MODELS.md`
- Does not save intermediate storyboard shots separately: Tela renders and concatenates the whole storyboard into one final video. Single long clips on the Reference / First/Last frame pages can still use custom windows
- Does not terminate a tela job that is rendering

## Default paths and environment variables

| Item | Default | Override |
|---|---|---|
| Engine binary | `<tela installation folder>\bin\tela.exe` (user-saved configuration takes precedence) | `TELA_WORKBENCH_EXE` |
| Model directory | `<tela installation folder>\model` | `modelsDir` in settings or `TELA_WORKBENCH_MODELS` |
| ComfyUI model directory | auto-detected as `~/ComfyUI/models` when unset | `comfyDir` in settings or `COMFYUI_MODELS` |
| Text encoder | saved explicitly per model version | `files.textEncoder` of the feature version (the legacy configuration's `textEncoder` is only used for migration) |
| Output / input | `<tela installation folder>\output` / `input` | `TELA_WORKBENCH_OUTPUT` / `INPUT` |
| Cache | `<tela installation folder>\cache` | `TELA_WORKBENCH_CACHE` / `TELA_CACHE` |
| spill | `<tela installation folder>\cache\spill` | `TELA_WORKBENCH_SPILL` / `TELA_SPILL_DIR` |
| Port | `8765` | `TELA_WORKBENCH_PORT` |
| Finished-clip index | `<tela installation folder>\library.json` | `TELA_WORKBENCH_INDEX` |
| Diagnostic log | `<tela installation folder>\tela-workbench.log` | `TELA_WORKBENCH_LOG` |
| Idle policy | free after 10 minutes / stop after 60 minutes | `TELA_WORKBENCH_IDLE_FREE_MIN` / `_STOP_MIN` |
| ffmpeg / ffprobe | `<tela installation folder>\bin\x` | `TELA_FFMPEG` / `TELA_FFPROBE` |

When tela is not detected, the working directory temporarily resides in `tela-workbench` under the DSH profile, the model directory displays "Not set", and it does not create `~/.tela/models` on the C: drive.

### Profile configuration

`%DSH_PROFILE_DIR%\tela-workbench.json` now contains `schemaVersion: 2`, `pageConfigs`, `imageToolsEnabled` (the DSH local image generation/editing switch), and `imageEditSplitDone` (the image configuration split migration marker); legacy fields (`exe`, `modelsDir`, `comfyDir`, `textEncoder`, `preset`, `upscaleModel`, `vramBudget`, `gpuLimit`, `autoSave`, `installDir`, etc.) are retained.
Expansion Skills are stored separately in `%DSH_PROFILE_DIR%\tela-prompt-profiles.json`, not in the model configuration file; when the file does not exist, the Host first generates an editable initial standard Skill, which is written on the first save. Each group keeps at least one Skill. The standard Skill no longer carries the plugin's old default requirements; historical default requirements inside the old default Skill are cleaned up on read, while custom Skills are kept.

The keys of `pageConfigs` are internal feature IDs: `fl`, `ref`, `image`, `imgedit`, `repaint`, `remake`, `scene`, `upscale`. Each feature has an `activeVersionId` and `versions[]`. A version contains:

- `id`, `name`, `kind` (per feature: `standard` / `pika` / `dwd` / `latent` / `image` / `ideogram` / `ref2va` / `relayvsr` / `seedvr2` / `taomate`)
- `files`: `checkpoint`, `textEncoder`, `videoVae`, `audioVae`, `imageVae`, `dwdAdapter`, `latentUpscaler`, `upscaler`, `upscalerVae` (used as needed per feature)
- `loras[]`: `path`, `strength`, `apply`
- `params`: version-level sampling parameters such as sampler, steps, cfg, knots, shift, and spark
- `confirmations`: user-confirmation records for files whose role cannot be inferred from the filename (path + size + modification time)
- `migrationPending`: waiting for confirmation after migration from a legacy preset

### Model version configuration (schema 2)

All model paths must be explicit absolute paths. `/model-config` validates paths, safetensors headers, roles, and file existence; files whose role cannot be determined require user confirmation, while clearly wrong roles (for example, using a VAE as the main model) cannot be bypassed through confirmation.

- `fl`: normal versions require `checkpoint`, `textEncoder`, `videoVae`, `audioVae`; `kind=dwd` versions skip `videoVae` and add `dwdAdapter`. LoRA is optional
- `ref` / `remake` / `scene`: require `checkpoint`, `textEncoder`, `videoVae`, `audioVae`; LoRA is editable only for the Reference feature
- `image` (Text to image): `kind` can be H3-Image or Ideogram 4.6; requires `checkpoint`, `textEncoder`, `imageVae`; LoRA is configured separately
- `imgedit` (Image edit): `kind` can be H3-Image or Ideogram 4.6; requires `checkpoint`, `textEncoder`, `imageVae`; `videoVae` is optional for H3-Image (needed when encoding reference images) and is not used by Ideogram 4.6; LoRA is configured separately
- `repaint` (Redraw): requires `checkpoint` (Ref2VA main model), `textEncoder`, `imageVae`; encoding a base image also requires `videoVae`
- `upscale`: RelayVSR / SeedVR2 versions require `upscaler` and `upscalerVae`, whose scales must match; `kind=taomate` versions require `checkpoint` (Ref2VA), `textEncoder`, `videoVae`, `audioVae`, `latentUpscaler`, and at least one LoRA (TaoMate adapter); when LoRAs are configured but none of their filenames contain `adapter` / `TaoMate` / `RefVSR`, validation only adds a warning and does not block saving. A TaoMate `latentUpscaler` is recognized by `spatial_residual.*` tensor keys in its safetensors header, is not required to be under `latent_upscale_models`, and is not identified by filename; candidate scanning still only looks for filename matches under `latent_upscale_models`. LoRAs on INT4 / NVFP4 main models still cannot use `fold`
- The DWD Adapter is required only for pi-H3 DWD versions; it appears in the configuration dialog but not in the main UI's version dropdown, yet it is still checked by full preflight on save, engine start, engine switch, and before generation

### Workbench shell and three-level configuration dialog

- The top navigation is **Workbench / Videos / Images**. In Workbench, the toolbar's **Mode** selector contains First/Last frame / Reference / Person replacement / Scene replacement (Video), Storyboard · First/Last frame / Storyboard · Reference (Storyboard), Text to image / Image edit / Redraw (Image), and Upscale (Tools); the two Storyboard modes reuse the current First/Last frame and Reference versions; Text to image and Image edit each have an independent model version configuration (the main model can be H3-Image or Ideogram 4.6)
- The **Model** selector shows the current feature's current version; clicking it opens a dropdown where you can switch the current version or choose "＋ Add model version". The **Model configuration** button next to it opens the three-level dialog
- **Model configuration** is a three-level dialog: level 1 selects the feature (First/Last frame, Reference, Text to image, Image edit, Redraw, Person replacement, Scene replacement, Upscale), level 2 selects/adds a model version, and level 3 fills in the version name, type, files, LoRA, and parameters
- The **Model configuration** dialog has a scan bar at the top: it automatically shows the Tela model directory, allows adding a ComfyUI model directory, and refreshes candidates with "Rescan" on the right. Each model file has a candidate dropdown, an absolute-path input, and a "Choose file" button; the file picker starts in the directory of the current path
- The user enters new version names; version names cannot repeat within the same feature. A new version is automatically set as the active version after it is saved and passes checks; for an existing version, after saving you can click "Set as active" in the dialog or switch in the **Model** dropdown
- The top right has the VRAM / GPU cap fields, the DSH image gen/edit switch, Refresh, Clear draft, the language toggle, and **More**; **More** contains Check Tela updates, Check plugin updates, Engine settings, Engine log, Documentation, Model downloads, and Credits
- The toolbar's right side shows VRAM / GPU / temperature / memory readings and the **Start engine / Stop engine** button. When tela / ffmpeg is missing, a top notice bar offers **Engine settings** and **Install Tela / Install / repair**; a current model configuration that has not passed checks or needs migration confirmation is also flagged at the top and points to **Model configuration**
- Generation uses the version selected for the current feature and starts or switches the engine automatically when needed; stopping the engine waits for the old process to exit and the port to be released before returning

### Migration from legacy presets

Older versions used tela's fixed preset files (`presets\dsh-{fl2va,ref2va,viggle-swap,viggle-edit}.txt`). On first load of the new version:

1. First back up the old `tela-workbench.json` to `tela-workbench.v1-backup-<UTC time>.json`
2. Migrate the main model, LoRA, and fixed parameters from the fixed presets and the legacy configuration's `preset` target
3. During migration, search the legacy configuration's model root once for text encoders, VAEs, and upscale models (legacy configuration completion logic; routine scanning is handled by the scan bar at the top of the Model configuration dialog)
4. Generate initial versions for five features, all marked `migrationPending: true`
5. Write `schemaVersion: 2`, and record `migration.from`, `at`, and `backup` in the configuration

The user must check the migration confirmation in the feature's **Model configuration** and save before the engine preflight passes. Legacy preset files themselves are not modified. On first run (no legacy configuration), only an empty schema 2 configuration is created without model versions; you must click "＋ Add version" in **Model configuration** to configure the first version.

Migrated legacy default names receive a one-time friendlier naming: `Pika FL2VA` / `Pika Ref2VA` → `Pika H3`, and `pi-H3 DWD` → `Pi H3`; version names entered by users are left unchanged. Afterwards, new versions must have a name.

### Text to image / Image edit split migration

Legacy configurations have only one combined `image` page. The first upgrade performs an automatic one-time migration (marked as `imageEditSplitDone`):

1. The original `image` page and its current version remain unchanged as "Text to image".
2. Create a copy of the current version for `imgedit` (Image edit): keep the name and type; copy `checkpoint`, `textEncoder`, `imageVae`, the `videoVae` selected by the old version (if any), parameters, `migrationPending`, and related role confirmations; clear `loras` and generate a new version id.
3. If `imgedit` already has versions or the old `image` page is empty, nothing is copied; the migration marker is still written to prevent repeats later.

There is no "Copy configuration from Text to image" button; afterwards, LoRA and files are maintained separately for the two pages.

## Feature model configuration API and engine behavior

- `GET /model-config?page=<id>` returns the feature, all versions, version default parameters, validation results, scan candidates, and scan directories (`candidates`, `scanDirs`)
- `GET /model-candidates` returns the current candidates and scan directories; `POST /model-candidates` clears the 30-second cache and forces a rescan. The ComfyUI model directory is saved through `POST /settings { comfyDir }`
- `GET /image-tools` returns the local image generation / editing switch state and errors; `POST /image-tools { enabled }` requests enabling or disabling. Enabling checks the current versions of both the `image` and `imgedit` pages
- `POST /model-config/check` only checks and does not write to disk, with the same request body as save; it returns `version.validation`
- `POST /model-config/save` saves a version; versions that fail validation can still be saved; the version name is required and must be unique on the page. `confirmMigration` clears the migration marker, `confirmRoles` records user confirmation of unknown roles, and `activate` can be used for new versions
- `POST /model-config/active` switches the current version; returns 409 while a job is in progress
- `POST /model-config/delete` / `duplicate` manage versions; the last version cannot be deleted
- `/state` adds `modelPages` and `promptProfiles` at the top level; the former contains every feature's version list, current version, summary, and configuration fingerprint; the latter is the full Expansion Skill list grouped by feature, including the initial standard Skill
- `/engine/start` and `/engine/ensure` accept `{ page, versionId? }`; before generation, the client calls `/engine/ensure` first. When the engine is idle and the target differs, or the configuration of the same version has changed, it stops the old engine and starts a new one; switching is refused while jobs are running
- The engine session stores `pageId`, `versionId`, `kind`, and `fingerprint`; requests strictly use the current configuration
- Pre-generation checks include the feature's visible roles, hidden additional roles such as DWD Adapter, LoRA files, and migration confirmation; any failed check returns a structured `MODEL_CONFIG_INVALID` preflight error, and the client opens a configuration check dialog

The legacy `/preset-config`, `/preset-save`, and `/switch` routes are temporarily kept for compatibility/migration, but the new UI no longer calls them.

## Launch command

The plugin generates a runtime preset inside the profile for the current version (`tela-runtime\<page>-<versionId>.txt`) containing only non-model-path parameters and `checkpoint=...`, then passes the model files explicitly:

```
tela serve --preset <runtime preset> --quant text=auto
           --quant vae-video-dec=<int8|int4|fp16>
           --video-vae <version video VAE> --video-vae-decode <version video VAE>
           --audio-vae <version audio VAE> --text-encoder <version text encoder>
           --listen 127.0.0.1:8765
           [--dwd-adapter <version DWD Adapter>]
           [--lora <path:strength:fold|branch|ref> ...]
           [--vram-budget <x>gb] [--gpu-limit <n>%]
```

Versions with `kind=dwd` do not pass `--video-vae` and do not pass video decode quantization. Normal video versions pass the same version's video VAE to both the encoder and decoder; decode precision is chosen by filename as int8 / int4 / fp16 (Tela 0.5.26 supports fp16 decoding).

The child process environment includes `TELA_MODELS`, `COMFYUI_MODELS` (when a ComfyUI directory is set), `TELA_CACHE`, and `TELA_SPILL_DIR`; tela's `bin` directory is prepended to `PATH` so tela can find ffmpeg/ffprobe. **`--quant dit=` is not passed**; tela determines the precision automatically from the checkpoint.

Since Tela 0.5.22, the multipart form fields `audio` / `audios` on `/v1/videos` are preferentially treated as audio reference assets. Regular video jobs (First/Last frame, Reference, Person replacement, Scene replacement) share `submitJob`, and the audio mode is sent through the `options` field (for example, `options=["audio=generate"]`) instead of sending an `audio` field directly; audio assets are still uploaded through `ref`. Storyboards use their own submit path with top-level `shots` JSON and data-URI media. Passing `--video-vae-decode` explicitly avoids Tela falling back to the flat VAE filenames in its own model root.

The First/Last frame and Reference "Custom long-video windows" control also sends `window-frames`, `window-overlap`, `window-blend`, and `window-rope` through the same `options` field; it is available only for page=fl / page=ref, and DWD/two-stage versions are rejected. Reference assets apply to all windows; per-window scoping is not implemented.

`tela serve`'s HTTP interface does not allow `--stop-after-step`, so early-stop handoff does not use serve; the plugin runs two `tela render` CLI passes directly. Early-stop handoff requires a `tela render` that supports `--stop-after-step`, `--resume-step`, and `--stop-preview` (verified on Tela 0.6.0). TaoMate-RefVSR 2K upscale also uses `tela render`.

## Tela storyboard implementation

- Two modes, Storyboard · First/Last frame and Storyboard · Reference, reuse the current FL2VA and Ref2VA versions. Drafts are stored per pipeline in `localStorage['tela-workbench.storyboard.v1']`; the old `long.v1` is not read and is removed on first load.
- The form has shared name, aspect ratio, MP, audio (`generate`/`none`), and base seed settings plus 1–64 shots. Each shot supports prompt, seconds, chain, first/last frames, references, seed, cfg, promptNeg, and refmod. Client normalization keeps old or partial data from breaking restored drafts.
- AI: `POST /storyboard/plan` uses the current DSH model and the `long` Expansion Skill to produce `{shots:[{prompt,seconds,chain}]}` in one pass. Every prompt must be a complete H3 prompt (FL2VA three-part / Ref2VA six-part, only `[Shot 1]`); `storyboard-harness.js` validates the JSON and structure and allows one repair. `targetSeconds` only guides planning; planning sends no media. FL2VA results pass through `formatFl2vaTimeline`.
- Submission: `POST /storyboard/jobs` validates prompts, durations, CFG/negative-prompt pairing, and media types; it snaps `seconds` to `17n+5` frames and turns media into data URIs, then submits a multipart job with a top-level `shots` JSON field plus size, frames=73, seed, and options(audio=...). Tela returns one final video; intermediate shots are not saved.
- Tela's chain/first_frame/last_frame semantics are passed through unchanged; chain defaults to true, and an explicit first frame wins. The plugin does not extract a last frame, submit segment jobs, or merge clips itself.
- Job records carry `kind: 'storyboard'`, `shotsCount`, and `storyboardPipeline`; the Storyboard page filters the shared job list. Latent two-stage versions are rejected; DWD versions are validated by Tela; custom windows remain part of single long-clip flows only.
- Clear draft hides completed/failed job records on both Storyboard modes; running or queued jobs stay, and generated files are not deleted.
- Storyboards require Tela 0.6.0 or newer; Tela 0.5.26's new multi-shot HTTP path could fall back to the default preset between shots, which was fixed in Tela 0.6.0.
- Removed `/long-video/plan`, `/long-film/start`, `/long-film/cancel`, the `longFilm` state, `longfilm-harness.js`, and `skills/long-video/`.

## Viggle Remake (Person replacement / Scene replacement)

- Pages: Person replacement (`remake`) uses the Viggle Remake swap LoRA and has a fixed set of 4 reference slots; 1–4 images can be filled. Scene replacement (`scene`) uses the edit LoRA, with up to 2 target frames. The guide video must be 24 fps and have `17n+5` frames; the UI recommends 3–12 seconds.
- The reference slots share `ImageSlot` / `ImageBox` interactions with First/Last frame: click to focus and set the paste target, drag in to replace, upload/replace, hover to enlarge, and clear; images received by the Person replacement / Scene replacement root node go into the currently selected slot, otherwise the next empty slot, and into the last slot when all are full; the guide video drop zone stops event bubbling.
- Reference images are numbered `<Picture 1>`… by the actual order of filled slots; empty slots are neither numbered nor submitted; `refs` and `pins` include only filled slots when submitting. Person replacement and Scene replacement states have fixed 4 / 2 slots respectively and load old drafts; invalid paths clear the corresponding slot. Person replacement requires at least 1 and at most 4 reference images, with no pairing or fixed roles; both AI image prompt and submission check for at least one image.
- The Person replacement “AI image prompt” reads the user's explicit mapping under Target and reference mapping (it never guesses from left/right or upload order), then calls `/remake/prompt` (`idea`, `guide`, `refs[]`, `language`, `seconds`, `skillNotes`; `skillNotes` is capped at 4000 characters). The harness first asks the current DSH vision model to plan, identify the video principal people, and validate the mapping; it then loads the fixed base / scenario skills in `skills/person-swap` plus the editable `skillNotes`, and the model writes the official MiniMax-H3 six-section bodies itself. The harness then checks the six sections, tags, reference use, target / preserved subjects, and prohibited instructions, with at most one automatic repair. The model is not given tools. The generated prose is always English (`language` only affects user-facing messages); the original target's `targetTraits` are no longer extracted or injected. When the chat model cannot read images the action reports an explicit error and manual writing remains available. Scene replacement still uses the six-part template.
- Pin frames: the API's `--pins` is optional; the official [Viggle Remake PROMPTING.md](https://huggingface.co/Viggle/Viggle-Remake/blob/main/PROMPTING.md) explains that without a pin the reference image is only "set the look" and the model decides placement, so pin frames when there is a shot cut or composition matters. Person replacement reference images therefore usually don't need pin frames; for Scene replacement, setting the target frame's pin to its source frame number is recommended. Tela CLI's [`--pins`](https://github.com/sfumato-ai/tela/blob/main/docs/cli.md) is also optional, and current submission validation does not require a pin for Scene replacement. In the UI, Person replacement pin frames are inside the "Frame lock" section, while Scene replacement pin frames are shown directly below the target frame.
- Generation results share `renderTaskPanel` / `JobRow` with First/Last frame: the job panel filters by name prefix (`人物替换|换人|person-replacement-|person-swap-` for Person replacement, `场景替换|换场景|scene-replacement-|scene-change-` for Scene replacement) and offers the same set of actions: preview, save, discard, open folder, Continue from last frame, Continue reference, and so on; First/Last frame still attributes results to clips by `source`.
- The Person replacement page shows running or queued jobs separately from completed/failed results. Clear draft calls `POST /jobs/clear` (`kind: 'remake'`) to hide only completed/failed Person replacement results; running or queued jobs stay. The engine cannot interrupt rendering, but retained jobs are unaffected; already generated files are not deleted.

## Video library, continuation, and merging

- The Video library lists mp4 files in the output directory and supports playback, locating in folder, deletion, pagination, and selection
- "Continue from last frame" / "Continue reference": calls `POST /extract-last-frame` to extract the real last frame into `input`, creates a new shot at the **top of the list** on the First/Last frame / Reference page (filling the frame into the first frame or reference image 1), and scrolls to the top
- "Merge selected": the dialog allows moving up/down/removing entries and calls `POST /concat` in order; only files in the output directory are allowed; the resulting filename is `长视频-MMDD-HHmm` and it is written to the index
- Unified player: all features share `VideoModal`; playback always goes through `/clip?path=<full path>` (unsaved temporary results use `/preview?id=`), and the `/file` route has been removed. The player first fetches the complete video/audio into a Blob and hands playback to native `<video controls>` / `<audio controls>`, so click/drag seeking no longer depends on browser buffering decisions for streamed Range. Full-file loading uses temporary memory proportional to file size; loading, media decode errors, and retry are handled in the same player, and switching items remounts it

## Same-resolution early-stop handoff

- The entry is inside each First/Last frame and Reference clip card: tick **Same-resolution early-stop handoff** and optionally enter **Early-stop step k**. It is not a separate page, and Storyboard modes do not have it.
- Scope: single-clip `page=fl` / `ref` jobs with `kind=standard` or `kind=pika`. `kind=dwd`, `kind=latent`, Storyboards, and custom long-video windows are not available, and it is mutually exclusive with custom windows. For `standard`, the total steps come from the schedule configuration: `scheduleMode=steps` uses `params.steps`, while `scheduleMode=sigma` uses the Sigma list length minus one (at least 2 steps); `pika` uses Tela's default six-step ladder. `earlyStopPlanFor()` returns `{ supported, totalSteps }`; when the total is invalid, the UI disables the option. A blank k uses `floor(totalSteps / 2)`; an explicit k must be an integer from `1..totalSteps-1`.
- Before submission it runs the same `validateVersion()` model-config check as normal jobs; failures return the `MODEL_CONFIG_INVALID` preflight error.
- Exclusive GPU use: the serve engine must be stopped before submitting. Submission is refused (409) while upscales are queued/running, images are working, or serve jobs are running. While a handoff is queued, running, or waiting for confirmation, `hasActiveWork()` blocks engine start/switching and `enqueueUpscales()` rejects new upscales; while an upscale is running, a handoff cannot be submitted either. The card shows a **Stop engine** button when early-stop handoff is ticked and the engine is running.
- Two `tela render` CLI passes:
  - Both passes use the same runtime preset, the same model version files and LoRAs, the same prompt, first/last frames, references (including reference audio), size, frames, seed, and audio mode, and repeat sampler/schedule, CFG, shift, and other version parameters. LoRAs are applied after `--lora none`, matching the normal generation path.
  - Pass 1 adds `--stop-after-step k --stop-preview <cache>/early-stop-previews/<id>.mp4 -o <cache>/render-jobs/<id>/early-stop.safetensors`; pass 2 adds `--canvas <that latent> --resume-step k -o <video output folder>/<name>.mp4`. `--stop-preview` makes Tela additionally decode a confirmation preview of the step-k x0 (one extra VAE decode); a missing preview does not fail the handoff.
  - For generated audio, both passes use the same seed so Tela's audio state can continue exactly. Reference-page audio follows the normal Reference audio rules; when the resolved mode is `forced` (locked reference source audio), that source audio is kept rather than continued as generated audio. First/Last frame audio follows the existing submission rules.
- Pause and confirmation: after pass 1 completes, the job enters `waiting`, keeps the latent/prompt under `render-jobs/<id>` and the pass-1 preview, and keeps its exclusive GPU reservation; engine start/switching and new upscales remain blocked. Pass 2 starts only through `POST /early-stop/continue` (the UI's **Continue pass 2**). Waiting time is excluded from `elapsed_s`; `/discard` while waiting cancels and cleans the temporary directory, marks the job failed, and keeps the pass-1 preview for inspection.
- Output and tasks: the final video is written directly to the video output folder and `library.json`; `savedTo` is set at completion, so the task row shows **Saved** and the facts line shows `Early-stop handoff k/N`; queued, running, and waiting early-stop handoffs can be canceled from the task row. The temporary directory (including the latent) is removed after the handoff ends. This path does not go through the serve auto-save loop, so the global auto-save switch does not affect it.
- Task row: while a handoff is queued, running, or waiting, the clip task row shows the status, the pass (for example `pass 2/2`), and `Early-stop handoff k/N`; it offers **Pass-1 preview** when available, **Continue pass 2** while waiting, and **Cancel** when cancellable. After pass 1 completes, the task waits for confirmation; after confirmation it enters pass 2.
- Pass-1 preview: a cache video generated by `--stop-preview`, served by `GET /early-stop-preview?id=` while the job record exists, not added to the Video library. It is removed when the task is discarded, and files older than 24 hours are pruned at plugin startup.
- Progress: piped Tela CLI output has no per-step percentages (its HUD is enabled only on a terminal). Active early-stop passes show an indeterminate bar and `pass 1/2` or `pass 2/2` text in the task row; waiting shows 50% and completion shows 100%. The Host no longer advances progress from guessed stage lines.
- API: when `body.earlyStopEnabled` is `true` or `'true'`, `POST /jobs` routes to `submitEarlyStopJob()`; fields follow First/Last frame / Reference submissions (`page`, `prompt`, `first`, `last`, `refs`, `audios`, `size`, `frames`, `seed`, `audio`, `pins`, `name`, `source`) and may include `earlyStopStep` (blank allowed). Normal requests still use the serve path. `/state` jobs include `earlyStop` (`{ step, totalSteps }` or `null`), `pass` (0/1/2), and `previewReady`; their status can be `waiting`. `/job` returns the CLI job snapshot. `POST /early-stop/continue` with an `id` releases a waiting handoff; non-waiting jobs return 409.
- Failure or cancellation deletes the partial output and temporary directory; queued, running, and waiting early-stop handoffs can be canceled from the task row. A failed pass 1 removes an incomplete preview; when pass 2 fails, an already generated pass-1 preview stays with the job record until the task is discarded or cleaned up. A missing pass-1 latent reports "Pass 1 produced no early-stop latent" (localized).

## Upscale

- A separate `tela render -i <source> --upscaler <absolute version weight path>:x<scale>:vae=<version VAE path> -o <output>` process, not inside `tela serve`
- Submission requires the main engine to be stopped and returns 409 if a leftover render process already exists
- For RelayVSR / SeedVR2, the model and VAE come from the currently active version of the "Upscale" page; validation requires matching scales (for example, RelayVSR x2 with Flash VAE x2). The Upscale feature can be configured with RelayVSR, SeedVR2, or TaoMate-RefVSR 2K; the latter is described below
- The upscale version is validated before queueing; if migration is unconfirmed or files are invalid, it returns a preflight error instead of queueing first and failing later
- RelayVSR / SeedVR2 output naming: `<source filename>_upscale<N>x.mp4`, with `_2` added on name collisions; the UI truncates overly long source names to 28 characters
- Upscale results automatically enter the Video library; start/cancel/failure states are written to `<installation folder>\tela-upscale-run.json`, so leftover processes can be identified after the plugin reloads
- Upscale tasks are listed newest first by creation time; running, queued, completed, failed, and recovered tasks share this ordering

### TaoMate-RefVSR 2K

- When the active upscale version has `kind=taomate`, the Upscale page accepts video sources only and shows a required **Prompt** plus up to 9 **Reference images** slots (optional; 1–4 recommended; PNG / JPEG / WebP only). References are uploaded to `input` and passed to Tela as `--ref` in slot order, mapping to `<Picture 1>`…; multiple source videos share the same prompt and references in the queue. The source picker and upload control are video-only.
- Version validation requires `checkpoint` (Ref2VA), `textEncoder` (Qwen3-VL 32B), `videoVae`, `audioVae`, `latentUpscaler`, and at least one LoRA. The main model is confirmed as Ref2VA by filename; the latent upscaler is recognized by `spatial_residual.*` keys in its safetensors header, not by filename, and is not required to be under `latent_upscale_models`; candidate scanning still only looks for filename matches under `latent_upscale_models`. LoRA apply rules are global: on INT4 / NVFP4 main models, a LoRA cannot use `fold` and must use `branch`; INT8 may use `fold`. At least one LoRA is required; when LoRAs are present but none of their filenames contain `adapter` / `TaoMate` / `RefVSR`, validation adds a warning (without blocking saving) to confirm that no other LoRA was selected by mistake. The UI recommends strength 1.0 for the TaoMate adapter.
- Execution reuses the existing upscale queue (`upscaleQueue`); the task list is ordered by `createdAt` descending. `POST /upscale` uses the current upscale version; `prompt` is required and `refs` may be empty. A running serve engine or an early-stop handoff returns 409, and new upscales are rejected while a handoff is queued/running.
- The CLI runs `tela render` with `--checkpoint <Ref2VA> --quant text=auto --quant vae-video-dec=<...> --video-vae ... --video-vae-decode ... --audio-vae ... --text-encoder ... --lora none --lora <TaoMate adapter>`, followed by `--latent-upscaler <upsampler>:x2 --spark on --canvas <source video>`, each `--ref <image>`, `--prompt @<prompt file>`, `--seed <explicit seed>`, and `-o <output>`. Tela's path uses a fixed ×2 and two-step Euler refinement and locks the source audio; Tela treats the video as a 24 fps H3 canvas and aligns frames to `17k+5`. There is no source-image support and no per-job scale or step control.
- Output is `<source name>_refvsr2x.mp4` (source names are still truncated to 28 characters, collisions add `_2`), written directly to the video output folder and index; the temporary prompt file lives under cache `taomate-jobs/<id>/` and is cleaned up.
- Tela natively supports TaoMate-RefVSR starting with 0.5.24; this plugin targets Tela 0.6.x. See `MODELS.md` for weights, license, and download links.

## Prompts

- Expansion Skills are grouped by `fl` / `ref` / `long`; users can create, modify, copy, and delete Skills. They are saved to `%DSH_PROFILE_DIR%\tela-prompt-profiles.json`; when the file does not exist, `/state` returns an editable initial "Standard H3 prompt expansion" (default IDs `default-{fl,ref,long}-standard`). `GET /prompt-profiles` reads them, and `POST /prompt-profiles/save { profiles[] }` saves the full list, with at least one Skill per group. The dropdown next to AI expand selects the current Skill; the manager is reachable from "Prompt management" at the top right of the prompt area or "Manage Expansion Skills…" in that dropdown, with the structure feature tabs → Skill list → Skill details. The current `profileId` is stored in `localStorage['tela-workbench.prompt-prefs.v1']` (the body language is no longer saved).
- `/prompt`: `mode=expand` expands / `mode=format` formats into the standard format; `pipeline=fl2va` uses three parts and `ref2va` uses six parts; when the current DSH model can read images, reference images / first/last frame images are attached; otherwise the `note` says "only text was used". `expand` receives `promptProfileId`; `format` does not apply Skill content, but uses the same fixed First/Last frame output format. For every video mode, expanded prompt prose is fixed to English, and the selected Skill cannot change the prose language; H3 fields and tags stay unchanged.
- For FL2VA, AI expand and Format prompt put each time range in `integrated_multimodal_description` on its own line, with later `[Shot N]` labels starting on new lines; before returning, the Host runs `formatFl2vaTimeline` as a layout-only pass (line breaks and indentation only, no wording changes). The timeline follows the requested duration, with no 15- or 60-second cap; long clips use Tela windowing.
- Ref2VA prompt expansion and Format prompt also use the full UI-requested duration and are no longer limited to 60 seconds; the prompt keeps the six-part format.
- `/storyboard/plan`: AI storyboard endpoint; accepts `pipeline` (`fl2va` / `ref2va`), `idea`, `targetSeconds?`, `promptProfileId?`, and `language?`; uses the current DSH chat model and the `long` Expansion Skill; returns `{shots:[{prompt,seconds,chain}]}`; validates JSON, H3 structure, and a single `[Shot 1]` per shot, with at most one repair; planning sends no media
- `/storyboard/jobs`: submit a Tela storyboard job; the client sends `page`, `name`, `size`, `audio`, `seed`, and `shots[]`; the Host builds the shots JSON, converts media to data URIs, and submits the top-level `shots` job to Tela `/v1/videos`
- FL2VA three-part format:
  - `integrated_multimodal_description: [Shot 1] ...`; one or more shots are allowed, and subsequent shots use `[Shot 2] At MM:SS.mmm, ...`
  - `overall_soundscape:` and `non_diegetic_music: N/A`
- Ref2VA six-part format: `subject_definitions` / `summary` / `retention_analysis` / `detailed_description` / `overall_soundscape` / `non_diegetic_music`
- Official H3 requirements (from `h3-prompt-writing`): field names and order, shot labels and time notation, reference tags, official English body text, retaining the original text of narration/dialogue/lyrics/signage/on-screen text, and describing per shot while avoiding plot summaries and duration mismatches. The official FL2VA guide usually prefers a single shot; use multiple shots when the user explicitly requests it or the story/overall idea explicitly describes shot cuts or shot changes; Ref2VA can use multiple shots. Each storyboard entry contains a single `[Shot 1]`; storyboard cuts are expressed by separate shots, and this is shown separately as a Tela storyboard convention.
- Safety boundaries for Expansion Skills: custom Skill requirements can change content, style, and shot preference, but cannot change H3 field names, output structure, structure tags, time notation, the prose language (fixed to English for every video mode), original-text retention rules, or the First/Last frame timeline layout and duration convention. Storyboard writing removes Markdown sections of the extra whose headings explicitly call for output modes, output formats, or bilingual delivery from that context without modifying the Skill file. The standard Skill no longer presets the plugin's old default requirements.
- Save flow: the client first calls `/model-config/check`; nothing is written to disk before that. When checks pass, it saves and closes; on failure, a custom confirmation dialog appears where you can go back to edit or save it as a draft and close; if the version currently in use fails, an additional warning is shown (`POST /model-config/save` itself still writes to disk directly)

## Panel API (prefix `/api/tela-workbench`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/state` | Full snapshot: engine, jobs (storyboard jobs include `kind`, `shotsCount`, and `storyboardPipeline`; early-stop jobs include `earlyStop`, `pass`, and `previewReady`), finished clips (with probe/meta), `modelPages`, `promptProfiles`, logs, and telemetry |
| GET | `/events` | SSE long connection that pushes engine/job/upscale/storyboard-progress updates |
| GET | `/settings` / POST `/settings` | Read or save engine settings; the new UI shows only `exe`, while legacy fields are kept for compatibility/migration only |
| GET | `/model-config?page=` | Read feature versions, defaults, and validation results |
| GET / POST | `/image-tools` | Read or toggle the DSH local image generation / editing switch |
| POST | `/model-config/check`, `/model-config/save`, `/model-config/active`, `/model-config/delete`, `/model-config/duplicate` | Pre-save check, save, switch, delete, and duplicate model versions |
| GET | `/preset-config` / POST `/preset-save` | Legacy fixed-preset configuration compatibility endpoints (not used by the new UI) |
| POST | `/scan` | Rediscover tela and run doctor |
| POST | `/engine/start`, `/engine/ensure`, `/engine/stop`, `/free` | Start (optionally specifying feature/version), ensure the target configuration is running, stop, release VRAM |
| GET | `/update` | Read-only check for a new tela version |
| GET | `/plugin-update` | Read-only check for a new Workbench plugin version (latest npm release) |
| POST | `/switch` | Legacy preset-switch compatibility endpoint (not used by the new UI) |
| POST | `/install-tela`, `/install-tela/cancel` | One-click tela installation (requires `dir`) and cancellation; the automatic ffmpeg stage is aborted by the same cancel request |
| POST | `/install-ffmpeg`, `/install-ffmpeg/cancel` | Automatic ffmpeg/ffprobe installation and cancellation |
| POST | `/resources` | VRAM / GPU limits |
| POST | `/autosave` | Auto-save switch |
| POST | `/jobs`, GET `/job`, POST `/save`, `/discard` | Job submission, lookup, save, and discard; with `earlyStopEnabled: true`, `POST /jobs` runs the two-pass CLI early-stop handoff (optional `earlyStopStep`, blank allowed), while normal requests still use serve |
| POST | `/early-stop/continue` | Release a `waiting` early-stop handoff and start pass 2; non-waiting jobs return 409 |
| POST | `/jobs/clear` | Hide completed/failed Person replacement results (`kind: 'remake'`) or storyboard results (`kind: 'storyboard'`); running or queued jobs stay |
| GET | `/outputs` | Finished-clip pagination (with probe, meta) |
| POST | `/delete-file`, `/delete-files`, `/reveal` | Delete finished clips and reveal them in Explorer |
| POST | `/upload` | Upload images/videos/audio to the input directory |
| GET | `/image`, `/clip`, `/preview`, `/early-stop-preview` | Read images, stream local videos (Range), preview temporary results, and stream an early-stop handoff's pass-1 preview (`?id=<job id>`, only while the job record and preview exist) |
| GET | `/frame-count`, `/audio-meta`, `/clip-meta` | Actual frame count, reference audio duration, and whether a video has an audio track |
| POST | `/extract-frame`, `/extract-last-frame` | Extract a base image by frame number and extract the last frame (for continuation) |
| POST | `/video-tool` | ffmpeg tools: `fps \| trim \| transcode \| frames \| normalize` |
| POST | `/concat` | Merge videos in the output directory (copy → reencode) |
| GET | `/upscalers`, POST `/upscale`, `/upscale/cancel` | Legacy upscale model discovery compatibility endpoint, submit (using the current Upscale feature version; TaoMate versions also accept `prompt` and `refs[]`), cancel |
| POST | `/prompt` | Prompt expansion/formatting |
| POST | `/remake/prompt` | Use the current DSH model to plan, write the six-section prompt from the person-replacement skills, and validate it |
| POST | `/storyboard/plan` | AI storyboard generation: produces a complete Tela shots array (prompt/seconds/chain per shot); validates JSON, H3 structure, and a single `[Shot 1]` per shot; at most one repair |
| GET / POST | `/prompt-profiles` / `/prompt-profiles/save` | Read or save Expansion Skills |
| POST | `/storyboard/jobs` | Submit one complete Tela storyboard job; the Host snaps frames, converts media to data URIs, and submits the `shots` JSON |
| POST | `/check-paths` | Clean up references to files that no longer exist from browser drafts |
| POST | `/diag` | Client writes errors into the Host log |

## Known limitations

- Tela 0.6.2: `/v1/videos` does not accept local paths; images/videos/audio must be uploaded as multipart; the multipart `audio` / `audios` fields are reserved for audio assets
- `DELETE /v1/videos/{id}` supports only `queued/completed/failed`; **in_progress cannot be canceled**
- Legacy routes such as `/file` and `/open-presets` have been removed
- Whether "AI expand" can read images depends on whether the current DSH model supports image input; when it does not, it displays "only text was used". Storyboard AI planning does not send media to the model, so it does not depend on image input.
- Storyboards support both FL2VA and Ref2VA. Latent two-stage versions are unsupported, DWD versions are validated by Tela, and custom windows for single long clips remain limited to the First/Last frame and Reference pages.
- After modifying a feature version's files/parameters, if the engine is idle, it restarts automatically on the next generation or manual start; while jobs are running, wait for them to finish before switching the current version
- Actually switching models in the engine still requires a restart and weight loading (usually about 30 seconds); the plugin does not interrupt running jobs
- Same-resolution early-stop handoff requires a `tela render` that supports `--stop-after-step` / `--resume-step` / `--stop-preview` (verified on Tela 0.6.0) and supports only H3 standard / Pika H3 single-clip First/Last frame and Reference jobs; Pi-H3 DWD, two-stage versions, Storyboards, and custom windows are not available. Like upscaling, it requires the serve engine to be stopped and exclusive GPU access, and the two features are mutually exclusive
- Early-stop handoff uses a CLI pipe and has no per-step progress; active passes show an indeterminate bar and `pass x/2` text, waiting shows 50%, and completion shows 100%; the task row shows the stage and `Early-stop handoff k/N`, and the pass-1 preview is available (a cache clip, not a Video library item). This path saves directly and does not use the global auto-save switch
- After pass 1, early-stop handoff pauses for confirmation and keeps its exclusive GPU slot; you must click **Continue pass 2** or Cancel. A plugin reload loses the waiting job record, and the written pass-1 latent remains in the cache directory
- TaoMate-RefVSR 2K accepts video sources only, uses a fixed ×2 and two-step Euler refinement, and has no image-source support or per-job scale control; it requires Tela 0.5.24+, the Ref2VA stack, the separate TaoMate adapter LoRA, and the spatial-residual upsampler
