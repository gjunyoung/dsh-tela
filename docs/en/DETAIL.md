# Tela Workbench

> English | [中文](../DETAIL.md)

Brings local [tela](https://github.com/sfumato-ai/tela) (the C++/CUDA inference engine for MiniMax-H3) into DSH as a panel: install and configure the engine, generate First/Last frame / Reference / Storyboard / Person replacement / Scene replacement / Upscale, and manage finished clips and prompts.

For human-oriented installation steps, see `INSTALL.md`; for AI-oriented configuration and troubleshooting, see `AGENT.md`. This document describes the **implementation and current behavior**.

The UI uniformly calls model configuration pages "features"; internal code, configuration fields, and API parameters still use `page` / `pageId`.

## UI entry points and the right sidebar

- **Left sidebar icon**: registered in `sidebar.panellist` with `label` fixed to `Tela`; clicking it shows the full panel in the main area
- **Conversation header button**: registered in `conversation.session.header.utilities`; clicking it calls `ctx.sidebarRight.openTab('tela-workbench')` and opens the same workbench in the right sidebar, so you can watch the conversation and generate at the same time
- **Right sidebar tab**: the type is registered through `ctx.sidebarRightTabs.register({ id: 'dsh-tela-workbench/workbench', kind: 'tela-workbench', title, guide, keepMounted: true })`; the body is registered in `sidebar.right.pane.tab` (the key must equal the definition's `id`)
- The client plugin must declare injection of `['slots', 'sidebarRight', 'sidebarRightTabs']`; without `sidebarRightTabs`, neither the tab type nor the body is registered, and without `sidebarRight`, the header button cannot open
- The right-side guide card uses the current API's `guide` structure: `{ order, title(), description() }`
- The npm package name and client module ID are `dsh-tela`; legacy data/internal identifiers (panel ID, right-side tab ID, API route, configuration file, and draft keys) remain `dsh-tela-workbench`, and the UI display name is uniformly "Tela Workbench"
- **English/Chinese switching**: the top bar button switches between `English` / `中文`; it only switches the plugin panel's own UI language and does not modify DSH's language setting. The choice is saved in `localStorage['tela-workbench.lang.v1']`. All UI copy is translated through the embedded `EN_DICT` (836 source translations + manual corrections) and dynamic message rules; in English mode, documentation/dialogs switch accordingly. The left sidebar name is fixed to `Tela`
- **Default filenames follow the UI language**: in the English UI, new jobs use the `first-last-frame-` / `reference-` / `storyboard-` / `person-replacement-` / `scene-replacement-` / `long-video-` / `last-frame-` prefixes; the Chinese UI uses `首尾帧-` / `参考图-` / `分镜-` / `人物替换-` / `场景替换-` / `长视频-` / `尾帧-`. The job list and storyboard detection also recognize the legacy prefixes `person-swap-` / `scene-change-` / `换人-` / `换场景-`

## What it does

- **Installation and discovery**: after the user chooses an installation folder, the plugin downloads the latest tela zip, preferring the `gh-proxy.com` / `ghproxy.net` mirrors when the GitHub API supplies a SHA-256 digest and falling back to GitHub. Tela is fetched in 24 parallel chunks; chunks that stall or fail are retried, and a verified cached archive is reused. The archive is then extracted and `ffmpeg.exe` / `ffprobe.exe` are installed automatically to `<installation folder>\bin`. Cancelling stops the download, including its automatic ffmpeg stage. It also supports manually selecting an existing `tela.exe`.
- **Environment self-check**: discovers tela / ffmpeg and reads their versions; whether models are usable is now determined by the explicit per-version file checks for each feature
- **Start / stop / adopt**: launches `tela serve`; after a DSH restart, it adopts an existing healthy engine on the port; when stopping, it looks up the PID by port if necessary and ends it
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
- **Local image generation / editing (DSH tools)**: the top hardware status row has a "DSH local image generation/editing" switch; when enabled, DSH conversations provide `tela_generate_image` (using the current Text to image version) and `tela_edit_image` (using the current Image edit version). Both image model pages' current versions must pass checks before the tools are registered; changing either image model page triggers a recheck. Configuration errors point to the corresponding page
- **Storyboard**: two pages, Storyboard · First/Last frame and Storyboard · Reference. Each holds 1–64 shots; each shot supports a prompt, duration, chain, first/last frame, references, seed, CFG, negative prompt, and RefMod. Submit the whole storyboard as one Tela job; Tela renders the shots in order, chains by default, and concatenates one video, without saving intermediate shots. Audio offers only "Generate audio / No audio", with Generate audio as the default
- **Person replacement / Scene replacement (Viggle Remake)**: guide video + reference images + prompt; Person replacement supports “AI image prompt”: upload 1–4 reference images (no fixed groups or face close-up / three-view pairing), and the user states which person each image replaces first; a harness plans with the current vision-capable DSH model, loads fixed skills plus editable notes to have the model write the official MiniMax-H3 six-section prompt, then validates it and repairs at most once (no tools are exposed to the model). Pin frames are optional; for Scene replacement, the target frame is recommended to be pinned to a source frame (without a pin it only serves as an appearance reference and the model decides the composition). The reference slots and the job results below reuse the First/Last frame image-slot and task-list interactions respectively; up to 4 reference images for Person replacement and 2 target frames for Scene replacement; audio is always the guide video's original audio. Includes ffmpeg utilities (frame rate, trim, transcode, frame count, normalize)
- **Upscale**: a separate `tela render` process, with source files from the Video library; both the model and its matching VAE come from the current version of the Upscale page
- **Video library**: unified player (loads the complete media into a local Blob first, then uses native browser controls: play/pause, click or drag to seek, volume/mute, fullscreen; shows loading progress and allows retry on media errors; video/audio go through `/clip` or `/preview`), open folder, single/batch delete, and pagination
- **Continuation and merging**: the Video library and saved jobs can "Continue from last frame" / "Continue reference"; selecting multiple entries enables "Merge selected" with reordering (first `-c copy`, falling back to automatic re-encoding on failure)
- **Prompt tools**: FL2VA three-part / Ref2VA six-part; "Format prompt" organizes the text and converts colloquial asset references into reference tags while preserving narration, dialogue, signage, and on-screen text verbatim; "AI expand" reads images according to the current DSH model's capabilities. The selector next to AI expand is "Expansion Skill"; standard H3 follows the official h3-prompt-writing, and the standard Skill does not preset additional optional requirements; for every video mode, expanded prompt prose is fixed to English (quoted narration, dialogue, signage, and on-screen text stay verbatim), and custom Skills can add optional/extra requirements and shot preference but cannot change the prose language. H3 fields, structure, tags, time notation, and original-text retention cannot be changed; official FL2VA rules usually prefer a single shot, while Ref2VA can still use multiple shots. The Storyboard page AI produces complete Tela shots with one `[Shot 1]` per shot. The prompt management entry is at the bottom of the Expansion Skill menu and is consistent in the main prompt area and the storyboard page; extra requirements can be used to paste skill text
- **Storyboard prompts**: `/storyboard/plan` writes the complete Tela storyboard before rendering, using the current DSH model, the active `long` Expansion Skill, and fixed H3 requirements. AI writes only `prompt`, `seconds`, and `chain` per shot; media and advanced fields are edited in the Storyboard UI. The fixed planning skills and `longfilm-harness.js` are removed. Descriptive prose is always English; dialogue, narration/voice-over, lyrics, signage, and on-screen text keep their original language. The model gets at most one repair. Storyboard planning sends no media, so it does not depend on vision capability
- **Live status**: one long-lived SSE connection pushes engine, job, upscale, and storyboard job progress; the client reads the full `/state` only when needed
- **Top bar**: Check Tela update / Check plugin update (read-only version checks: the local engine against the latest GitHub release, the current plugin against the latest npm release), Documentation / Model downloads / Credits dialogs, Refresh (soft-refreshes data without navigating), Clear draft (clears the form, completed/failed upscale task records, and the Person replacement and Storyboard results; running or queued Person replacement / Storyboard jobs stay, while configuration and generated files are untouched)

## What it does not do

- Does not schedule the GPU itself: `tela serve` already serializes rendering
- Does not parse rendering progress from engine logs: it reads the HTTP `progress` field
- Does not download models automatically; download links are in the top bar's "Model downloads", the installation guide, and `docs/MODELS.md`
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

- `id`, `name`, `kind` (`standard` / `dwd` / `relayvsr`)
- `files`: `checkpoint`, `textEncoder`, `videoVae`, `audioVae`, `imageVae`, `dwdAdapter`, `upscaler`, `upscalerVae` (used as needed per feature)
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
- `upscale`: requires `upscaler` and `upscalerVae`, whose scales must match; it has no text encoder, main model, or audio VAE
- The DWD Adapter is required only for pi-H3 DWD versions; it appears in the configuration dialog but not in the main UI's version dropdown, yet it is still checked by full preflight on save, engine start, engine switch, and before generation

### Main UI and three-level configuration dialog

- Main UI tabs: First/Last frame / Reference / Text to image / Image edit / Redraw / Storyboard · First/Last frame / Storyboard · Reference / Person replacement / Scene replacement / Upscale / Image library / Video library / Engine logs; the two Storyboard tabs reuse the current First/Last frame and Reference versions; Text to image and Image edit each have an independent model version configuration (the main model can be H3-Image or Ideogram 4.6)
- The currently active model tab combines the feature name and current version into one control, for example `First/Last frame | Pika H3 ▾`; clicking the version opens a dropdown where you can switch the current version, open "Modify configuration", or choose "＋ Add model version"
- A fixed "Modify configuration" entry is on the right side of the tab bar. The engine area keeps only a compact "current model + engine status" notice and no longer shows the six-cell file summary
- "Modify configuration" is a three-level dialog: level 1 selects the feature (First/Last frame, Reference, Text to image, Image edit, Redraw, Person replacement, Scene replacement, Upscale), level 2 selects/adds a model version, and level 3 fills in the version name, type, files, LoRA, and parameters
- The "Model configuration" page has a scan bar at the top: it automatically shows the Tela model directory, allows adding a ComfyUI model directory, and refreshes candidates with "Rescan" on the right. Each model file has a candidate dropdown, an absolute-path input, and a "Choose file" button; the file picker starts in the directory of the current path
- The user enters new version names; version names cannot repeat within the same feature. A new version is automatically set as the active version after it is saved and passes checks; for an existing version, after saving you can click "Set as active" in the dialog or switch in the tab dropdown
- The engine area has a compact status row showing the current feature's model version, whether the engine has loaded this model, and the model the engine is actually using; when they differ, it offers "Switch and restart"

### Migration from legacy presets

Older versions used tela's fixed preset files (`presets\dsh-{fl2va,ref2va,viggle-swap,viggle-edit}.txt`). On first load of the new version:

1. First back up the old `tela-workbench.json` to `tela-workbench.v1-backup-<UTC time>.json`
2. Migrate the main model, LoRA, and fixed parameters from the fixed presets and the legacy configuration's `preset` target
3. During migration, search the legacy configuration's model root once for text encoders, VAEs, and upscale models (legacy configuration completion logic; routine scanning is handled by the scan bar at the top of the model configuration page)
4. Generate initial versions for five features, all marked `migrationPending: true`
5. Write `schemaVersion: 2`, and record `migration.from`, `at`, and `backup` in the configuration

The user must check the migration confirmation in the feature's "Modify configuration" and save before the engine preflight passes. Legacy preset files themselves are not modified. On first run (no legacy configuration), only an empty schema 2 configuration is created without model versions; you must click "＋ Add version" in "Modify configuration" to configure the first version.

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

## Tela storyboard implementation

- Two tabs, Storyboard · First/Last frame and Storyboard · Reference, reuse the current FL2VA and Ref2VA versions. Drafts are stored per pipeline in `localStorage['tela-workbench.storyboard.v1']`; the old `long.v1` is not read and is removed on first load.
- The form has shared name, aspect ratio, MP, audio (`generate`/`none`), and base seed settings plus 1–64 shots. Each shot supports prompt, seconds, chain, first/last frames, references, seed, cfg, promptNeg, and refmod. Client normalization keeps old or partial data from breaking restored drafts.
- AI: `POST /storyboard/plan` uses the current DSH model and the `long` Expansion Skill to produce `{shots:[{prompt,seconds,chain}]}` in one pass. Every prompt must be a complete H3 prompt (FL2VA three-part / Ref2VA six-part, only `[Shot 1]`); `storyboard-harness.js` validates the JSON and structure and allows one repair. `targetSeconds` only guides planning; planning sends no media. FL2VA results pass through `formatFl2vaTimeline`.
- Submission: `POST /storyboard/jobs` validates prompts, durations, CFG/negative-prompt pairing, and media types; it snaps `seconds` to `17n+5` frames and turns media into data URIs, then submits a multipart job with a top-level `shots` JSON field plus size, frames=73, seed, and options(audio=...). Tela returns one final video; intermediate shots are not saved.
- Tela's chain/first_frame/last_frame semantics are passed through unchanged; chain defaults to true, and an explicit first frame wins. The plugin does not extract a last frame, submit segment jobs, or merge clips itself.
- Job records carry `kind: 'storyboard'`, `shotsCount`, and `storyboardPipeline`; the Storyboard page filters the shared job list. Latent two-stage versions are rejected; DWD versions are validated by Tela; custom windows remain part of single long-clip flows only.
- Clear draft hides completed/failed job records on both Storyboard pages; running or queued jobs stay, and generated files are not deleted.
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

## Upscale

- A separate `tela render -i <source> --upscaler <absolute version weight path>:x<scale>:vae=<version VAE path> -o <output>` process, not inside `tela serve`
- Submission requires the main engine to be stopped and returns 409 if a leftover render process already exists
- The model and VAE come from the currently active version of the "Upscale" page; validation requires matching scales (for example, RelayVSR x2 with Flash VAE x2). RelayVSR and SeedVR2 can be configured
- The upscale version is validated before queueing; if migration is unconfirmed or files are invalid, it returns a preflight error instead of queueing first and failing later
- Output naming: `<source filename>_upscale<N>x.mp4`, with `_2` added on name collisions; the UI truncates overly long source names to 28 characters
- Upscale results automatically enter the Video library; start/cancel/failure states are written to `<installation folder>\tela-upscale-run.json`, so leftover processes can be identified after the plugin reloads
- Upscale tasks are listed newest first by creation time; running, queued, completed, failed, and recovered tasks share this ordering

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
| GET | `/state` | Full snapshot: engine, jobs (storyboard jobs include `kind`, `shotsCount`, and `storyboardPipeline`), finished clips (with probe/meta), `modelPages`, `promptProfiles`, logs, and telemetry |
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
| POST | `/jobs`, GET `/job`, POST `/save`, `/discard` | Job submission, lookup, save, and discard |
| POST | `/jobs/clear` | Hide completed/failed Person replacement results (`kind: 'remake'`) or storyboard results (`kind: 'storyboard'`); running or queued jobs stay |
| GET | `/outputs` | Finished-clip pagination (with probe, meta) |
| POST | `/delete-file`, `/delete-files`, `/reveal` | Delete finished clips and reveal them in Explorer |
| POST | `/upload` | Upload images/videos/audio to the input directory |
| GET | `/image`, `/clip`, `/preview` | Read images, stream local videos (Range), and preview temporary results |
| GET | `/frame-count`, `/audio-meta`, `/clip-meta` | Actual frame count, reference audio duration, and whether a video has an audio track |
| POST | `/extract-frame`, `/extract-last-frame` | Extract a base image by frame number and extract the last frame (for continuation) |
| POST | `/video-tool` | ffmpeg tools: `fps \| trim \| transcode \| frames \| normalize` |
| POST | `/concat` | Merge videos in the output directory (copy → reencode) |
| GET | `/upscalers`, POST `/upscale`, `/upscale/cancel` | Legacy upscale model discovery compatibility endpoint, submit (using the current Upscale feature version), cancel |
| POST | `/prompt` | Prompt expansion/formatting |
| POST | `/remake/prompt` | Use the current DSH model to plan, write the six-section prompt from the person-replacement skills, and validate it |
| POST | `/storyboard/plan` | AI storyboard generation: produces a complete Tela shots array (prompt/seconds/chain per shot); validates JSON, H3 structure, and a single `[Shot 1]` per shot; at most one repair |
| GET / POST | `/prompt-profiles` / `/prompt-profiles/save` | Read or save Expansion Skills |
| POST | `/storyboard/jobs` | Submit one complete Tela storyboard job; the Host snaps frames, converts media to data URIs, and submits the `shots` JSON |
| POST | `/check-paths` | Clean up references to files that no longer exist from browser drafts |
| POST | `/diag` | Client writes errors into the Host log |

## Known limitations

- Tela 0.6.1: `/v1/videos` does not accept local paths; images/videos/audio must be uploaded as multipart; the multipart `audio` / `audios` fields are reserved for audio assets
- `DELETE /v1/videos/{id}` supports only `queued/completed/failed`; **in_progress cannot be canceled**
- Legacy routes such as `/file` and `/open-presets` have been removed
- Whether "AI expand" can read images depends on whether the current DSH model supports image input; when it does not, it displays "only text was used". Storyboard AI planning does not send media to the model, so it does not depend on image input.
- Storyboards support both FL2VA and Ref2VA. Latent two-stage versions are unsupported, DWD versions are validated by Tela, and custom windows for single long clips remain limited to the First/Last frame and Reference pages.
- After modifying a feature version's files/parameters, if the engine is idle, it restarts automatically on the next generation or manual start; while jobs are running, wait for them to finish before switching the current version
- Actually switching models in the engine still requires a restart and weight loading (usually about 30 seconds); the plugin does not interrupt running jobs
