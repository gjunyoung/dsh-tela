window.__ModuleLoader__.load({
  id: 'dsh-tela',
  factory(require) {
    const React = require('react')
    const rawH = React.createElement
    const LANG_KEY = 'tela-workbench.lang.v1'
    let uiLang = 'zh'
    try {
      const savedLang = window.localStorage.getItem(LANG_KEY)
      if (savedLang === 'en' || savedLang === 'zh') uiLang = savedLang
    } catch { /* storage blocked */ }
    const langListeners = new Set()
    function setUiLang(next) {
      if (next !== 'zh' && next !== 'en') return
      const changed = next !== uiLang
      uiLang = next
      try { window.localStorage.setItem(LANG_KEY, next) } catch { /* storage blocked */ }
      if (changed) {
        for (const listener of Array.from(langListeners)) {
          try { listener() } catch { /* ignore */ }
        }
      }
    }
    function useUiLang() {
      const [, setTick] = React.useState(0)
      React.useEffect(() => {
        const listener = () => setTick((value) => value + 1)
        langListeners.add(listener)
        return () => { langListeners.delete(listener) }
      }, [])
      return uiLang
    }
    const brandTitle = () => (uiLang === 'en' ? 'Tela Workbench' : 'Tela 工作台')
    const brandDescription = () => (uiLang === 'en'
      ? 'Install and configure the engine; generate long videos / first-last frame / reference / remake / upscale and manage clips'
      : '安装、配置引擎，生成 Tela 分镜剧本 / 首尾帧 / 参考图 / 人物替换 / 超分并管理成片')

    const PROMPT_PREF_KEY = 'tela-workbench.prompt-prefs.v1'
    const PROMPT_GROUP_IDS = ['fl', 'ref', 'long']
    const PROMPT_GROUP_LABELS = { fl: '首尾帧', ref: '参考图', long: '分镜剧本' }
    const PROMPT_DEFAULT_IDS = {
      fl: 'default-fl-standard',
      ref: 'default-ref-standard',
      long: 'default-long-standard',
    }
    const PROMPT_DEFAULT_NAME = '标准 H3 提示词扩写'
    const PROMPT_FIXED_REQUIREMENTS = {
      fl: [
        'H3 字段名与顺序：integrated_multimodal_description → overall_soundscape → non_diegetic_music。',
        'FL2VA 官方指南一般偏好单镜头；用户明确要求，或故事/整体想法明确写了切镜头、镜头切换时，会使用多镜头并写 [Shot N]。若提供尾帧，尾帧必须在最后一个 [Shot N] 的结尾到达。',
        '镜头标签和时间记法固定：[Shot 1] 无时间戳；后续用 [Shot N] At MM:SS.mmm, ...；切点严格递增并留在片长内。',
        '标准 H3 的 rewrite sections 用英文；对白、歌词、画面可见文字保留原文，不翻译；对白使用 (S1) says <d>[语言] ...</d> 形式。',
        '每个镜头写清构图、主体、环境、动作、摄影机、声音和参考内容出现位置；避免情节概述、未定义参考标签和时长不匹配。',
        '总时长必须匹配请求的片长；参考标签保持一致；优先具体视觉和声音细节；使用关键帧时说明首尾帧如何连接时间线。',
      ],
      ref: [
        'H3 六段式字段名与顺序：subject_definitions → summary → retention_analysis → detailed_description → overall_soundscape → non_diegetic_music。',
        '<Subject N> / <Picture N> / <Video N> / <Audio N> 标签在所有段落中保持同一含义；subject_definitions 定义引用内容，retention_analysis 说明保留或引用方式。',
        'Ref2VA 可以使用一个或多个镜头；镜头标签和时间记法固定：[Shot 1] 无时间戳；后续用 [Shot N] At MM:SS.mmm, ...；切点严格递增并留在片长内。',
        '标准 H3 的 rewrite sections 用英文；对白、歌词、画面可见文字保留原文，不翻译；对白使用 (S1) says <d>[语言] ...</d> 形式。',
        '每个镜头写清构图、主体、环境、动作、摄影机、声音和参考内容出现位置；避免情节概述、未定义参考标签和时长不匹配。',
        '总时长必须匹配请求的片长；参考标签保持一致；优先具体视觉和声音细节。',
      ],
      long: [
        '按当前模型执行 H3 官方固定结构：首尾帧使用 integrated_multimodal_description → overall_soundscape → non_diegetic_music；参考图使用 subject_definitions → summary → retention_analysis → detailed_description → overall_soundscape → non_diegetic_music。',
        '每个分镜镜头只写一个连续 H3 镜头：[Shot 1]，不写 [Shot 2] 或内部切镜；镜头切换由 Tela Storyboard 的 shots 条目表示。',
        'FL2VA 的每个时间区间单独一行，从 0.00 开始、覆盖该镜 seconds、无缺口无重叠，使用 2–3 个节拍段。',
        '标准 H3 的描述用英文；对白、歌词、画面可见文字保留原文，不翻译；对白使用 (S1) says <d>[语言] ...</d> 形式。',
        '每个镜头写清构图、主体、环境、动作、摄影机、声音和参考内容出现位置；避免情节概述、未定义参考标签和时长不匹配。',
        '每镜总时长必须匹配该镜 seconds；参考标签保持一致；优先具体视觉和声音细节。',
      ],
    }
    const PROMPT_PLUGIN_REQUIREMENTS = {
      fl: [
      '每个时间区间单独一行，下一段换行；后续 [Shot N] 也另起一行，不要挤在同一行。',
      '时长按界面请求的片长执行，不套用 15 秒或 60 秒上限；长视频由 Tela 窗口化生成，时间线必须覆盖完整片长。',
      ],
      ref: [
      '时长按界面请求的片长执行，不套用 15 秒或 60 秒上限；长视频由 Tela 窗口化生成，时间线必须覆盖完整片长。',
      ],
      long: [
        '使用 Tela Multi-Shot Storyboard 的 shots 数组：1–64 镜，每镜一次独立渲染，Tela 负责按顺序接帧、拼接和输出。',
        '所有镜头提示词在提交渲染前写好；不再生成计划元数据，也不在生成过程中改写提示词。',
        '后续镜头默认接上一镜实际最后帧（chain=true）；硬切使用 chain=false；设置首帧时以首帧为准。',
        '每镜只输出 prompt、seconds、chain；首帧/尾帧、参考素材、种子、CFG、负面提示词、RefMod 由分镜编辑器设置。',
        '目标总时长只用于指导 AI 选择镜头数量和各镜 seconds，不写入 shots。',
      ],
    }
    function defaultPromptPrefs() {
      const out = {}
      for (const group of PROMPT_GROUP_IDS) {
        out[group] = { profileId: PROMPT_DEFAULT_IDS[group] }
      }
      return out
    }
    function loadPromptPrefs() {
      const out = defaultPromptPrefs()
      try {
        const raw = JSON.parse(window.localStorage.getItem(PROMPT_PREF_KEY) || 'null')
        if (raw && typeof raw === 'object') {
          for (const group of PROMPT_GROUP_IDS) {
            if (!raw[group] || typeof raw[group] !== 'object') continue
            if (typeof raw[group].profileId === 'string' && raw[group].profileId) out[group].profileId = raw[group].profileId
          }
        }
      } catch { /* first run or storage blocked */ }
      return out
    }
    function fallbackPromptProfiles() {
      const out = {}
      for (const group of PROMPT_GROUP_IDS) {
        out[group] = [{
          id: PROMPT_DEFAULT_IDS[group], group, name: PROMPT_DEFAULT_NAME,
          rules: [], extra: '',
        }]
      }
      return out
    }
    const PROMPT_TAB_GROUP = { fl: 'fl', ref: 'ref', feature: 'long', feature_ref: 'long' }
    function promptGroupForTab(tab) {
      return PROMPT_TAB_GROUP[tab] || 'fl'
    }

    // Filled in below by the translation build; kept as one flat exact-match
    // dictionary, with a phrase fallback for runtime-composed messages.
    const EN_DICT = {"ComfyUI 用户：打开 ComfyUI 的 vae 文件夹，把里面的 minimax_h3_video_vae_*.safetensors 和 minimax_h3_audio_vae_fp32.safetensors 复制到 tela 安装文件夹下的 model\\vae 里。":"ComfyUI users: open ComfyUI's vae folder and copy minimax_h3_video_vae_*.safetensors and minimax_h3_audio_vae_fp32.safetensors into model\\vae in the tela installation folder.","ComfyUI 用户填好 ComfyUI 模型目录后会自动使用那边的，不用下载；找不到的话，也可以把文本编码器文件复制到 tela 安装文件夹下的 model\\text_encoders 里。":"Once ComfyUI users set the ComfyUI model directory, those models are used automatically and don't need to be downloaded; if you can't find them there, you can also copy the text encoder files into model\\text_encoders in the tela installation folder."," 开发了本地 MiniMax-H3 视频生成引擎。Tela 工作台只是把它包装成 DSH 里更易用的面板；真正的推理、模型、预设和视频生成能力都来自 tela。":" developed the local MiniMax-H3 video generation engine. Tela Workbench just wraps it as an easier-to-use panel in DSH; the actual inference, models, presets, and video generation all come from tela."," 放参考图（最多 9 张）、参考视频、参考音频，写六段式提示词；参考图会按顺序对应 <Picture 1>、<Picture 2> 等标签。":" add reference images (up to 9), reference videos, and reference audio, then write a six-part prompt; reference images correspond in order to <Picture 1>, <Picture 2>, etc.","· INT8 主模型：qwen3vl_32b_minimax_h3_int8_convrot.safetensors（约 27 GB）":"· INT8 main model: qwen3vl_32b_minimax_h3_int8_convrot.safetensors (about 27 GB)","模型放在别的位置（既不在 tela 安装文件夹下的 model 里，也不在 ComfyUI 里）？那就填「模型目录」那一格。":"Models stored elsewhere (neither in model under the tela installation folder nor in ComfyUI)? Then fill in the \"Model directory\" field.","1. 打开「路径设置」，在「ComfyUI 模型目录」填 ComfyUI 的 models 文件夹，保存后会自动扫描。":"1. Open \"Path settings\" and enter ComfyUI's models folder in \"ComfyUI model directory\"; it will scan automatically after saving.","1. 在引擎区点「一键下载并安装」，选一个安装文件夹（建议 D 盘）。插件会自动装 tela 和 ffmpeg。":"1. In the engine section, click \"One-click download and install\" and choose an installation folder (drive D recommended). The plugin will automatically install tela and ffmpeg."," 里 agent-default-model 的 provider / model 两行，然后重启 DSH。":" and set the agent-default-model provider / model lines, then restart DSH."," 把本地 tela（MiniMax-H3 的本地视频生成引擎）接进 DSH。装好后可以在面板里点鼠标完成":" connects the local tela (the local video generation engine for MiniMax-H3) to DSH. After installation, you can do the following in the panel with just mouse clicks: ","· 音频 VAE：如 minimax_h3_audio_vae_fp32.safetensors":"· Audio VAE: e.g. minimax_h3_audio_vae_fp32.safetensors","采样步数表（默认用 pika 版 H3 的 6 步采样，留空用默认；要改必须递减并以 0 结尾）":"Sampling steps table (defaults to 6-step sampling for the pika H3 build; leave empty to use the default; any custom values must decrease and end with 0)","画面比例 / 清晰度 / 音频 是全片共用的；每一段的时长在下面的片段卡片里单独设置。":"Aspect ratio / resolution / audio are shared across the whole video; each segment's duration is set separately in the segment cards below.","「钉帧」把这张固定到某一帧；留空表示不固定。参考帧必须是画过的角色，不是原视频的截图。":"\"Pin frame\" holds this image at a specific frame; leave empty for no pin. Reference frames must be drawn characters, not screenshots from the original video.","2. 主模型、LoRA、文本编码器可以直接复用 ComfyUI 里的；不需要复制。":"2. The main model, LoRA, and text encoder can be reused directly from ComfyUI; no need to copy them.","（宽高取最近 32 倍数，同 ComfyUI；帧数取 17n+5，H3 模型要求）":"(Width and height are rounded to the nearest multiple of 32, same as ComfyUI; frame count follows 17n+5 as required by the H3 model)","提示词里用 <Audio 1> 指定说话人；有音频时提交会自动切到「生成音频」":"Use <Audio 1> in the prompt to specify the speaker; when audio is present, submitting automatically switches to \"Generate audio\"","tela 是底层的视频/音频生成引擎，需要先单独安装（约 500 MB）。":"tela is the underlying video/audio generation engine and must be installed separately first (about 500 MB).","4. 点「启动引擎」，等它显示就绪，去首尾帧页或参考图页提交第一条视频。":"4. Click \"Start engine\", wait until it shows ready, then go to the First/Last Frames tab or Reference Images tab to submit your first video.","新用户（没用过 ComfyUI，本机也没安装 MiniMax 相关模型）":"New users (never used ComfyUI and no MiniMax models installed locally)","后面还有填了提示词的片段；先在片段列表里清空或删除，再减少片段数量":"Later segments still have prompts; clear or delete them in the segment list first, then reduce the number of segments","重新查找 tela.exe 并读取 tela doctor 报告":"Find tela.exe again and read the tela doctor report","六段式提示词：说明人物保留、背景按 <Picture 1> 替换":"Six-part prompt: explain that the person is kept and the background is replaced with <Picture 1>","需要 MiniMax H3 的视频 VAE 和音频 VAE：":"Requires the MiniMax H3 video VAE and audio VAE:","上次会话遗留的超分进程，仍在运行（结束后文件会出现在视频库）":"An upscale process left over from the previous session is still running (the file will appear in the video library when it finishes)","显存上限：限制引擎占用，给别的程序留空间（重启引擎生效）":"VRAM limit: cap engine usage to leave room for other programs (takes effect after restarting the engine)","取一段做新的引导视频（Viggle 建议 3–12 秒）":"Take a segment as the new guide video (Viggle recommends 3–12 s)","2. 如果模型放在别处，把实际路径填进「模型目录」。":"2. If the models are stored elsewhere, enter the actual path in \"Model directory\".","$d.Description = '选择安装文件夹'":"$d.Description = 'Select installation folder'","清空页面里填写的草稿（不会动配置和已生成的文件）":"Clear the draft entered on this page (configuration and generated files are not affected)","很慢或卡住可以取消，改用「打开发布页」手动下载":"If it's very slow or stuck, you can cancel and use \"Open release page\" to download manually","分段长文（每段以「片段1：」「片段2：」开头）":"Segmented script (each clip starts with 片段1： or 片段2：)","_fp32.safetensors）：请放到 ":"_fp32.safetensors): please place it in ","还没有安装 tela：先点「一键下载并安装」":"tela isn't installed yet: click \"One-click download and install\" first","把长文拆成片段，检查后一次性生成整条长视频":"Split the script into segments, review them, then generate the whole long video in one go","关闭之后这些修改（包括文本编码器）会丢掉。":"Closing will discard these changes (including the text encoder).","点一下，自动拆成片段并填到下面的提示词框":"Click to automatically split into segments and fill them into the prompt boxes below","第 0 步：先切到「场景替换」并启动引擎":"Step 0: first switch to \"Scene replacement\" and start the engine","模型（INT4，16G 显存推荐）：":"Models (INT4, recommended for 16G VRAM):","第 0 步：先切到「人物替换」并启动引擎":"Step 0: first switch to \"Person replacement\" and start the engine","# 由插件的预设配置生成，可直接修改":"# Generated from the plugin's preset configuration; you can edit it directly"," · 已请求停止（当前段跑完后停）":" · Stop requested (will stop after the current segment finishes)","还没有配置模型，先去点「配置模型」":"No models configured yet; click \"Configure models\" first"," 帧），请在第 ② 步点「裁到 ":" frames); in Step ②, click \"Trim to ","还没选择（列表里能找到就不用选）":"Not selected yet (no need if you can find it in the list)","整体想法（你写一句或一段故事）":"Overall idea (write a sentence or a short story)","视频库是空的，先出片或拖入文件":"The video library is empty; generate a video or drag files in first","当前模型不支持读图，只用了文字":"The current model doesn't support image input, so only text was used","打开 tela 官方项目主页":"Open the official tela project page","根据第 1 段首帧画面，写 ":"Using the first frame of segment 1, write "," 秒；提示词时间范围要写到 ":" s; the prompt's time range must reach ","所有文件 (*.*)|*.*":"All files (*.*)|*.*","原来就用 tela 的用户":"Existing tela users","长视频至少需要 2 个片段":"Long videos need at least 2 segments","正在生成 / 已完成的视频":"Videos generating / completed","下载 ffmpeg 失败：":"Failed to download ffmpeg: ","至少需要 2 个存在的视频":"At least 2 existing videos are required","INT4 VAE 下载页":"INT4 VAE download page","首帧：不用（纯文字开头）":"First frame: none (text-only start)","· 视频库：勾选状态\n\n":"· Video library: selection state\n\n","没有附件服务，只用了文字":"No attachment service available; only text was used","结束时间必须大于开始时间":"End time must be later than start time","至少要拆出 2 个片段":"Must split into at least 2 segments","第 1 段首帧（可选）":"Segment 1 first frame (optional)","只能拖入 mp4 文件":"Only mp4 files can be dropped here","先做第 ④ 步的提示词":"Complete the prompt in Step ④ first","加速开关（spark）":"Acceleration switch (spark)","只能合并视频库里的视频":"Only videos from the video library can be merged","INT4 模型下载页":"INT4 model download page","已上传第 1 段首帧":"Segment 1 first frame uploaded","环境就绪：tela ":"Environment ready: tela ","纯文字 AI 写长文":"Text-only AI long script","拖入 mp4 也可以":"You can also drop an mp4 here"," 秒（跟随引导视频）":" s (follows guide video)","cfg（一般不用改）":"cfg (usually no need to change)","GitHub 返回 ":"GitHub returned ","引擎没有返回这个视频":"The engine did not return this video","tela 项目地址":"tela project URL","（已读取首帧图片）":" (first frame image read)","。更换方法：编辑 ":". To change this, edit ","已转成 24fps":"Converted to 24fps","（dsh 工作台）":" (dsh Workbench)","现在没有在跑长视频":"No long video is running right now","怎么打开这个面板":"How to open this panel","INT4 下载页":"INT4 download page","没有找到放大模型":"No upscale models found","源文件（视频库）":"Source file (video library)","已保存到视频库：":"Saved to video library: ","或把视频拖到这里":"or drag a video here","不支持的显存上限":"Unsupported VRAM limit","上传图片/视频":"Upload image/video","已粘贴为目标帧":"Pasted as target frame","已刷新当前数据":"Current data refreshed","拆分长文到片段":"Split script into clips","已完成的长视频":"Completed long videos","⚠ 这块显卡（":"⚠ This GPU (","先做第 ① 步":"Complete Step ① first"," 页 · 共 ":" page · total ","（引擎未启动）":" (engine not started)","引擎没有在运行":"The engine is not running","收到 0 字节":"Received 0 bytes","正在验证版本":"Verifying version","选择文件夹…":"Choose folder…","，点右边按钮":", click the button on the right","名称（可选）":"Name (optional)","跟随引导视频":"Match guide video","先选引导视频":"Select a guide video first","没有种子记录":"No seed recorded","不保存，关闭":"Close without saving","太大（上限 ":" too large (limit ","路径不存在：":"Path does not exist: "," 版本 v":" version v","草稿里有 ":"The draft has ","时长（秒）":"Duration (s)","停止长视频":"Stop long video"," 帧 · ":" frames · ","可以提交了":"Ready to submit","打开文件夹":"Open folder","下一页 ›":"Next page ›","文本编码器":"Text encoder","合并失败：":"Merge failed: ","文件不存在":"File not found","上传超时":"Upload timed out","放大查看":"View larger","启动中…":"Starting…","环境就绪":"Environment ready","取消安装":"Cancel installation","扫描中…":"Scanning…","未知类型":"unknown type","，但缺 ":", but missing ","已完成 ":"Completed ","参考图-":"Reference image-","引擎日志":"Engine logs","已加入 ":"Added "," 帧）：":"):","参考帧 ":"Reference frame ","已生成：":"Generated: ","场景替换-":"scene-replacement-","取消选中":"Deselect","保存时间":"Saved at","长视频-":"Long video-","  片段":"  片段","未检测":"Not detected","显存 ":"VRAM ","缺少：":"Missing: ","渲染中":"Rendering","失败：":"Failed: ","文件夹":"Folder","已选 ":"Selected ","预计 ":"Est. ","（第 ":" (frame "," 帧）":")","清除":"Clear","移除":"Remove","下移":"Move down","停止":"Stop","失败":"Failed","播放":"Play","图片":"Image","准备":"Preparing","人物替换":"Person replacement","钉帧":"Pin frame","帧数":"Frames","像素":"px","可选":"Optional","温度":"Temp","强度":"Strength","从":"From","Return ONLY the segmented text, no preamble and no markdown fences. Start each clip with a line exactly like \"片段1：\" (Chinese label + full-width colon).":"Return ONLY the segmented text, no preamble and no markdown fences. Start each clip with a line exactly like \"片段1：\" (Chinese label + full-width colon).","把 VAE（relayvsr_flash_vae_x2_fp32.safetensors）放到 tela 安装文件夹下的 model\\vae 里（直接放进去，不要子文件夹），然后重新扫描。":"Put the VAE (relayvsr_flash_vae_x2_fp32.safetensors) into model\\vae under the tela installation folder (place it directly there, not in a subfolder), then rescan.","[reference generation] 把 <Video 1> 的背景和场景替换成 <Picture 1> 里的样子，人物、动作、镜头和原声保持不变。":"[reference generation] Replace the background and setting of <Video 1> with those in <Picture 1>, keeping the people, motion, camera, and original audio unchanged."," 播放、在文件夹中打开、删除；勾选多条后可以「合并所选」并调整拼接顺序；每行的「续首尾帧」「续参考图」会把这条视频的最后一帧放进新镜头。":" Play, open in folder, delete; select multiple to \"Merge selected\" and adjust the order; each row's \"Continue from first/last frame\" and \"Continue with reference image\" puts this video's last frame into a new shot.","[reference generation] 把 <Video 1> 里的人换成 <Subject 1>，动作、镜头和节奏原样保留。":"[reference generation] Replace the person in <Video 1> with <Subject 1>, keeping the motion, camera, and timing unchanged.","· INT4 主模型：qwen3vl_32b_minimax_h3_int4.safetensors（约 14.7 GB）":"· INT4 main model: qwen3vl_32b_minimax_h3_int4.safetensors (approx. 14.7 GB)","在下面「ComfyUI 模型目录」填 ComfyUI 的 models 文件夹，其他都不用填，点保存；模型不用复制。":"Under \"ComfyUI model directory\" below, enter ComfyUI's models folder; nothing else needs to be filled in. Click Save; you don't need to copy the models."," 秒；每段 0.2–60 秒（建议 5–15 秒）；AI 会按这里的段数和时长写，整体想法里不用再写段数或总时长":" s; each clip 0.2–60 s (5–15 s recommended); the AI writes according to the number of clips and durations set here, so don't repeat the clip count or total duration in the overall idea","做法：从视频里抽一帧 → 把背景 PS 成目标场景（人保持原样）→ 上传；钉帧填这张图取自第几帧，留空也行。":"How to: extract a frame from the video → Photoshop the background into the target setting (keep the people as they are) → upload; for the pinned frame, enter which frame this image was taken from, or leave it blank.","可选：不传图就是纯文字生成。拖入、点击上传、Ctrl+V 粘贴都可以；后面的片段自动接上一段最后一帧。":"Optional: no image means text-only generation. Drag and drop, click to upload, or paste with Ctrl+V; later clips automatically continue from the previous clip's last frame.","<Video 1> (throughout [Shot 1]): 表演、运镜、剪辑与音轨逐帧保留。":"<Video 1> (throughout [Shot 1]): preserve the performance, camera movement, editing, and audio track frame by frame.","模型 (*.safetensors)|*.safetensors|所有文件 (*.*)|*.*":"Models (*.safetensors)|*.safetensors|All Files (*.*)|*.*","· 右侧边栏的引导页里也有「Tela 工作台」卡片；已经打开的页签可以关掉再重新打开。":"· The guide page in the right sidebar also has a \"Tela Workbench\" card; close and reopen the tab if it's already open.","· 提示词辅助：转 H3 格式、AI 扩写（能否读参考图取决于当前 DSH 模型）。":"· Prompt helpers: convert to H3 format and AI expand (whether reference images can be read depends on the current DSH model).","新用户：不用填。ComfyUI 用户：填 ComfyUI 的 models 文件夹。":"New users: leave blank. ComfyUI users: enter ComfyUI's models folder.","留空 = 自动在模型目录和 ComfyUI 的 text_encoders 里查找":"Leave blank = search the model directory and ComfyUI's text_encoders automatically","第 1 段可以只用文字，也可以用一张图当开头；后面的片段自动接上一段的最后一帧":"Clip 1 can be text only or start from an image; later clips automatically continue from the previous clip's last frame","标准 H3 三段式提示词；可用上面的 AI 写成长文再拆分，也可以直接粘贴":"Standard H3 three-part prompt; use the AI above to write a long version and split it, or paste it directly","· 自动管理：tela、ffmpeg、工作目录和缓存都放在你选的安装盘。":"· Managed automatically: tela, ffmpeg, the working directory, and cache are all stored on the drive you choose for installation.","tela 读取视频、抽帧、转码需要 ffmpeg 和 ffprobe。":"tela needs ffmpeg and ffprobe to read videos, extract frames, and transcode.","GPU 上限：降低占用可以边跑边用电脑，代价是变慢（重启引擎生效）":"GPU limit: lowering usage lets you use the computer while jobs run, at the cost of speed (takes effect after restarting the engine)","下载包里没有找到 ffmpeg.exe / ffprobe.exe":"ffmpeg.exe / ffprobe.exe not found in the download package","比如：一个女生在雨夜街头等人，看到男生走来，两人一起转身离开。":"For example: a girl waits on a rainy street at night, sees a boy walk toward her, and the two turn and walk away together.","没找到人物替换的模型配置，去启动引擎下方选择功能和模型，并启动引擎":"No face-swap model configuration found. Choose a feature and model under Start Engine, then start the engine","种子（留空或 -1 = 每次随机；填数字 = 固定可复现）":"Seed (blank or -1 = random each time; enter a number = fixed and reproducible)","六段式，用 <Picture 1> / <Video 1>":"Six-part format, using <Picture 1> / <Video 1>","新用户留空；ComfyUI 用户填 models 文件夹":"New users leave blank; ComfyUI users enter the models folder","重新读取引擎状态、视频库和超分列表（不会离开当前页签）":"Reload engine status, video library, and upscaling list (without leaving the current tab)","开启后，任务完成会自动下载到视频库，不用手动点保存":"When on, finished jobs are automatically downloaded to the video library; no need to click Save manually","超分需要先关闭生成模型（引擎正在运行，占着显存）":"Upscaling requires stopping the generation model first (the engine is running and using VRAM)"," 个文件已不在（目录变了或被删了），已自动去掉":" files are no longer there (the folder changed or they were deleted) and have been removed automatically","没有找到 tela.exe，请先安装 tela":"tela.exe not found. Please install tela first.","请选择安装目录（必须选；建议放在空间大的盘）":"Choose an install directory (required; a drive with plenty of free space is recommended)","重新编码成更小的文件；高度留空则保持原分辨率":"Re-encode to a smaller file; leave height blank to keep the original resolution","knots 格式不对：必须递减并以 0 结尾":"Invalid knots format: must be decreasing and end with 0","· 人物替换：引导视频、参考帧、底图、提示词\n":"· Face swap: guide video, reference frames, base image, prompt\n","。第一次用的话，先点上面的「配置模型」。":". First time? Click \"Configure Models\" above first.","硬性要求：24 fps、17n+5 帧":"Requirements: 24 fps, 17n+5 frames","至少需要 2 个片段，每段都要有提示词":"At least 2 clips are required, each with a prompt","目标帧（painted frame）":"Target frame (painted frame)","tela 本身不带模型。至少需要：":"tela doesn't include models. You need at least:","先在「整体想法」里写一句或一段故事":"Write a sentence or paragraph in \"Overall idea\" first","这个 DSH 里没有可用的对话模型":"No chat model is available in this DSH","$d.Title = '选择文件'":"$d.Title = 'Select File'","超分模型（RelayVSR）：":"Upscaling model (RelayVSR):","在右侧栏打开 Tela 工作台":"Open Tela Workbench in the right sidebar","MiniMax-H3 本地引擎":"MiniMax-H3 local engine","· 超分：勾选和拖入的源文件\n":"· Upscaling: checked and dragged-in source files\n","放完以后点下面「重新扫描」。":"After placing them, click \"Rescan\" below.","：把对应文件放到模型目录的 ":": put the corresponding file in the model directory's ","引擎已停止，现在可以开始超分":"Engine stopped. You can start upscaling now.","把 mp4 拖到这里加入列表":"Drag mp4 files here to add them to the list","请选择要启动的功能和模型：":"Choose the feature and model to start:","· 视频 / 音频 VAE":"· Video / Audio VAE","要人物替换的那段，3–12 秒":"The segment to face-swap, 3–12 s","至少 1 张，最多 4 张":"At least 1, up to 4 images","这个功能还没有配置过模型":"No models have been configured for this feature yet","正在解压（可能要几十秒）":"Extracting (this may take several dozen seconds)","已转成 H3 格式 · ":"Converted to H3 format · ","：要用场景替换，点右边按钮":": to use scene replacement, click the button on the right","下载并安装 ffmpeg":"Download and install ffmpeg"," 要填文件夹，不是文件：":" must be a folder, not a file: ","已粘贴为第 1 段首帧":"Pasted as the first frame of clip 1","没有可以放置图片的位置":"No place to put the image","提示词（H3 三段式）":"Prompt (H3 three-part)","超分（把已有片子放大）":"Upscale (enlarge an existing video)","已保存，重启引擎后生效":"Saved. Takes effect after restarting the engine.","首帧图片没能发给模型：":"Could not send the first-frame image to the model: ","INT8 模型下载页":"INT8 model download page","VAE（视频/音频）":"VAE (video/audio)"," · 未读取任何图片":" · No images read","至少需要 2 个片段":"At least 2 clips are required","开始超分（先停引擎）":"Start upscaling (stop engine first)","已转成 24fps：":"Converted to 24 fps: ","启动或重启引擎后生效":"Takes effect after starting or restarting the engine","只有模型放在别处才填":"Only fill in if the models are kept elsewhere"," 指向的路径不存在：":" path does not exist: ","上传失败：网络错误":"Upload failed: network error","没有需要保存的改动":"No changes to save","只支持图片或视频：":"Only images or videos are supported: ","超分模型和 VAE":"Upscaling model and VAE","引擎正在用别的模型":"Engine is using a different model"," 段缺少尺寸或帧数":" clip is missing size or frame count","这个预设文件不存在":"This preset file does not exist"," 段还没有提示词":" clip has no prompt yet","找到 tela ":"Found tela ","至少放一张参考帧":"Add at least one reference frame","转成 24fps":"Convert to 24 fps","找不到模型文件：":"Model file not found: ","第 1 段首帧：":"Clip 1 first frame: ","模型配置文件：":"Model config file: "," · 主模型 ":" · Main model ","发现新版本 v":"New version v","AI 正在写…":"AI is writing…","转 H3 格式":"Convert to H3 format","打开输出文件夹":"Open output folder","已保存到视频库":"Saved to video library","目标帧（必填）":"Target frame (required)","找不到视频文件":"Video file not found","等待前面的任务":"Waiting for previous jobs","不认识的操作：":"Unknown action: ","一些下载地址":"Download links","（无损拼接）":" (lossless join)"," · 读取 ":" · Read ","尾帧（可选）":"Last frame (optional)"," · 约需 ":" · needs about ","抽一帧当底图":"Extract a frame as base image","保存到视频库":"Save to video library","任务已被移除":"The job was removed","下载大小不对":"Download size mismatch","路径读不到":"Cannot read path","版本发布：":"Releases: ","安装失败：":"Installation failed: ","检查失败：":"Check failed: ","先启动引擎":"Start the engine first","点击或拖入":"Click or drop files","分辨率未知":"Resolution unknown","正在上传 ":"Uploading ","先上传视频":"Upload a video first","」的模型。":"\" model.","\n…还有 ":"\n…and ","请选择模型":"Please select a model","抽帧失败：":"Frame extraction failed: ","更换素材":"Change media","长视频：":"Long video: ","检查更新":"Check for updates","模型目录":"Model directory","超分模型":"Upscaling model","已合并：":"Merged: ","切换中…":"Switching…","添加片段":"Add clip","参考图 ":"Reference image ","手动指定":"Specify manually","读取中…":"Loading…","已截取：":"Trimmed: ","截取片段":"Trim clip","渲染中…":"Rendering…","跟随视频":"Follow video","视频库（":"Video library (","采样方式":"Sampling method","生成第 ":"Generating ","> 第 ":"> #","感谢 ":"Thanks to ","未设置":"Not set","安装到":"Install to","种子 ":"Seed ","片段 ":"Clip ","实际：":"Actual: ","已选择":"Selected ","超分中":"Upscaling","裁到 ":"Trim to ","秒 到":"s to ","尾帧-":"last-frame-","关闭":"Close","缺 ":"Missing ","环境":"Environment","保存":"Save"," 秒":" s","音频":"Audio"," 张":" images","倍率":"Scale","帧率":"Frame rate","底图":"Base image","保持":"Keep","刷新":"Refresh","种子":"Seed","尾帧":"Last frame","把 RelayVSR 2x 模型放到 tela 安装文件夹下的 model\\upscale_models 里（或 ComfyUI 的 upscale_models 里，如果你填了 ComfyUI 目录）；也可以点「选择模型文件」指定。":"Put the RelayVSR 2x model in model\\upscale_models under the tela install folder (or ComfyUI's upscale_models if you set a ComfyUI folder); you can also click “Select model file” to choose it.","· 视频 VAE：如 minimax_h3_video_vae_int8_convrot.safetensors（或 minimax_h3_video_vae_fp16.safetensors）":"· Video VAE: e.g. minimax_h3_video_vae_int8_convrot.safetensors (or minimax_h3_video_vae_fp16.safetensors)","把 seedvr2 / relayvsr 权重放进 tela 模型根的 upscale_models\\ 目录，或 ComfyUI 的 models\\upscale_models\\ 下":"Put seedvr2 / relayvsr weights in the upscale_models\\ folder under tela's model root, or under ComfyUI's models\\upscale_models\\","只有模型放在别的位置时才需要填（既不在 tela 安装文件夹下的 model 里，也不在 ComfyUI 目录里）。新用户和 ComfyUI 用户都不用填。":"Only needed when models are somewhere else (neither in the model folder under the tela install folder nor in the ComfyUI folder). New users and ComfyUI users don't need to fill this in.","自己下载模型，放到 tela 安装文件夹下的 model 文件夹（例如 D:\\Tela\\model），然后下面的输入框都不用填，点保存。":"Download the models yourself and put them in the model folder under the tela install folder (e.g. D:\\Tela\\model), then leave the fields below blank and click Save.","自动安装会把 ffmpeg.exe 和 ffprobe.exe 放到 tela 安装文件夹下的 bin 里；手动下载的话也放这里。":"Auto-install puts ffmpeg.exe and ffprobe.exe in the bin folder under the tela install folder; put them there too if you download them manually.","实测 · RTX 5060 Ti 16G + DDR5 32G · 15 秒 736×1312 · 耗时约 10 分钟":"Measured · RTX 5060 Ti 16G + DDR5 32G · 15 s at 736×1312 · about 10 minutes","2. 按页面提示下载模型，放到「安装目录\\model」对应的子文件夹（也提供 HuggingFace 下载链接）。":"2. Download the models as prompted on the page and put them in the matching subfolders under “Install folder\\model” (HuggingFace download links are also provided).","3. VAE 需要复制到「安装目录\\model\\vae」里，并且平铺不要放子文件夹；超分 VAE 也一样。":"3. VAE files must be copied into “Install folder\\model\\vae” flat, with no subfolders; same for the upscale VAE."," 源文件来自视频库；在列表里选视频、选超分模型和倍率，开始超分。超分 VAE 要放在「模型目录\\vae」。":" Source files come from the video library; select a video in the list, choose the upscale model and scale, then start upscaling. Put the upscale VAE in “Model folder\\vae”.","<Subject 1>: 你在 <Picture 1> 里画的人物（保持长相、发型、服装不变）。":"<Subject 1>: The person you drew in <Picture 1> (keep their face, hairstyle, and clothing unchanged).","模型来自 tela 的模型目录和（设置了的话）ComfyUI 的模型目录；找不到就手动填路径。":"Models come from tela's model folder and, if set, ComfyUI's model folder; if not found, enter the path manually.","放到 tela 安装文件夹下的 model\\vae 里（直接放进去，不要放子文件夹）。":"Put it in model\\vae under the tela install folder (directly inside, no subfolders).","人物替换 / 场景替换只需要选模型，其他参数（采样、步数、音频等）都是官方固定值，不需要改。":"For person replacement / scene swap you only choose a model; the other settings (sampler, steps, audio, etc.) are the official fixed values and don't need changing.","），用于指定说话人的音色。请在有对白的段落里用 <Audio N> 标注是谁在说话；":"), used to specify the speaker's voice. In dialogue segments, use <Audio N> to mark who is speaking;","上次会话的超分进程仍在运行，等它结束再开始（或到任务管理器结束 tela.exe）":"An upscale process from the last session is still running; wait for it to finish before starting (or end tela.exe in Task Manager)","它会自动生成每一段，把上一段最后一帧当作下一段首帧，最后自动合成一条长视频。":"It generates each clip automatically, uses the last frame of the previous clip as the first frame of the next, and finally combines them into one long video.","如果你也喜欢 tela，欢迎去项目主页点个 Star、反馈问题或参与贡献。":"If you like tela, feel free to Star the project page, report issues, or contribute.","如果已经有 ComfyUI，在「路径设置」填 ComfyUI 模型目录。":"If you already have ComfyUI, enter the ComfyUI model folder in “Path settings”.","引擎首次启动要读约 19 GB 权重，通常 20–30 秒，请勿重复点击":"The engine loads about 19 GB of weights on its first start; it usually takes 20–30 s, so don't click repeatedly","底图只是拿去画：画好后上传到第 ③ 步，并在那张图的「钉帧」里填 ":"The base image is only for painting: once painted, upload it to step ③ and fill in that image's “pin frame” with ","安装引擎、配置模型、生成视频、超分、保存和管理成片，不用敲命令。":"Install the engine, configure models, generate videos, upscale, and save and manage finished clips without using the command line.","· 左侧边栏点「Tela 工作台」图标：在主区域打开完整面板。":"· Click the “Tela Workbench” icon in the left sidebar to open the full panel in the main area.","放人物 / 场景 / 道具图或参考视频，走 Ref2VA 管线":"Add character / scene / prop images or reference videos to use the Ref2VA pipeline","把第 1 段首帧发给 AI，让第 1 段提示词与这张图一致":"Send the first frame of clip 1 to the AI so clip 1's prompt matches this image","没有找到放大模型（upscale_models 目录为空）":"No upscale models found (the upscale_models folder is empty)","提取这条视频的最后一帧，在首尾帧页新建一个镜头并填成首帧":"Extract the last frame of this video, then create a new shot on the First/Last frame page and set it as the first frame","ComfyUI 用户（模型已经在 ComfyUI 里）":"ComfyUI users (models already in ComfyUI)","先在提示词框里写一句话，比如「两个人在夕阳下接吻」":"First write a sentence in the prompt box, e.g. “two people kissing at sunset”","建议 3–12 秒，当前偏短或偏长（不影响提交）":"Recommended 3–12 s; current length is too short or too long (won't block submission)","一键下载并安装 ffmpeg（约 35 MB）":"Download and install ffmpeg in one click (about 35 MB)","先检查或手动修改长文，再设置全片共用的画面参数":"Review or edit the long text first, then set the visual settings shared by the whole film","4. 「配置模型」里选好模型后启动引擎即可。":"4. Pick the models in “Configure models”, then start the engine.","1–2 张：源视频某帧，背景已换成你要的样子":"1–2 images: a frame from the source video with the background changed to the look you want","引擎正在运行，超分需要独占显存：请先停止引擎":"The engine is running; upscaling needs exclusive GPU memory, so stop the engine first","发布页里没有找到 Windows 的压缩包":"No Windows archive found on the release page","模型（sfumato-ai INT4）：":"Model (sfumato-ai INT4):","放好以后关闭这个窗口，点「重新扫描」。":"Once it's in place, close this window and click “Rescan”.","不会动：\n· 模型配置 / 路径设置\n":"Unaffected:\n· Model configuration / path settings\n","留空 = 自动查找 tela.exe":"Leave blank = find tela.exe automatically","已经装好了？选 tela.exe…":"Already installed? Select tela.exe…","换过去，引擎会重启（约 30 秒）":" to switch; the engine will restart (about 30 s)","压缩包里没有找到 tela.exe":"tela.exe not found in the archive","tela 与模型目录（本机路径）":"tela and model folders (local paths)","引擎没有在运行，先点「启动引擎」":"The engine isn't running; click “Start engine” first","已请求停止：当前这段跑完后会停":"Stop requested: it will stop after the current clip finishes","先做第 ③ 步（放一张目标帧）":"Do step ③ first (add a target frame)","· 已安装的 tela 和模型":"· Installed tela and models","· 主模型（首尾帧或参考图）":"· Main model (First/Last frame or Reference)","tela 面板渲染失败：\n\n":"Failed to render the tela panel:\n\n","只提交本片段任务，可重复提交":"Submits only this clip's job; you can submit again","必须是 17n+5（最接近 ":"Must be 17n+5 (closest ","tela 安装文件夹下的 ":"in the tela install folder: ","草稿已清空，配置和文件没动":"Draft cleared; configuration and files are untouched","（未选视频，按 9:16）":"(No video selected, using 9:16)","（可能不是这个功能的模型）":"(may not be a model for this feature)","没找到 tela.exe":"tela.exe not found","放好以后点「重新扫描」。":"Once it's in place, click “Rescan”.","先上传「第 1 段首帧」":"Upload the “first frame of clip 1” first","换好人的成片，或原始视频":"A finished video with the person replacementped, or the original video","找不到 LoRA 文件：":"LoRA file not found: "," 要填文件，不是文件夹：":" must be a file, not a folder: ","）。下一步：配置模型。":"). Next: configure models.","没有可以放置音频的位置":"No place to put the audio","完成后自动保存到视频库":"Save to the video library automatically when done","先在下面选择或拖入视频":"Select or drag in a video below first","先写第 ④ 步的提示词":"Write the prompt for step ④ first","不支持的 GPU 上限":"Unsupported GPU limit","（改完重启引擎生效）":"(restart the engine to apply changes)","tela 已装好（v":"tela installed (v","音频已存入输入文件夹":"Audio saved to the input folder","启动（约 30 秒）":" to start (about 30 s)","首尾帧（FL2VA）":"First/Last frame (FL2VA)","读不到引导视频的帧数":"Couldn't read the guide video's frame count","感谢 tela 团队":"Thanks to the tela team","还有没保存的模型配置":"Unsaved model configuration","已经有一条长视频在跑":"A long video is already running","临时预览（未保存）":"Temporary preview (not saved)","下载 ffmpeg":"Downloading ffmpeg","分段长文与画面设置":"Segmented long text and visual settings","先选择要超分的视频":"Select a video to upscale first","已提交场景替换任务：":"Scene replacement job submitted: ","安装 ffmpeg":"Installing ffmpeg","图片没能发给模型：":"Couldn't send the image to the model: ","文本编码器已更新":"Text encoder updated","首帧图与整体想法":"First frame and overall idea","底图已生成（第 ":"Base image generated (#","太大可以重新压缩":"Too large? You can recompress","手动选择模型文件":"Select model file manually","模型没有返回内容":"The model returned no content","各个功能怎么用":"How each feature works","· 文本编码器":"· Text encoder","已写好分段长文":"Segmented long text written","清晰度（MP）":"Resolution (MP)","已关闭自动保存":"Auto-save disabled","选择模型文件…":"Select model file…","压缩 / 转码":"Compress / transcode","上传要改的视频":"Upload the video to modify","文本编码器文件":"Text encoder file","引擎连接中断：":"Engine connection lost: ","读不到这个文件":"Couldn't read this file","文本编码器：":"Text encoder:","引擎启动成功":"Engine started","已是最新 v":"Up to date, v","首帧（可选）":"First frame (optional)","×2（固定）":"×2 (fixed)","上传引导视频":"Upload guide video","已选好模型。":"Model selected. ","没有生成文件":"No output file was generated","模型调用失败":"Model call failed","图片到这里":"Drop image here","还没有模型":"No models yet","打开发布页":"Open release page","（当前 v":"(current v","引擎加载中":"Engine loading","AI 扩写":"Expand with AI","输出文件夹":"Output folder","未选择视频":"No video selected","，最接近 ":", closest ","本页选中 ":"Selected on this page: "," 条成片？":" clips?","释放失败：":"Release failed: ","处理失败：":"Processing failed: ","上传图片":"Upload image","参考图：":"Reference:","路径设置":"Path settings","自定义：":"Custom: ","配置模型":"Configure models","已保存：":"Saved: ","各段不同":"Varies per clip","片段列表":"Clip list","（可选）":"(optional)","未知模型":"Unknown model","停止引擎":"Stop engine","遗留进程":"Orphaned process","生成模板":"Generate template","渲染失败":"Render failed","已删除 ":"Deleted ","已选好「":"Selected “","清空草稿":"Clear draft"," 段尾帧":" end frame","删不掉：":"Couldn't delete: ","顶栏：":"Top bar:","安装中":"Installing","验证中":"Verifying"," 分钟":" min","无音频":"No audio","首尾帧":"First/Last frame","视频库":"Video library","已取消":"Canceled"," 帧」":" frames”","：要用":": to use ","删除 ":"Delete ","取消":"Cancel","出错":"Error","完成":"Done","预览":"Preview","第 ":"#","共 ":"Total "," 个":" items","约 ":"about ","时长":"Duration","抽帧":"Extract frame","开始":"Start","致谢":"Credits","大小":"Size","首帧":"First frame","一键安装会下载约 500 MB 的压缩包，存到安装目录旁边的 tela-install 文件夹里，再解压到你选的目录（约 1.5 GB），还会自动下载安装 ffmpeg/ffprobe（下载约 35 MB，解压后约 210 MB）。压缩包不会自动删除，不需要的话可以自己删。安装位置必须自己选，建议选空间大的盘。可能遇到的问题：需要能访问 GitHub，网络慢或不通时安装会失败，可以改用「打开发布页」手动下载；版本按显卡驱动自动选（CUDA 13.4 或 12.8），驱动太旧会装不上；安装完成后还需要下载模型（新用户）或配置模型（comfyui用户）。":"One-click install downloads a ~500 MB archive into the tela-install folder next to the install directory, then extracts it to the folder you choose (~1.5 GB). It also downloads and installs ffmpeg/ffprobe automatically (~35 MB download, ~210 MB extracted). The archive is not deleted automatically; delete it yourself if you don't need it. You must choose the install location — pick a drive with plenty of free space. Possible issues: GitHub access is required, and a slow or blocked connection will make the install fail; you can use \"Open release page\" to download manually instead. The version is chosen automatically based on your GPU driver (CUDA 13.4 or 12.8), and drivers that are too old won't install. After installation, you still need to download models (new users) or configure models (ComfyUI users).","AI 写完后会出现在这里，也可以自己写 / 修改：\n片段1：\nintegrated_multimodal_description: ...\n\n片段2：\n...":"AI output will appear here when it's done; you can also write or edit it yourself:\nClip 1:\nintegrated_multimodal_description: ...\n\nClip 2:\n...","具体文件名、放哪个文件夹，见 docs/INSTALL.md；国内下载慢可以设置 HF_ENDPOINT=https://hf-mirror.com。":"For exact filenames and where to put them, see docs/INSTALL.md; if downloads are slow in China, set HF_ENDPOINT=https://hf-mirror.com.","缺少 SeedVR2 的 VAE（seedvr2_ema_vae_fp16.safetensors）：请放到模型根的 vae\\ 目录":"Missing SeedVR2 VAE (seedvr2_ema_vae_fp16.safetensors): put it in the vae\\ folder at the model root"," 填提示词，可以只给首帧、只给尾帧、首尾都给或纯文字；点「转 H3 格式」可整理提示词；提交后自动保存，可在视频库播放。":" Enter a prompt: you can give only a start frame, only an end frame, both, or text only; click \"Convert to H3 format\" to organize the prompt; submissions are saved automatically and can be played from the video library.","<Picture 1> (throughout [Shot 1]): 背景结构、家具、光线方向和色调来自这张目标帧。":"<Picture 1> (throughout [Shot 1]): The background structure, furniture, lighting direction, and color tone come from this target frame.","只支持 图片 / mp4 / mov / webm / wav / mp3 / flac / ogg / m4a":"Only supports images / mp4 / mov / webm / wav / mp3 / flac / ogg / m4a","<Subject 1> (throughout [Shot 1]): 外观完全来自 <Picture 1>。":"<Subject 1> (throughout [Shot 1]): The appearance comes entirely from <Picture 1>.","顺序就是拼接顺序；每段时长可单独改。尺寸、比例、音频全体共用，尺寸或编码不一致时会自动重新编码合并。":"The order is the merge order; each clip's duration can be changed individually. Resolution, aspect ratio, and audio are shared by all clips; clips are automatically re-encoded when resolution or codec settings differ.","<Subject 1>: 你在 <Picture 1> 里画的角色 —— 描述发型、脸、服装、体型。":"<Subject 1>: The character you drew in <Picture 1> — describe the hairstyle, face, clothing, and body type.","RelayVSR 2x：一步式关键帧 + Flash 解码器，速度比 SeedVR2 快很多":"RelayVSR 2x: one-step keyframe + Flash decoder, much faster than SeedVR2","<Video 1> (throughout [Shot 1]): 动作、构图与运镜逐帧保留。":"<Video 1> (throughout [Shot 1]): Motion, composition, and camera movement are preserved frame by frame."," s: 逐帧跟随 <Video 1> 的动作，把人物替换为 <Subject 1>。":" s: Follow the motion in <Video 1> frame by frame and replace the person with <Subject 1>.","4. 你的 tela 缓存、成片、输入、日志都在安装目录下，不占 C 盘用户目录。":"4. Your tela cache, finished videos, inputs, and logs all stay in the install directory, so nothing goes in the C: drive user folder.","当前使用的 tela.exe。换了安装位置后可以直接选新的，保存后会自动重新扫描。":"The tela.exe currently in use. If you change the install location, you can pick the new one directly; it rescans automatically after saving.","放到 tela 安装文件夹下的 model\\text_encoders 里。":"Place it in model\\text_encoders under the tela install folder.","缺少 RelayVSR 的 VAE（relayvsr_flash_vae_x":"Missing RelayVSR VAE (relayvsr_flash_vae_x","多段自动串行生成，最后拼成一条；需要引擎使用首尾帧 / FL2VA 预设":"Clips are generated automatically one after another and merged into one video at the end; the engine must use the First/Last frame / FL2VA preset","视频库是空的。任务跑完后在「素材队列」里点「保存」，文件会出现在这里。":"The video library is empty. After a job finishes, click \"Save\" in the \"Asset queue\" and the file will appear here.","已新建首尾帧镜头（在最上面）：首帧 = 上段尾帧，填好提示词再生成":"New First/Last frame shot created (at the top): start frame = previous clip's end frame. Enter a prompt, then generate.","只支持 wav / mp3 / flac / ogg / m4a":"Only supports wav / mp3 / flac / ogg / m4a","没找到场景替换的模型配置，去启动引擎下方选择功能和模型，并启动引擎":"No model configuration found for scene replacement. Go to the Start engine section below, select the feature and model, and start the engine.","硬性要求：24 fps、17n+5 帧；3–12 秒只是建议":"Hard requirements: 24 fps, 17n+5 frames; 3–12 s is only a suggestion","整个工作台共用。保存后会自动重新扫描；启动或重启引擎后生效。":"Shared across the whole workbench. Saving triggers an automatic rescan; changes take effect after starting or restarting the engine.","释放权重占用的显存，进程保留；下次出片约 0.5 秒恢复":"Frees the VRAM used by model weights while keeping the process running; the next render resumes in about 0.5 s","（DSH 全局默认模型，更换需改 profile 配置）":"(DSH global default model; change it in the profile configuration)","只读检查：读取本地版本并比对 GitHub 最新发布":"Read-only check: reads the local version and compares it with the latest GitHub release","的模型配置，去启动引擎下方选择功能和模型，并启动引擎":" model configuration. Go to the Start engine section below, select the feature and model, and start the engine.","显存已释放，进程保留；下次出片约 0.5 秒恢复":"VRAM released; the process stays running, and the next render resumes in about 0.5 s","· 已经生成的视频和上传到 input 的素材\n":"· Videos already generated and assets uploaded to input\n","输出到 tela 安装文件夹下的 output":"Output goes to the output folder in the tela install folder","这个位置只收图片，参考视频请放到「参考图」槽":"This slot only accepts images; put reference videos in the \"Reference\" slot","· 长视频：整体想法、分段长文、片段提示词\n":"· Long video: overall idea, segmented long script, clip prompts\n","帧数必须是 17n+5，去第 ② 步裁一下":"Frame count must be 17n+5 — trim it in step ②","支持仅首帧、仅尾帧、首尾都给，或纯文本生成":"Supports start frame only, end frame only, both, or text-only generation","点「生成模板」，然后按你的角色改一下描述":"Click \"Generate template\", then adjust the description for your character","tela 团队（sfumato-ai）":"tela team (sfumato-ai)","已停止；已经完成的段落保留在视频库。":"Stopped; clips that already finished remain in the video library.","尺寸（写成 宽x高，只能是字母 x）":"Size (write as widthxheight, using the letter x only)","你听不到音频内容，不要描述声音本身。":"You can't hear the audio content; do not describe the sound itself.","比如：雨夜街头；留空自动用时间命名":"e.g. rainy night street; leave empty to use the time as the name","doctor 没有返回可解析的结果":"doctor returned no parseable result","G）可能装不下，建议换更小的模型":"G) may not fit; a smaller model is recommended","\n\n文件会从磁盘删除，不能撤销。":"\n\nFiles will be deleted from disk; this cannot be undone.","，检查后点下面的「拆分到片段」":", then review and click \"Split into clips\" below","帧数必须是 17n+5（当前 ":"Frame count must be 17n+5 (current ","正在安装 ffmpeg，请稍等":"Installing ffmpeg, please wait","现在跑的不是这四个功能的模型":"The engine is currently running a model that isn't for any of these four features","正在取消安装 ffmpeg…":"Cancelling ffmpeg installation…","参考音频（可选） · 已放 ":"Reference audio (optional) · added ","引擎还在加载权重，稍等它就绪":"The engine is still loading weights; wait for it to be ready","ffmpeg（手动下载）：":"ffmpeg (manual download):","（参数不一致，已重新编码）":"(parameters differed, re-encoded)","已放弃这条，临时文件已删除":"Discarded this entry; temporary files deleted","没有找到 tela.exe":"tela.exe not found","tela 安装包/更新：":"tela installer/update:","INT8 VAE 下载页":"INT8 VAE download page","已选择 tela.exe":"tela.exe selected","ComfyUI 模型目录":"ComfyUI models directory","没有找到 ffmpeg：":"ffmpeg not found: ","只能删除输出目录里的文件":"Only files in the output directory can be deleted","路径设置（可指定文件）":"Path settings (files can be specified)","引擎现在跑的是别的功能":"The engine is currently running another feature","已开启：完成后自动保存":"Enabled: auto-save when done","第 0 步：先启动引擎":"Step 0: Start the engine first","放参考帧（你画的角色）":"Add reference frames (your drawn character)","先在提示词框里写一句话":"Write a sentence in the prompt box first","就绪 · 显存已释放":"Ready · VRAM released","tela 已安装：v":"tela installed: v","至少要有 2 个片段":"At least 2 clips are required","片段数量（2–12）":"Number of clips (2–12)","AI 根据首帧写长文":"AI long script from first frame","钉帧必须是整数帧号：":"Pin frame must be an integer frame number: ","提交后这里会显示结果":"Results will appear here after submitting","至少需要 2 个视频":"At least 2 videos are required","下载失败：HTTP ":"Download failed: HTTP ","合并视频（按顺序）":"Merge videos (in order)","缺少 ffmpeg":"ffmpeg missing","还没有完成的长视频":"No finished long videos yet","+ 添加下一个片段":"+ Add next clip","清空页面里的草稿？":"Clear the drafts on this page?","解压 ffmpeg":"Extracting ffmpeg","不是支持的图片格式":"Unsupported image format","正在处理，请稍等":"Processing, please wait","已加入超分队列：":"Added to upscale queue: ","已转成 mp4：":"Converted to mp4: ","帧数跟随引导视频":"Frame count follows the guide video","还缺少文本编码器":"Text encoder is still missing","没有这条超分任务":"No such upscale job","新用户怎么开始":"Getting started for new users","已粘贴为参考帧":"Pasted as reference frame","长视频开始生成":"Long video generation started","拆分并编辑片段":"Split and edit clips"," · 已提交「":" · Submitted \"","正在重新扫描…":"Rescanning…","先做第 ③ 步":"Do step ③ first","提交场景替换任务":"Submit scene replacement job","（当前正在用）":"(currently in use)"," 段没有提示词":" has no prompt","不在输出目录里":"Not in the output directory","（还没配置）":"(not configured yet)"," 文件夹里。":" folder.","引擎还没启动":"The engine hasn't started yet","首帧：已上传":"Start frame: uploaded"," · 合计 ":" · Total ","提示词是空的":"Prompt is empty","删除本页选中":"Delete selected on this page","没有生成图片":"No image was generated","没有要改的项":"No changes to apply","拖入或粘贴":"Drag in or paste","显存 自动":"VRAM Auto","显存已释放":"VRAM released","切换并重启":"Switch and restart"," 帧 / ":" frames / ","当前使用 ":"Currently using ","已保存到 ":"Saved to ","已截取片段":"Clip trimmed","引擎未启动":"Engine not started","选择文件…":"Choose file…","一般不用填":"Usually leave blank","未知页签：":"Unknown tab: ","读不到帧数":"Couldn't read frame count","开始合并":"Start merge","首尾帧：":"First/Last frame:","释放显存":"Release VRAM","启动引擎":"Start engine","续首尾帧":"Continue from last frame","续参考图":"Continue reference","画面比例":"Aspect ratio","生成音频":"Generate audio","转换中…":"Converting…","扩写中…":"Expanding…","开始超分":"Start upscale","超分任务":"Upscale jobs","生成结果":"Generated result","渲染中 ":"Rendering ","，失败 ":", failed ","说明文档":"Documentation","退出码 ":"Exit code ","提取第 ":"Extracting clip ","帧数无效":"Invalid frame count","超分：":"Upscale:","下载中":"Downloading","解压中":"Extracting","长视频":"Long video","没找到":"Missing ","参考图":"Reference","场景替换":"Scene replacement","钉帧 ":"Pin frame ","人物替换-":"person-replacement-","文件名":"Filename","分辨率":"Resolution","上移":"Move up","就绪":"Ready","配置":"Config","排队":"Queued","视频":"Video","模型":"Model","撤销":"Undo","超分":"Upscale","体积":"Size","帧号":"Frame","留空":"Leave empty"," 条":" items","操作":"Actions","默认":"Default","ComfyUI 用户：在「路径设置」填好 ComfyUI 模型目录后，插件会自动用那边的文本编码器，不用另外下载；找不到的话，也可以把文本编码器文件复制到 tela 安装文件夹下的 model\\text_encoders 里。":"ComfyUI users: after you set the ComfyUI models folder under “Path Settings,” the plugin will automatically use the text encoder from there, so no extra download is needed. If it cannot find it, you can also copy the text encoder file into model\\text_encoders under the tela install folder."," 自己管理片段。选第 1 段首帧（可不选）→ 写整体想法 → 设置片段数量和每段时长 → 点「纯文字 AI 写长文」或「AI 根据首帧写长文」→ 检查长文后点「拆分长文到片段」→ 逐段检查 → 点「开始生成长视频」。":" Manage the clips yourself. Pick the first frame for clip 1 (optional) → describe your overall idea → set the number of clips and duration per clip → click “Write long script with text-only AI” or “Write long script with AI from first frame” → review the script, then click “Split script into clips” → review each clip → click “Start long video generation”.","更换方法：编辑 DSH profile 的 cordis.patch.yml 里 agent-default-model 的 provider / model，然后重启 DSH。":"To change it: edit the provider / model of agent-default-model in cordis.patch.yml in the DSH profile, then restart DSH.","只有当 tela 找不到文本编码器时才填（默认它会自己找 tela 安装文件夹下的 model\\text_encoders 和 ComfyUI 目录）。":"Only fill this in if tela cannot find the text encoder (by default it looks in model\\text_encoders under the tela install folder and in the ComfyUI folder).","下载后放到 tela 安装文件夹下的 model 里的 diffusion_models、text_encoders、vae 文件夹。":"After downloading, put them in the diffusion_models, text_encoders, and vae folders under model in the tela install folder.","没有 tela 团队的工作，就没有这个插件。也感谢 MiniMax H3 以及 Comfy-Org 等社区提供的模型与工作流。":"This plugin would not exist without the work of the tela team. Thanks also to the MiniMax H3 and Comfy-Org communities for their models and workflows."," 上传引导视频，按页面步骤添加参考帧、底图、提示词，选好模型后提交。旁边的 ffmpeg 工具可以改帧率、裁剪、转码。":" Upload a guide video, add reference frames, a base image, and a prompt by following the steps on the page, then choose a model and submit. The ffmpeg tools alongside can change frame rate, trim, and transcode.","1. 在「路径设置」的 tela.exe 一格直接选你现有的 tela.exe；插件会自动找到它旁边的模型和预设。":"1. In the tela.exe field under “Path Settings,” select your existing tela.exe; the plugin will automatically find the models and presets next to it.","下载后放到 tela 安装文件夹下的 model 里；或填好 ComfyUI 模型目录后自动使用那边的模型。":"After downloading, put them in model under the tela install folder; or set the ComfyUI models folder and the models there will be used automatically."," 刷新只重新读取数据，不会离开当前页签；清空草稿只清掉页面里填的内容，不会动配置、模型和已生成的文件。":" Refresh only reloads the data and does not leave the current tab; Clear draft only clears what you entered on the page, without touching settings, models, or already generated files.","· 对话顶部点「Tela 工作台」按钮：在右侧边栏打开同一个工作台，可以一边看对话一边生成视频。":"· Click the “Tela Workbench” button at the top of the conversation: it opens the same workbench in the right sidebar, so you can chat and generate videos side by side."," s: 背景换成 <Picture 1> 的场景，人物与动作照 <Video 1> 保持不变。":" s: Replace the background with the scene in <Picture 1>, and keep the character and motion unchanged as in <Video 1>.","放到 tela 安装文件夹下的 model\\text_encoders 里（直接放进去）。":"Put it in model\\text_encoders under the tela install folder (place it directly inside).","3. 在「配置模型」里选择首尾帧/参考图/人物替换/场景替换的模型配置文件，然后启动引擎。":"3. Under “Configure Models,” select the model config file for first/last frame, reference image, face swap, or scene replacement, then start the engine.","参考素材只支持图片 / 视频 / 音频（wav、mp3、flac、ogg、m4a）：":"Reference assets only support images / videos / audio (wav, mp3, flac, ogg, m4a):","按下面的顺序拼接。分辨率/编码一致时无损拼接；不一致会自动重新编码，时间会更久。":"Merge in the order below. If resolution and codec match, the merge is lossless; otherwise it will re-encode automatically and take longer.","安装、配置引擎，生成长视频 / 首尾帧 / 参考图 / 人物替换 / 超分并管理成片":"Install and configure the engine, generate long videos / first/last frame / reference image / face swap / upscale, and manage finished videos","这是上次会话遗留的进程，面板无法取消：请在任务管理器结束 tela.exe":"This process is left over from a previous session, and the panel cannot cancel it: please end tela.exe in Task Manager.","已新建参考图镜头（在最上面）：参考图 1 = 上段尾帧，填好提示词再生成":"Created a new reference-image shot (at the top): reference image 1 = last frame of the previous clip. Fill in the prompt, then generate.","· 功能齐全：首尾帧、参考图、长视频、人物替换、场景替换、超分、视频库。":"· Full-featured: first/last frame, reference image, long video, face swap, scene replacement, upscale, and video library.","3. 点「配置模型」选主模型；文本编码器可以自动查找，也可以手填。":"3. Click “Configure Models” to choose the main model; the text encoder can be found automatically or entered manually.","会清掉：\n· 首尾帧 / 参考图：镜头、图片/视频、音频、提示词\n":"This will clear:\n· First/last frame / reference image: shots, images/videos, audio, prompts\n","六段式，必须出现 <Picture 1> / <Video 1>":"Six-part format; <Picture 1> / <Video 1> must appear","提取这条视频的最后一帧，在参考图页新建一个镜头并填成参考图 1":"Extract the last frame of this video, create a new shot on the Reference Image tab, and fill it in as reference image 1","首次使用请先配置你的本地模型参数；修改后重新启动引擎才生效":"On first use, configure your local model settings first; changes take effect only after you restart the engine.","· 引擎常驻：模型权重只加载一次，连续生成不用反复加载。":"· Persistent engine: model weights are loaded only once, so you can generate repeatedly without reloading them.","下载完成后会自动解压并放到 tela 的 bin 文件夹":"After downloading, it will be extracted automatically into tela's bin folder"," sections labelled 片段1 .. 片段":" sections labelled 片段1 .. 片段","请先选择安装目录（建议选空间大的盘，比如 D 盘）":"Please choose an install directory first (we recommend a drive with plenty of free space, such as D:).","显存已释放；下次出片会自动恢复（约 0.5 秒）":"VRAM released; it will be restored automatically on the next generation (about 0.5 s).","没有找到「片段1：」「片段2：」这样的分段标记":"No clip markers such as \"片段1：\" or \"片段2：\" were found","视频只能放在「参考图」槽，切到参考图页签再粘贴":"Videos can only go in the “Reference Image” slot; switch to the Reference Image tab before pasting.","缺少文本编码器（text_encoders）":"Text encoder (text_encoders) is missing"," 帧，Viggle 只接受 17n+5（如 ":" frames; Viggle only accepts 17n+5 (e.g. ","需要 MiniMax H3 的文本编码器：":"A MiniMax H3 text encoder is required:","查看 Tela 工作台的简单说明和下载地址":"View the quick guide and download links for Tela Workbench","模型（INT8/ComfyUI 格式）：":"Models (INT8/ComfyUI format):","· 本地运行：视频和提示词不离开本机。":"· Runs locally: videos and prompts never leave your machine.","放完以后关闭这个窗口，点「重新扫描」。":"When done, close this window and click “Rescan”.","帧数必须是 17n+5，先点「裁到 ":"Frame count must be 17n+5; click “Trim to ","· 场景替换：源视频、目标帧、提示词\n":"· Scene replacement: source video, target frame, prompt\n","参考图（Ref2VA） · 已放 ":"Reference image (Ref2VA) · added ","沿用 <Video 1> 的原声。":"Keep the original audio from <Video 1>.","点击上传，或把 mp4 拖到这里":"Click to upload, or drag an mp4 here","现在跑的不是场景替换，去引擎卡切换":"You are not running scene replacement right now; switch to it in the Engine card.","下面的列表会随生成进度自动更新":"The list below updates automatically as generation progresses","请输入名称（默认用提示词开头）":"Enter a name (defaults to the start of the prompt)","帧数必须是 17n+5，例如 ":"Frame count must be 17n+5, for example ","模型（Comfy-Org）：":"Models (Comfy-Org):"," 段，填进下面的片段提示词框":" clips, placed in the clip prompt boxes below","先把要转换的文字写进提示词框":"First enter the text you want to convert in the prompt box","至少选择 2 个视频才能合并":"Select at least 2 videos to merge","ComfyUI 用户怎么用":"How to use with ComfyUI","读不到本地 tela 版本":"Could not read the local tela version"," 段的 H3 三段式提示词":" clips' H3 three-part prompt","引擎还在加载权重，等它就绪":"The engine is still loading weights; wait until it is ready","附加信息：本次提交还带有 ":"Additional info: this submission also includes ","配置每个功能的模型和参数":"Configure the model and parameters for each feature","台词保留原文语言，不翻译":"Keep dialogue in its original language; do not translate","· 自动保存、显存设置\n":"· Auto-save, VRAM settings\n","片段太多，最多 12 段":"Too many clips; the maximum is 12","不是支持的视频或音频格式":"Unsupported video or audio format","路径已保存，已重新扫描":"Path saved and rescanned","首帧：自动接上一段尾帧":"First frame: automatically continues from the previous clip's last frame","（引擎不支持中断渲染）":"(The engine does not support interrupting rendering)","需要转成 24 fps":"Needs to be converted to 24 fps","暂不配置（速度会很慢）":"Skip for now (will be very slow)","上传失败 HTTP ":"Upload failed: HTTP ","tela 项目主页：":"tela project page:","ffmpeg 已安装":"ffmpeg installed"," 个连续片段的故事。":" connected clips telling one continuous story."," 段 · 总时长约 ":" clips · total duration about ","先上传第 1 段首帧":"Upload the first frame of clip 1 first"," 超出范围（总帧数 ":" is out of range (total frames ","要用人物替换，点右边按钮":"To use face swap, click the button on the right","没有选择要超分的文件":"No files selected for upscaling","已经在安装了，请稍等":"Installation is already in progress, please wait","人物替换 / 场景替换：":"Face swap / scene replacement:","还没安装 tela":"tela is not installed yet","这一段还没有提示词":"This clip has no prompt yet","帧数（17n+5）":"Frame count (17n+5)","[长视频] 完成 ":"[Long video] Completed ","请先安装 tela":"Please install tela first","Tela 工作台":"Tela Workbench","INT8 下载页":"INT8 download page","已存入输入文件夹":"Saved to the input folder"," 个，按顺序处理":" items, processed in order","已提交人物替换任务：":"Face swap task submitted:","至少放一张目标帧":"Add at least one target frame","没有可用的下载源":"No download source available","在文件夹中查看":"View in folder","一键下载并安装":"Download and install in one click","正在取消安装…":"Cancelling installation…","每段时长（秒）":"Duration per clip (s)","开始生成长视频":"Start generating long video","像素量（MP）":"Megapixels (MP)","在文件夹中显示":"Show in folder","已放弃这次结果":"This result was discarded","在文件夹中打开":"Open in folder","找不到源文件：":"Source file not found:"," 个参考音频（":" reference audio files (","提取尾帧失败：":"Failed to extract the last frame:","没有读到文件":"No file was read","已扩写 · ":"Expanded · ","本片段的任务":"Task for this clip","，已重新扫描":", rescanned","提示词与提交":"Prompt and submit","提交人物替换任务":"Submit face swap task"," 段生成失败":" generation failed","分块下载失败":"Chunked download failed","播放 · ":"Play · ","项目主页：":"Project page:","手动下载页":"Manual download page"," 张图/帧":" images/frames","当前任务 ":"Current task ","播放长视频":"Play long video","已超分 ×":"Upscaled ×","引导视频 ":"Guide video ","‹ 上一页":"‹ Previous","清空草稿…":"Clear draft…","引擎已停止":"Engine stopped","合并长视频":"Merging long video","音频不存在":"Audio not found","▶ 播放":"▶ Play","⏸ 暂停":"⏸ Pause","静音":"Mute","取消静音":"Unmute","全屏":"Fullscreen","播放进度":"Playback progress","视频库：":"Video library:","检查中…":"Checking…","当前功能":"Current feature","重新扫描":"Rescan","已拆分 ":"Split into ","：要用 ":": to use ","正在跑：":"Running:","首尾帧-":"first-last-frame-","提交任务":"Submit task"," 个文件":" files","已压缩：":"Compressed:","检查规格":"Check specs","先选视频":"Select a video first","选择视频":"Choose video","合并所选":"Merge selected","模型文件":"Model file","保存第 ":"Saving ","未知页签":"Unknown tab","已停止":"Stopped","未选择":"Not selected","主模型":"Main model","已保存":"Saved","实际 ":"Actual ","音频 ":"Audio ","模型：":"Model:","排队中":"Queued","已压缩":"Compressed","已放 ":"Added "," 目录":" directory","下载":"Download","引擎":"Engine","端口":"Port","放弃":"Discard"," 帧":" frames","删除":"Delete"," 段":" clips","等待":"Waiting","更换":"Replace","比例":"Aspect ratio","高度":"Height","显存":"VRAM","内存":"RAM","分":"m","秒":"s"," 最左边 English / 中文 切换界面语言；刷新只重新读取数据，不会离开当前页签；清空草稿只清掉页面里填的内容，不会动配置、模型和已生成的文件。":" The English / 中文 button at the far left switches the interface language; Refresh reloads data without leaving the current tab; Clear draft only clears what is filled in the page and never touches configuration, models, or generated files.","· 左侧边栏点「Tela」图标：在主区域打开完整面板。":"· Click the \"Tela\" icon in the left sidebar to open the full panel in the main area.","目前仅接入RelayVSR 2x，后续会接入其他超分模型":"Currently only RelayVSR 2x is integrated; other upscaling models will be added later","模型目录看起来是 ComfyUI 的文件夹":"Model directory looks like a ComfyUI folder","「模型目录」填的是 ComfyUI 的 models 文件夹。\n\n如果要用 ComfyUI 的模型，请把它填到「ComfyUI 模型目录」，并清空「模型目录」；否则 tela 只会识别这个目录 vae 根文件夹里的 VAE，不会识别 ComfyUI 子文件夹里的 VAE，可能会一直提示缺 vae。\n\n你可以让插件自动改填并保存，也可以按当前设置继续保存。":"The \"Model directory\" currently points to ComfyUI's models folder.\n\nIf you want to use ComfyUI's models, enter that path under \"ComfyUI model directory\" and clear \"Model directory\". Otherwise tela only reads VAEs directly inside the model root's vae folder and will not see VAEs in ComfyUI subfolders, so it may keep reporting missing vae.\n\nYou can let the plugin move the path and save, or continue saving with the current settings.","自动改填并保存":"Move it and save","仍然保存":"Save anyway","放到当前模型目录下的 vae 里（默认是 tela 安装文件夹下的 model\\vae；直接放进去，不要放子文件夹）。":"Place them in the vae folder of the active model directory (by default model\\vae under the tela installation folder; put the files directly in it, not in subfolders).","ComfyUI 用户：打开 ComfyUI 的 vae 文件夹，把里面的 minimax_h3_video_vae_*.safetensors 和 minimax_h3_audio_vae_fp32.safetensors 复制到当前模型目录下的 vae 里（默认是 tela 安装文件夹下的 model\\vae）。":"ComfyUI users: open ComfyUI's vae folder and copy minimax_h3_video_vae_*.safetensors and minimax_h3_audio_vae_fp32.safetensors into the vae folder of the active model directory (by default model\\vae under the tela installation folder).","注意：不要设置错了路径——ComfyUI 的 models 文件夹请填到「ComfyUI 模型目录」，「模型目录」留空（只有模型放在别处才填）；VAE 要平铺放在当前模型目录的 vae 里。":"Note: don't use the wrong path field — enter ComfyUI's models folder under \"ComfyUI model directory\" and leave \"Model directory\" empty (fill it only when your models live elsewhere); keep VAE files flat in the vae folder of the active model directory.","3. VAE 需要复制到「模型目录\\vae」里（默认是「安装目录\\model\\vae」），并且平铺不要放子文件夹；超分 VAE 也一样。注意：不要设置错了路径——ComfyUI 的 models 文件夹请填到「ComfyUI 模型目录」，「模型目录」留空。":"3. Copy the VAE files into \"model directory\\vae\" (default: \"install folder\\model\\vae\") and keep them flat, not in subfolders; the same applies to the upscaling VAE. Note: don't use the wrong path field — enter ComfyUI's models folder under \"ComfyUI model directory\" and leave \"Model directory\" empty.","分镜·首尾帧":"Storyboard · First/Last frame","分镜·参考图":"Storyboard · Reference","分镜剧本":"Storyboard script","Tela Storyboard（FL2VA）：每镜独立提示词，Tela 默认接上一镜末帧并按顺序拼成一条视频。":"Tela Storyboard (FL2VA): each shot has its own prompt; Tela chains the previous shot's last frame and concatenates them in order.","Tela Storyboard（Ref2VA）：每镜可设参考素材，Tela 默认接上一镜末帧并按顺序拼成一条视频。":"Tela Storyboard (Ref2VA): each shot can use reference media; Tela chains the previous shot's last frame and concatenates them in order.","安装、配置引擎，生成 Tela 分镜剧本 / 首尾帧 / 参考图 / 人物替换 / 超分并管理成片":"Install and configure the engine, generate Tela storyboards / First/Last frame / Reference / Person replacement video / Upscale, and manage outputs.","当前页签没有可启动的模型；请切到首尾帧 / 参考图 / 分镜剧本 / 人物替换 / 场景替换等功能":"The current tab has no model that can be started; switch to a feature such as First/Last frame / Reference / Storyboard / Person replacement / Scene replacement.","把故事写成多个镜头，一次生成一整条视频。":"Turn a story into multiple shots and generate one complete video.","把故事写成多个镜头，可以给镜头加参考图片或视频，一次生成一整条视频。":"Turn a story into multiple shots; you can add reference images or videos to shots if needed, then generate one complete video."}
    Object.assign(EN_DICT, {
      '文生图 / 图生图（Ideogram 4.6）': 'Text to image / Image edit (Ideogram 4.6)',
      'INT8 ConvRot · 推荐': 'INT8 ConvRot · recommended',
      'BF16 · 80GB 显存': 'BF16 · 80GB VRAM',
      '8.8 GB；Ideogram 4.6 专用，需先接受模型许可证。': '8.8 GB; Ideogram 4.6 only; accept the model license first.',
      '321 MB；Ideogram 4.6 专用。': '321 MB; Ideogram 4.6 only.',
      '9.0 GB；需先接受模型许可证。': '9.0 GB; accept the model license first.',
      '18 GB；大显存可选。': '18 GB; optional for large VRAM.',
      '文生图': 'Text to image',
      '图生图': 'Image edit',
      '重绘': 'Redraw',
      '图片库': 'Image library',
      '查看': 'View',
      '名称': 'Name',
      '生成图片': 'Generate image',
      '图片库是空的。': 'The image library is empty.',
      '正在生成图片，请稍候…': 'Generating image, please wait…',
      '留空自动用「文生图-月日-时分」命名': 'Leave blank to name it automatically as "text-to-image-MMDD-HHmm"',
      '用图片模型（H3-Image / Ideogram 4.6）从文字生成图片；生成结果保存在输出目录的 image 文件夹。': 'Generate images from text with H3-Image or Ideogram 4.6; results are saved to the image folder under the output directory.',
      '查看、打开文件夹和删除已经保存的图片。': 'View, open in folder, and delete saved images.',
      'MiniMax-H3-Image · 结果自动保存到输出目录的 image 文件夹': 'MiniMax-H3-Image · results are saved to the image folder under the output directory',
      '描述你想要的画面，例如：阳光下的咖啡馆人像，35mm 镜头，纪实光感': 'Describe the image you want, e.g. a sunlit café portrait, 35mm lens, documentary feel',
      '请先在右侧「修改模型配置」里配置文生图模型（H3-Image 或 Ideogram 4.6 主模型、文本编码器和图片 VAE）': 'Configure the text-to-image model first in "Edit model configuration" on the right (H3-Image or Ideogram 4.6 weights, text encoder and image VAE).',
      '输出到 tela 安装文件夹下的 output\\image': 'Saving to output\\image under the tela installation folder',
      '输出到 tela 安装文件夹下的 output\\video': 'Saving to output\\video under the tela installation folder',
      '重新读取引擎状态、视频库、图片库和超分列表（不会离开当前页签）': 'Reload engine state, video library, image library and upscale list (stays on this tab)',
      '文生图：名称、提示词、比例、种子': 'Text to image: name, prompt, ratio, seed',
      '文生图：名称、提示词、比例、种子、张数': 'Text to image: name, prompt, ratio, seed, count',
      '已经生成的视频、图片和上传到 input 的素材': 'Generated videos, images, and files uploaded to input',
      '按官方 H3-Image 提示词要求做 AI 扩写（使用 DSH 默认对话模型）': 'Expand with AI using the official H3-Image prompt requirements (uses the DSH default chat model)',
      '撤销上一次提示词扩写': 'Undo the last prompt expansion',
      '模型没有返回扩写结果': 'The model returned no expanded prompt',
      '文生图只支持 AI 扩写': 'Text to image only supports AI expansion',
      '复制': 'Copy',
      '复制图片': 'Copy image',
      '已复制图片': 'Image copied',
      '没有图片路径': 'No image path',
      '当前环境不支持复制图片': 'This environment cannot copy images',
      '只能复制 PNG 图片': 'Only PNG images can be copied',
      '读取图片失败：HTTP ': 'Failed to read image: HTTP ',
      '张数': 'Count',
      '生成张数': 'Image count',
      '张': 'image(s)',
      '（连续出图，可用于抽卡，建议种子随机）': '(continuous generations; useful for gacha sampling; random seed recommended)',
      '种子必须是整数，留空或 -1 表示随机': 'Seed must be an integer; leave it blank or use -1 for random',
      '提示词模板库': 'Prompt template library',
      '模板只属于当前模式': 'Templates belong to this mode only',
      '套用模板…': 'Apply template…',
      '还没有模板': 'No templates yet',
      '存为模板': 'Save as template',
      '管理模板': 'Manage templates',
      '把当前模式的模板填入提示词框': 'Fill the prompt from a template in this mode',
      '当前模式还没有模板': 'No templates in this mode yet',
      '把当前提示词保存为模板': 'Save the current prompt as a template',
      '先在提示词框里写内容': 'Write something in the prompt box first',
      '管理当前模式的模板库': 'Manage this mode\'s template library',
      '✦ AI 扩写': '✦ AI expand',
      'AI 扩写': 'AI expand',
      '扩写中…': 'Expanding…',
      '扩写语言': 'Expansion language',
      'AI 扩写结果使用中文': 'AI expansion output uses Chinese',
      'AI 扩写结果使用英文': 'AI expansion output uses English',
      '撤销上一次提示词修改': 'Undo the last prompt change',
      '未命名模板': 'Untitled template',
      '新建模板': 'New template',
      '编辑模板': 'Edit template',
      '模板名称': 'Template name',
      '模板内容': 'Template content',
      '请输入模板名称': 'Enter a template name',
      '请输入模板内容': 'Enter template content',
      '模板名称已经存在': 'That template name already exists',
      '确认删除': 'Confirm delete',
      '编辑': 'Edit',
      '删除': 'Delete',
      '返回': 'Back',
      '保存模板': 'Save template',
      '关闭': 'Close',
      '还没有模板。可以先在提示词框写好后点「存为模板」，或者点上面的「新建模板」。': 'No templates yet. Save the current prompt as a template, or create one with New template.',
      '模板独立于草稿保存，清空草稿不会删除。': 'Templates are stored separately from drafts and are kept when drafts are cleared.',
      '模板只保存正文，不会自动改写提示词或影响其他模式。': 'Templates store only text; applying one will not rewrite it or affect other modes.',
      '写入提示词模板；套用时会填入当前提示词。': 'Write a prompt template; applying it fills the current prompt.',
      '例如：写实棚拍产品': 'For example: realistic studio product shot',
      '请先写提示词': 'Write a prompt first',
      '请先上传参考图': 'Upload a reference image first',
      '按官方 H3-Image 重绘提示词要求做 AI 扩写（使用 DSH 默认对话模型）': 'Expand with AI using the official H3-Image redraw prompt requirements (uses the DSH default chat model)',
      '按官方 H3-Image 参考图编辑提示词要求做 AI 扩写（使用 DSH 默认对话模型）': 'Expand with AI using the official H3-Image reference-edit prompt requirements (uses the DSH default chat model)',
    })
    // English UI strings not covered by the generated dictionary above.
    Object.assign(EN_DICT, {
      "这里只保存 tela.exe": "This page only saves tela.exe",
      "模型文件、模型目录和扫描都在页签栏右侧的「修改模型配置」里设置。": "Model files, model folders, and scanning are all configured under \"Edit model configuration\" on the right side of the tab bar.",
      "tela.exe 的本机路径": "Local tela.exe path",
      "还没有保存的视频。生成完成后点击「保存」，即可在这里查看。": "No saved videos yet. After generation finishes, click \"Save\" to see it here.",
      "还没有图片。生成后会自动保存到这里。": "No images yet. Generated images are saved here automatically.",
      "支持首帧、尾帧、首尾帧及纯文本生成。": "Supports the first frame, last frame, both frames, or text-only generation.",
      "参考图 / 视频": "Reference image / video",
      "基于参考图片或参考视频生成视频。": "Generate videos from reference images or reference videos.",
      "根据文字提示生成图片，支持 H3-Image 与 Ideogram 4.6 模型。": "Generate images from text prompts with H3-Image or Ideogram 4.6.",
      "根据参考图片和提示词编辑图片，支持 H3-Image 与 Ideogram 4.6 模型。": "Edit images from reference images and prompts with H3-Image or Ideogram 4.6.",
      "上传底图并绘制遮罩，对选中区域进行局部重绘。": "Upload a base image and draw a mask to redraw the selected area.",
      "AI 自动规划多段视频并逐段生成，支持手动分镜；模型版本与首尾帧共用。": "AI plans and generates multi-segment videos automatically; manual storyboards are supported. Model versions are shared with First/Last frame.",
      "根据引导视频和人物参考图进行人物替换，可选钉帧。": "Replace a person using a guide video and reference images; frame pinning is optional.",
      "根据引导视频和目标帧替换场景或背景。": "Replace the scene or background using a guide video and target frames.",
      "对已有视频或图片进行超分辨率放大，无需启动生成引擎。": "Upscale existing videos or images; no generation engine needs to be started.",
      "浏览、播放、合并或删除已保存的视频。": "Browse, play, merge, or delete saved videos.",
      "浏览已保存的图片，可打开所在文件夹或删除。": "Browse saved images; open their folder or delete them.",
      "查看引擎运行日志，排查启动或切换问题。": "View engine logs to troubleshoot startup or switching issues.",
      "  片段": "  片段",
      " · 版本管理": " · Version management",
      " · 参考视频 ": " · Reference video ",
      " · 参考原声 ": " · Reference audio ",
      " · 当前模型配置": " · Current model configuration",
      " · 额外要求 ": " · Extra requirements ",
      " · 没有声音": " · No audio",
      " · 模型版本": " · Model version",
      " · 请先点上方「修改模型配置」": " · First click \"Edit model configuration\" above",
      " · 一采 ": " · stage 1 ",
      " · 已设置 ": " · Pinned ",
      " · 引擎加载的是该版本的旧配置": " · The engine loaded the old configuration for this version",
      " · 引擎启动中": " · Engine starting",
      " · 引擎正在使用：": " · Engine is using: ",
      " · 正在读取…": " · Loading…",
      " 版本": " version",
      " 不一致，请重新选择拆分": " do not match; please select the split again",
      " 步 + 二采 ": " steps + stage 2 ",
      " 步，与总步数方案 ": " steps, which does not match the total-steps plan ",
      " 步（": " steps (",
      " 步）": " steps)",
      " 步不一致；请清空 Sigma 值让 Tela 自动生成，或改成对应步数的列表": " steps; clear the Sigma values so Tela generates them automatically, or change the list to match that step count",
      " 的 ": " uses ",
      " 的参考原声 ": " has reference audio ",
      " 的模型版本": " model version",
      " 顶栏有 English / 中文、说明文档、模型下载、致谢、刷新和清空草稿。刷新只重新读取数据，不会离开当前页签；清空草稿只清掉工作台里填的内容，以及已完成/已失败的超分、人物替换和分镜生成记录，不会动配置、模型和已生成的文件。": " The top bar has English / 中文, Documentation, Model downloads, Credits, Refresh, and Clear draft. Refresh only reloads data and does not leave the current tab; Clear draft only removes what was filled in the workbench and completed/failed upscale, Person replacement, and Storyboard generation records, and does not touch configurations, models, or generated files.",
      " 放参考图（最多 9 张）和参考视频；参考视频自带的声音会自动成为参考原声。需要另外上传声音时点“添加额外音频”。写完提示词后可以点“规范提示词”，把口语化的素材引用改成正确标签。": " Place reference images (up to 9) and reference videos; audio built into a reference video automatically becomes the reference audio. To upload additional sound, click \"Add extra audio\". After writing the prompt, click \"Format prompt\" to turn casual references to media into the correct tags.",
      " 副本": " copy",
      " 个版本": " versions",
      " 个源）：": " sources): ",
      " 检测到带原声的参考视频；想保留原声请改成「自动」或「沿用参考视频原声」。": " A reference video with audio was detected; to keep the original audio, change to \"Auto\" or \"Keep reference video audio\".",
      " 量化模型；这类主模型上的 LoRA 不能使用 fold，请把应用方式改成 branch": " quantized model; LoRA on this type of main model cannot use fold; change the apply method to branch",
      " 目录下": " directory",
      " 目录下（例如 ComfyUI/models/": " directory (for example, ComfyUI/models/",
      " 上传引导视频或源视频，按步骤添加参考图/目标帧、提示词；人物替换时底图和钉帧都可选。放 1–4 张参考图，在「目标与参考图映射」里写清每张参考图对应哪个人，再点「AI 读图生成」：模型读取对应 skill 写官方六段式，harness 校验并最多自动修复一次。旁边的 ffmpeg 工具可以改帧率、裁剪、转码。": " Upload a guide video or source video, then add reference images/target frames and prompts step by step; for Person replacement, the base image and frame pins are both optional. Upload 1–4 reference images, write which person each image replaces under Target and reference mapping, and click AI image prompt: the model loads the matching skill and writes the official six-section prompt, which the harness validates and repairs at most once. The ffmpeg tool next to it can change frame rate, crop, and transcode.",
      " 是当前参考视频自带的声音": " from the current reference video.",
      " 填提示词，可以只给首帧、只给尾帧、首尾都给或纯文字；点「规范提示词」可整理提示词；提交后自动保存，可在视频库播放。": " Enter a prompt: you can provide only a start frame, only an end frame, both, or text only; click \"Format prompt\" to tidy up the prompt; submissions are saved automatically and can be played in the video library.",
      " 条超分任务记录）": " upscale job records)",
      " 条可选要求": " optional requirements",
      " 文生图和图生图现在各有独立的模型版本。两者可使用 H3-Image 或 Ideogram 4.6 主模型 + 文本编码器 + 图片 VAE；H3-Image 图生图版本可再选一个视频 VAE（用来编码参考图），LoRA 也可按两个页面分别配置。重绘使用 Ref2VA 主模型 + 文本编码器 + 图片 VAE + 视频 VAE。H3-Image 必须使用 Tela 支持的模型，普通的 ComfyUI / Comfy-Org NVFP4 生图主模型不能用；Ideogram 4.6 使用自己的主模型 + Qwen3-VL 8B + Flux.2 VAE。详见顶栏「模型下载」。": " Text to image and Image edit now each have their own model version. Both can use an H3-Image or Ideogram 4.6 main model + text encoder + image VAE; an H3-Image Image edit version can also select a video VAE (used to encode reference images), and LoRA can be configured separately for the two pages. Redraw uses the Ref2VA main model + text encoder + image VAE + video VAE. H3-Image generation must use a model supported by Tela; ordinary ComfyUI / Comfy-Org NVFP4 image generation main models cannot be used. Ideogram 4.6 uses its own main model + Qwen3-VL 8B + Flux.2 VAE. See \"Model downloads\" in the top bar.",
      " 需要至少一个 Pika LoRA（文件名需要包含 Pika）": " needs at least one Pika LoRA (the filename must contain Pika)",
      " 需要至少一个文件名包含 Pika 的 LoRA。": " needs at least one LoRA whose filename contains Pika.",
      " 已占用；下面第一个额外音频是 <Audio ": " is already in use; the first extra audio below is <Audio ",
      " 与当前模型总步数 ": " and the current model's total steps ",
      " 源文件可来自视频库、图片库，也可拖入或选择视频/图片；先停止生成引擎，选定后开始超分。模型、VAE 和倍率由超分功能自己的模型版本决定（支持 RelayVSR 与 SeedVR2），在「修改模型配置」里设置。": " Source files can come from the video library or image library, or be dragged in or selected as a video/image; stop the generation engine first, then start upscaling once selected. The model, VAE, and scale are determined by the Upscale feature's own model version (RelayVSR and SeedVR2 are supported), set under \"Edit model configuration\".",
      " 张额外参考图": " extra reference images",
      " 帧提交。": " frames.",
      " 正被其他程序占用（PID ": " is in use by another program (PID ",
      " 字": " characters",
      " MP → 二采 ": " MP → stage 2 ",
      " sections labelled 片段1 .. 片段": " sections labelled 片段1 .. 片段",
      "- 参考视频的原声是独立编号的音频标签，不能假设 <Video N> 与 <Audio N> 编号相同。": "- A reference video's original audio is an independently numbered audio tag; do not assume <Video N> and <Audio N> have the same number.",
      "- 参考视频自带的声音已经占用引用标签；下面额外音频从后续编号开始，不要把下面第一个额外音频默认写成 <Audio 1>。": "- Audio built into a reference video already occupies reference tags; the extra audio below starts from the following number, so do not assume the first extra audio below is <Audio 1>.",
      "- 当前输出无音频：不要要求保留或生成声音。": "- The current output has no audio: do not request keeping or generating sound.",
      "- 当前音频模式是 forced（沿用原声）：不要写 (S1) 或 <d> 新对白标签；把对应 <Audio N> 标为原声复用/fully_copy，并让嘴型与保留的原声同步。": "- The current audio mode is forced (keep original audio): do not write new-dialogue tags such as (S1) or <d>; mark the matching <Audio N> as original audio reuse/fully_copy and sync lip movements with the retained original audio.",
      "- 当前音频模式是 generate（生成音频）：新对白使用 (S1) 和 <d> 标签；如果引用了音频标签，明确它是音色参考还是原始音轨。": "- The current audio mode is generate (Generate audio): use (S1) and <d> tags for new dialogue; if an audio tag is referenced, specify whether it is a voice reference or the original track.",
      "- 还有更多问题，请返回修改查看完整列表。": "- There are more issues; go back and edit to see the full list.",
      "- 旧配置迁移尚未确认": "- Legacy configuration migration has not been confirmed",
      "- 模型配置未通过检查": "- Model configuration failed validation",
      "- 用户说“额外音频”“下面音频”时，只能使用清单中标注为“额外添加的音频”的标签，不能改用视频的参考原声标签。": "- When the user says \"extra audio\" or \"the audio below\", use only tags marked as \"additionally added audio\" in the manifest, not the video's reference audio tags.",
      "- 用户说“方框5”“输入槽5”“参考视频5”时，先按参考槽 5 查看清单；说“参考音频2”时先按音频槽 2 查找。若该槽为空或类型不符，再按该类型的序号理解；最终必须转换成对应的 <Picture N>/<Video N>/<Audio N>。": "- When the user says \"box 5\", \"input slot 5\", or \"reference video 5\", first check slot 5 in the manifest; when they say \"reference audio 2\", first look up audio slot 2. If that slot is empty or has the wrong type, interpret it by the sequence number of that type; the final prompt must use the corresponding <Picture N>/<Video N>/<Audio N>.",
      "- 用户说“用参考视频N的音频”时，使用清单中该视频的参考原声标签，不要臆造额外音频标签。": "- When the user says \"use the audio of reference video N\", use that video's reference audio tag from the manifest; do not invent extra audio tags.",
      "- 原声复用：": "- Original audio reuse: ",
      "- 只能使用上面的规范标签；不要把“参考视频5”“输入槽5”“方框5”写进最终提示词。": "- Use only the canonical tags above; do not write \"reference video 5\", \"input slot 5\", or \"box 5\" in the final prompt.",
      "- LoRA 文件未通过检查": "- LoRA file failed validation",
      "- Refer to the supplied images as <Picture 1>, <Picture 2>, ... in supplied order. Inputs written as @Picture 1 or @图1 both identify <Picture 1>.": "- Refer to the supplied images as <Picture 1>, <Picture 2>, ... in supplied order. Inputs written as @Picture 1 or @图1 both identify <Picture 1>.",
      "- The reference manifest is authoritative. Replace UI wording such as \"参考视频5\", \"槽5\", \"the first audio below\" with the matching <Picture N> / <Video N> / <Audio N> tag from the manifest; never leave slot numbers or UI wording in the final prompt.": "- The reference manifest is authoritative. Replace UI wording such as \"参考视频5\", \"槽5\", \"the first audio below\" with the matching <Picture N> / <Video N> / <Audio N> tag from the manifest; never leave slot numbers or UI wording in the final prompt.",
      "，按顺序处理": ", processed in order",
      "，待确认": ", needs confirmation",
      "，当前版本": ", current version",
      "，当前已关闭": ", currently off",
      "，当前已开启": ", currently on",
      "，稍等它就绪": ", wait until it is ready",
      "；参考原声 ": "; reference audio ",
      "；超分不需要启动生成引擎": "; upscaling does not require starting the generation engine",
      "；点击切换或修改模型配置": "; click to switch versions or edit model configuration",
      "；没有声音": "; no audio",
      "；模型文件请在页签栏右侧「修改模型配置」里检查": "; check model files in \"Edit model configuration\" on the right side of the tab bar",
      "；请点击「启动当前功能引擎」": "; click \"Start current feature engine\"",
      "；请确认文件变体与当前页面匹配：首尾帧用 FL2VA，参考图用 Ref2VA": "; make sure the file variant matches the current page: use FL2VA for First/Last frame and Ref2VA for Reference",
      "；先上传参考图": "; upload a reference image first",
      "；音轨状态未知": "; audio track status unknown",
      "：需要确认使用的文件": ": needs confirmation before use",
      "：需要确认使用这个文件": ": confirm using this file",
      "。图生图/改图需要视频 VAE：请在对应的图片模型版本里选择「视频 VAE」": ". Image edit requires a video VAE: select \"Video VAE\" in the corresponding image model version",
      "。Pika 二采直接使用这套曲线，不需要填写。": ". Pika two-stage uses this curve directly; no input is needed.",
      "。Pika H3 直接使用这套曲线，不需要填写。": ". Pika H3 uses this curve directly; no input is needed.",
      "· 标准 H3 按官方视频 skill h3-prompt-writing：标准 Skill 不预置额外的可选要求；H3 字段、结构、标签、时间格式和原文保留规则只读。可选要求由你在 Skill 里自行添加。": "· Standard H3 follows the official video skill h3-prompt-writing: the standard Skill presets no extra optional requirements; H3 fields, structure, tags, time format, and source-preservation rules are read-only. Optional requirements are added by you in each Skill.",
      "· 超分：勾选和拖入的源文件、已完成/已失败的任务记录\n": "· Upscaling: checked and dragged-in source files, completed/failed job records\n",
      "· 功能齐全：首尾帧、参考图、文生图、图生图、重绘、长视频、人物替换、场景替换、超分、图片库、视频库。": "· Full-featured: First/Last frame, Reference, Text to image, Image edit, Redraw, Long video, Person replacement, Scene replacement, Upscale, Image library, Video library.",
      "· 故事/整体想法里明确写了切镜头或镜头切换时，标准 H3 也会使用多镜头并写 [Shot N]。自定义 Skill 可以调整内容、风格和镜头偏好；所有视频模式的扩写正文固定为英文（旁白、对白、招牌、画面文字等原文保留），Skill 里的要求不能把正文换成其他语言。H3 字段、结构、标签和时间格式不能改。「规范提示词」不套用这些 Skill。": "· When the story/overall idea explicitly mentions cutting shots or shot changes, standard H3 also uses multiple shots and writes [Shot N]; custom Skills can adjust content, style, and shot preferences; expanded prompt prose is always English for every video mode (quoted narration, dialogue, signage, on-screen text, or similar native-language content stays verbatim), and a Skill requirement cannot switch the body to another language. H3 fields, structure, tags, and time format cannot be changed. \"Format prompt\" does not apply these Skills.",
      "· 管理窗口按「首尾帧 / 参考图 / 长视频」分页。每个分页是 Skill 列表，可以新建 Skill、复制或删除；点 Skill 进入详情。当前使用哪个 Skill 仍在 AI 扩写旁的扩写 Skill 按钮里切换。": "· The management window has tabs for First/Last frame / Reference / Long video. Each tab is a Skill list where you can create, copy, or delete Skills; click a Skill to open its details. The active Skill is still switched from the Expansion Skill button next to AI expand.",
      "· 人物替换：引导视频、参考图、可选底图/钉帧、提示词\n": "· Person replacement: guide video, reference image, optional base image/frame pins, prompt\n",
      "· 提示词辅助：规范提示词、AI 扩写（能否读参考图取决于当前 DSH 模型）。AI 扩写旁可选择扩写 Skill。": "· Prompt helpers: Format prompt and AI expand (whether reference images can be read depends on the current DSH model). An Expansion Skill can be selected next to AI expand.",
      "· 图片提示词模板库、AI 扩写语言\n": "· Image prompt template library, AI expansion language\n",
      "· 文生图 / 图生图 / 重绘：名称、提示词、参考图/底图、比例/MP、种子、张数\n": "· Text to image / Image edit / Redraw: name, prompt, reference image/base image, ratio/MP, seed, count\n",
      "· 详情里的可选要求可以勾选、改名、改内容、增加或移除；额外的 skill 要求可以直接粘贴。长视频的片段标记和续帧属于插件固定约定，与 H3 官方要求分开显示。": "· Optional requirements in the details can be checked, renamed, edited, added, or removed; extra skill requirements can be pasted directly. Long video clip markers and continuation frames are fixed plugin conventions and are shown separately from the official H3 requirements.",
      "· 正在运行或排队中的超分任务\n": "· Upscale jobs that are running or queued\n",
      "· AI 扩写旁的扩写 Skill 按钮用来选择当前使用的扩写 Skill；菜单底部是「管理扩写 Skill…」。": "· The Expansion Skill button next to AI expand selects the current Expansion Skill; at the bottom of the menu is \"Manage Expansion Skills…\".",
      "（不会自动启动）": " (does not start automatically)",
      "（不需要启动引擎）": " (does not require starting the engine)",
      "（当前）": " (current)",
      "（启动前检查；不显示在功能六格摘要里）": " (checked before startup; not shown in the six-cell feature summary)",
      "（一采 ": " (stage 1 ",
      "（已清除 ": " (cleared ",
      "（已确认使用）": " (confirmed for use)",
      "）；菜单底部可以管理扩写 Skill": "); Expansion Skills can be managed at the bottom of the menu",
      "）；关闭该程序后再启动引擎": "); close that program before starting the engine",
      "」？\n\n只会删除配置，磁盘上的模型文件不会删除。": "\"?\n\nOnly the configuration is deleted; model files on disk are not deleted.",
      "」页还没有可用的图片模型版本；请先在「模型配置」里添加并启用模型版本。": "\" page has no available image model version; add and enable a model version in \"Model configuration\" first.",
      "」页还没有配置图片模型；请先在「模型配置」里配置对应模型版本。": "\" page has no image model configured; configure the corresponding model version in \"Model configuration\" first.",
      "← 返回 Skill 列表": "← Back to Skill list",
      "＋ 添加 LoRA": "＋ Add LoRA",
      "＋ 添加额外音频": "＋ Add extra audio",
      "＋ 添加要求": "＋ Add requirement",
      "＋ 新建 Skill": "＋ New Skill",
      "＋ 新增版本": "＋ Add version",
      "＋ 新增模型版本": "＋ Add model version",
      "<Picture 1> 提供目标角色的脸部、发型、发色、肤色、身体比例、服装和妆容。": "<Picture 1> provides the target character's face, hairstyle, hair color, skin tone, body proportions, clothing, and makeup.",
      "<Picture 1> 提供目标角色的脸部、发型、发色、肤色、眼睛和妆容。": "<Picture 1> provides the target character's face, hairstyle, hair color, skin tone, eyes, and makeup.",
      "<Picture 2> 提供目标角色的身材比例、轮廓、整套服装和鞋子。": "<Picture 2> provides the target character's body proportions, silhouette, full outfit, and shoes.",
      "<Subject 1>: 参考 <Picture 1> 的目标角色 —— 描述发型、脸、服装、体型。": "<Subject 1>: the target character from <Picture 1> — describe hairstyle, face, clothing, and body type.",
      "<Subject N> / <Picture N> / <Video N> / <Audio N> 标签在所有段落中保持同一含义；subject_definitions 定义引用内容，retention_analysis 说明保留或引用方式。": "<Subject N> / <Picture N> / <Video N> / <Audio N> tags keep the same meaning in all sections; subject_definitions defines referenced content, and retention_analysis describes how content is retained or referenced.",
      ">，不是 <Audio 1>。": ">, not <Audio 1>.",
      "⚠ 生图模型特别注意": "⚠ Special notes for image models",
      "1 · 选择功能": "1 · Select feature",
      "1. 插件升级后的首次加载会读取旧配置和固定预设，生成「首尾帧 / 参考图 / 人物替换 / 场景替换 / 超分」各功能的初始版本（长视频共用首尾帧版本），并自动备份旧配置。": "1. The first load after a plugin upgrade reads the legacy configuration and fixed presets, creates initial versions for First/Last frame / Reference / Person replacement / Scene replacement / Upscale (Long video shares the First/Last frame version), and automatically backs up the legacy configuration.",
      "1. 打开「修改模型配置」，顶部会扫描 Tela 模型目录；如果模型在 ComfyUI 里，点「添加 ComfyUI 目录」选择 ComfyUI 的 models 文件夹，再点「重新扫描」。在对应版本里可从候选下拉选择，也可以直接填写或选择任意文件。": "1. Open \"Edit model configuration\"; the top scans the Tela model directory. If the models are in ComfyUI, click \"Add ComfyUI directory\" to select ComfyUI's models folder, then click \"Rescan\". In the corresponding version, choose from the candidate dropdown, or enter/select any file directly.",
      "11.78 GB；Tela 校准版。": "11.78 GB; Tela calibrated version.",
      "12.83 GB；Tela 校准版。": "12.83 GB; Tela calibrated version.",
      "14.73 GB；配 INT4/W4A8 主模型。": "14.73 GB; for INT4/W4A8 main models.",
      "15.69 GB；配 NVFP4 主模型。": "15.69 GB; for NVFP4 main models.",
      "2 · 选择模型版本": "2 · Select model version",
      "2 步（2step）": "2 steps (2step)",
      "2. 点顶栏「说明文档」旁的「模型下载」，按显存档位下载模型；里面每个文件都有国内（HF 镜像）和国外（Hugging Face）地址。模型可以放到「安装目录\\model」对应子文件夹，也可以选择任意已有路径。": "2. Click \"Model downloads\" next to \"Documentation\" in the top bar and download models according to your VRAM tier; each file has both domestic (HF mirror) and international (Hugging Face) addresses. Models can be placed in the corresponding subfolder of \"Install folder\\model\", or you can choose any existing path.",
      "2. 旧的模型预设文件不会被修改。迁移出来的版本会带「请确认」标记；打开「修改模型配置」，核对文件路径和参数并勾选确认，之后才能用于启动引擎。": "2. Old model preset files are not modified. Migrated versions carry a \"Needs confirmation\" mark; open \"Edit model configuration\", verify the file paths and parameters, and check the confirmation box before the version can be used to start the engine.",
      "2. 主模型、LoRA、文本编码器和 VAE 都可以留在 ComfyUI 原来的目录里，不需要复制；VAE 也可以直接选嵌套子文件夹里的文件。": "2. The main model, LoRA, text encoder, and VAE can all stay in their original ComfyUI folders without copying; for the VAE, you can also select files in nested subfolders.",
      "21 GB；旧安装说明沿用这个版本。": "21 GB; legacy installation instructions continue to use this version.",
      "21 GB；Tela 支持的 Comfy-Org 版本。": "21 GB; the Comfy-Org version supported by Tela.",
      "27.14 GB；配 INT8 主模型。": "27.14 GB; for INT8 main models.",
      "3 · 配置文件与参数": "3 · Configuration files and parameters",
      "3. 「修改模型配置」里每个文件都有地址输入框、「选择文件」按钮和候选下拉；文件选择器会从当前路径附近开始。": "3. In \"Edit model configuration\", each file has a path input, a \"Select file\" button, and a candidate dropdown; the file picker starts near the current path.",
      "3. 点页签栏右边醒目的「修改模型配置」，打开模型配置主页；主页列出各个功能和功能下的模型版本，可以新增、修改、删除或切换当前版本。进入某个版本后填写文件路径和参数，路径可以直接输入，也可以点「选择文件」。版本名字自己起，例如 Pika H3、Pi-H3 1.5（DWD）。": "3. Click the prominent \"Edit model configuration\" button on the right side of the tab bar to open the model configuration home page; it lists each feature and its model versions, where you can add, edit, delete, or switch the current version. Open a version to enter file paths and parameters; paths can be typed directly or chosen with \"Select file\". You choose the version names, for example Pika H3 or Pi-H3 1.5 (DWD).",
      "3. 如果旧预设引用的文件找不到，可以在版本配置里直接输入或选择新的文件。同一个功能可以保存多个版本（例如 Pika H3、Pi-H3 1.5（DWD）），在页签旁的下拉里切换；新增版本时可以自己填写名字和类型。": "3. If old preset files cannot be found, enter new files directly or choose them in the version configuration. One feature can store multiple versions (for example Pika H3 and Pi-H3 1.5 (DWD)), switched from the dropdown next to the tab; when adding a version, you can enter the name and type yourself.",
      "4 步（4step）": "4 steps (4step)",
      "4. 保存并检查通过后，在页签旁选择版本并提交生成。": "4. After saving and passing the check, select the version next to the tab and submit a generation.",
      "4. 点「保存并检查」；必填项没填完或文件检查未通过时不能保存，只能返回修改或取消。保存通过后新版本会自动设为当前版本，之后在页签旁切换版本并提交视频即可。": "4. Click \"Save and check\"; if required fields are incomplete or the file check fails, you cannot save and must go back to edit or cancel. After saving successfully, the new version is automatically set as the current version; then switch versions next to the tab and submit a video.",
      "4. 你的 tela 缓存、成片、输入、日志仍在安装目录下；显存释放、停止引擎等原有控制保留。": "4. Your tela cache, finished videos, inputs, and logs remain under the installation folder; existing controls such as freeing VRAM and stopping the engine are retained.",
      "5. 生图（H3-Image）不能直接用 ComfyUI 里普通的 NVFP4 主模型；必须使用顶栏「模型下载」里列出的 Tela 支持版本（Comfy-Org H3-Image INT8 convrot、Sfumato INT4 或 Sfumato NVFP4）。": "5. Image generation (H3-Image) cannot use ordinary NVFP4 main models from ComfyUI; use a Tela-supported version listed under \"Model downloads\" in the top bar (Comfy-Org H3-Image INT8 convrot, Sfumato INT4, or Sfumato NVFP4).",
      "5. 引擎区的「启动当前功能引擎」会启动当前功能选中的模型。点右边的选择框会打开「功能选择」：先选首尾帧 / 参考图 / 文生图 / 图生图 / 重绘 / 长视频 / 人物替换 / 场景替换 / 超分，再选具体模型版本；选版本只会切换当前功能和版本，不会自动启动，需要再点「启动当前功能引擎」。超分也会列在这里，可直接跳到超分功能并修改超分配置，但超分不需要启动生成引擎。模型配置未完成时，主按钮会变成「先完成模型配置」。": "5. \"Start current feature engine\" in the engine section starts the model selected for the current feature. Click the selector on the right to open \"Feature selection\": first choose First/Last frame / Reference / Text to image / Image edit / Redraw / Long video / Person replacement / Scene replacement / Upscale, then choose a specific model version; selecting a version only switches the current feature and version and does not start anything automatically, so you need to click \"Start current feature engine\" again. Upscaling is also listed here; you can jump directly to the Upscale feature and edit its configuration, but upscaling does not require starting the generation engine. When model configuration is incomplete, the main button changes to \"Complete model configuration first\".",
      "6步二采": "6-step two-stage",
      "8步二采": "8-step two-stage",
      "8步二采只把总步数设为 8；Tela 不会自动识别 8步 LoRA 的采样器和 Sigma 值。": "8-step two-stage only sets the total step count to 8; Tela does not automatically detect the sampler and Sigma values for an 8-step LoRA.",
      "按 1 → 2 → 3 选择功能和模型版本，再填写文件路径；保存后会检查文件。": "Follow 1 → 2 → 3 to select a feature and model version, then enter file paths; files are checked after saving.",
      "按步数": "By steps",
      "按步数：Tela 按步数和 shift 生成调度，步数必填": "By steps: Tela generates the schedule from the step count and shift; step count is required",
      "按步数调度需要填写步数": "Step-based scheduling requires a step count",
      "按步数调度需要填写步数，且必须是 1 到 2147483647 的整数。": "Step-based scheduling requires a step count, and it must be an integer from 1 to 2147483647.",
      "按步数生成": "Generate by steps",
      "按功能管理扩写 Skill；H3 固定结构不变，其余可选和额外要求由你调整。": "Manage Expansion Skills by feature; the fixed H3 structure stays unchanged, while the remaining optional and extra requirements are yours to adjust.",
      "按官方标准：字段、结构、标签、时间记法和原文保留规则不可修改，所有视频模式的扩写正文固定为英文（旁白、对白、招牌、画面文字等原文保留），标准 Skill FL2VA 偏好单镜头；自定义 Skill 可以调整内容、风格和镜头偏好，但不能改变正文语言。": "According to the official standard: fields, structure, tags, time notation, and source-preservation rules cannot be changed. For every video mode, expanded prompt prose is fixed to English (quoted narration, dialogue, signage, on-screen text, and other native-language content stays verbatim), and the standard Skill prefers a single shot for FL2VA. Custom Skills can adjust content, style, and shot preference, but cannot change the prose language.",
      "把 skill 的方法要求整理后粘贴在这里…": "Paste the skill's method requirements here after organizing them…",
      "把当前版本设为功能正在使用的版本": "Set the current version as the active version for this feature",
      "把视频或图片拖到这里加入列表": "Drag videos or images here to add them to the list",
      "把提示词整理成 H3 格式，并把口语化的素材引用改成正确标签（不新增内容）": "Format the prompt into H3 structure and replace casual references to media with the correct tags (without adding content)",
      "版本 / 来源": "Version / Source",
      "版本不存在": "Version not found",
      "版本类型": "Version type",
      "版本名称": "Version name",
      "保存并关闭": "Save and close",
      "保存并检查": "Save and check",
      "保存并通过检查后，新版本会自动设为当前版本。": "After saving and passing the check, the new version is automatically set as the current version.",
      "保存失败：Host 没有返回版本 ID": "Save failed: Host did not return a version ID",
      "保存位置：": "Save location: ",
      "保存遮罩": "Save mask",
      "保存只更新当前版本；要切换功能正在使用的版本，请点「设为当前」或页签旁的版本按钮。": "Saving only updates the current version; to switch the version used by the feature, click \"Set as active\" or the version button next to the tab.",
      "保存中…": "Saving…",
      "本地图片路径数组。当前消息带图时通常留空；修改之前生成的图片时传它的保存路径。": "Array of local image paths. Usually leave empty when the current message includes images; when editing a previously generated image, pass its saved path.",
      "笔刷大小": "Brush size",
      "必填；决定二采调度方式": "Required; determines the two-stage scheduling method",
      "必填；生成页的一采/二采拆分以此总步数为准": "Required; the stage 1/stage 2 split on the generation page uses this total step count",
      "必须使用绝对路径：": "An absolute path is required: ",
      "必须是 0 到 256 的整数": "Must be an integer from 0 to 256",
      "必需": "Required",
      "必选：请选择 6步二采、8步二采，或自定义总步数。": "Required: choose 6-step two-stage, 8-step two-stage, or a custom total step count.",
      "必选：Pika LoRA 配方选 Pika 二采；其他配方选其他 H3 二采。": "Required: choose Pika two-stage for the Pika LoRA recipe; choose other H3 two-stage for other recipes.",
      "编辑遮罩": "Edit mask",
      "标准 H3 的 rewrite sections 用英文；对白、歌词、画面可见文字保留原文，不翻译；对白使用 (S1) says <d>[语言] ...</d> 形式。": "Standard H3 rewrite sections use English; dialogue, lyrics, and on-screen text keep their original language and are not translated; dialogue uses the form (S1) says <d>[language] ...</d>.",
      "标准 H3 的首尾帧（含文生、首帧、尾帧）和参考图（Ref2VA，含参考图/视频/音频），可搭配 Pika 或其它兼容 LoRA；按模型总步数自由拆分（一采 + 二采 = 总步数）；普通音频生成。": "Standard H3 First/Last frame (including text-only, first frame, and last frame) and Reference (Ref2VA, including reference images/videos/audio), can be paired with Pika or other compatible LoRA; freely split by the model's total steps (stage 1 + stage 2 = total steps); standard audio generation.",
      "标准 H3 的首尾帧（文生、首帧、尾帧）和参考图（Ref2VA，含参考图/视频/音频），可搭配 Pika 或其它兼容 LoRA；按模型总步数自由拆分（一采 + 二采 = 总步数）；普通音频生成。": "Standard H3 First/Last frame (text-only, first frame, last frame) and Reference (Ref2VA, including reference images/videos/audio), can be paired with Pika or other compatible LoRA; freely split by the model's total steps (stage 1 + stage 2 = total steps); standard audio generation.",
      "标准 H3 提示词扩写": "Standard H3 prompt expansion",
      "并确认": " and confirm",
      "播放、查看、删除和合并已经保存的视频。": "Play, view, delete, and merge saved videos.",
      "不可用": "Unavailable",
      "不可用：": "Unavailable: ",
      "不能沿用参考视频原声：": "Cannot keep the reference video audio: ",
      "不是 .safetensors 文件": "Not a .safetensors file",
      "不需要覆盖默认值时留空即可": "Leave blank to use the default",
      "不需要填写步数、Sigma 或调度方案。更换底模或额外 LoRA 时仍使用同一套 Pika 调度。": "No need to enter steps, Sigma, or a scheduling plan. The same Pika schedule is used even when changing the base model or extra LoRA.",
      "不需要填写步数或 Sigma；潜空间放大器继续使用。": "No need to enter steps or Sigma; the latent upscaler is still used.",
      "不支持的画面比例：": "Unsupported aspect ratio: ",
      "步数": "Steps",
      "步数（必填；Tela 按步数和 shift 生成）": "Steps (required; Tela generates from steps and shift)",
      "步数（不填使用 Tela 默认值）": "Steps (leave blank to use the Tela default)",
      "步数必须是 1 到 2147483647 的整数": "Steps must be an integer from 1 to 2147483647",
      "采样参数（保存在这个版本里）": "Sampling parameters (saved in this version)",
      "采样方式（不填使用默认值 lcm）": "Sampler (leave blank to use the default lcm)",
      "采样方式（Pi-H3 DWD 使用 piflow）": "Sampler (Pi-H3 DWD uses piflow)",
      "参考视频的声音 ": "Reference video audio ",
      "参考视频没有声音": "The reference video has no audio",
      "参考视频没有声音；下面第一个额外音频是 <Audio 1>。": "The reference video has no audio; the first extra audio below is <Audio 1>.",
      "参考视频原声、生成音频或无音频": "Reference video audio, Generate audio, or No audio",
      "参考视频自带的声音会自动编号；需要另外上传声音时再添加。": "Audio built into a reference video is numbered automatically; add extra audio only when you need to upload additional sound.",
      "参考视频自带的声音会自动编号；这里只放你另外上传的音频": "Audio built into a reference video is numbered automatically; only put audio you upload separately here",
      "参考素材清单（输入槽号只用于理解用户说法，最终提示词必须使用规范标签）：\n": "Reference media manifest (input slot numbers are only for understanding user wording; the final prompt must use canonical tags):\n",
      "参考图 6 步 LoRA": "Reference image 6-step LoRA",
      "参考图尺寸还没读出来，稍等一下": "The reference image dimensions have not been read yet; please wait a moment",
      "参考图已更新": "Reference image updated",
      "参考图应是目标角色（照片、生成图或画过的帧均可），不要放原视频截图；按上传顺序对应 <Picture 1>…，可放 1–4 张。": "Reference images should show the target character (a photo, generated image, or drawn frame all work); do not use screenshots from the original video. They map to <Picture 1>… in upload order; 1–4 images can be used.",
      "参考图只支持图片": "Reference images only support images",
      "参考项 ": "Reference item ",
      "槽 ": "Slot ",
      "草稿已清空，但超分任务记录没清掉：": "Draft cleared, but upscale job records were not cleared: ",
      "插件固定约定": "Plugin-fixed conventions",
      "查看 Tela 工作台的说明": "View help for Tela Workbench",
      "查看引擎运行日志；启动或切换异常时先看这里。": "View engine runtime logs; check here first if starting or switching fails.",
      "超分（把已有视频或图片放大）": "Upscale (enlarge an existing video or image)",
      "超分不需要启动生成引擎": "Upscaling does not require starting the generation engine",
      "超分不需要启动生成引擎；直接选择超分模型版本和源视频或图片即可开始超分": "Upscaling does not require starting the generation engine; select an upscale model version and a source video or image to start upscaling",
      "超分功能还没有模型版本": "The Upscale feature has no model version yet",
      "超分还在使用显卡，等它完成后再开始长视频": "Upscaling is still using the GPU; wait for it to finish before starting Long video",
      "超分模型和超分 VAE 的倍率不一致（例如 x2 配 x4）": "The upscale model and upscale VAE scales do not match (for example, x2 with x4)",
      "超分使用独立的渲染进程，不需要启动生成引擎": "Upscaling uses a separate rendering process and does not require starting the generation engine",
      "撤销上一次提示词生成": "Undo the last prompt generation",
      "抽帧当底图（可选）": "Extract frame as base image (optional)",
      "从扫描结果选择（可选）": "Select from scan results (optional)",
      "从扫描结果中选择文件（也可以继续手动填写）": "Select a file from scan results (or keep entering it manually)",
      "打开超分模型配置": "Open Upscale model configuration",
      "打开模型配置，补全当前功能的模型文件": "Open model configuration to complete model files for the current feature",
      "打开模型下载地址": "Open model download links",
      "打开配置": "Open configuration",
      "大模型": "Main model",
      "大模型：用 Ref2VA 主模型，不要选 H3-Image": "Main model: use a Ref2VA main model, not H3-Image",
      "待确认": "Needs confirmation",
      "单个 Skill 的要求内容太长（最多约 30000 个字符）": "The requirements for a single Skill are too long (at most about 30000 characters)",
      "单个 Skill 最多 60 条要求": "A single Skill can have at most 60 requirements",
      "单条要求最多 4000 个字符": "A single requirement can have at most 4000 characters",
      "当前": "Current",
      "当前版本不能删除，请先切换到其他版本": "The current version cannot be deleted; switch to another version first",
      "当前版本未通过检查，请打开修改": "The current version failed validation; open it to edit",
      "当前版本需检查": "Current version needs checking",
      "当前参考素材不满足条件": "The current reference media does not meet the requirements",
      "当前调度方案按步数和 shift 生成 Sigma，不使用手填 Sigma。": "The current schedule generates Sigma from steps and shift; manually entered Sigma is not used.",
      "当前调度方案按步数运行，已填写的 Sigma 值会被忽略": "The current schedule runs by steps; entered Sigma values will be ignored",
      "当前调度方案使用手动 Sigma，步数会被忽略": "The current schedule uses manual Sigma; the step count will be ignored",
      "当前二采版本的步数方案无效，请先在模型配置的「二采总步数方案」里重新选择": "The step plan for the current two-stage version is invalid; reselect it in \"Two-stage total steps plan\" in model configuration first",
      "当前功能的模型配置未通过检查：": "The current feature's model configuration failed validation: ",
      "当前功能还没有满足启动条件。请打开对应版本的配置，补齐、修正或确认文件后再试。": "The current feature does not meet the startup requirements yet. Open the configuration for the relevant version, then complete, fix, or confirm the files and try again.",
      "当前还有任务或超分在使用显卡，等完成后再启动引擎": "A job or upscaling is still using the GPU; wait for it to finish before starting the engine",
      "当前还有生成任务或超分在使用显卡，等完成后再启动引擎": "A generation job or upscaling is still using the GPU; wait for it to finish before starting the engine",
      "当前环境没有可用的图片附件服务，无法读取消息里的图片": "This environment has no image attachment service available, so images in the message cannot be read",
      "当前模型": "Current model",
      "当前模型配置需要检查": "The current model configuration needs checking",
      "当前模型总步数无效": "The current model's total step count is invalid",
      "当前任务：": "Current job: ",
      "当前使用": "In use",
      "当前使用的 tela.exe。换了安装位置后可以直接选新的，保存后会自动重新检测。": "The tela.exe currently in use. If you change the installation location, you can select the new one directly; it will be detected again automatically after saving.",
      "当前使用哪个 Skill 仍在 AI 扩写旁的下拉中切换；这里负责新建和编辑。": "The active Skill is still switched from the dropdown next to AI expand; this area is for creating and editing Skills.",
      "当前为沿用原声模式，但提示词里出现了 (S1) 或 <d> 新对白标签": "The current mode is Keep original audio, but the prompt contains new-dialogue tags such as (S1) or <d>",
      "当前消息里的图片无法读取为本地文件": "Images in the current message cannot be read as local files",
      "当前页签": "Current tab",
      "当前页签没有可启动的模型；请切到首尾帧 / 参考图 / 长视频 / 人物替换 / 场景替换等功能": "The current tab has no model that can be started; switch to a feature such as First/Last frame / Reference / Long video / Person replacement / Scene replacement",
      "当前引擎不是图片模型；请先在图片页启动对应模型版本": "The current engine is not an image model; start the corresponding model version on the image page first",
      "当前引擎不是重绘模型；请先在「重绘」页启动对应 Ref2VA 模型版本": "The current engine is not a Redraw model; start the corresponding Ref2VA model version on the \"Redraw\" page first",
      "当前引擎一次只支持生成 1 张图片": "The current engine supports generating only 1 image at a time",
      "当前有任务运行，完成后再切换引擎": "A job is running; wait for it to finish before switching the engine",
      "当前有任务运行：可以编辑或保存未激活的版本；当前使用中的版本要等任务结束后才能修改；新版本也不会自动设为当前。": "A job is running: you can edit or save inactive versions; the version currently in use can only be edited after the job ends; new versions are not set as current automatically either.",
      "当前有任务运行：可以编辑或保存未激活的版本；新的版本不会自动设为当前，当前激活的版本要等任务结束后才能修改。": "A job is running: you can edit or save inactive versions; new versions are not set as current automatically, and the currently active version can only be edited after the job ends.",
      "当前有任务在运行，完成后再启动或切换引擎": "A job is running; wait for it to finish before starting or switching the engine",
      "当前有任务在运行，暂时不能切换或删除版本。": "A job is running; versions cannot be switched or deleted right now.",
      "当前有任务在运行：可以新增或修改非当前版本；切换版本和删除要先等任务结束。": "A job is running: you can add or edit non-current versions; switching and deleting versions must wait for the job to finish.",
      "当前有任务正在运行，完成后再启动或切换引擎": "A job is currently running; wait for it to finish before starting or switching the engine",
      "当前有任务正在运行，完成后再切换模型版本": "A job is currently running; wait for it to finish before switching model versions",
      "当前有任务正在运行，完成后再切换引擎": "A job is currently running; wait for it to finish before switching the engine",
      "当前有任务正在运行，完成后再删除模型版本": "A job is currently running; wait for it to finish before deleting model versions",
      "当前有任务正在运行，完成后再修改当前使用的模型版本": "A job is currently running; wait for it to finish before editing the model version in use",
      "当前有生成任务正在运行，完成后再切换引擎模型": "A generation job is currently running; wait for it to finish before switching engine models",
      "当前有生成任务正在运行，完成后再生成图片": "A generation job is currently running; wait for it to finish before generating images",
      "的模型版本：": " model version: ",
      "灯光与场景融合：保留 <Video 1> 的原始背景、环境和摄像机运动；让新人物的面部、皮肤、头发和服装的光线、高光、阴影和色调与场景自然匹配；替换应无缝覆盖全片。": "Lighting and scene integration: keep the original background, environment, and camera movement of <Video 1>; make the lighting, highlights, shadows, and color tone of the new character's face, skin, hair, and clothing match the scene naturally; the replacement should seamlessly cover the whole video.",
      "底图（canvas，没有 Picture 编号）": "Base image (canvas, no Picture number)",
      "底图尺寸无效": "Invalid base image dimensions",
      "点「自然语言模板」或「六段式模板」，然后按你的角色改一下描述": "Click \"Natural language template\" or \"Six-part template\", then adjust the description for your character",
      "点击打开 Tela 工作台；开关在顶部显存 / GPU 状态行右侧。": "Click to open Tela Workbench; the switch is on the right side of the top VRAM / GPU status row.",
      "点击画遮罩": "Click to draw a mask",
      "调度": "Schedule",
      "调度方案": "Schedule",
      "调度方案（必选）": "Schedule (required)",
      "调整遮罩叠加的显示透明度；不影响保存的遮罩": "Adjust the overlay opacity of the mask; does not affect the saved mask",
      "读取参考图尺寸…": "Reading reference image dimensions…",
      "读取模型配置失败：": "Failed to read model configuration: ",
      "读取失败：": "Read failed: ",
      "多段自动串行生成，最后拼成一条；使用首尾帧功能当前选中的 FL2VA 模型版本": "Multiple clips are generated automatically in sequence and merged into one at the end; uses the FL2VA model version currently selected for First/Last frame",
      "额外添加的音频": "Additionally added audio",
      "额外添加的音频 · 已放 ": "Additionally added audio · added ",
      "额外要求": "Extra requirements",
      "额外要求最多 20000 个字符": "Extra requirements can be at most 20000 characters",
      "额外音频（可选）": "Extra audio (optional)",
      "二采": "Two-stage",
      "二采版本使用 Pika H3 / 其他 H3 的视频模型，并额外需要潜空间放大器；不使用 DWD Adapter。": "The two-stage version uses a Pika H3 / Other H3 video model and additionally requires a latent upscaler; DWD Adapter is not used.",
      "二采倍率（相对一采）": "Two-stage scale (relative to stage 1)",
      "二采步数方案": "Two-stage step plan",
      "二采拆分 ": "Two-stage split ",
      "二采拆分（总步数 ": "Two-stage split (total steps ",
      "二采拆分格式应为“一采步数+二采步数”，例如 6+2": "The two-stage split format should be \"stage 1 steps + stage 2 steps\", for example 6+2",
      "二采的步数方案无效；请在模型配置的「二采步数方案」里选择 6步、8步或自定义步数": "The two-stage step plan is invalid; choose 6 steps, 8 steps, or custom steps in \"Two-stage step plan\" in model configuration",
      "二采配方": "Two-stage recipe",
      "二采尚未配置完整": "Two-stage configuration incomplete",
      "二采使用建议": "Two-stage usage recommendations",
      "二采是可选的模型类型；不需要时可以不创建、删除或改成其他类型。": "Two-stage is an optional model type; if you don't need it, you can choose not to create it, delete it, or change it to another type.",
      "二采已启用": "Two-stage enabled",
      "二采总步数方案": "Two-stage total steps plan",
      "二采总步数由上方方案决定；不需要覆盖默认值时留空即可": "The two-stage total step count is determined by the plan above; leave blank to avoid overriding the default",
      "反转": "Invert",
      "反转遮罩：编辑器同步反转预览，生成时 Tela 也会应用": "Invert mask: the editor preview inverts in sync, and Tela applies the inversion during generation",
      "返回上一步 (Ctrl+Z)": "Undo (Ctrl+Z)",
      "返回下一步 (Ctrl+Y)": "Redo (Ctrl+Y)",
      "放 model\\upscale_models\\。": "Place in model\\upscale_models\\.",
      "放 model\\vae\\；必须与 2x 模型匹配。": "Place in model\\vae\\; must match the 2x model.",
      "放参考图（1–4 张）": "Add reference images (1–4)",
      "放大已有视频或图片；不需要启动生成引擎，开始前若有引擎在运行则先停止。": "Enlarge an existing video or image; no need to start the generation engine, but stop the engine first if it is running.",
      "放目标帧（1–2 张）": "Add target frames (1–2)",
      "放弃并关闭": "Discard and close",
      "放弃并继续": "Discard and continue",
      "放弃当前修改并继续？": "Discard current changes and continue?",
      "放弃未保存的修改？": "Discard unsaved changes?",
      "放弃这个尚未保存的新版本": "Discard this unsaved new version",
      "放人物 / 场景 / 道具图或参考视频，走参考图管线。": "Add character / scene / prop images or reference videos to use the Reference pipeline.",
      "分段长文（每段以「片段1：」「片段2：」开头）": "Segmented script (each clip starts with 片段1： or 片段2：)",
      "风格": "Style",
      "Skill 列表": "Skill list",
      "Skill 名称": "Skill name",
      "Skill 名称不能为空": "Skill name cannot be empty",
      "改用自动": "Switch to Auto",
      "各功能和各功能下的模型版本；可以在这里新增、修改、删除或切换当前版本。": "Each feature and its model versions; add, edit, delete, or switch the current version here.",
      "根据提示词生成一张图片（H3-Image）。当用户想画图、生成照片、海报、插画、表情包等静态图片时使用。请先用你自己的语言能力把用户需求写成完整、具体的提示词（主体、动作、场景、构图、光线、风格、画幅等），不要只是原样转述用户的话。生成图会直接显示在聊天里并保存到 Tela 图片库；这个工具不会生成视频。默认 1:1、约 4MP。": "Generate one image (H3-Image) from a prompt. Use when the user wants to draw, generate photos, posters, illustrations, stickers, or other static images. First use your own language ability to turn the user's request into a complete, specific prompt (subject, action, scene, composition, lighting, style, aspect ratio, etc.); do not just repeat the user's words. The generated image is shown directly in the chat and saved to the Tela image library; this tool does not generate video. Default 1:1, about 4MP.",
      "根据文字指令修改已有图片（H3-Image 图生图）。当用户想改图、换背景、加删元素、调整风格或对刚生成的图片继续修改时使用。请先用你自己的语言能力写出完整、具体的修改提示词。若当前用户消息附带了图片，省略 images，工具会自动使用当前消息里的图片；修改之前生成的图片时，把那张图片的保存路径填进 images。最多 16 张参考图。": "Modify an existing image from text instructions (H3-Image image editing). Use when the user wants to edit an image, replace the background, add or remove elements, change the style, or keep editing a just-generated image. First use your own language ability to write a complete, specific edit prompt. If the current user message includes images, omit images and the tool will automatically use the images in the current message; when editing a previously generated image, put that image's saved path in images. Up to 16 reference images.",
      "更详细的模型说明见项目里的 docs/MODELS.md；Tela 官方支持清单：": "For more detailed model documentation, see docs/MODELS.md in the project; the official Tela support list:",
      "公共模型": "Public models",
      "功能选择": "Feature selection",
      "勾选后，会自动填满被遮罩完全围住的封闭空洞；取消勾选则保留这些空洞": "When checked, fully enclosed holes surrounded by the mask are filled automatically; when unchecked, those holes are kept",
      "勾选后作为要求发给 AI；名称和内容可以修改": "When checked, it is sent to the AI as a requirement; the name and content can be edited",
      "固定调度：Tela 默认 Pika 6步；采样方式 lcm；步数 6；CFG 1.0；shift 12/3。": "Fixed schedule: Tela default Pika 6 steps; sampler lcm; steps 6; CFG 1.0; shift 12/3.",
      "固定调度：Tela 默认 Pika 6步；二采总步数 6；采样方式 lcm；CFG 1.0；shift 12/3。": "Fixed schedule: Tela default Pika 6 steps; two-stage total steps 6; sampler lcm; CFG 1.0; shift 12/3.",
      "固定配方：采样方式 piflow；步数 ": "Fixed recipe: sampler piflow; steps ",
      "关闭时重绘整个遮罩区域": "When off, redraw the entire masked area",
      "官方重绘：Ref2VA 单张底图 + 降噪；结果保存在同一个 image 文件夹。": "Official Redraw: one Ref2VA base image + denoise; results are saved in the same image folder.",
      "管理版本": "Manage versions",
      "管理扩写 Skill": "Manage Expansion Skills",
      "管理扩写 Skill…": "Manage Expansion Skills…",
      "规范提示词": "Format prompt",
      "国内（hf-mirror）": "Domestic (hf-mirror)",
      "国外（Hugging Face）": "International (Hugging Face)",
      "还没有 Skill；点击右上角「＋ 新建 Skill」开始。": "No Skills yet; click \"＋ New Skill\" in the top-right corner to get started.",
      "还没有可选要求；可以添加，也可以只保留 H3 固定要求。": "No optional requirements yet; you can add some or keep only the fixed H3 requirements.",
      "还没有模型版本": "No model versions yet",
      "还没有配置这个文件": "This file is not configured yet",
      "还没有输出目录": "No output directory yet",
      "后续片段自动接上一段最后一帧，保持人物、场景、光线和动作连续。": "Subsequent clips automatically continue from the last frame of the previous clip, keeping characters, scene, lighting, and motion continuous.",
      "画笔": "Brush",
      "画笔和橡皮共用的大小；画布上的圆环会显示实际大小": "Size shared by the brush and eraser; the ring on the canvas shows the actual size",
      "画幅比例；省略时用 1:1。": "Aspect ratio; defaults to 1:1 when omitted.",
      "场景替换 · INT8（推荐）": "Scene replacement · INT8 (Recommended)",
      "场景替换 · NVFP4 · 仅 Blackwell": "Scene replacement · NVFP4 · Blackwell only",
      "人物替换 · INT8（推荐）": "Person replacement · INT8 (Recommended)",
      "人物替换 · NVFP4 · 仅 Blackwell": "Person replacement · NVFP4 · Blackwell only",
      "人物替换 / 场景替换的采样参数使用官方固定值；这里只配置模型文件。": "Person replacement / Scene replacement use official fixed sampling parameters; only model files are configured here.",
      "绘制遮罩": "Draw mask",
      "绘制遮罩后可用": "Available after drawing a mask",
      "或拖入": "or drag in",
      "基本信息": "Basic information",
      "继续编辑": "Continue editing",
      "检测到已有 tela 引擎在运行，且当前有任务进行中；完成后再切换模型": "An existing tela engine is running and a job is in progress; wait for it to finish before switching models",
      "检查通过后才能设为当前版本": "It can be set as the current version only after passing the check",
      "检查信息": "Validation details",
      "降噪": "Denoise",
      "降噪必须在 0 到 1 之间（不能为 0）": "Denoise must be between 0 and 1 (cannot be 0)",
      "仅 H3 固定要求": "Fixed H3 requirements only",
      "镜头标签和时间记法固定：[Shot 1] 无时间戳；后续用 [Shot N] At MM:SS.mmm, ...；切点严格递增并留在片长内。": "Shot tags and time notation are fixed: [Shot 1] has no timestamp; later shots use [Shot N] At MM:SS.mmm, ...; cut points strictly increase and stay within the video length.",
      "旧版本迁移的配置尚未确认": "The migrated legacy version configuration has not been confirmed",
      "旧配置待确认 · 请修改并确认": "Legacy configuration needs confirmation · Edit and confirm",
      "旧配置待确认，暂时不能提交": "Legacy configuration needs confirmation; submission is temporarily unavailable",
      "旧配置待确认：请在右侧「修改模型配置」里核对并勾选确认。": "Legacy configuration needs confirmation: verify it and check the confirmation box in \"Edit model configuration\" on the right.",
      "旧配置已经迁移，还需要在版本配置里确认。": "The legacy configuration has been migrated and still needs confirmation in the version configuration.",
      "旧配置已迁移，请在「修改配置」中核对并确认": "Legacy configuration migrated; verify and confirm in \"Modify configuration\"",
      "旧配置已迁移，我已核对这个版本的文件和参数，确认使用": "Legacy configuration migrated; I have verified this version's files and parameters and confirm using it",
      "旧配置已迁移，我已核对这个版本的文件和参数，确认使用。": "Legacy configuration migrated; I have verified this version's files and parameters and confirm using it.",
      "旧配置已迁移，需要确认": "Legacy configuration migrated; confirmation needed",
      "绝对路径（也可以从上面的候选里选择）": "Absolute path (or choose from the candidates above)",
      "开启": "On",
      "开始超分前请先停止生成引擎": "Stop the generation engine before starting upscaling",
      "开始改图": "Start image editing",
      "可留空": "Can be left blank",
      "可选，约多少百万像素，有效范围 0.1 到 16，默认 4；省略比例时按参考图比例计算。": "Optional, approximate megapixels, valid range 0.1 to 16, default 4; when aspect ratio is omitted, calculated from the reference image's aspect ratio.",
      "可选，约多少百万像素，有效范围 0.1 到 16，默认 4。": "Optional, approximate megapixels, valid range 0.1 to 16, default 4.",
      "可选输出比例；省略时跟随第一张参考图（未知尺寸时由引擎决定）。": "Optional output aspect ratio; when omitted, follows the first reference image (the engine decides if dimensions are unknown).",
      "可选要求": "Optional requirements",
      "可选种子，-1 表示随机；省略也随机。": "Optional seed; -1 means random; omitting it also randomizes.",
      "可选组件": "Optional components",
      "可用": "Available",
      "可直接粘贴 skill 要求": "You can paste skill requirements directly",
      "扩张": "Expand",
      "扩张必须是 0 到 256 的整数": "Expansion must be an integer from 0 to 256",
      "例如 12/3": "For example, 12/3",
      "例如：真实感增强提示词扩写": "For example: realistic enhancement prompt expansion",
      "例如：Pika H3、Pi-H3 1.5（DWD）": "For example: Pika H3, Pi-H3 1.5 (DWD)",
      "连接超时": "Connection timed out",
      "连续出图可用于抽卡，建议种子随机": "Continuous generation can be used for gacha sampling; a random seed is recommended",
      "聊天生图 / 改图能力当前不可用：": "Chat image generation / editing capability is currently unavailable: ",
      "聊天生图 / 改图能力当前已关闭。点击开启；不会启动引擎。": "Chat image generation / editing capability is currently off. Click to turn it on; the engine is not started.",
      "聊天生图 / 改图能力当前已开启。点击关闭；不会停止引擎。": "Chat image generation / editing capability is currently on. Click to turn it off; the engine is not stopped.",
      "聊天生图/改图工具注册失败": "Failed to register chat image generation/editing tools",
      "留空或 -1 每次随机；填数字固定可复现": "Leave blank or use -1 for random each time; enter a number for a fixed, reproducible result",
      "留空自动用「图生图-月日-时分」命名": "Leave blank to name it automatically as \"image-to-image-MMDD-HHmm\"",
      "留空自动用「重绘-月日-时分」命名": "Leave blank to name it automatically as \"redraw-MMDD-HHmm\"",
      "六段式模板": "Six-part template",
      "路径不是文件": "Path is not a file",
      "没有参考视频": "No reference video",
      "没有返回结果": "No result returned",
      "没有可编辑的版本": "No editable version",
      "没有可编辑的模型版本。": "No editable model version.",
      "没有可用的图片：请把图片附在当前消息里，或在 images 里传图片路径": "No images available: attach images to the current message or pass image paths in images",
      "没有扫描到候选；可手动填写": "No candidates found by scanning; you can enter one manually",
      "没有添加 LoRA。": "No LoRA added.",
      "没有找到「片段1：」「片段2：」这样的分段标记": "No clip markers such as \"片段1：\" or \"片段2：\" were found",
      "每段总时长必须匹配该段时长；参考标签保持一致；优先具体视觉和声音细节；使用关键帧时说明衔接。": "Each clip's total duration must match the duration specified for that clip; keep reference tags consistent; prefer concrete visual and sound details; when using keyframes, describe the transitions.",
      "每个 LoRA 单独填写路径；不需要就留空。": "Enter a path for each LoRA separately; leave blank if not needed.",
      "每个版本保存完整的模型文件路径、LoRA 和采样参数。切换版本后，引擎会在下次生成前自动重启。": "Each version stores complete model file paths, LoRA, and sampling parameters. After switching versions, the engine restarts automatically before the next generation.",
      "每个功能至少保留一个 Skill": "Each feature must keep at least one Skill",
      "每个功能至少保留一个扩写 Skill": "Each feature must keep at least one Expansion Skill",
      "每个镜头写清构图、主体、环境、动作、摄影机、声音和参考内容出现位置；避免情节概述、未定义参考标签和时长不匹配。": "For each shot, clearly describe composition, subject, environment, action, camera, sound, and where referenced content appears; avoid plot summaries, undefined reference tags, and duration mismatches.",
      "每个片段的镜头标签和时间记法固定：[Shot 1] 无时间戳；后续用 [Shot N] At MM:SS.mmm, ...；切点严格递增并留在当前片段时长内。": "Shot tags and time notation for each clip are fixed: [Shot 1] has no timestamp; later shots use [Shot N] At MM:SS.mmm, ...; cut points strictly increase and stay within the current clip's duration.",
      "每个片段使用 H3 三段式字段名与顺序：integrated_multimodal_description → overall_soundscape → non_diegetic_music。": "Each clip uses the H3 three-part field names and order: integrated_multimodal_description → overall_soundscape → non_diegetic_music.",
      "每个已填参考槽会显示引用标签；AI 扩写会收到同一份清单。": "Each filled reference slot shows its reference tag; AI expand receives the same manifest.",
      "描述目标画面，例如：把这张照片重绘成更清晰的 35mm 纪实摄影风格": "Describe the target image, for example: redraw this photo in a clearer 35mm documentary photography style",
      "描述要改什么，例如：把参考图里的外套换成红色，背景保持不变；可用 <Picture 1> 指代参考图": "Describe what to change, for example: change the jacket in the reference image to red while keeping the background unchanged; you can use <Picture 1> to refer to the reference image",
      "模型、VAE 和倍率由当前超分版本": "The model, VAE, and scale are determined by the current upscale version",
      "模型版本": "Model version",
      "模型版本：": "Model version: ",
      "模型地址已经单独整理到顶栏「模型下载」：每个文件都有国内（HF 镜像）和国外（Hugging Face）两个直链，按功能分组。": "Model links have been collected separately under \"Model downloads\" in the top bar: each file has both a domestic (HF mirror) and an international (Hugging Face) direct link, grouped by feature.",
      "模型类型": "Model type",
      "模型目录扫描在「修改模型配置」页顶部：自动扫描 Tela 模型目录，也可以添加 ComfyUI 模型目录并重新扫描；这里仍只保存 tela.exe。每个模型版本都会保存自己需要的绝对路径，换模型时直接修改对应版本即可。": "Model directory scanning is at the top of the \"Edit model configuration\" page: the Tela model directory is scanned automatically, and you can also add a ComfyUI model directory and rescan; this page still saves only tela.exe. Each model version stores the absolute paths it needs, so to change models, just edit the corresponding version.",
      "模型配置检查未通过": "Model configuration check failed",
      "模型配置未通过，暂时不能提交": "Model configuration failed; submission is temporarily unavailable",
      "模型配置未通过检查，本次没有保存；请补齐必填项或修正错误后再保存。": "Model configuration failed validation and was not saved; complete required fields or fix the errors, then save again.",
      "模型配置未通过检查，不能保存": "Model configuration failed validation and cannot be saved",
      "模型配置未通过检查，未保存；请修正后再试。": "Model configuration failed validation and was not saved; fix it and try again.",
      "模型配置未完成 · 请先完成配置": "Model configuration incomplete · Complete model configuration first",
      "模型配置文件无法解析：": "Cannot parse model configuration file: ",
      "模型配置已保存，并设为当前版本。": "Model configuration saved and set as the current version.",
      "模型配置已保存；当前有任务在运行，稍后可设为当前版本。": "Model configuration saved; a job is running now, so it can be set as the current version later.",
      "模型文件 · 版本 · 参数": "Model files · Version · Parameters",
      "模型文件由上游发布，插件不附带。每个模型都同时列出国内（hf-mirror.com 镜像）和国外（Hugging Face）直链，两边是同一个文件。文件名不要改。也可以去魔搭上自行下载。": "Model files are published upstream and are not bundled with the plugin. Each model lists both domestic (hf-mirror.com mirror) and international (Hugging Face) direct links, which point to the same file. Do not rename the files. You can also download them yourself from ModelScope.",
      "模型文件在页签栏右侧的「修改模型配置」里逐个选择": "Select model files one by one under \"Edit model configuration\" on the right side of the tab bar",
      "模型下载地址：国内 HF 镜像 / 国外 Hugging Face；含 H3-Image 兼容说明": "Model download links: domestic HF mirror / international Hugging Face; includes H3-Image compatibility notes",
      "目标帧 ": "Target frame ",
      "目标帧只支持图片": "Target frames only support images",
      "配置检查通过后才能设为当前版本。": "The version can be set as current only after passing the configuration check.",
      "配置检查未通过": "Configuration check failed",
      "配置决定": " configuration",
      "配置未通过检查；请保存后再查看具体问题。": "The configuration failed validation; save it, then view the specific issues.",
      "配置文件顶层必须是对象": "The configuration file top level must be an object",
      "配置已保存，之后可以在这个功能点「设为当前」。": "Configuration saved; you can click \"Set as active\" for this feature later.",
      "配置异常": "Configuration error",
      "普通的 ComfyUI / Comfy-Org NVFP4 H3-Image 主模型不能用于 Tela。例如 ": "Ordinary ComfyUI / Comfy-Org NVFP4 H3-Image main models cannot be used with Tela. For example, ",
      "其他 H3": "Other H3",
      "其他 H3 二采（按步数 / Sigma）": "Other H3 two-stage (by steps / Sigma)",
      "其他 H3 二采按下方总步数方案和采样参数运行。": "Other H3 two-stage runs using the total steps plan and sampling parameters below.",
      "其他模型": "Other models",
      "启动当前功能引擎": "Start current feature engine",
      "迁移待确认": "Migration confirmation needed",
      "前往首尾帧": "Go to First/Last frame",
      "潜空间放大器": "Latent upscaler",
      "潜空间放大器必须放在 ": "The latent upscaler must be placed in ",
      "潜空间放大器文件不存在：": "Latent upscaler file not found: ",
      "切换": "Switch ",
      "切换步数会自动把 DWD Adapter 路径替换成对应的 2step / 4step 文件。": "Switching steps automatically replaces the DWD Adapter path with the corresponding 2step / 4step file.",
      "切换到当前功能的模型": "Switch to the current feature's model",
      "切换到英文 / Switch to English": "切换到英文 / Switch to English",
      "切换到中文 / Switch to Chinese": "Switch to Chinese",
      "清空": "Clear",
      "清空工作台里的草稿？": "Clear the draft in Tela Workbench?",
      "清空工作台里填写的草稿（不会动配置和已生成的文件）": "Clear the draft entered in Tela Workbench (configuration and generated files are unaffected)",
      "请打开配置检查": "Please open the configuration check",
      "请确认文件变体与当前页面匹配：首尾帧用 FL2VA，参考图用 Ref2VA（LoRA 变体不会自动拦截）。": "Make sure the file variant matches the current page: First/Last frame uses FL2VA, Reference uses Ref2VA (LoRA variants are not checked automatically).",
      "请确认这些无法从文件名判断角色的文件：": "Confirm these files whose roles cannot be determined from their filenames:",
      "请确认这些无法从文件名确认角色的文件：": "Confirm these files whose roles cannot be confirmed from their filenames:",
      "请稍候": "Please wait",
      "请提供图片提示词": "Provide an image prompt",
      "请填写模型版本名称": "Enter a model version name",
      "请先保存当前修改": "Save your current changes first",
      "请先上传": "Upload ",
      "请先上传底图": "Upload a base image first",
      "请先上传底图，再编辑遮罩": "Upload a base image first, then edit the mask",
      "请先填写模型版本名称，例如 Pika H3 或 Pi-H3 1.5（DWD）。": "Enter a model version name first, for example Pika H3 or Pi-H3 1.5 (DWD).",
      "请先写图片提示词": "Write an image prompt first",
      "请先选择调度方案": "Select a schedule first",
      "请先选择调度方案：按步数或手动 Sigma。": "Select a schedule first: by step count or manual Sigma.",
      "请先选择调度方案。": "Select a schedule first.",
      "请先选择二采配方": "Select a two-stage recipe first",
      "请先选择二采配方：Pika 二采或其他 H3 二采。": "Select a two-stage recipe first: Pika two-stage or other H3 two-stage.",
      "请先选择二采总步数方案：6步二采、8步二采或自定义。": "Select a two-stage total steps option first: 6-step two-stage, 8-step two-stage, or custom.",
      "请先在“模型文件”里选择 DWD Adapter（文件名需包含 2step 或 4step），再切换 2 步 / 4 步。": "Select a DWD Adapter under “Model files” first (the filename must contain 2step or 4step), then switch between 2-step / 4-step.",
      "请先在“模型文件”里选择文件名包含 2step 或 4step 的 DWD Adapter。": "Select a DWD Adapter whose filename contains 2step or 4step under “Model files” first.",
      "请先在「修改模型配置」里补全或修正模型文件和采样参数；当前还不能生成。": "Complete or fix the model files and sampling parameters in “Edit model configuration” first; generation is not available yet.",
      "请先在底图上画遮罩": "Draw a mask on the base image first",
      "请先在右侧「修改模型配置」里配置图片模型（H3-Image 或 Ideogram 4.6 主模型、文本编码器和图片 VAE）": "Configure the image model in “Edit model configuration” on the right first (H3-Image or Ideogram 4.6 main model, text encoder, and Image VAE)",
      "请先在右侧「修改模型配置」里配置重绘模型（Ref2VA 主模型、文本编码器和图片 VAE）": "Configure the redraw model in “Edit model configuration” on the right first (Ref2VA main model, text encoder, and Image VAE)",
      "请选择调度方案": "Select a schedule",
      "请选择调度方案：按步数或手动 Sigma": "Select a schedule: by step count or manual Sigma",
      "请选择二采配方：Pika 二采 或 其他 H3 二采": "Select a two-stage recipe: Pika two-stage or other H3 two-stage",
      "请选择二采配方：Pika 二采或 其他 H3 二采": "Select a two-stage recipe: Pika two-stage or other H3 two-stage",
      "请选择二采总步数方案：6步二采、8步二采，或自定义步数": "Select a two-stage total steps option: 6-step two-stage, 8-step two-stage, or custom steps",
      "取消新增": "Cancel new",
      "取消新增失败，请重试。": "Failed to cancel the new version; try again.",
      "全选本页": "Select all on this page",
      "任务运行中，完成后再切换当前版本": "A job is running; switch the current version after it finishes",
      "任务运行中，完成后再删除版本": "A job is running; delete the version after it finishes",
      "任务运行中，暂不能切换。": "A job is running; switching is not available right now.",
      "任务运行中，暂不能切换版本；可以继续查看或修改模型配置。": "A job is running; versions cannot be switched right now. You can still view or edit model configuration.",
      "如有专用采样方案，请在下方「Sigma 值」按该 LoRA 的说明填写（8步对应 9 个值）。": "If there is a dedicated sampling schedule, enter it under “Sigma values” below according to the LoRA's instructions (8 steps correspond to 9 values).",
      "扫描结果只是候选；选中后才会填入模型路径，仍要「保存并检查」。": "Scan results are only candidates; the model path is filled in only after you select one, and you still need to click “Save and check”.",
      "扫描目录": "Scan directories",
      "删除版本": "Delete version",
      "删除模型版本": "Delete model version",
      "删除这个 Skill": "Delete this Skill",
      "删除这个模型版本（不会删除磁盘文件）": "Delete this model version (disk files are not deleted)",
      "删除这个片段": "Delete this clip",
      "上传后没有返回文件路径": "No file path was returned after upload",
      "上次会话遗留的超分进程，仍在运行（结束后文件会出现在视频库或图片库）": "An upscale process left over from the previous session is still running (the file will appear in the Video library or Image library when it finishes)",
      "上次会话遗留的超分进程已结束，但没有生成输出文件": "The upscale process left over from the previous session has ended, but no output file was generated",
      "上次会话遗留的超分进程已结束，但输出文件不完整，已删除": "The upscale process left over from the previous session has ended, but the output file is incomplete and has been deleted",
      "上次会话遗留的超分进程已结束，但无法验证输出完整性，文件已保留（请确认 ffprobe 或人工检查）": "The upscale process left over from the previous session has ended, but output integrity could not be verified, so the file was kept (check with ffprobe or by hand)",
      "上次会话遗留的超分已完成，文件在视频库或图片库": "The upscale left over from the previous session has completed; the file is in the Video library or Image library",
      "设为当前": "Set as active",
      "生成的图片": "Generated image",
      "生成时选择一采/二采步数，二者相加必须等于总步数；每步 sigma 由 Tela 自动生成。潜空间放大器请选择 latent_upscale_models 目录下的 .safetensors；其它基础文件可选择本页 Pika 版本所使用的相同文件。": "At generation, choose the stage 1/stage 2 step counts; they must add up to the total steps; Tela generates the sigma for each step automatically. For the Latent upscaler, select a .safetensors file in the latent_upscale_models directory; for other base files, you can select the same files used by the Pika version on this page.",
      "生成音频（Tela generate）；新对白用 (S1) 和 <d> 标签，音色参考用 <Audio N>。": "Generate audio (Tela generate); use (S1) and <d> tags for new dialogue, and <Audio N> for voice reference.",
      "生成音频或无音频": "Generate audio or no audio",
      "生成引擎正在启动或切换，等它完成后再开始超分": "The generation engine is starting or switching; wait for it to finish before starting upscaling",
      "生成遮罩失败": "Failed to generate mask",
      "H3-Image 生图必须使用 Tela 支持的 H3-Image 模型；普通的 ComfyUI / Comfy-Org NVFP4 H3-Image 主模型不能用于 Tela。Ideogram 4.6 使用 ideogram_4.6_int8_convrot + qwen3vl_8b_int8_convrot + flux2-vae。NVFP4 只支持 Blackwell 显卡。": "H3-Image generation must use an H3-Image model supported by Tela; regular ComfyUI / Comfy-Org NVFP4 H3-Image main models cannot be used with Tela. Ideogram 4.6 uses ideogram_4.6_int8_convrot + qwen3vl_8b_int8_convrot + flux2-vae. NVFP4 only supports Blackwell GPUs.",
      "使用当前功能选中的模型版本启动引擎": "Start the engine with the model version selected for the current feature",
      "使用当前扩写 Skill 做 AI 扩写。使用 DSH 默认对话模型（不是 Tela 视频引擎模型）；要更换请修改 DSH 官方配置后重启。": "Use the current Expansion Skill for AI expand. Uses the default DSH chat model (not the Tela video engine model); to change it, edit the official DSH configuration and restart.",
      "是空文件": " is an empty file",
      "适合其他 H3 或没有固定 Sigma 的 LoRA；必须填写步数。": "For other H3 or LoRAs without a fixed Sigma; the step count is required.",
      "适合自带 Sigma 列表的 LoRA 或 H3 底模；请填写下方 Sigma 值。": "For LoRAs or H3 base models that come with their own Sigma list; enter the Sigma values below.",
      "适应": "Fit",
      "收起": "Collapse",
      "手动 Sigma": "Manual Sigma",
      "手动 Sigma 需要填写 Sigma 值列表": "Manual Sigma requires a Sigma value list",
      "手动 Sigma 需要填写 Sigma 值列表。": "Manual Sigma requires a Sigma value list.",
      "手动 Sigma：按下方 Sigma 运行，步数由列表长度决定": "Manual Sigma: run with the Sigma values below; the step count is determined by the list length",
      "手动模式必填": "Required in manual mode",
      "手动帧数会按 17n+5 对齐为 ": "Manual frame count will be aligned to 17n+5 as ",
      "首尾帧 6 步 LoRA": "First/Last frame 6-step LoRA",
      "输出无音频（Tela none）。": "Output without audio (Tela none).",
      "输入": "Input",
      "输入槽 ": "Input slot ",
      "输入完整路径": "Enter the full path",
      "输入总步数（≥2）；下方调度可留空，Sigma 留空时 Tela 按总步数自动生成。": "Enter the total steps (≥2); the schedule below can be left blank; when Sigma is blank, Tela generates it automatically from the total steps.",
      "随机": "Random",
      "缩放": "Zoom",
      "套用模板": "Apply template",
      "提交任务将启动引擎，需要等待几秒": "Submitting the job will start the engine; wait a few seconds",
      "提交任务将切换并重启引擎，需要等待几秒": "Submitting the job will switch and restart the engine; wait a few seconds",
      "提交任务将重启引擎加载最新配置，需要等待几秒": "Submitting the job will restart the engine to load the latest configuration; wait a few seconds",
      "提取这条视频的最后一帧，在首尾帧功能新建一个镜头并填成首帧": "Extract the last frame of this video and create a new shot in First/Last frame, filling it in as the first frame",
      "提示词": "Prompt",
      "扩写 Skill": "Expansion Skill",
      "扩写 Skill ID 重复：": "Duplicate Expansion Skill ID: ",
      "扩写 Skill：": "Expansion Skill: ",
      "扩写 Skill 的修改还没有保存。": "Changes to the Expansion Skill have not been saved.",
      "扩写 Skill 还在读取，请稍后再试": "Expansion Skills are still loading; try again later",
      "扩写 Skill 列表格式不正确": "Invalid Expansion Skill list format",
      "扩写 Skill 名称最多 80 个字符": "Expansion Skill names can be at most 80 characters",
      "扩写 Skill 内容不完整": "Expansion Skill content is incomplete",
      "扩写 Skill 已保存": "Expansion Skill saved",
      "扩写 Skill 最多 120 个": "At most 120 Expansion Skills",
      "提示词管理": "Prompt management",
      "提示词规则：": "Prompt rules:",
      "提示词里仍有“参考视频N / 槽N / 下面第一个音频”这类界面说法，Tela 只识别引用标签": "The prompt still contains UI wording such as “Reference video N / Slot N / the first audio below”; Tela only recognizes reference tags",
      "提示词引用了不存在的标签 ": "The prompt references a non-existent tag ",
      "提醒：NVFP4 H3-Image 主模型只能用 Tela 支持清单里的 Sfumato 版本；普通 ComfyUI / Comfy-Org NVFP4 H3-Image 主模型不能用于 Tela。": "Note: NVFP4 H3-Image main models can only use the Sfumato version in Tela's supported list; regular ComfyUI / Comfy-Org NVFP4 H3-Image main models cannot be used with Tela.",
      "添加 ComfyUI 目录…": "Add ComfyUI directory…",
      "添加 LoRA": "Add LoRA",
      "添加参考图": "Add reference image",
      "添加参考图方框": "Add reference image box",
      "添加目标帧": "Add target frame",
      "添加文件": "Add file",
      "填写当前功能的模型版本；必填项未补齐时不能保存，可以返回模型配置主页。": "Fill in the model version for the current feature; you cannot save until required fields are complete, and you can return to the model configuration home page.",
      "填写时数量必须等于上方总步数加一，否则不能保存。": "The number of entries must equal the total steps above plus one; otherwise you cannot save.",
      "同时添加了额外音频": "Extra audio was also added",
      "同一功能下的 Skill 名称不能重复：": "Skill names within the same feature cannot be duplicated: ",
      "同一功能下的模型版本名称不能重复：": "Model version names within the same feature cannot be duplicated: ",
      "同一功能下的扩写 Skill 名称不能重复：": "Expansion Skill names within the same feature cannot be duplicated: ",
      "透明度": "Opacity",
      "图片 VAE · 官方备用（2D）": "Image VAE · official fallback (2D)",
      "图片 VAE · 推荐（2D）": "Image VAE · recommended (2D)",
      "图片 VAE：H3 图片 VAE，不要选视频或音频 VAE": "Image VAE: H3 image VAE; do not select a video or audio VAE",
      "图片比例无效": "Invalid image aspect ratio",
      "图片尺寸格式不对，应为 宽x高": "Invalid image size format; expected width x height",
      "图片读取失败": "Failed to read image",
      "图片工具执行失败": "Image tool failed",
      "图片库是空的，先出图或拖入图片": "The Image library is empty; generate an image or drag one in first",
      "图片模式只支持 AI 扩写": "Image mode only supports AI expand",
      "图片配置检查失败": "Image configuration check failed",
      "图片配置异常": "Image configuration error",
      "图片生成还在占用引擎，等它完成后再开始长视频": "Image generation is still using the engine; wait for it to finish before starting Long video",
      "图片生成接口没有返回可用的图片文件": "The image generation API did not return a usable image file",
      "图片生成失败 HTTP ": "Image generation failed HTTP ",
      "图片文件夹还没有创建": "The image folder has not been created yet",
      "图片无法显示": "Image unavailable",
      "图片已生成，但当前环境没有图片附件服务，无法在聊天里嵌入显示。": "The image was generated, but this environment has no image attachment service, so it cannot be embedded and shown in chat.",
      "图片已生成，但无法在聊天里嵌入显示：": "The image was generated, but it cannot be embedded in chat: ",
      "图生图/改图需要视频 VAE 来编码参考图；只做纯文字生图可以留空。": "Image edit requires a Video VAE to encode the reference image; leave it blank for text-only image generation.",
      "完整的改图提示词。根据上下文补全具体细节。": "A complete image editing prompt. Fill in specific details based on the context.",
      "完整的图片提示词。根据上下文补全具体细节，而不是直接复制用户原话。": "A complete image prompt. Fill in specific details based on the context rather than copying the user's words verbatim.",
      "未保存": "Unsaved",
      "未命名": "Unnamed",
      "未命名版本": "Unnamed version",
      "未配置": "Not configured",
      "未启动": "Not started",
      "未上传": "Not uploaded",
      "未添加": "Not added",
      "未通过检查": "Check not passed",
      "未找到（请先安装 tela）": "Not found (install tela first)",
      "未知功能": "Unknown feature",
      "未知功能：": "Unknown feature: ",
      "文件": "File",
      "文件不存在或无法访问": "File does not exist or cannot be accessed",
      "文件不可用": "File unavailable",
      "文件角色不匹配": "File role mismatch",
      "文件角色无法确认": "File role cannot be confirmed",
      "文件为空或损坏": "File is empty or corrupted",
      "文件无法读取": "File cannot be read",
      "文件无效": "Invalid file",
      "文生图 / 图生图只能用：Comfy-Org 的 H3-Image INT8 convrot、Sfumato 的 INT4/W4A8，或 Sfumato 的 NVFP4（仅 Blackwell）。重绘使用 Ref2VA + 图片 VAE，不要选成 H3-Image。": "Text to image / Image edit can only use: Comfy-Org's H3-Image INT8 convrot, Sfumato's INT4/W4A8, or Sfumato's NVFP4 (Blackwell only). Redraw uses Ref2VA + Image VAE; do not select H3-Image.",
      "无": "None",
      "无法从 DWD 适配器文件名识别步数；Pi-H3 1.5 请选择文件名包含 2step 或 4step 的适配器。": "Cannot determine the step count from the DWD adapter filename; for Pi-H3 1.5, select an adapter whose filename contains 2step or 4step.",
      "无法从文件名确认这是 FL2VA 主模型": "Cannot confirm from the filename that this is an FL2VA main model",
      "无法从文件名确认这是 Minimax H3 潜空间放大器": "Cannot confirm from the filename that this is a Minimax H3 Latent upscaler",
      "无法从文件名确认这是 MiniMax-H3 视频 VAE": "Cannot confirm from the filename that this is a MiniMax-H3 Video VAE",
      "无法从文件名确认这是 MiniMax-H3 图片 VAE": "Cannot confirm from the filename that this is a MiniMax-H3 Image VAE",
      "无法从文件名确认这是 MiniMax-H3 音频 VAE": "Cannot confirm from the filename that this is a MiniMax-H3 Audio VAE",
      "无法从文件名确认这是 MiniMax-H3-Image 主模型": "Cannot confirm from the filename that this is a MiniMax-H3-Image main model",
      "无法从文件名确认这是 pi-H3 DWD Adapter": "Cannot confirm from the filename that this is a pi-H3 DWD Adapter",
      "无法从文件名确认这是 Qwen3-VL 文本编码器": "Cannot confirm from the filename that this is a Qwen3-VL text encoder",
      "无法从文件名确认这是 Ref2VA 主模型": "Cannot confirm from the filename that this is a Ref2VA main model",
      "无法从文件名确认这是 RelayVSR 或 SeedVR2 超分模型": "Cannot confirm from the filename that this is a RelayVSR or SeedVR2 upscale model",
      "无法从文件名确认这是 RelayVSR 或 SeedVR2 的配套 VAE": "Cannot confirm from the filename that this is the companion VAE for RelayVSR or SeedVR2",
      "无法从文件名确认这是 Viggle Remake Edit 模型": "Cannot confirm from the filename that this is a Viggle Remake Edit model",
      "无法从文件名确认这是 Viggle Remake Swap 模型": "Cannot confirm from the filename that this is a Viggle Remake Swap model",
      "无法打开模型配置": "Cannot open model configuration",
      "无法读取 safetensors 文件头": "Cannot read the safetensors header",
      "无法读取视频信息": "Cannot read video information",
      "无法检测参考视频有没有声音": "Cannot detect whether the reference video has audio",
      "无法确认角色": "Cannot confirm role",
      "无法确认文件角色，请确认是否使用此文件": "Cannot confirm the file role; confirm whether to use this file",
      "无法确认这个文件的角色": "Cannot confirm the role of this file",
      "无需启动引擎；选版本只切功能。": "No need to start the engine; selecting a version only switches the feature.",
      "下载 tela 安装包失败": "Failed to download the tela installer",
      "下载 tela 安装包失败（已尝试 ": "Failed to download the tela installer (tried ",
      "下载超时": "Download timed out",
      "下载地址": "Download URL",
      "下载生成的图片失败：HTTP ": "Failed to download the generated image: HTTP ",
      "下载中（备用镜像）": "Downloading (backup mirror)",
      "先上传底图": "Upload a base image first",
      "先上传底图，再绘制遮罩": "Upload a base image first, then draw the mask",
      "先完成模型配置": "Complete model configuration first",
      "先完成模型配置：点右侧「修改模型配置」填写模型文件。": "Complete model configuration first: click “Edit model configuration” on the right and fill in the model files.",
      "先选一套": "Select a set first",
      "先选择要超分的文件": "Select the file to upscale first",
      "先在下面选择或拖入视频或图片": "Select or drag a video or image below first",
      "向遮罩外围扩张的像素数（0–256）": "Number of pixels to expand outward from the mask edge (0–256)",
      "橡皮": "Eraser",
      "写清这条要求": "Describe this requirement clearly",
      "新 Skill": "New Skill",
      "新建 ": "New ",
      "新建的版本需要选择模型文件并通过检查后，才能在生成时使用。": "A new version can be used for generation only after you select model files and it passes the check.",
      "新模型版本": "New model version",
      "新增版本或修改后，都要先通过必填项和文件检查才能保存；取消不会留下空版本。": "Whether adding or modifying a version, it must first pass the required-field and file checks before saving; canceling leaves no empty version.",
      "修改": "Edit",
      "修改超分模型配置…": "Edit upscale model configuration…",
      "修改 Skill 后请点保存并关闭。": "After modifying the Skill, click Save and close.",
      "修改模型配置": "Edit model configuration",
      "修改模型配置：模型文件、版本和采样参数": "Edit model configuration: model files, version, and sampling parameters",
      "修改模型配置…": "Edit model configuration…",
      "修改配置": "Modify configuration",
      "需要确认": "Needs confirmation",
      "需要确认文件": "Files needing confirmation",
      "需要先绘制遮罩": "Draw a mask first",
      "选版本不启动，选好后点启动按钮。": "Selecting a version does not start it; after selecting, click the Start button.",
      "选择 ": "Select ",
      "选择 AI 扩写使用的扩写 Skill（当前：": "Select the Expansion Skill used for AI expand (current: ",
      "选择 ComfyUI 的 models 模型目录": "Select the ComfyUI models directory",
      "选择超分功能 · ": "Select the Upscale feature · ",
      "选择功能和模型版本": "Select feature and model version",
      "选择视频或图片文件": "Select a video or image file",
      "选择图片": "Select image",
      "选择文件": "Select file",
      "选择文件夹": "Select folder",
      "选择要启动的功能和模型版本（当前：": "Select the feature and model version to start (current: ",
      "选择这张图片": "Select this image",
      "选择中…": "Selecting…",
      "沿用参考视频原声": "Keep reference video audio",
      "沿用参考视频原声（Tela forced）；提示词不要写 (S1) 或 <d> 新对白标签，改为保留原声并让嘴型同步。": "Keep reference video audio (Tela forced); do not write (S1) or <d> new-dialogue tags in the prompt; instead preserve the original audio and sync lip movement.",
      "要求名称": "Requirement name",
      "要求名称最多 80 个字符": "Requirement names can be at most 80 characters",
      "要使用 LoRA 自带的固定 Sigma，请把调度方案改成「手动 Sigma」。": "To use a LoRA's built-in fixed Sigma, change the schedule to “Manual Sigma”.",
      "一采 + 二采 = 总步数；每步 sigma 由 Tela 按当前模型调度自动生成。": "Stage 1 + stage 2 = total steps; Tela generates the sigma for each step automatically using the current model schedule.",
      "一采像素量（MP）": "Stage 1 resolution (MP)",
      "移除参考图框": "Remove reference image box",
      "移除遮罩": "Remove mask",
      "移除这个参考图框": "Remove this reference image box",
      "已保存，并重新检测引擎环境": "Saved and re-detected the engine environment",
      "已保存，但设为当前版本失败：": "Saved, but setting as the current version failed: ",
      "已保存，请处理下面的检查项": "Saved; please resolve the check items below",
      "已保存为新版本；当前有任务运行，新版本尚未设为当前。任务结束后到「管理版本」里设为当前。": "Saved as a new version; a job is currently running, so the new version has not been set as active. After the job finishes, go to “Manage versions” and set it as active.",
      "已复制模型版本": "Model version copied",
      "已关闭": "Off",
      "已关闭 DSH 本地生图 / 改图能力": "Disabled DSH local image generation/editing",
      "已开启": "On",
      "已开启 DSH 本地生图 / 改图能力": "Enabled DSH local image generation/editing",
      "已切换模型版本，生成时会自动应用": "Model version switched; it will be applied automatically at generation",
      "已删除版本。": "Version deleted.",
      "已删除模型版本": "Model version deleted",
      "已设为当前版本。": "Set as the current version.",
      "已生成 ": "Generated ",
      "已刷新图片库": "Image library refreshed",
      "已选择超分模型版本：": "Selected upscale model version: ",
      "已有一张图片正在生成，完成后再试": "An image is already being generated; try again after it finishes",
      "音频槽 ": "Audio slot ",
      "引导视频必须是 24 fps，请先在第 ② 步点「转成 24fps」": "The guide video must be 24 fps; click “Convert to 24fps” in step ② first",
      "引导视频必须是 24 fps，去第 ② 步转成 24fps": "The guide video must be 24 fps; go to step ② to convert it to 24fps",
      "引擎出错，请先查看「引擎日志」再提交": "Engine error; check “Engine logs” before submitting",
      "引擎当前使用其他模型版本": "The engine is currently using a different model version",
      "引擎当前使用同一模型版本": "The engine is currently using the same model version",
      "引擎还在加载": "The engine is still loading",
      "引擎加载的是这个版本的旧配置": "The engine has loaded the old configuration for this version",
      "引擎进程错误：": "Engine process error: ",
      "引擎进程意外退出（退出码 ": "Engine process exited unexpectedly (exit code ",
      "引擎没有返回图片": "The engine did not return an image",
      "引擎没有在运行，请先在「文生图」或「图生图」页启动图片模型": "The engine is not running; start the image model on the “Text to image” or “Image edit” page first",
      "引擎没有在运行，请先在「重绘」页启动 Ref2VA 模型": "The engine is not running; start the Ref2VA model on the “Redraw” page first",
      "引擎没有在运行，先点「启动当前功能引擎」": "The engine is not running; click “Start current feature engine” first",
      "引擎设置": "Engine settings",
      "引擎未启动 · 提交时自动启动": "Engine not started · starts automatically on submit",
      "引擎未启动，生成时会自动启动": "The engine is not started; it will start automatically at generation",
      "引擎已加载此模型": "The engine has loaded this model",
      "引擎已加载此配置，可直接提交": "The engine has loaded this configuration; you can submit now",
      "引擎已切换到当前模型版本": "The engine has switched to the current model version",
      "引擎与扫描目录": "Engine and scan directories",
      "引擎正在启动": "Engine starting",
      "引擎正在启动，提交后会继续等待": "The engine is starting; submitting will continue waiting",
      "引擎正在启动或切换模型，加载约 19 GB 权重，通常 20–30 秒，请勿重复点击": "The engine is starting or switching models, loading about 19 GB of weights, usually taking 20–30 seconds; do not click repeatedly",
      "引擎正在使用：": "Engine is using: ",
      "引擎正在使用未知模型": "The engine is using an unknown model",
      "应用": "Apply",
      "应用方式": "Apply mode",
      "用图片模型（H3-Image / Ideogram 4.6）按参考图改图；结果和文生图保存在同一个 image 文件夹。": "Use H3-Image or Ideogram 4.6 to edit images from reference images; results are saved in the same image folder as Text to image.",
      "用逗号分隔，数字从高到低、最后必须是 0。留空时由 Tela 自动生成；": "Separate with commas, in descending order, and the last value must be 0. If left blank, Tela generates it automatically;",
      "用逗号分隔，数字从高到低、最后必须是 0。填写后步数由列表长度决定。": "Separate with commas, in descending order, and the last value must be 0. Once filled in, the step count is determined by the list length.",
      "用途": "Purpose",
      "用引导视频和参考图替换人物；钉帧可选，按步骤完成后提交。": "Replace people using a guide video and reference image; pin frames are optional; complete the steps and then submit.",
      "用引导视频和目标帧替换场景或背景；按步骤完成后提交。": "Replace the scene or background using a guide video and target frame; complete the steps and then submit.",
      "由适配器决定": "Determined by the adapter",
      "有多个参考视频；Tela 会改用生成音频": "Multiple reference videos; Tela will switch to Generate audio",
      "有多个参考视频；Tela 会改用生成音频，不能沿用原声": "Multiple reference videos; Tela will switch to Generate audio and cannot keep the original audio",
      "有未保存的修改": "There are unsaved changes",
      "有未保存的修改，直接关闭？": "There are unsaved changes. Close anyway?",
      "羽化": "Feather",
      "羽化必须是 0 到 256 的整数": "Feather must be an integer from 0 to 256",
      "原遮罩读取失败，当前从空白开始": "Failed to read the original mask; starting from a blank mask",
      "源视频某帧，背景已换成你要的样子": "A frame from the source video, with the background replaced as you wanted",
      "源文件": "Source file",
      "越低越接近底图，越高改动越大": "Lower follows the base image more closely; higher allows larger changes",
      "运动与框架锁定：替代人物严格遵循 <Video 1> 的全身动作、姿势转换、头部转动、朝向、面部表情、时机和镜头构图，按原始速度播放；绝不恢复原人物的面部、头发或服装。": "Motion and framing lock: the replacement person strictly follows <Video 1>'s whole-body motion, pose transitions, head turns, orientation, facial expressions, timing, and camera framing, playing at the original speed; the original person's face, hair, or clothing is never restored.",
      "在图片上滚动鼠标滚轮缩放": "Scroll the mouse wheel over the image to zoom",
      "暂无模型版本；点右上角新增。": "No model versions yet; click Add in the upper right.",
      "展开": "Expand",
      "长视频 · 共用首尾帧版本": "Long video · shares First/Last frame versions",
      "工作台固定约定；不是 H3 官方要求，扩写 Skill 也不能覆盖。": "Workbench fixed conventions; not official H3 requirements, and the Expansion Skill cannot override them.",
      "每个时间区间单独一行，下一段换行；后续 [Shot N] 也另起一行，不要挤在同一行。": "Put each time range on its own line, with the next range starting on a new line; start later [Shot N] lines on a new line too and never put them on the same line.",
      "时长按界面请求的片长执行，不套用 15 秒或 60 秒上限；长视频由 Tela 窗口化生成，时间线必须覆盖完整片长。": "Use the duration requested in the UI rather than a 15- or 60-second cap; long videos use Tela windowing, and the timeline must cover the full requested duration.",
      "自定义长视频分窗": "Custom long-video windows",
      "当前模型版本（DWD / 二采）不支持自定义长视频分窗": "This model version (DWD / two-stage) does not support custom long-video windows",
      "不开启时使用 Tela 默认长视频处理；开启后使用自定义窗口参数": "When off, uses Tela's default long-video handling; when enabled, uses custom window parameters",
      "窗口帧数": "Window frames",
      "窗口重叠帧数": "Window overlap frames",
      "窗口融合方式": "Window blend mode",
      "融合参数（可选）": "Blend parameters (optional)",
      "窗口 RoPE": "Window RoPE",
      "窗口帧数会由 Tela 吸附到 17n+5（最低 39），过短片段仍可能单次生成；average / warmup 需要无历史采样器。": "Tela snaps window frames to 17n+5 (minimum 39), and clips shorter than a window may still render in one pass; average / warmup requires a 0-history sampler.",
      "窗口帧数必须填写正整数": "Window frames must be a positive integer",
      "窗口重叠帧数必须填写非负整数": "Window overlap frames must be a non-negative integer",
      "当前模型版本（DWD / 二采）不支持自定义长视频分窗，请关闭该选项或切换其他 H3 版本": "This model version (DWD / two-stage) does not support custom long-video windows; turn it off or switch to another H3 version",
      "窗口融合方式无效": "Invalid window blend mode",
      "窗口 RoPE 只能是 local 或 global": "Window RoPE must be local or global",
      "自定义长视频分窗仅支持首尾帧或参考图": "Custom long-video windows are only available for First/Last frame or Reference",
      "长视频片段数量与每段时长由界面字段决定；输出使用 片段1：、片段2：… 标记。": "The number of Long video clips and the per-clip duration are determined by the UI fields; output uses 片段1：、片段2：… markers.",
      "长视频使用首尾帧（FL2VA）的模型配置。请先在「首尾帧」功能完成配置。": "Long video uses the model configuration for First/Last frame (FL2VA). Complete the configuration in the “First/Last frame” feature first.",
      "长视频与首尾帧共用模型版本；这里切换会同时作用于两个页签。": "Long video and First/Last frame share model versions; switching here affects both tabs.",
      "长视频暂不支持二采，请先在首尾帧页切回 Pika H3 或其他 H3": "Long video does not support two-stage yet; switch back to Pika H3 or other H3 on the First/Last frame page first",
      "长视频暂不支持二采；请先在首尾帧页切换回 Pika H3 或其他 H3。": "Long video does not support two-stage yet; switch back to Pika H3 or other H3 on the First/Last frame page first.",
      "找不到": "Cannot find ",
      "找不到这个 Skill，请返回 Skill 列表。": "This Skill was not found; return to the Skill list.",
      "找不到这个功能": "This feature was not found",
      "找不到这个功能的模型配置": "Model configuration for this feature was not found",
      "找不到这个模型版本": "This model version was not found",
      "遮罩": "Mask",
      "遮罩边缘的羽化像素数（0–256）": "Number of feather pixels at the mask edge (0–256)",
      "遮罩尺寸必须与底图一致": "The mask dimensions must match the base image",
      "遮罩扩张": "Mask expansion",
      "遮罩扩张像素": "Mask expansion pixels",
      "遮罩图（白色=需要重绘的区域，黑色=保持不动的区域；这是辅助定位图，不是目标画面）": "Mask image (white = area to redraw, black = area to keep unchanged; this is an auxiliary positioning image, not the target image)",
      "遮罩显示透明度": "Mask display opacity",
      "遮罩修饰": "Mask modifications",
      "遮罩修饰需要先绘制遮罩": "Mask modifications require a drawn mask first",
      "遮罩已保存": "Mask saved",
      "遮罩已移除": "Mask removed",
      "遮罩羽化": "Mask feather",
      "遮罩羽化像素": "Mask feather pixels",
      "这不是 FL2VA 主模型（功能需要 FL2VA 系列）": "This is not an FL2VA main model (the feature requires the FL2VA series)",
      "这不是 Minimax H3 潜空间放大器模型": "This is not a Minimax H3 Latent upscaler model",
      "这不是 MiniMax-H3 视频 VAE": "This is not a MiniMax-H3 Video VAE",
      "这不是 MiniMax-H3 图片 VAE": "This is not a MiniMax-H3 Image VAE",
      "这不是 MiniMax-H3 音频 VAE": "This is not a MiniMax-H3 Audio VAE",
      "这不是 MiniMax-H3-Image 主模型": "This is not a MiniMax-H3-Image main model",
      "这不是 pi-H3 DWD Adapter": "This is not a pi-H3 DWD Adapter",
      "这不是 Qwen3-VL 文本编码器": "This is not a Qwen3-VL text encoder",
      "这不是 Ref2VA 主模型（功能需要 Ref2VA 系列）": "This is not a Ref2VA main model (the feature requires the Ref2VA series)",
      "这不是 Ref2VA 主模型（重绘需要 Ref2VA 系列）": "This is not a Ref2VA main model (Redraw requires the Ref2VA series)",
      "这不是 Viggle Remake Edit 模型": "This is not a Viggle Remake Edit model",
      "这不是 Viggle Remake Swap 模型": "This is not a Viggle Remake Swap model",
      "这不是常见的 Qwen3-VL 32B 文本编码器；小型编码器可能还需要 Plato Key": "This is not a common Qwen3-VL 32B text encoder; smaller encoders may also need a Plato Key",
      "这不是超分 VAE": "This is not an upscale VAE",
      "这不是可用的超分模型": "This is not a usable upscale model",
      "这个版本不存在": "This version does not exist",
      "这个版本已不存在，请重新选择。": "This version no longer exists; select it again.",
      "这个功能还没有可编辑的模型版本": "This feature has no editable model version yet",
      "这个功能还没有模型版本": "This feature has no model version yet",
      "这个功能还没有模型版本，请先在「修改模型配置」中新增版本": "This feature has no model version yet; add a version in “Edit model configuration” first",
      "这个功能需要 Qwen3-VL 32B 文本编码器；小型编码器还需要 Plato Key，插件暂未支持": "This feature requires a Qwen3-VL 32B text encoder; smaller encoders also need a Plato Key, which the plugin does not support yet",
      "这个文件看起来像 DWD Adapter，不要把它当普通 LoRA 使用": "This file looks like a DWD Adapter; do not use it as a regular LoRA",
      "这里只收图片文件：": "Only image files are accepted here: ",
      "这是 VAE，不是超分模型": "This is a VAE, not an upscale model",
      "这是超分模型，不是配套 VAE": "This is an upscale model, not the companion VAE",
      "这是场景替换模型，不是人物替换模型": "This is a Scene replacement model, not a Person replacement model",
      "这是人物替换模型，不是场景替换模型": "This is a Person replacement model, not a Scene replacement model",
      "这些是 Tela 的遮罩修饰，在生成时应用": "These are Tela's mask modifications; they are applied at generation",
      "这些文件可直接复用「参考图」页和「文生图」页里的同款文件；采样参数保持当前官方默认": "These files can reuse the same files from the “Reference” and “Text to image” pages; sampling parameters stay at the current official defaults",
      "帧数输入无法识别，会按 ": "Frame count input not recognized; will use ",
      "整理中…": "Formatting…",
      "正在处理其他操作": "Processing another operation",
      "正在读取…": "Loading…",
      "正在读取参考图尺寸…": "Reading reference image dimensions…",
      "正在读取底图…": "Reading base image…",
      "正在读取模型配置…": "Reading model configuration…",
      "正在加载图片…": "Loading image…",
      "正在检测参考视频有没有声音": "Checking whether the reference video has audio",
      "正在检测参考视频有没有声音；检测完成后再确定下面额外音频的编号。": "Checking whether the reference video has audio; the numbering of the extra audio below will be determined after the check completes.",
      "正在生成 ": "Generating ",
      "正在生成…": "Generating…",
      "正在使用：": "Currently using: ",
      "直接填写完整路径，或点右侧按钮选择文件": "Enter the full path directly, or click the button on the right to select a file",
      "只精修遮罩内的人脸区域": "Only refine the face area inside the mask",
      "只能添加视频或图片文件": "Only video or image files can be added",
      "只提交本片段任务": "Submit only this clip's job",
      "只支持 PNG / JPG / JPEG / WebP": "Only PNG / JPG / JPEG / WebP are supported",
      "只重画遮罩圈出的人脸区域，再把结果贴回底图（需要先绘制遮罩）": "Redraw only the face area outlined by the mask, then paste the result back onto the base image (requires a drawn mask first)",
      "指定 megapixels 时还需要可确定的输出比例": "When megapixels is specified, a determinable output aspect ratio is also required",
      "至少放一张参考图": "Place at least one reference image",
      "至少要保留一个模型版本": "Keep at least one model version",
      "重绘参数": "Redraw parameters",
      "重绘模型说明": "Redraw model notes",
      "重试": "Retry",
      "主模型和文本编码器要按同档配套：INT8 配 INT8、INT4 配 INT4、NVFP4 配 NVFP4-AWQ；VAE 三套通用；LoRA 可选。人物替换 / 场景替换还需要文本编码器、视频 VAE、音频 VAE。": "The main model and text encoder must match in tier: INT8 with INT8, INT4 with INT4, NVFP4 with NVFP4-AWQ; all three VAE sets are shared; LoRA is optional. Person replacement / Scene replacement also need a text encoder, Video VAE, and Audio VAE.",
      "主模型是 ": "Main model is ",
      "主体替换：完全替换 <Video 1> 整个视频中的人物，全程是同一位〔目标角色：性别、年龄段、体型和身份特征〕。": "Subject replacement: completely replace the person throughout the entire <Video 1> video; it is the same person the whole time 〔target character: gender, age group, body type, and identity traits〕.",
      "自定义": "Custom",
      "自定义二采总步数": "Custom two-stage total steps",
      "自定义二采总步数必须是 2 到 2147483647 的整数": "Custom two-stage total steps must be an integer from 2 to 2147483647",
      "自定义二采总步数必须是 2 到 2147483647 的整数。": "Custom two-stage total steps must be an integer from 2 to 2147483647.",
      "自动：将生成音频（Tela generate）。": "Auto: will generate audio (Tela generate).",
      "自动：将沿用参考视频原声（Tela forced）；提示词不要写 (S1) 或 <d> 新对白标签，改为保留原声并让嘴型同步。": "Auto: will keep the reference video audio (Tela forced); do not write (S1) or <d> new-dialogue tags in the prompt; instead preserve the original audio and sync lip movement.",
      "自动（按素材）": "Auto (by source)",
      "自动（参考图）": "Auto (reference image)",
      "自动生成": "Auto-generated",
      "自动填充漏洞": "Auto-fill holes",
      "自然语言或六段式均可；引用 <Picture N> / <Video 1>": "Natural language or six-section format; reference <Picture N> / <Video 1>",
      "自然语言模板": "Natural language template",
      "总步数": "Total steps",
      "总步数 6；下方调度留空时，Tela 会按步数和 shift 生成调度。": "Total steps 6; if the schedule below is left blank, Tela generates a schedule from the step count and shift.",
      "总步数设为 8。Tela 不会自动按 8步 LoRA 切换采样方案；如该 LoRA 需要专用采样器或 Sigma 值，请在下方按它的说明填写。": "Total steps set to 8. Tela does not automatically switch the sampling scheme for 8-step LoRAs; if that LoRA requires a dedicated sampler or Sigma values, enter them below according to its instructions.",
      "总步数由上方「二采步数方案」决定；6步二采默认使用 Tela 的 Pika 6步 Sigma，8步二采需要和 8步 LoRA 的采样方案匹配（Tela 不会自动识别）。": "The total steps are determined by the “Two-stage step option” above; 6-step two-stage uses Tela's Pika 6-step Sigma by default, while 8-step two-stage must match the 8-step LoRA's sampling scheme (Tela does not detect this automatically).",
      "总步数在「修改模型配置 → 二采总步数方案」里改。": "Change the total steps in “Edit model configuration → Two-stage total step option”.",
      "总时长必须匹配请求的片长；参考标签保持一致；优先具体视觉和声音细节；使用关键帧时说明首尾帧如何连接时间线。": "Total duration must match the requested clip length; keep reference tags consistent; prefer specific visual and audio details; when using keyframes, explain how the first and last frames connect the timeline.",
      "总时长必须匹配请求的片长；参考标签保持一致；优先具体视觉和声音细节。": "Total duration must match the requested clip length; keep reference tags consistent; prefer specific visual and audio details.",
      "最多支持 ": "Supports up to ",
      "最终提示词不要使用“参考视频5 / 槽5”这类界面编号，直接使用引用标签。": "Do not use UI numbering such as “Reference video 5 / Slot 5” in the final prompt; use reference tags directly.",
      "做法：从视频里抽一帧 → 把背景 PS 成目标场景（人保持原样）→ 上传；「钉帧」填这张图取自第几帧，留空也行。": "How to: extract a frame from the video → edit the background in Photoshop to the target scene (keeping the person unchanged) → upload; for “Pin frame”, enter which frame this image is from, or leave it blank.",
      "CFG（不填使用默认值 1.0）": "CFG (leave blank to use the default 1.0)",
      "Comfy-Org 的 NVFP4-AWQ 文本编码器在 Tela 支持清单里，可以用；不能用的是普通 ComfyUI 的 NVFP4 生图主模型。": "The Comfy-Org NVFP4-AWQ text encoder is on Tela's supported list and can be used; what cannot be used is the standard ComfyUI NVFP4 image generation main model.",
      "DSH 本地生图 / 改图能力": "DSH local image generation/editing",
      "DSH 本地生图 / 改图能力：": "DSH local image generation/editing: ",
      "DSH 本地生图 / 改图能力开关": "DSH local image generation/editing switch",
      "DSH 本地生图/改图能力当前未开启或不可用": "DSH local image generation/editing is currently off or unavailable",
      "DWD 步数": "DWD steps",
      "DWD 步数方案": "DWD step option",
      "enabled 必须是 true 或 false": "enabled must be true or false",
      "facefix 需要先绘制遮罩": "facefix requires a drawn mask first",
      "ffmpeg（手动下载）": "ffmpeg (manual download)",
      "FL2VA 官方指南一般偏好单镜头；用户明确要求，或故事/整体想法明确写了切镜头、镜头切换时，会使用多镜头并写 [Shot N]。若提供尾帧，尾帧必须在最后一个 [Shot N] 的结尾到达。": "The official FL2VA guide generally prefers a single shot; multiple shots are used with [Shot N] when the user explicitly requests it or the story/overall idea explicitly calls for cuts or shot changes. If an end frame is provided, it must arrive at the end of the last [Shot N].",
      "H3 固定要求（官方 h3-prompt-writing）": "Fixed H3 requirements (official h3-prompt-writing)",
      "H3 六段式字段名与顺序：subject_definitions → summary → retention_analysis → detailed_description → overall_soundscape → non_diegetic_music。": "H3 six-section field names and order: subject_definitions → summary → retention_analysis → detailed_description → overall_soundscape → non_diegetic_music.",
      "H3 字段名与顺序：integrated_multimodal_description → overall_soundscape → non_diegetic_music。": "H3 field names and order: integrated_multimodal_description → overall_soundscape → non_diegetic_music.",
      "images 必须是图片路径数组": "images must be an array of image paths",
      "images 的每一项都必须是图片路径": "Each item in images must be an image path",
      "INT4 · 低内存": "INT4 · low memory",
      "INT4/W4A8 · 省显存": "INT4/W4A8 · saves VRAM",
      "INT8 · 官方基础版": "INT8 · official base version",
      "INT8 · 画质优先": "INT8 · quality first",
      "INT8 · Singularity 社区版（二选一）": "INT8 · Singularity community version (choose one)",
      "knots（递减并以 0 结尾）": "knots (descending and ending with 0)",
      "LoRA 必须使用绝对路径：": "LoRA must use an absolute path: ",
      "LoRA 绝对路径": "LoRA absolute path",
      "LoRA 完整路径": "LoRA full path",
      "LoRA 文件无法读取": "LoRA file cannot be read",
      "LoRA 无效": "Invalid LoRA",
      "LoRA 与 DWD 适配器": "LoRA and DWD Adapter",
      "LoRA：官方建议用 Pika 的 Ref2VA 加速 LoRA，强度 1、应用选 fold": "LoRA: the official recommendation is to use Pika's Ref2VA acceleration LoRA with strength 1 and apply mode fold",
      "LoRA（可选，可多个）": "LoRA (optional, multiple allowed)",
      "LoRA（至少一个 Pika）": "LoRA (at least one Pika)",
      "megapixels 必须在 0.1 到 16 之间": "megapixels must be between 0.1 and 16",
      "MiniMax-H3-Image · 参考图改图 · 结果自动保存到输出目录的 image 文件夹": "MiniMax-H3-Image · reference image editing · results are saved automatically to the image folder in the output directory",
      "NVFP4 · 仅 Blackwell": "NVFP4 · Blackwell only",
      "NVFP4 · Blackwell 专用": "NVFP4 · for Blackwell only",
      "NVFP4 · Sfumato · 仅 Blackwell": "NVFP4 · Sfumato · Blackwell only",
      "NVFP4-AWQ · 仅 Blackwell": "NVFP4-AWQ · Blackwell only",
      "Pi-H3 1.5 DWD 适配器（2 步）": "Pi-H3 1.5 DWD Adapter (2 steps)",
      "Pi-H3 1.5 DWD 适配器（4 步）": "Pi-H3 1.5 DWD Adapter (4 steps)",
      "Pi-H3 1.5（DWD）、人物替换、场景替换、重绘/局部重绘、分窗长视频、文生图/改图、成品超分。": "Pi-H3 1.5 (DWD), Person replacement, Scene replacement, Redraw/partial redraw, windowed Long video, Text to image/Image edit, finished video upscale.",
      "Pi-H3 1.5（DWD）：只选择 2 步或 4 步，其它采样参数固定": "Pi-H3 1.5 (DWD): select only 2 steps or 4 steps; other sampling parameters are fixed",
      "Pi-H3 1.5（DWD）版本使用 DWD Adapter，不使用视频 VAE。": "Pi-H3 1.5 (DWD) versions use the DWD Adapter and do not use a Video VAE.",
      "pi-H3 DWD 版本不使用视频 VAE": "pi-H3 DWD versions do not use a Video VAE",
      "Pika 二采": "Pika two-stage",
      "Pika 二采：固定使用 Tela 默认 Pika 6步，不需要填写步数或 Sigma": "Pika two-stage: always uses Tela's default Pika 6-step; no need to enter steps or Sigma",
      "Pika 二采（固定 6步）": "Pika two-stage (fixed 6 steps)",
      "Pika 二采固定为 6 步，不能改成其他总步数": "Pika two-stage is fixed at 6 steps and cannot be changed to another total step count",
      "Pika 二采需要 Pika LoRA，固定使用 Tela 默认 Pika 6步；不用填写步数或采样参数。": "Pika two-stage requires a Pika LoRA and always uses Tela's default Pika 6-step; no need to enter steps or sampling parameters.",
      "Pika 默认 6步": "Pika default 6 steps",
      "Pika 配方需要至少一个文件名包含 Pika 的 LoRA；其它 LoRA 可以继续添加。": "The Pika recipe requires at least one LoRA whose filename contains Pika; other LoRAs can still be added.",
      "Pika H3 / 其他 H3 使用视频 VAE 和音频 VAE。": "Pika H3 / other H3 use a Video VAE and an Audio VAE.",
      "Pika H3：固定使用 Tela 默认 Pika 6步，不需要填写步数或 Sigma": "Pika H3: always uses Tela's default Pika 6-step; no need to enter steps or Sigma",
      "Pika LoRA 版本请使用 Pika H3 类型；其他 H3 请选择按步数或手动 Sigma。": "For Pika LoRA versions, use the Pika H3 type; for other H3, choose by step count or manual Sigma.",
      "Ref2VA · 底图重绘 · 结果自动保存到输出目录的 image 文件夹": "Ref2VA · base image redraw · results are saved automatically to the image folder in the output directory",
      "Ref2VA 官方重绘": "Ref2VA official redraw",
      "Ref2VA 可以使用一个或多个镜头；镜头标签和时间记法固定：[Shot 1] 无时间戳；后续用 [Shot N] At MM:SS.mmm, ...；切点严格递增并留在片长内。": "Ref2VA can use one or more shots; shot tags and time notation are fixed: [Shot 1] has no timestamp; subsequent shots use [Shot N] At MM:SS.mmm, ...; cut points must increase strictly and stay within the clip duration.",
      "Return ONLY the segmented text, no preamble and no markdown fences. Start each clip with a line exactly like \"片段1：\" (Chinese label + full-width colon).": "Return ONLY the segmented text, no preamble and no markdown fences. Start each clip with a line exactly like \"片段1：\" (Chinese label + full-width colon).",
      "RTX 30 / 40 / 50 系\n16GB 或更低优先": "RTX 30 / 40 / 50 series\n16GB or lower preferred",
      "RTX 30 / 40 / 50 系\n24GB 显存左右最舒服": "RTX 30 / 40 / 50 series\nAround 24GB VRAM is most comfortable",
      "RTX 50 系 / RTX PRO 6000 / GB10\n必须用 Sfumato Tela 校准版": "RTX 50 series / RTX PRO 6000 / GB10\nMust use the Sfumato Tela calibrated version",
      "safetensors 文件里没有张量": "The safetensors file contains no tensors",
      "safetensors 文件头不是合法 JSON": "The safetensors header is not valid JSON",
      "safetensors 文件头不完整": "The safetensors header is incomplete",
      "safetensors 文件头格式不对": "The safetensors header format is invalid",
      "safetensors 文件头长度异常": "The safetensors header length is invalid",
      "seed 必须是 -1 到 2147483647 之间的整数；-1 表示随机": "seed must be an integer from -1 to 2147483647; -1 means random",
      "SHA-256 校验失败": "SHA-256 checksum verification failed",
      "shift（视频 / 音频，不填使用默认值 12/3）": "shift (video / audio; leave blank to use the default 12/3)",
      "Sigma 由 piflow 按 pi-H3 1.5 方案自动生成，不需要填写，也没有手动 Sigma 覆盖。": "Sigma is generated automatically by piflow according to the pi-H3 1.5 scheme; it does not need to be entered, and there is no manual Sigma override.",
      "Sigma 值": "Sigma values",
      "Sigma 值（不填由 Tela 自动生成）": "Sigma values (leave blank to let Tela generate them)",
      "Sigma 值（手动模式必填）": "Sigma values (required in manual mode)",
      "Sigma 值格式不对：必须是严格递减、最后一个为 0 的列表（至少 2 项）": "Invalid Sigma value format: must be a strictly descending list ending in 0 (at least 2 items)",
      "Sigma 值列表对应 ": "Sigma value list corresponds to ",
      "step 适配器）": "step adapter)",
      "tela 安装包 / 更新": "tela installer / updates",
      "Tela 本地生图/改图说明：只有 `tela_generate_image` 和 `tela_edit_image` 出现在你的工具列表时，才可以生成或修改图片。若这两个工具不存在，不要声称能够生成或编辑图片；用户提出这类请求或询问时，请说明当前本地生图/改图能力不可用，并请用户在 Tela 工作台顶部硬件状态行（显存 / GPU / 温度 / 内存 / 显卡名）右侧的“DSH 本地生图 / 改图能力”开关查看或打开；如果开关无法打开，请用户到图片页查看配置错误。": "Tela local image generation/editing notes: Only when `tela_generate_image` and `tela_edit_image` appear in your tool list can you generate or modify images. If these two tools do not exist, do not claim you can generate or edit images; when the user makes such a request or asks about it, explain that local image generation/editing is currently unavailable, and ask the user to check or turn on the “DSH local image generation/editing” switch to the right of the hardware status row at the top of Tela Workbench (VRAM / GPU / temperature / memory / GPU name); if the switch cannot be turned on, ask the user to check the configuration error on the image page.",
      "Tela 改图": "Tela image edit",
      "Tela 工作台生图 / 改图能力：": "Tela Workbench image generation/editing: ",
      "Tela 生成的图片": "Tela generated image",
      "Tela 生成时应用": "Applied by Tela at generation",
      "Tela 生图": "Tela image generation",
      "tela 项目主页": "tela project page",
      "tela CLI 文档": "tela CLI documentation",
      "tela.exe 与 ffmpeg 的本机路径": "Local paths for tela.exe and ffmpeg"
    })
    Object.assign(EN_DICT, {
      '模型配置': 'Model configuration',
      '模型配置：': 'Model configuration:',
      '参考视频': 'Reference video',
      '添加 ComfyUI 目录': 'Add ComfyUI directory',
      '功能': 'Feature',
      '状态': 'Status',
      '显卡': 'GPU',
      '版本': 'Version',
      '任务': 'Job',
      '采样参数': 'Sampling parameters',
      '候选': 'Candidate',
      '扫描': 'Scan',
      '一采': 'Stage 1',
      '界面': 'Interface',
      '设置': 'Settings',
      '日志': 'Logs',
    })
    const translationCache = new Map()
    let phraseRegex = null
    let phraseKeys = []
    const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const DYNAMIC_RULES = [
      [/^生成第 (\d+) 段$/, (match) => 'Generating clip ' + match[1]],
      [/^保存第 (\d+) 段$/, (match) => 'Saving clip ' + match[1]],
      [/^提取第 (\d+) 段尾帧$/, (match) => 'Extracting the last frame of clip ' + match[1]],
      [/^保存位置：(.+)$/, (match) => 'Save location: ' + match[1]],
      [/^第 (\d+) 段生成失败$/, (match) => 'Clip ' + match[1] + ' failed to generate'],
      [/^第 (\d+) 段还没有提示词$/, (match) => 'Clip ' + match[1] + ' has no prompt yet'],
      [/^第 (\d+) 段没有提示词$/, (match) => 'Clip ' + match[1] + ' has no prompt'],
      [/^第 (\d+) 段缺少尺寸或帧数$/, (match) => 'Clip ' + match[1] + ' is missing size or frame count'],
      [/^已合并：(.+?)（无损拼接）$/, (match) => 'Merged: ' + match[1] + ' (lossless join)'],
      [/^已合并：(.+?)（参数不一致，已重新编码）$/, (match) => 'Merged: ' + match[1] + ' (re-encoded because parameters differed)'],
      [/^已完成 (\d+) 段$/, (match) => 'Completed ' + match[1] + ' clips'],
      [/^正在上传 (.+)$/, (match) => 'Uploading ' + match[1]],
      [/^正在跑：(.*?)（(\d+) \/ (\d+)）$/, (match) => 'Running: '
        + translateString(match[1], false) + ' (' + match[2] + ' / ' + match[3] + ')'],
      [/^正在跑：(.*)$/, (match) => 'Running: ' + translateString(match[1], false)],
      [/^第 (\d+) \/ (\d+) 页 · 共 (\d+) 条$/, (match) => 'Page ' + match[1] + ' / ' + match[2] + ' · ' + match[3] + ' items'],
      [/^本页选中 (\d+) 条$/, (match) => match[1] + ' selected on this page'],
      [/^删除 (\d+) 条成片？$/, (match) => 'Delete ' + match[1] + ' clips?'],
      [/^删除 (\d+) 条$/, (match) => 'Delete ' + match[1]],
      [/^生成结果（(\d+)）$/, (match) => 'Generated results (' + match[1] + ')'],
      [/^图片库（(\d+)）$/, (match) => 'Image library (' + match[1] + ')'],
      [/^删除 (\d+) 张图片？$/, (match) => 'Delete ' + match[1] + ' images?'],
      [/^删除 (\d+) 张$/, (match) => 'Delete ' + match[1]],
      [/^正在生成 (\d+) \/ (\d+)…$/, (match) => 'Generating ' + match[1] + ' / ' + match[2] + '…'],
      [/^已拆分 (\d+) 段，填进下面的片段提示词框$/, (match) => 'Split into ' + match[1] + ' clips and filled into the clip prompt boxes below'],
    ]
    const protectText = (text) => {
      const saved = []
      const masked = text.replace(
        /(?:[A-Za-z]:[\\/]|\\\\)[^\s，。；;：:（）()"'<>|]*|(?:[\w\u4e00-\u9fff][\w\u4e00-\u9fff ._()[\]-]*)\.(?:mp4|mov|mkv|avi|webm|m4v|wmv|flv|ts|png|jpe?g|webp|wav|mp3|flac|ogg|m4a|safetensors|json|log)/gi,
        (match) => {
          saved.push(match)
          return '\u0000' + (saved.length - 1) + '\u0000'
        },
      )
      return { masked, saved }
    }
    const restoreText = (text, saved) => text.replace(/\u0000(\d+)\u0000/g,
      (match, index) => saved[Number(index)] ?? match)
    function buildPhraseRegex() {
      if (phraseRegex) return phraseRegex
      phraseKeys = Object.keys(EN_DICT)
        .filter((key) => key.length >= 2)
        .sort((a, b) => b.length - a.length)
      phraseRegex = phraseKeys.length
        ? new RegExp(phraseKeys.map(escapeRegex).join('|'), 'g')
        : /(?!)/g
      return phraseRegex
    }
    function translateString(input, exactOnly) {
      if (uiLang !== 'en' || typeof input !== 'string') return input
      if (!/[\u4e00-\u9fff]/.test(input)) return input
      const cacheKey = (exactOnly ? 'e:' : 'l:') + input
      const cached = translationCache.get(cacheKey)
      if (cached !== undefined) return cached
      let result = EN_DICT[input]
      if (result === undefined && !exactOnly) {
        for (const [pattern, replace] of DYNAMIC_RULES) {
          const matched = pattern.exec(input)
          if (matched) {
            result = replace(matched)
            break
          }
        }
      }
      if (result === undefined && !exactOnly) {
        const regex = buildPhraseRegex()
        if (phraseKeys.length) {
          const { masked, saved } = protectText(input)
          result = restoreText(masked.replace(regex, (match) => (EN_DICT[match] ?? match)), saved)
        }
      }
      if (result === undefined) result = input
      translationCache.set(cacheKey, result)
      return result
    }
    function translateChild(child, exactOnly) {
      if (typeof child === 'string') return translateString(child, exactOnly)
      if (Array.isArray(child)) return child.map((item) => translateChild(item, exactOnly))
      return child
    }
    const h = (type, props, ...children) => {
      let nextProps = props
      if (uiLang === 'en' && props && typeof props === 'object') {
        for (const key of ['placeholder', 'title', 'aria-label']) {
          const value = props[key]
          if (typeof value === 'string' && /[\u4e00-\u9fff]/.test(value)) {
            const translated = translateString(value, false)
            if (translated !== value) {
              if (nextProps === props) nextProps = Object.assign({}, props)
              nextProps[key] = translated
            }
          }
        }
      }
      if (uiLang !== 'en') return rawH(type, nextProps, ...children)
      const exactOnly = type === 'pre'
      return rawH(type, nextProps, ...children.map((child) => translateChild(child, exactOnly)))
    }

    const PANEL_ID = 'dsh-tela-workbench'
    const API = '/api/tela-workbench'
    const TELA_IMAGE_TOOLS_EVENT = 'tela-workbench:image-tools'
    const DRAFT_KEY = 'tela-workbench.draft.v1'
const REMAKE_KEY = 'tela-workbench.remake.v1'
const readRemakeDraft = () => {
  try {
    const draft = JSON.parse(window.localStorage.getItem(REMAKE_KEY)) || {}
    if (!draft.refSemantics) {
      draft.refs = []
    }
    return draft
  } catch { return {} }
}
const SCENE_KEY = 'tela-workbench.scene.v1'
const LONG_KEY = 'tela-workbench.long.v1'
const STORYBOARD_KEY = 'tela-workbench.storyboard.v1'
const IMAGE_KEY = 'tela-workbench.image.v1'
const IMAGE_RESULTS_KEY = 'tela-workbench.image-results.v1'
const IMAGE_PROMPT_SETTINGS_KEY = 'tela-workbench.image-prompt-settings.v1'
const IMAGE_EDIT_MAX_REFS = 16
const readSceneDraft = () => {
  try { return JSON.parse(window.localStorage.getItem(SCENE_KEY)) || {} } catch { return {} }
}
const readImageDraft = () => {
  try { return JSON.parse(window.localStorage.getItem(IMAGE_KEY)) || {} } catch { return {} }
}
const readImagePromptDraft = (tab) => {
  const draft = readImageDraft()
  const legacy = typeof draft.prompt === 'string' ? draft.prompt : ''
  const split = draft.editPrompt !== undefined || draft.redrawPrompt !== undefined
  return {
    text: split ? legacy : (tab === 'imgedit' || tab === 'redraw' ? '' : legacy),
    edit: draft.editPrompt !== undefined
      ? (typeof draft.editPrompt === 'string' ? draft.editPrompt : '')
      : (!split && tab === 'imgedit' ? legacy : ''),
    redraw: draft.redrawPrompt !== undefined
      ? (typeof draft.redrawPrompt === 'string' ? draft.redrawPrompt : '')
      : (!split && tab === 'redraw' ? legacy : ''),
  }
}
const normalizeImageResults = (source) => {
  if (!Array.isArray(source)) return []
  const rows = []
  const seen = new Set()
  for (const row of source) {
    if (!row || typeof row.path !== 'string' || !row.path || seen.has(row.path)) continue
    seen.add(row.path)
    rows.push(row)
  }
  rows.sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0))
  return rows
}
const normalizeImageCount = (value) => {
  const count = Math.floor(Number(value))
  if (!Number.isFinite(count)) return 1
  return Math.min(8, Math.max(1, count))
}
const readImageResults = () => {
  try { return normalizeImageResults(JSON.parse(window.sessionStorage.getItem(IMAGE_RESULTS_KEY) || '[]')) } catch { return [] }
}
const readImageModeDraft = () => {
  // Older drafts stored one name/seed/count/aspect/MP set for all three image
  // tabs. Seed each mode from those values once, then persist them separately.
  const draft = readImageDraft()
  const pickSeed = (value, fallback) => {
    if (value === undefined || value === null) return fallback
    const text = String(value)
    return text === '' ? '-1' : text
  }
  const pickCount = (value, fallback) => {
    if (value === undefined || value === null) return fallback
    return String(normalizeImageCount(value))
  }
  const text = {
    name: typeof draft.name === 'string' ? draft.name : '',
    aspect: typeof draft.aspect === 'string' && draft.aspect ? draft.aspect : '1:1',
    mp: draft.mp !== undefined && draft.mp !== null && draft.mp !== '' ? String(draft.mp) : '4',
    seed: pickSeed(draft.seed, '-1'),
    count: pickCount(draft.count, '1'),
  }
  return {
    text,
    edit: {
      name: typeof draft.editName === 'string' ? draft.editName : text.name,
      aspect: typeof draft.editAspect === 'string' && draft.editAspect ? draft.editAspect : 'auto',
      mp: draft.editMP !== undefined && draft.editMP !== null
        ? (draft.editMP === '' ? '4' : String(draft.editMP)) : text.mp,
      seed: pickSeed(draft.editSeed, text.seed),
      count: pickCount(draft.editCount, text.count),
    },
    redraw: {
      name: typeof draft.redrawName === 'string' ? draft.redrawName : text.name,
      seed: pickSeed(draft.redrawSeed, text.seed),
      count: pickCount(draft.redrawCount, text.count),
    },
  }
}
const newImageTemplateId = () => 'tpl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7)
const sanitizeImageTemplates = (input) => {
  if (!Array.isArray(input)) return []
  const rows = []
  const seen = new Set()
  for (const item of input) {
    if (!item || typeof item !== 'object') continue
    const id = typeof item.id === 'string' && item.id ? item.id : newImageTemplateId()
    if (seen.has(id)) continue
    const name = typeof item.name === 'string' ? item.name : ''
    const text = typeof item.text === 'string' ? item.text : ''
    if (!name.trim() && !text.trim()) continue
    seen.add(id)
    rows.push({ id, name, text })
  }
  return rows
}
const readImagePromptSettings = () => {
  const fallbackLanguage = uiLang === 'en' ? 'en' : 'zh'
  const blank = () => ({ language: fallbackLanguage, templates: [] })
  const next = { text: blank(), edit: blank(), redraw: blank() }
  try {
    const raw = JSON.parse(window.localStorage.getItem(IMAGE_PROMPT_SETTINGS_KEY) || 'null')
    if (raw && typeof raw === 'object') {
      for (const mode of ['text', 'edit', 'redraw']) {
        const src = raw[mode]
        if (!src || typeof src !== 'object') continue
        if (src.language === 'zh' || src.language === 'en') next[mode].language = src.language
        next[mode].templates = sanitizeImageTemplates(src.templates)
      }
    }
  } catch { /* use defaults */ }
  return next
}
const buildImageExpandInput = ({
  mode, idea, promptLanguage, aspectRatio, canvas, refs, images, mask,
}) => {
  const input = {
    idea,
    mode: 'expand',
    pipeline: 'image',
    promptLanguage: promptLanguage === 'zh' ? 'zh' : 'en',
  }
  if (mode === 'redraw') {
    input.task = 'redraw'
    if (canvas) input.canvas = canvas
    if (mask) input.mask = mask
    const redrawRefs = Array.isArray(refs) ? refs.filter(Boolean) : []
    if (redrawRefs.length) input.refs = redrawRefs
  } else if (mode === 'edit') {
    input.task = 'edit'
    input.images = (Array.isArray(images) ? images : []).filter(Boolean)
  } else {
    input.aspectRatio = aspectRatio
  }
  return input
}
const normalizeRefSlots = (refs, limit) => {
  const rows = []
  for (let index = 0; index < limit; index += 1) {
    const row = Array.isArray(refs) ? refs[index] : null
    const path = row && typeof row.path === 'string' ? row.path : ''
    rows.push({
      path,
      pin: path && row && row.pin !== undefined && row.pin !== null ? String(row.pin) : '',
    })
  }
  return rows
}
    const TAB_KEY = 'tela-workbench.tab.v1'
    const WORKBENCH_TAB_ID = 'dsh-tela-workbench/workbench'
    const WORKBENCH_KIND = 'tela-workbench'
    let clientCtx = null
    const MODEL_PAGE_FOR_TAB = {
      fl: 'fl', ref: 'ref', image: 'image', imgedit: 'imgedit', redraw: 'repaint',
      remake: 'remake', scene: 'scene', upscale: 'upscale',
      feature: 'fl', feature_ref: 'ref',
    }
    const NAV_PAGE_FOR_TAB = Object.assign({}, MODEL_PAGE_FOR_TAB)
    const MODEL_PAGES = [
      { id: 'fl', label: '首尾帧' },
      { id: 'ref', label: '参考图' },
      { id: 'image', label: '文生图' },
      { id: 'imgedit', label: '图生图' },
      { id: 'repaint', label: '重绘' },
      { id: 'remake', label: '人物替换' },
      { id: 'scene', label: '场景替换' },
      { id: 'upscale', label: '超分' },
    ]
    const MODEL_PAGE_LABELS = Object.fromEntries(MODEL_PAGES.map((item) => [item.id, item.label]))
    const START_FUNCTIONS = [
      { id: 'fl', label: '首尾帧', pageId: 'fl', tab: 'fl' },
      { id: 'ref', label: '参考图', pageId: 'ref', tab: 'ref' },
      { id: 'image', label: '文生图', pageId: 'image', tab: 'image' },
      { id: 'imgedit', label: '图生图', pageId: 'imgedit', tab: 'imgedit' },
      { id: 'redraw', label: '重绘', pageId: 'repaint', tab: 'redraw' },
      { id: 'feature', label: '分镜·首尾帧', pageId: 'fl', tab: 'feature' },
      { id: 'feature_ref', label: '分镜·参考图', pageId: 'ref', tab: 'feature_ref' },
      { id: 'remake', label: '人物替换', pageId: 'remake', tab: 'remake' },
      { id: 'scene', label: '场景替换', pageId: 'scene', tab: 'scene' },
      { id: 'upscale', label: '超分', pageId: 'upscale', tab: 'upscale' },
    ]
    const FUNCTION_BY_ID = Object.fromEntries(START_FUNCTIONS.map((item) => [item.id, item]))
    const FUNCTION_BY_TAB = Object.fromEntries(START_FUNCTIONS.map((item) => [item.tab, item]))
    const TAB_HINTS = {
      fl: '支持首帧、尾帧、首尾帧及纯文本生成。',
      ref: '基于参考图片或参考视频生成视频。',
      image: '根据文字提示生成图片，支持 H3-Image 与 Ideogram 4.6 模型。',
      imgedit: '根据参考图片和提示词编辑图片，支持 H3-Image 与 Ideogram 4.6 模型。',
      redraw: '上传底图并绘制遮罩，对选中区域进行局部重绘。',
      feature: '把故事写成多个镜头，一次生成一整条视频。',
      feature_ref: '把故事写成多个镜头，可以给镜头加参考图片或视频，一次生成一整条视频。',
      remake: '根据引导视频和人物参考图进行人物替换，可选钉帧。',
      scene: '根据引导视频和目标帧替换场景或背景。',
      upscale: '对已有视频或图片进行超分辨率放大，无需启动生成引擎。',
      outputs: '浏览、播放、合并或删除已保存的视频。',
      images: '浏览已保存的图片，可打开所在文件夹或删除。',
      logs: '查看引擎运行日志，排查启动或切换问题。',
    }
    function engineSessionText(pages, engine) {
      const session = (engine && engine.session) || {}
      const sessionPage = session.pageId && pages ? pages[session.pageId] : null
      const label = (sessionPage && sessionPage.label)
        || MODEL_PAGE_LABELS[session.pageId] || session.pageId || ''
      return {
        session,
        label,
        versionName: session.versionName || '',
        text: session.versionName ? (label ? label + ' · ' : '') + session.versionName : '',
      }
    }
    function pageEngineMatch(pageId, pages, engine) {
      const page = pages && pages[pageId]
      if (!page) return null
      const summary = page.summary || {}
      const status = (engine && engine.status) || 'stopped'
      const sessionInfo = engineSessionText(pages, engine)
      const sameTarget = Boolean(
        sessionInfo.session.pageId === pageId
        && sessionInfo.session.versionId === page.activeVersionId)
      const ready = status === 'ready'
      const matches = ready && sameTarget
        && String(sessionInfo.session.fingerprint || '') === String(summary.fingerprint || '')
      const pageLabel = page.label || MODEL_PAGE_LABELS[pageId] || pageId
      const versionName = summary.versionName || '未配置'
      return {
        pageId,
        page,
        summary,
        session: sessionInfo.session,
        sessionInfo,
        status,
        ready,
        starting: status === 'starting',
        sameTarget,
        matches,
        stale: ready && sameTarget && !matches,
        pageLabel,
        versionName,
        currentLabel: pageLabel + ' · ' + versionName,
        engineModel: sessionInfo.text,
      }
    }
    function pageModelNeedsConfig(page) {
      const summary = page && page.summary
      return Boolean(summary && (summary.visibleOk === false || summary.migrationPending))
    }
    const MODEL_VERSION_KINDS = {
      fl: [
        { id: 'pika', label: 'Pika H3' },
        { id: 'dwd', label: 'Pi-H3 1.5（DWD）' },
        { id: 'latent', label: '二采' },
        { id: 'standard', label: '其他 H3' },
      ],
      ref: [
        { id: 'pika', label: 'Pika H3' },
        { id: 'latent', label: '二采' },
        { id: 'standard', label: '其他 H3' },
      ],
      image: [
        { id: 'image', label: 'H3-Image' },
        { id: 'ideogram', label: 'Ideogram 4.6' },
      ],
      imgedit: [
        { id: 'image', label: 'H3-Image' },
        { id: 'ideogram', label: 'Ideogram 4.6' },
      ],
      repaint: [{ id: 'ref2va', label: 'Ref2VA' }],
      remake: [{ id: 'standard', label: 'Viggle' }],
      scene: [{ id: 'standard', label: 'Viggle' }],
      upscale: [
        { id: 'relayvsr', label: 'RelayVSR' },
        { id: 'seedvr2', label: 'SeedVR2' },
      ],
    }
    const MODEL_ROLE_LABELS = {
      checkpoint: '大模型',
      textEncoder: '文本编码器',
      videoVae: '视频 VAE',
      audioVae: '音频 VAE',
      imageVae: '图片 VAE',
      dwdAdapter: 'DWD Adapter',
      latentUpscaler: '潜空间放大器',
      upscaler: '超分模型',
      upscalerVae: '超分 VAE',
      lora: 'LoRA',
    }
    const MODEL_SAMPLERS = [
      '', 'euler', 'lcm', 'piflow', 'res_multistep', 'res_2s', 'er_sde',
      'dpmpp_2m', 'euler_ancestral', 'dpmpp_2m_sde', 'dpmpp_3m_sde',
    ]
    function editorFileRoles(pageId, kind) {
      if (pageId === 'upscale') {
        return [
          { role: 'upscaler', required: true },
          { role: 'upscalerVae', required: true },
        ]
      }
      if (pageId === 'fl' && kind === 'dwd') {
        return [
          { role: 'checkpoint', required: true },
          { role: 'textEncoder', required: true },
          { role: 'audioVae', required: true },
          { role: 'dwdAdapter', required: true },
        ]
      }
      if ((pageId === 'fl' || pageId === 'ref') && kind === 'latent') {
        return [
          { role: 'checkpoint', required: true },
          { role: 'textEncoder', required: true },
          { role: 'videoVae', required: true },
          { role: 'audioVae', required: true },
          { role: 'latentUpscaler', required: true },
        ]
      }
      if (pageId === 'image') {
        return [
          { role: 'checkpoint', required: true },
          { role: 'textEncoder', required: true },
          { role: 'imageVae', required: true },
        ]
      }
      if (pageId === 'imgedit' && kind === 'ideogram') {
        return [
          { role: 'checkpoint', required: true },
          { role: 'textEncoder', required: true },
          { role: 'imageVae', required: true },
        ]
      }
      if (pageId === 'imgedit' || pageId === 'repaint') {
        return [
          { role: 'checkpoint', required: true },
          { role: 'textEncoder', required: true },
          { role: 'imageVae', required: true },
          { role: 'videoVae', required: false },
        ]
      }
      return [
        { role: 'checkpoint', required: true },
        { role: 'textEncoder', required: true },
        { role: 'videoVae', required: true },
        { role: 'audioVae', required: true },
      ]
    }

    const c = {
      base: 'var(--dsw-alias-bg-base)',
      layer1: 'var(--dsw-alias-bg-layer-1)',
      layer2: 'var(--dsw-alias-bg-layer-2)',
      border: 'var(--dsw-alias-border-l1)',
      borderStrong: 'var(--dsw-alias-border-l2)',
      brand: 'var(--dsw-alias-brand-primary)',
      accent: 'var(--dsw-alias-state-business-primary, #4176e6)',
      text: 'var(--dsw-alias-label-primary)',
      text2: 'var(--dsw-alias-label-secondary)',
      error: 'var(--dsw-alias-state-error-primary)',
      ok: 'var(--dsw-alias-state-success-primary)',
      warn: 'var(--dsw-alias-state-warn-primary)',
      idle: 'var(--dsw-alias-state-idle-primary)',
    }
    // The theme's layer-2 is nearly white and border-l1 is barely visible on a
    // light background. Empty slots need a real surface and outline to read as
    // drop targets instead of empty page space.
    const EMPTY_SLOT_BG = 'color-mix(in srgb, ' + c.text2 + ' 7%, ' + c.layer2 + ')'
    const EMPTY_SLOT_BORDER = 'color-mix(in srgb, ' + c.text2 + ' 48%, transparent)'
    const SLOT_BUTTON_BORDER = 'color-mix(in srgb, ' + c.text2 + ' 38%, transparent)'
    // Prompt toolbar actions share one neutral button surface; disabled states
    // stay readable instead of becoming faint text.
    const PROMPT_BUTTON_STYLE = {
      display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap',
      padding: '4px 12px', borderRadius: 10,
      border: '1px solid ' + SLOT_BUTTON_BORDER,
      background: c.layer2, color: c.text, fontSize: 12, fontWeight: 600,
      boxShadow: '0 1px 2px rgba(0,0,0,.14)',
      cursor: 'pointer',
    }

    const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
    const BOX = 180
    const isVideoPath = (value) => /\.(mp4|mov|webm|mkv|avi|m4v|wmv|flv|ts)$/i.test(String(value || ''))
    const REFERENCE_SLOT_KEYS = ['ref1', 'ref2', 'ref3', 'ref4', 'ref5', 'ref6', 'ref7', 'ref8', 'ref9']
    const AUDIO_SLOT_KEYS = ['audio1', 'audio2', 'audio3', 'audio4']

    // Keep the same numbering as Tela's reference presentation: pictures and
    // videos are counted independently, video soundtracks take the first Audio
    // labels, and standalone audio refs continue after them. `videoAudioMeta`
    // comes from the Host's /clip-meta probe; null means it is still unknown.
    function buildTelaReferenceLabels(shot, videoAudioMeta) {
      const audioInfo = videoAudioMeta || {}
      let pictures = 0
      let videos = 0
      let audios = 0
      const labels = {}
      const items = []
      for (let index = 0; index < REFERENCE_SLOT_KEYS.length; index += 1) {
        const key = REFERENCE_SLOT_KEYS[index]
        const file = shot[key]
        if (!file) continue
        const kind = isVideoPath(file) ? 'video' : 'image'
        let hasAudio = false
        if (kind === 'video') {
          videos += 1
          hasAudio = Object.prototype.hasOwnProperty.call(audioInfo, file) ? audioInfo[file] : null
        } else {
          pictures += 1
        }
        const tag = kind === 'video' ? '<Video ' + videos + '>' : '<Picture ' + pictures + '>'
        let audioTag = ''
        if (kind === 'video' && hasAudio === true) {
          audios += 1
          audioTag = '<Audio ' + audios + '>'
        }
        labels[key] = { kind, tag, audioTag, hasAudio, slotIndex: index + 1 }
        items.push({
          slot: key, slotIndex: index + 1, kind, path: file, tag, audioTag, hasAudio,
        })
      }
      const standaloneAudioCount = AUDIO_SLOT_KEYS.filter((key) => shot[key]).length
      for (let index = 0; index < AUDIO_SLOT_KEYS.length; index += 1) {
        const key = AUDIO_SLOT_KEYS[index]
        const file = shot[key]
        if (!file) continue
        audios += 1
        const tag = '<Audio ' + audios + '>'
        labels[key] = { kind: 'audio', tag, audioTag: tag, hasAudio: true, slotIndex: index + 1 }
        items.push({
          slot: key, slotIndex: index + 1, kind: 'audio', path: file, tag, audioTag: tag, hasAudio: true,
        })
      }
      const videoItems = items.filter((item) => item.kind === 'video')
      const guideVideo = videoItems[0] || null
      let forcedAllowed = false
      let forcedReason = ''
      if (!videoItems.length) {
        forcedReason = '没有参考视频'
      } else if (videoItems.length > 1) {
        forcedReason = '有多个参考视频；Tela 会改用生成音频'
      } else if (guideVideo.hasAudio === null) {
        forcedReason = '正在检测参考视频有没有声音'
      } else if (guideVideo.hasAudio !== true) {
        forcedReason = '参考视频没有声音'
      } else if (standaloneAudioCount > 0) {
        forcedReason = '同时添加了额外音频'
      } else {
        forcedAllowed = true
      }
      return {
        labels, items,
        counts: {
          pictures, videos, videoHasAudio: videoItems.filter((item) => item.hasAudio === true).length,
          standaloneAudios: standaloneAudioCount, audios,
        },
        forcedAllowed, forcedReason,
        autoAudioMode: forcedAllowed ? 'forced' : 'generate',
      }
    }
    const pathName = (value) => String(value || '').split(/[\\/]/).pop()
    const replaceDwdStepPath = (value, step) => {
      const raw = String(value || '')
      const slash = Math.max(raw.lastIndexOf('\\'), raw.lastIndexOf('/'))
      const dir = raw.slice(0, slash + 1)
      const base = raw.slice(slash + 1)
      if (!/(\d+)[\s_-]*step/i.test(base)) return ''
      const nextBase = base.replace(/(\d+)([\s_-]*step)/i,
        (_, _number, suffix) => String(step) + suffix)
      return nextBase === base ? '' : dir + nextBase
    }
    const shortStamp = () => {
      const d = new Date()
      const pad = (n) => String(n).padStart(2, '0')
      return pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes())
    }
    const defaultNamePrefix = (kind) => {
      const en = uiLang === 'en'
      if (kind === 'fl') return en ? 'first-last-frame-' : '首尾帧-'
      if (kind === 'ref') return en ? 'reference-' : '参考图-'
      if (kind === 'image') return en ? 'text-to-image-' : '文生图-'
      if (kind === 'imgedit') return en ? 'image-to-image-' : '图生图-'
      if (kind === 'redraw') return en ? 'redraw-' : '重绘-'
      if (kind === 'remake') return en ? 'person-replacement-' : '人物替换-'
      if (kind === 'scene') return en ? 'scene-replacement-' : '场景替换-'
      if (kind === 'long') return en ? 'long-video-' : '长视频-'
      if (kind === 'storyboard') return en ? 'storyboard-' : '分镜-'
      if (kind === 'lastFrame') return en ? 'last-frame-' : '尾帧-'
      return ''
    }

    // Depth + hover feedback need real CSS (:hover, transitions, keyframes), which
    // inline styles cannot express. One idempotent stylesheet, theme-aware via the
    // same --dsw-alias variables the rest of the panel uses.
    const STYLE_ID = 'tela-workbench-style'
    function ensureStyles() {
      if (typeof document === 'undefined') return
      const style = document.createElement('style')
      style.id = STYLE_ID
      style.textContent = [
        '.tw-card{background:var(--dsw-alias-bg-layer-1);border-radius:14px;border:1px solid rgba(0,0,0,.06);',
        'box-shadow:0 1px 2px rgba(0,0,0,.14),0 14px 32px -22px rgba(0,0,0,.55);',
        'transition:box-shadow .18s ease,transform .18s ease,border-color .18s ease}',
        // Outer surfaces carry depth only: no hover reaction, so they never read
        // like a button and never steal attention from the controls inside.
        '.tw-lift:hover{transform:translateY(-1px)}',
        '.tw-inset{background:var(--dsw-alias-bg-layer-2);border-radius:12px;',
        'box-shadow:inset 0 1px 0 rgba(255,255,255,.05),inset 0 -1px 0 rgba(0,0,0,.08)}',
        '.tw-btn{transition:border-color .15s ease,filter .15s ease,transform .08s ease}',
        '.tw-btn:hover:not(:disabled){filter:brightness(1.06)}',
        '.tw-btn:active:not(:disabled){transform:translateY(1px);filter:brightness(.97)}',
        '.tw-btn:disabled{opacity:.55;cursor:default}',
        // A thin pale outline was the real problem; hover then brightens that
        // outline the same quiet way the cards do, instead of flashing.
        '.tw-ghost{background:var(--dsw-alias-bg-layer-2);border:1px solid color-mix(in srgb,currentColor 55%,transparent)!important;',
        'box-shadow:0 1px 2px rgba(0,0,0,.08)}',
        '.tw-ghost:hover:not(:disabled){border-color:color-mix(in srgb,currentColor 80%,transparent)!important}',
        '.tw-ghost:disabled,.tw-soft:disabled{opacity:.55;cursor:default}',
        '.tw-tab{transition:background-color .15s ease,color .15s ease}',
        // Inside the header card now, so it carries no surface of its own.
        '.tw-tabs{padding:0}',
        '.tw-tab:hover{background:var(--dsw-alias-bg-layer-2)}',
        // The active tab is a raised pill, so the bar reads as a container rather
        // than a groove with a line under it.
        '.tw-tab-on{background:var(--dsw-alias-bg-layer-2)!important;',
        'box-shadow:0 1px 2px rgba(0,0,0,.16),inset 0 1px 0 rgba(255,255,255,.06)}',
        '.tw-row{transition:background-color .14s ease}',
        '.tw-row:hover{background:var(--dsw-alias-bg-layer-2)}',
        '.tw-slot{transition:transform .16s ease,box-shadow .16s ease,filter .16s ease}',
        '.tw-slot:hover{filter:brightness(1.08)}',
        '.tw-add{transition:filter .16s ease,transform .16s ease,box-shadow .16s ease}',
        '.tw-add:hover{filter:brightness(1.07);transform:translateY(-1px);box-shadow:0 12px 28px -16px rgba(0,0,0,.6)}',
        '.tw-strip{background:var(--dsw-alias-bg-layer-1);border-radius:10px}',
        // Form controls get their own contrast rules: the alias borders are very
        // light in the light theme, which made every input and select invisible.
        '.tw-panel input:not([type=checkbox]):not([type=file]),',
        '.tw-panel select,.tw-panel textarea{',
        'border:1px solid color-mix(in srgb,currentColor 42%,transparent)!important;',
        'background:var(--dsw-alias-bg-base)!important;',
        'box-shadow:inset 0 1px 2px rgba(0,0,0,.06);',
        'transition:border-color .15s ease,box-shadow .15s ease}',
        '.tw-panel input:not([type=checkbox]):not([type=file]):hover,',
        '.tw-panel select:hover,.tw-panel textarea:hover{',
        'border-color:color-mix(in srgb,currentColor 60%,transparent)!important}',
        '.tw-panel input:not([type=checkbox]):not([type=file]):focus,',
        '.tw-panel select:focus,.tw-panel textarea:focus{',
        'border-color:color-mix(in srgb,currentColor 80%,transparent)!important;',
        'box-shadow:0 0 0 3px color-mix(in srgb,currentColor 14%,transparent)!important}',
        // Proper dropdown: no native arrow, same 36px height as a button, chevron.
        '.tw-panel select.tw-select{appearance:none;-webkit-appearance:none;height:36px;',
        'line-height:34px;padding:0 30px 0 12px!important;box-sizing:border-box;cursor:pointer;width:100%;min-width:0;',
        'background-image:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 12 12\'%3E%3Cpath d=\'M2.5 4.5 6 8l3.5-3.5\' fill=\'none\' stroke=\'%238a8f98\' stroke-width=\'1.6\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/%3E%3C/svg%3E")!important;',
        'background-repeat:no-repeat!important;background-position:right 10px center!important;',
        'background-size:12px!important}',
        // Dialogs: the default 42%-alpha border is invisible on light themes, so
        // form fields inside a .tw-form card get a solid outline and a contrasting
        // surface.
        '.tw-panel .tw-form input:not([type=checkbox]):not([type=file]),',
        '.tw-panel .tw-form select,.tw-panel .tw-form textarea{',
        'border:1px solid color-mix(in srgb,currentColor 68%,transparent)!important;',
        'background:var(--dsw-alias-bg-base)!important;border-radius:9px!important;',
        'box-shadow:inset 0 1px 2px rgba(0,0,0,.08)}',
        '.tw-panel .tw-form input:focus,.tw-panel .tw-form select:focus{',
        'border-color:color-mix(in srgb,currentColor 90%,transparent)!important;',
        'box-shadow:0 0 0 3px color-mix(in srgb,currentColor 18%,transparent)!important}',
        '.tw-panel .tw-form>*{min-width:0;box-sizing:border-box}',
        '.tw-panel .tw-form label{min-width:0}',
        '.tw-panel .tw-form select{max-width:100%}',
        '.tw-panel input.tw-resource-slider[type=range]{border:0!important;background:transparent!important;box-shadow:none!important;padding:0!important;height:18px!important;width:180px;accent-color:var(--dsw-alias-state-business-primary, #4176e6)}',
        '.tw-panel input.tw-resource-slider[type=range]:hover,.tw-panel input.tw-resource-slider[type=range]:focus{border:0!important;box-shadow:none!important;outline:2px solid color-mix(in srgb,var(--dsw-alias-state-business-primary, #4176e6) 45%,transparent);outline-offset:2px}',
        '.tw-panel input.tw-resource-input.is-invalid{border-color:var(--dsw-alias-state-error-primary)!important}',
        '.tw-panel input.tw-resource-input.is-invalid:hover,.tw-panel input.tw-resource-input.is-invalid:focus{border-color:var(--dsw-alias-state-error-primary)!important}',
        // Indeterminate stripe: tela gives no percentage when stderr is a pipe.
        '.tw-indet{position:relative;overflow:hidden;background:var(--dsw-alias-bg-layer-2);border-radius:999px}',
        '.tw-indet::after{content:"";position:absolute;top:0;bottom:0;width:38%;border-radius:999px;',
        'background:linear-gradient(90deg,transparent,rgba(140,170,255,.85),transparent);',
        'animation:tw-slide 1.3s linear infinite}',
        '@keyframes tw-slide{0%{transform:translateX(-110%)}100%{transform:translateX(320%)}}',
        // Tinted controls: inner buttons were reading as flat grey next to the
        // elevated cards, so they get a colour wash keyed to their accent.
        '.tw-soft{background:var(--dsw-alias-bg-layer-2);',
        'border:1px solid color-mix(in srgb,currentColor 50%,transparent)!important;',
        'box-shadow:0 1px 2px rgba(0,0,0,.08)}',
        '.tw-soft:hover:not(:disabled){border-color:color-mix(in srgb,currentColor 75%,transparent)!important}',
        // AI expand action and its requirement selector read as one two-part control.
        '.tw-ai-pair{display:inline-flex;align-items:stretch;flex:0 0 auto;max-width:100%;min-width:0;border-radius:10px;background:var(--dsw-alias-bg-layer-2);box-shadow:0 1px 2px rgba(0,0,0,.14),inset 0 1px 0 rgba(255,255,255,.05)}',
        '.tw-ai-action{appearance:none;-webkit-appearance:none;border:none;background:transparent;color:var(--dsw-alias-label-primary);display:inline-flex;align-items:center;justify-content:center;padding:4px 12px;border-radius:10px 0 0 10px;font:inherit;font-size:12px;line-height:1.2;font-weight:600;cursor:pointer;white-space:nowrap;transition:background-color .15s ease,opacity .15s ease}',
        '.tw-ai-action:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}',
        '.tw-ai-action:disabled{opacity:.55;cursor:default}',
        '.tw-ai-pick{appearance:none;-webkit-appearance:none;border:none;border-left:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);padding:2px 6px;border-radius:0 10px 10px 0;display:inline-flex;align-items:center;gap:4px;font:inherit;font-size:11.5px;line-height:1.15;max-width:230px;min-width:0;white-space:nowrap;cursor:pointer;transition:background-color .15s ease}',
        '.tw-ai-pick:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}',
        '.tw-prompt-action{appearance:none;-webkit-appearance:none;flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,var(--dsw-alias-bg-layer-1));color:var(--dsw-alias-label-primary);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 52%,transparent);padding:5px 12px;border-radius:10px;font:inherit;font-size:12px;line-height:1.2;font-weight:650;cursor:pointer;white-space:nowrap;box-shadow:0 1px 2px rgba(0,0,0,.12);transition:background-color .15s ease,border-color .15s ease,opacity .15s ease}',
        '.tw-prompt-action:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 75%,transparent)}',
        '.tw-prompt-action:disabled{opacity:.55;cursor:default}',
        '.tw-prompt-quiet{appearance:none;-webkit-appearance:none;border:none;flex:0 0 auto;background:transparent;color:var(--dsw-alias-label-secondary);display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:9px;font:inherit;font-size:12px;line-height:1.2;cursor:pointer;white-space:nowrap;transition:background-color .15s ease,color .15s ease,opacity .15s ease}',
        '.tw-prompt-quiet:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
        '.tw-prompt-quiet:disabled{opacity:.55;cursor:default}',
        '.tw-prompt-manage{appearance:none;-webkit-appearance:none;border:1px solid color-mix(in srgb,currentColor 28%,transparent);flex:0 0 auto;background:transparent;color:var(--dsw-alias-label-secondary);display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:9px;font:inherit;font-size:12px;line-height:1.2;cursor:pointer;white-space:nowrap;transition:background-color .15s ease,border-color .15s ease,color .15s ease}',
        '.tw-prompt-manage:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);border-color:color-mix(in srgb,currentColor 55%,transparent);color:var(--dsw-alias-label-primary)}',
        '.tw-prompt-manage:disabled{opacity:.55;cursor:default}',
        '.tw-prompt-manage.is-danger:hover:not(:disabled){color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 50%,transparent)}',
        '.tw-badge{background:color-mix(in srgb,var(--tw-accent,var(--dsw-alias-brand-primary)) 18%,transparent);',
        'border:1px solid color-mix(in srgb,var(--tw-accent,var(--dsw-alias-brand-primary)) 40%,transparent);',
        'color:var(--tw-accent,var(--dsw-alias-brand-primary))}',
        '.tw-dot{position:relative}',
        '.tw-dot::after{content:"";position:absolute;inset:-3px;border-radius:999px;border:1px solid currentColor;opacity:0;',
        'animation:tw-breathe 2.6s ease-in-out infinite}',
        '@keyframes tw-breathe{0%,100%{opacity:0;transform:scale(.9)}50%{opacity:.45;transform:scale(1.15)}}',
        // Navigation: the active tab and its model version read as one control.
        '.tw-nav{display:flex;align-items:center;gap:8px;flex-wrap:nowrap;height:36px;min-width:0}',
        '.tw-nav-scroll{display:flex;align-items:center;gap:4px;flex:1 1 auto;min-width:0;height:36px;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;overscroll-behavior-x:contain}',
        '.tw-nav-scroll::-webkit-scrollbar{display:none}',
        '.tw-mask-stage{scrollbar-width:auto;scrollbar-color:auto;overscroll-behavior:contain}',
        '.tw-mask-stage::-webkit-scrollbar{display:block;width:14px;height:14px}',
        '.tw-mask-stage::-webkit-scrollbar-track{background:#171717}',
        '.tw-mask-stage::-webkit-scrollbar-thumb{background:#7d7d7d;border:3px solid #171717;border-radius:7px}',
        '.tw-mask-stage::-webkit-scrollbar-thumb:hover{background:#9a9a9a}',
        '.tw-mask-stage::-webkit-scrollbar-corner{background:#171717}',
        '.tw-nav-scroll>.tw-nav-tab,.tw-nav-scroll>.tw-nav-pair{flex:0 0 auto}',
        '.tw-nav-tab{appearance:none;-webkit-appearance:none;border:none;background:transparent;color:var(--dsw-alias-label-secondary);padding:7px 12px;border-radius:9px;font:inherit;font-size:13px;line-height:1.2;cursor:pointer;white-space:nowrap;transition:background-color .15s ease,color .15s ease}',
        '.tw-nav-tab:hover{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
        '.tw-nav-tab.is-active{background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.14),inset 0 1px 0 rgba(255,255,255,.05)}',
        '.tw-nav-pair{position:relative;display:inline-flex;align-items:stretch;border-radius:10px;background:var(--dsw-alias-bg-layer-2);box-shadow:0 1px 2px rgba(0,0,0,.14),inset 0 1px 0 rgba(255,255,255,.05)}',
        '.tw-nav-pair>.tw-nav-tab{background:transparent!important;box-shadow:none!important;border-radius:10px 0 0 10px;padding-right:8px}',
        '.tw-nav-pair>.tw-nav-tab:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent)!important}',
        '.tw-nav-version{appearance:none;border:none;border-left:1px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-primary);padding:7px 10px 7px 9px;border-radius:0 10px 10px 0;display:inline-flex;align-items:center;gap:7px;font:inherit;font-size:12px;font-weight:600;max-width:220px;cursor:pointer;transition:background-color .15s ease}',
        '.tw-nav-version:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}',
        '.tw-nav-version-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.tw-nav-chevron{width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg) translateY(-1px);opacity:.6;flex:0 0 auto}',
        '.tw-nav-warn{width:6px;height:6px;border-radius:999px;background:var(--dsw-alias-state-warn-primary);flex:0 0 auto}',
        '.tw-nav-rule{width:1px;height:18px;background:var(--dsw-alias-border-l1);margin:0 4px}',
        '.tw-nav-config{flex:0 0 auto;appearance:none;display:inline-grid;grid-template-columns:20px auto;grid-template-rows:auto auto;align-items:center;align-content:center;column-gap:8px;row-gap:1px;height:36px;padding:0 11px 0 9px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 46%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-label-primary);border-radius:10px;font:inherit;cursor:pointer;text-align:left;white-space:nowrap;box-sizing:border-box;transition:background-color .15s ease,border-color .15s ease,box-shadow .15s ease}',
        '.tw-nav-config:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 68%,transparent);box-shadow:0 2px 8px color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}',
        '.tw-nav-config.needs-config{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 48%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent)}',
        '.tw-nav-config.needs-config:hover{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 68%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 14%,transparent)}',
        '.tw-nav-config-icon{grid-row:1 / 3;display:grid;place-items:center;width:20px;height:20px;color:var(--dsw-alias-brand-primary);flex:0 0 auto}',
        '.tw-nav-config.needs-config .tw-nav-config-icon{color:var(--dsw-alias-state-warn-primary)}',
        '.tw-nav-config-title{font-size:12px;font-weight:650;color:var(--dsw-alias-label-primary);line-height:1.12}',
        '.tw-nav-config-sub{font-size:11px;letter-spacing:.015em;color:var(--dsw-alias-label-secondary)}',
        '.tw-nav-hint{min-width:0;height:18px;line-height:18px;font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.tw-menu{position:absolute;top:calc(100% + 6px);right:0;z-index:120;min-width:236px;max-width:min(340px,86vw);padding:6px;border-radius:12px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);box-shadow:0 22px 54px -18px rgba(0,0,0,.6),0 2px 8px rgba(0,0,0,.18)}',
        '.tw-menu-head{padding:7px 9px 4px;font-size:10.5px;letter-spacing:.04em;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:7px;font-weight:600}',
        '.tw-menu-item{width:100%;box-sizing:border-box;display:flex;align-items:center;gap:8px;border:none;background:transparent;color:var(--dsw-alias-label-primary);border-radius:8px;padding:7px 9px;font:inherit;font-size:12.5px;text-align:left;cursor:pointer;transition:background-color .12s ease}',
        '.tw-menu-item:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2)}',
        '.tw-menu-item:disabled{opacity:.55;cursor:default}',
        '.tw-menu-item.is-current{font-weight:600}',
        '.tw-menu-check{width:15px;height:15px;display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-brand-primary);font-size:11px;flex:0 0 auto}',
        '.tw-menu-name{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.tw-menu-pill{font-size:10px;line-height:16px;padding:0 6px;border-radius:999px;color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 14%,transparent);white-space:nowrap}',
        '.tw-menu-sep{height:1px;background:var(--dsw-alias-border-l1);margin:6px 6px}',
        '.tw-menu-cascade{display:flex;align-items:flex-start;gap:4px;width:min(320px,calc(100vw - 16px));max-width:min(320px,calc(100vw - 16px));min-width:0;box-sizing:border-box;padding:0;background:transparent;border:none;box-shadow:none;pointer-events:none}',
        '.tw-menu-pane{display:grid;gap:2px;align-content:start;align-self:flex-start;min-width:0;max-height:min(65vh,520px);overflow-y:auto;box-sizing:border-box;padding:6px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);border-radius:12px;box-shadow:0 22px 54px -18px rgba(0,0,0,.6),0 2px 8px rgba(0,0,0,.18);pointer-events:auto}',
        '.tw-menu-pages{flex:0 0 96px;max-width:96px;min-width:0}',
        '.tw-menu-versions{flex:1 1 0;min-width:0}',
        '.tw-menu-arrow{flex:0 0 auto;font-size:14px;line-height:1;color:var(--dsw-alias-label-secondary);opacity:.65}',
        '.tw-menu-item.is-open{background:var(--dsw-alias-bg-layer-2)}',
        '.tw-menu-cascade .tw-menu-head{padding:2px 9px 4px}',
        '.tw-menu-note{padding:6px 9px 3px;font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary)}',
        '.tw-engine-model{display:flex;align-items:center;gap:8px;flex-wrap:nowrap;margin-top:10px;height:36px;min-height:36px;padding:0 11px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-2);font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.2;overflow:hidden;box-sizing:border-box}',
        '.tw-engine-model-label{flex:0 0 auto;white-space:nowrap}',
        '.tw-engine-model-current{flex:1 1 auto;min-width:0;color:var(--dsw-alias-label-primary);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.tw-engine-model-session{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:65%;flex:0 1 auto;white-space:nowrap}',
        '.tw-engine-model-status{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.tw-engine-model>.tw-file-btn{flex:0 0 auto}',
        '.tw-engine-model-state{width:6px;height:6px;border-radius:999px;background:var(--dsw-alias-state-idle-primary);flex:0 0 auto}',
        '.tw-start-pair{position:relative;display:inline-flex;align-items:stretch;width:264px;max-width:100%;flex:0 1 auto;min-width:0;border-radius:10px;box-shadow:0 1px 2px rgba(0,0,0,.14)}',
        '.tw-start-main{appearance:none;border:none;height:36px;flex:1 1 auto;min-width:0;padding:0 11px;border-radius:9px 0 0 9px;background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);font:inherit;font-size:12px;font-weight:650;line-height:1;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:filter .15s ease}',
        '.tw-start-main:hover:not(:disabled){filter:brightness(1.06)}',
        '.tw-start-main:disabled{opacity:.55;cursor:default}',
        '.tw-start-pick{appearance:none;border:none;border-left:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 48%,transparent);height:36px;flex:1 1 138px;min-width:0;display:inline-flex;align-items:center;gap:7px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);padding:0 10px;border-radius:0 9px 9px 0;font:inherit;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;overflow:hidden;transition:background-color .15s ease}',
        '.tw-start-pick:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1)}',
        '.tw-start-pick:disabled{opacity:.55;cursor:default}',
        '.tw-start-pick-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.tw-submit-hint{display:flex;align-items:center;gap:8px;height:48px;min-height:48px;padding:5px 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 75%,transparent);color:var(--dsw-alias-label-secondary);overflow:hidden;box-sizing:border-box}',
        '.tw-submit-hint-dot{width:6px;height:6px;border-radius:999px;background:var(--dsw-alias-state-idle-primary);flex:0 0 auto}',
        '.tw-submit-hint-text{flex:1 1 auto;min-width:0;display:grid;gap:2px}',
        '.tw-submit-hint-main{font-size:11.5px;font-weight:600;line-height:1.25;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.tw-submit-hint-meta{font-size:10.5px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.tw-submit-hint.is-ok{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 26%,transparent)}',
        '.tw-submit-hint.is-ok .tw-submit-hint-dot{background:var(--dsw-alias-state-success-primary)}',
        '.tw-submit-hint.is-warn{border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 36%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 7%,transparent)}',
        '.tw-submit-hint.is-warn .tw-submit-hint-dot{background:var(--dsw-alias-state-warn-primary)}',
        '.tw-submit-hint.is-error{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 36%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 7%,transparent)}',
        '.tw-submit-hint.is-error .tw-submit-hint-dot{background:var(--dsw-alias-state-error-primary)}',
        // Three-level model configuration dialog.
        '.tw-panel-overlay{position:fixed;top:var(--tw-panel-top,0px);left:var(--tw-panel-left,0px);width:var(--tw-panel-width,100vw);height:var(--tw-panel-height,100vh);box-sizing:border-box}',
        '.tw-cfg-overlay{position:fixed;top:var(--tw-panel-top,0px);left:var(--tw-panel-left,0px);width:var(--tw-panel-width,100vw);height:var(--tw-panel-height,100vh);z-index:10002;display:grid;place-items:center;padding:18px;background:rgba(0,0,0,.52);box-sizing:border-box}',
        '.tw-cfg-card{width:min(920px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden;border-radius:16px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l2);box-shadow:0 28px 80px -20px rgba(0,0,0,.65),0 2px 8px rgba(0,0,0,.18)}',
        '.tw-prompt-style-card{width:min(900px,100%);height:860px;max-height:100%}',
        '.tw-cfg-head{display:flex;align-items:flex-start;gap:12px;padding:17px 20px 13px;border-bottom:1px solid var(--dsw-alias-border-l1);flex:0 0 auto}',
        '.tw-cfg-title{font-size:15px;font-weight:650;color:var(--dsw-alias-label-primary)}',
        '.tw-cfg-subtitle{margin-top:3px;font-size:11.5px;line-height:1.6;color:var(--dsw-alias-label-secondary)}',
        '.tw-cfg-close{appearance:none;border:none;background:transparent;color:var(--dsw-alias-label-secondary);font-size:16px;line-height:1;cursor:pointer;padding:4px;border-radius:7px;flex:0 0 auto}',
        '.tw-cfg-close:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}',
        '.tw-cfg-close:disabled{opacity:.55;cursor:default}',
        '.tw-cfg-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:14px 20px 16px;display:grid;gap:14px;align-content:start}',
        '.tw-cfg-foot{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:11px 20px 13px;border-top:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}',
        '.tw-cfg-level{display:grid;gap:6px}',
        '.tw-cfg-level-label{font-size:10.5px;font-weight:650;letter-spacing:.06em;color:var(--dsw-alias-label-secondary)}',
        '.tw-cfg-pages{display:flex;align-items:center;gap:3px;flex-wrap:wrap;padding:3px;border-radius:11px;background:var(--dsw-alias-bg-layer-2);align-self:start}',
        '.tw-cfg-page{appearance:none;border:none;background:transparent;color:var(--dsw-alias-label-secondary);padding:6px 12px;border-radius:8px;font:inherit;font-size:12.5px;cursor:pointer;transition:background-color .12s ease,color .12s ease,box-shadow .12s ease}',
        '.tw-cfg-page:disabled{cursor:default;opacity:.55}',
        '.tw-cfg-page:hover{color:var(--dsw-alias-label-primary)}',
        '.tw-cfg-page.is-active{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-weight:600;box-shadow:0 1px 2px rgba(0,0,0,.16)}',
        '.tw-cfg-versions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}',
        '.tw-cfg-version{appearance:none;display:inline-flex;align-items:center;gap:7px;max-width:280px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:10px;padding:7px 11px;font:inherit;font-size:12.5px;cursor:pointer;transition:border-color .15s ease,box-shadow .15s ease,background-color .15s ease}',
        '.tw-cfg-version:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}',
        '.tw-cfg-version.is-selected{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent)}',
        '.tw-cfg-version.is-add{border-style:dashed;color:var(--dsw-alias-label-secondary);background:transparent}',
        '.tw-cfg-version.is-add:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}',
        '.tw-cfg-version.is-add.is-selected{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}',
        '.tw-cfg-version:disabled{cursor:default;opacity:.55}',
        '.tw-nav button:focus-visible,.tw-start-pair button:focus-visible,.tw-ai-pair button:focus-visible,.tw-prompt-action:focus-visible,.tw-prompt-quiet:focus-visible,.tw-prompt-manage:focus-visible,.tw-cfg-card button:focus-visible,.tw-cfg-card input:focus-visible,.tw-cfg-card select:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent);outline-offset:2px}',
        '.tw-cfg-version-name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.tw-cfg-pill{font-size:10px;line-height:16px;padding:0 6px;border-radius:999px;white-space:nowrap;flex:0 0 auto}',
        '.tw-cfg-pill.ok{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 15%,transparent)}',
        '.tw-cfg-pill.warn{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 14%,transparent)}',
        '.tw-cfg-pill.latent{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent)}',
        '.tw-cfg-toolbar{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap}',
        '.tw-cfg-toolbar-title{display:flex;align-items:center;gap:8px;min-width:0;font-size:12.5px;color:var(--dsw-alias-label-secondary)}',
        '.tw-cfg-toolbar-title strong{color:var(--dsw-alias-label-primary);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
        '.tw-cfg-section{display:grid;gap:9px;padding:12px;border:1px solid var(--dsw-alias-border-l1);border-radius:11px;background:var(--dsw-alias-bg-layer-2)}',
        '.tw-cfg-section-head{display:flex;align-items:center;justify-content:space-between;gap:9px;flex-wrap:wrap}',
        '.tw-cfg-section-title{font-size:12.5px;font-weight:650;color:var(--dsw-alias-label-primary)}',
        '.tw-cfg-section-hint{font-size:11px;color:var(--dsw-alias-label-secondary);line-height:1.5}',
        '.tw-cfg-input,.tw-cfg-select{width:100%;min-width:0;padding:8px 10px;border-radius:9px;border:1px solid color-mix(in srgb,currentColor 42%,transparent);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;box-sizing:border-box;outline:none;box-shadow:inset 0 1px 2px rgba(0,0,0,.06)}',
        '.tw-cfg-select{cursor:pointer}',
        '.tw-cfg-input:focus,.tw-cfg-select:focus,.tw-file-input:focus,.tw-lora-control:focus{border-color:color-mix(in srgb,currentColor 78%,transparent);box-shadow:0 0 0 3px color-mix(in srgb,currentColor 14%,transparent)}',
        '.tw-cfg-card input[type=checkbox]{accent-color:var(--dsw-alias-brand-primary)}',
        '.tw-file-field{display:grid;gap:5px;min-width:0}',
        '.tw-file-label{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary)}',
        '.tw-file-row{display:flex;align-items:center;gap:8px;min-width:0}',
        '.tw-file-input{flex:1 1 auto;min-width:0;padding:7px 9px;border-radius:8px;border:1px solid color-mix(in srgb,currentColor 42%,transparent);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;outline:none;box-shadow:inset 0 1px 2px rgba(0,0,0,.06)}',
        '.tw-file-btn{appearance:none;flex:0 0 auto;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:8px;padding:7px 11px;font:inherit;font-size:12px;cursor:pointer;white-space:nowrap;transition:filter .15s ease}',
        '.tw-file-btn:hover:not(:disabled){filter:brightness(1.06)}',
        '.tw-file-btn:disabled{opacity:.55;cursor:default}',
        '.tw-file-msg{font-size:11px;line-height:1.55;color:var(--dsw-alias-state-error-primary)}',
        '.tw-file-msg.warn{color:var(--dsw-alias-state-warn-primary)}',
        '.tw-file-msg.ok{color:var(--dsw-alias-label-secondary)}',
        '.tw-cfg-warning{font-size:11.5px;line-height:1.6;color:var(--dsw-alias-state-warn-primary);padding:8px 10px;border-radius:9px;border:1px solid color-mix(in srgb,var(--dsw-alias-state-warn-primary) 35%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 8%,transparent)}',
        '.tw-cfg-error{font-size:11.5px;line-height:1.6;color:var(--dsw-alias-state-error-primary)}',
        '.tw-cfg-note{font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary)}',
        '.tw-cfg-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
        '.tw-cfg-actions .tw-btn{padding:5px 10px!important;font-size:11.5px!important;border-radius:8px!important}',
        '.tw-cfg-actions .tw-btn.danger{color:var(--dsw-alias-state-error-primary)!important}',
        '.tw-lora-card{display:grid;gap:7px;padding:9px;border-radius:9px;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1)}',
        '.tw-lora-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
        '.tw-lora-control{width:74px;padding:5px 7px;border-radius:7px;border:1px solid color-mix(in srgb,currentColor 42%,transparent);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;outline:none}',
      ].join('')
      // Hot reload keeps the old <style> around; refresh it in place instead of
      // bailing out, otherwise CSS edits never reach a live page.
      const previous = document.getElementById(STYLE_ID)
      if (previous) {
        previous.textContent = style.textContent
        return
      }
      document.head.appendChild(style)
    }
    let shotCounter = 0
    const WINDOW_BLEND_MODES = ['auto', 'average', 'pin', 'warmup']
    const WINDOW_DEFAULTS = {
      frames: '124', overlap: '22', blendMode: 'warmup', blendParam: '4:5', rope: 'local',
    }
    // Stable across reloads: the id is persisted with the draft and sent to the
    // Host, so a clip keeps its task list after a refresh.
    const freshShotId = () => 's' + (++shotCounter) + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
      const newShot = (audio = 'auto') => ({
  id: freshShotId(), name: '', first: '', last: '', prompt: '', seconds: 15, seed: '-1',
  ratio: '9:16', mp: 1, audio, manual: false, sizeText: '', framesText: '',
  latentSplit: '4+2', latentScale: '2',
  windowEnabled: false, windowFrames: WINDOW_DEFAULTS.frames, windowOverlap: WINDOW_DEFAULTS.overlap,
  windowBlendMode: WINDOW_DEFAULTS.blendMode, windowBlendParam: WINDOW_DEFAULTS.blendParam,
  windowRope: WINDOW_DEFAULTS.rope,
  ref1: '', ref2: '', ref3: '', ref4: '', ref5: '', ref6: '', ref7: '', ref8: '', ref9: '',
  audio1: '', audio2: '', audio3: '', audio4: '',
  })
    // A restored draft keeps its contents but never its ids: those must stay unique
    // against the shots added after the reload.
    const reviveShot = (shot) => Object.assign(
  {
    ref1: '', ref2: '', ref3: '', ref4: '', ref5: '', ref6: '', ref7: '', ref8: '', ref9: '',
    audio1: '', audio2: '', audio3: '', audio4: '',
  },
      shot,
      { id: shot && shot.id ? shot.id : freshShotId() },
    )
    const STORYBOARD_MAX_SHOTS = 64
    const STORYBOARD_DRAFT_VERSION = 2
    const STORYBOARD_REF_ACCEPT = 'image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm,audio/wav,audio/mpeg,audio/flac,audio/ogg'
    const isStoryboardImagePath = (value) => /\.(png|jpe?g|webp)$/i.test(String(value || ''))
    const storyboardRefKind = (value) => {
      const file = String(value || '')
      if (/\.(png|jpe?g|webp)$/i.test(file)) return 'image'
      if (/\.(mp4|mov|webm)$/i.test(file)) return 'video'
      if (/\.(wav|mp3|flac|ogg)$/i.test(file)) return 'audio'
      return ''
    }
    const newStoryboardShot = () => ({
      id: freshShotId(), prompt: '', seconds: '', chain: true,
      first: '', last: '', refs: [], seed: '', cfg: '', promptNeg: '', refmod: '',
    })
    const freshStoryboardForm = () => ({
      name: '', idea: '', targetSeconds: '', ratio: '9:16', mp: 1,
      audio: 'generate', seed: '', shots: [],
    })
    const normalizeStoryboardShot = (raw) => {
      const saved = raw && typeof raw === 'object' ? raw : {}
      return {
        id: saved.id ? String(saved.id) : freshShotId(),
        prompt: String(saved.prompt || ''),
        seconds: saved.seconds === undefined || saved.seconds === null || saved.seconds === ''
          ? '' : String(saved.seconds),
        chain: saved.chain !== false,
        first: String(saved.first || ''),
        last: String(saved.last || ''),
        refs: Array.isArray(saved.refs) ? saved.refs.map(String).filter(Boolean) : [],
        seed: saved.seed === undefined || saved.seed === null ? '' : String(saved.seed),
        cfg: saved.cfg === undefined || saved.cfg === null ? '' : String(saved.cfg),
        promptNeg: String(saved.promptNeg || saved.prompt_neg || ''),
        refmod: Array.isArray(saved.refmod) ? saved.refmod.join(', ') : String(saved.refmod || ''),
      }
    }
    const normalizeStoryboardForm = (raw) => {
      const fallback = freshStoryboardForm()
      const saved = raw && typeof raw === 'object' ? raw : {}
      const savedShots = Array.isArray(saved.shots) ? saved.shots.slice(0, STORYBOARD_MAX_SHOTS) : []
      return {
        name: String(saved.name || ''),
        idea: String(saved.idea || ''),
        targetSeconds: saved.targetSeconds === undefined || saved.targetSeconds === null ? '' : String(saved.targetSeconds),
        ratio: typeof saved.ratio === 'string' && saved.ratio ? saved.ratio : fallback.ratio,
        mp: saved.mp === undefined || saved.mp === '' ? fallback.mp : saved.mp,
        audio: saved.audio === 'none' ? 'none' : 'generate',
        seed: saved.seed === undefined || saved.seed === null ? '' : String(saved.seed),
        shots: savedShots.length ? savedShots.map(normalizeStoryboardShot) : fallback.shots,
      }
    }
    const isBlankStoryboardShot = (raw) => {
      const saved = raw && typeof raw === 'object' ? raw : {}
      const seconds = saved.seconds
      return !String(saved.prompt || '').trim()
        && !String(saved.first || '')
        && !String(saved.last || '')
        && !(Array.isArray(saved.refs) && saved.refs.length)
        && !String(saved.seed || '').trim()
        && !String(saved.cfg || '').trim()
        && !String(saved.promptNeg || saved.prompt_neg || '').trim()
        && !String(saved.refmod || '').trim()
        && saved.chain !== false
        && (seconds === undefined || seconds === null || seconds === ''
          || seconds === '5' || seconds === 5 || seconds === '5.0')
    }
    const normalizeStoryboardDraft = (raw, legacy) => {
      const saved = raw && typeof raw === 'object' ? raw : {}
      if (legacy && Array.isArray(saved.shots) && saved.shots.length === 1
        && isBlankStoryboardShot(saved.shots[0])) {
        return normalizeStoryboardForm(Object.assign({}, saved, { shots: [] }))
      }
      return normalizeStoryboardForm(saved)
    }
    const FPS = 24
    const RATIOS = [['9:16', [9, 16]], ['16:9', [16, 9]], ['1:1', [1, 1]], ['4:3', [4, 3]], ['3:4', [3, 4]], ['21:9', [21, 9]], ['3:2', [3, 2]], ['2:3', [2, 3]]]
    const RATIO_MAP = Object.fromEntries(RATIOS)

    // Verbatim port of ComfyUI's own ResolutionSelector
    // (comfy_extras/nodes_resolution.py). Two details that matter:
    //   - the area unit is 1024*1024, not 1e6
    //   - each axis is snapped to its own multiple; tela needs 32, ComfyUI's
    //     default is 8, which is why the same "0.92 MP" gives 736x1312 here.
    function solveSize(parts, megapixels) {
      const wr = parts[0]
      const hr = parts[1]
      const mp = Math.max(0.1, Math.min(16, Number(megapixels) || 1))
      const scale = Math.sqrt((mp * 1024 * 1024) / (wr * hr))
      const w = Math.max(32, Math.round((wr * scale) / 32) * 32)
      const h = Math.max(32, Math.round((hr * scale) / 32) * 32)
      return { w, h }
    }

    // Frame count must satisfy 17n+5; seconds is what a human actually thinks in.
    function snapFrameCount(value) {
      const target = Math.max(5, Math.round(Number(value) || 0))
      const n = Math.max(0, Math.round((target - 5) / 17))
      return 17 * n + 5
    }
    function framesForSeconds(seconds) {
      const target = Math.max(5, Math.round((Number(seconds) || 15) * FPS))
      return snapFrameCount(target)
    }
    function windowFramesTextOf(shot) {
      return shot && shot.windowFrames !== undefined && shot.windowFrames !== null
        ? String(shot.windowFrames) : WINDOW_DEFAULTS.frames
    }
    function windowOverlapTextOf(shot) {
      return shot && shot.windowOverlap !== undefined && shot.windowOverlap !== null
        ? String(shot.windowOverlap) : WINDOW_DEFAULTS.overlap
    }
    function windowBlendModeOf(shot) {
      return shot && WINDOW_BLEND_MODES.includes(shot.windowBlendMode)
        ? shot.windowBlendMode : WINDOW_DEFAULTS.blendMode
    }
    function windowBlendParamOf(shot) {
      if (shot && shot.windowBlendParam !== undefined && shot.windowBlendParam !== null) {
        return String(shot.windowBlendParam)
      }
      return windowBlendModeOf(shot) === 'warmup' ? WINDOW_DEFAULTS.blendParam : ''
    }
    function windowBlendValueOf(shot) {
      const mode = windowBlendModeOf(shot)
      if (mode === 'auto' || mode === 'average') return mode
      const param = windowBlendParamOf(shot).trim()
      return param ? mode + ':' + param : mode
    }
    function windowRopeOf(shot) {
      return shot && shot.windowRope === 'global' ? 'global' : WINDOW_DEFAULTS.rope
    }

      function normalizeSize(text) {
        const raw = String(text || '').replace(/[×✕✖＊*]/g, 'x').replace(/\s+/g, '')
        return /^\d+x\d+$/i.test(raw) ? raw.toLowerCase() : ''
      }
      function latentScaleNumber(value) {
        const n = Number(value)
        if (!Number.isFinite(n)) return 2
        return Math.min(4, Math.max(1, n))
      }
      function parseLatentSplitValue(value) {
        const match = /^(\d+)\+(\d+)$/.exec(String(value || '').trim())
        if (!match) return null
        const s1 = Number(match[1])
        const s2 = Number(match[2])
        if (!Number.isInteger(s1) || !Number.isInteger(s2) || s1 < 1 || s2 < 1) return null
        return { s1, s2 }
      }
      function latentDefaultSplitValue(total) {
        if (!Number.isInteger(total) || total < 2) return ''
        const s2 = Math.max(1, Math.floor(total / 3))
        return (total - s2) + '+' + s2
      }
      function latentSplitOptionsFor(total) {
        if (!Number.isInteger(total) || total < 2) return []
        const out = []
        for (let s1 = 1; s1 < total; s1 += 1) out.push(s1 + '+' + (total - s1))
        return out
      }
      function resolveLatentSplit(total, value) {
        if (!Number.isInteger(total) || total < 2) return ''
        const pair = parseLatentSplitValue(value)
        if (pair && pair.s1 + pair.s2 === total) return pair.s1 + '+' + pair.s2
        return latentDefaultSplitValue(total)
      }
      function latentSplitLabel(value) {
        const pair = parseLatentSplitValue(value)
        return pair ? value + '（一采 ' + pair.s1 + ' 步 + 二采 ' + pair.s2 + ' 步）' : value
      }
      function latentHighSizeFor(lowSize, scale) {
        const match = /^(\d+)x(\d+)$/i.exec(String(lowSize || '').trim())
        if (!match) return ''
        const snap = (value) => Math.max(32, Math.round(value / 32) * 32)
        const factor = latentScaleNumber(scale)
        return snap(Number(match[1]) * factor) + 'x' + snap(Number(match[2]) * factor)
      }

      function Icon(owner) {
      const size = (owner && owner.size) || 18
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': true,
        style: { display: 'block', color: 'currentColor' },
      },
      h('rect', { x: 2.5, y: 5, width: 19, height: 14, rx: 2.5, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6 }),
      h('path', { d: 'M10 9.2 L15 12 L10 14.8 Z', fill: 'currentColor' }),
      h('path', { d: 'M2.5 9 H21.5 M2.5 15 H21.5', stroke: 'currentColor', strokeWidth: 1.1, opacity: 0.55 }))
    }

    async function call(method, url, body) {
      const res = await fetch(API + url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      })
      const payload = await res.json().catch(() => ({}))
      if (!res.ok) {
        const error = new Error(payload.error || ('HTTP ' + res.status))
        error.payload = payload
        error.status = res.status
        throw error
      }
      return payload
    }

    async function copyImageToClipboard(imagePath) {
      if (!imagePath) throw new Error('没有图片路径')
      if (!window.navigator || !window.navigator.clipboard
        || typeof window.navigator.clipboard.write !== 'function'
        || typeof window.ClipboardItem !== 'function') {
        throw new Error('当前环境不支持复制图片')
      }
      const response = await fetch(API + '/image?path=' + encodeURIComponent(imagePath))
      if (!response.ok) throw new Error('读取图片失败：HTTP ' + response.status)
      const blob = await response.blob()
      if (blob.type !== 'image/png') throw new Error('只能复制 PNG 图片')
      await window.navigator.clipboard.write([
        new window.ClipboardItem({ 'image/png': blob }),
      ])
    }

    // Upload with progress: `fetch` cannot report upload bytes, so videos (which
    // can be hundreds of MB) use XHR and drive a progress bar.
    function uploadWithProgress(file, onProgress) {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('POST', API + '/upload?name=' + encodeURIComponent(file.name))
        if (xhr.upload) {
          xhr.upload.onprogress = (event) => {
            if (!event.lengthComputable || !onProgress) return
            onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)))
          }
        }
        xhr.onload = () => {
          let payload = {}
          try { payload = JSON.parse(xhr.responseText || '{}') } catch { payload = {} }
          if (xhr.status >= 200 && xhr.status < 300) resolve(payload)
          else reject(new Error(payload.error || ('上传失败 HTTP ' + xhr.status)))
        }
        xhr.onerror = () => reject(new Error('上传失败：网络错误'))
        xhr.ontimeout = () => reject(new Error('上传超时'))
        xhr.send(file)
      })
    }

    const chip = (label, tone) => h('span', {
      style: {
        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '2px 9px',
        borderRadius: 999, fontSize: 12, lineHeight: '18px',
        border: '1px solid ' + c.border, color: tone || c.text2, background: c.layer2,
      },
    }, h('span', { style: { width: 6, height: 6, borderRadius: 999, background: tone || c.idle } }), label)

    const button = (label, onClick, opts) => h('button', {
      type: 'button',
      className: 'tw-btn',
      onClick,
      title: opts && opts.title,
      disabled: opts && opts.disabled,
      style: {
        padding: '6px 14px', borderRadius: 8, fontSize: 13, cursor: (opts && opts.disabled) ? 'default' : 'pointer',
        border: '1px solid ' + ((opts && opts.primary) ? 'transparent' : c.borderStrong),
        background: (opts && opts.primary) ? c.brand : c.layer2,
        color: (opts && opts.primary) ? 'var(--dsw-alias-bg-base)' : c.text,
        opacity: (opts && opts.disabled) ? 0.55 : 1,
        boxSizing: 'border-box',
        ...((opts && opts.style) || {}),
      },
    }, label)

    const field = (label, input) => h('label', {
      style: { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, color: c.text2, minWidth: 0, wordBreak: 'break-word' },
    }, label, input)

    const input = (props) => h('input', Object.assign({
      style: {
        padding: '7px 10px', borderRadius: 8, fontSize: 13, color: c.text,
        background: c.layer2, border: '1px solid ' + c.borderStrong, outline: 'none', width: '100%',
        boxSizing: 'border-box',
      },
    }, props))

    // A number field that lets people clear and retype freely; the value is
    // clamped and applied only on blur / Enter, so typing "5" after "2" does
    // not jump to 12 mid-keystroke.
    function NumberBox({ value, min, max, step, onCommit, placeholder, title, style }) {
      const shown = value === undefined || value === null ? '' : String(value)
      const [text, setText] = React.useState(shown)
      const [focused, setFocused] = React.useState(false)
      React.useEffect(() => {
        if (!focused) setText(shown)
      }, [shown, focused])
      const commit = () => {
        const raw = String(text).trim()
        if (raw === '') { setText(shown); return }
        let number = Number(raw)
        if (!Number.isFinite(number)) { setText(shown); return }
        number = Math.max(min, Math.min(max, number))
        if (step === 1 || Number(step) === 1) number = Math.round(number)
        setText(String(number))
        onCommit(number)
      }
      return input({
        type: 'number', value: text, min, max, step, placeholder, title,
        onChange: (event) => setText(event.target.value),
        onFocus: () => setFocused(true),
        onBlur: () => { setFocused(false); commit() },
        onKeyDown: (event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            commit()
            event.currentTarget.blur()
          }
        },
        style,
      })
    }

    function bar(progress, tone) {
      return h('div', {
        style: { height: 5, borderRadius: 999, background: c.layer2, overflow: 'hidden' },
      }, h('div', {
        style: {
          width: Math.max(0, Math.min(100, progress || 0)) + '%', height: '100%',
          background: 'linear-gradient(90deg, ' + (tone || c.brand) + ', color-mix(in srgb, ' + (tone || c.brand) + ' 55%, #ffffff))',
          transition: 'width 300ms linear',
        },
      }))
    }
    // ComfyUI's LoadImage shape: one square, a plus when empty, the picture when
    // filled. The path is never shown; the file lives in the input folder.
    function ImageBox({ file, active, onFile, onOpen, onMeta, onClear, accept, fill }) {
      const [broken, setBroken] = React.useState(false)
      const [over, setOver] = React.useState(false)
      const [hovered, setHovered] = React.useState(false)
      React.useEffect(() => { setBroken(false) }, [file])
      const showImage = Boolean(file) && !broken

      return h('div', {
        className: 'tw-slot',
        onDragOver: (event) => { event.preventDefault(); setOver(true) },
        onDragLeave: () => setOver(false),
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onDrop: (event) => {
          event.preventDefault()
          event.stopPropagation()
          setOver(false)
          const dropped = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
          if (dropped) onFile(dropped)
        },
  style: {
    position: 'relative', width: fill ? '100%' : BOX, height: fill ? undefined : BOX,
    aspectRatio: fill ? '1' : undefined, flex: fill ? undefined : '0 0 auto',
    borderRadius: 12, overflow: 'hidden',
    background: over ? c.layer1 : (showImage ? c.layer2 : EMPTY_SLOT_BG),
    border: '1px ' + (showImage ? 'solid' : 'dashed') + ' '
      + (over || active ? c.brand : (showImage ? c.borderStrong : EMPTY_SLOT_BORDER)),
    boxShadow: active ? 'inset 0 0 0 1px ' + c.brand : 'none',
  },
      },
      showImage
        ? h('img', {
            src: API + '/image?path=' + encodeURIComponent(file),
            alt: '', draggable: false,
            onError: () => setBroken(true),
            onLoad: (event) => { if (onMeta) onMeta(event.target.naturalWidth, event.target.naturalHeight) },
            style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
          })
        : h('div', {
            // No click here on purpose: picking a file is the button's job, so this
            // square stays a drop target and a preview.
            style: {
              width: '100%', height: '100%', padding: 8, boxSizing: 'border-box',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 4, color: c.text2, textAlign: 'center',
            },
          },
          h('div', { style: { fontSize: 34, lineHeight: 1, fontWeight: 200 } }, '+'),
          h('div', { style: { fontSize: 11, lineHeight: 1.5 } }, '拖入或粘贴',
            h('br'),
            '图片到这里')),
      broken ? h('div', {
        style: {
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, color: c.error, background: c.layer2, padding: 8, textAlign: 'center',
        },
      }, '路径读不到') : null,
      showImage && hovered ? h('button', {
        type: 'button', title: '放大查看',
        onClick: onOpen,
        style: {
          position: 'absolute', inset: 0, padding: 0, border: 'none', cursor: 'zoom-in',
          background: 'rgba(0,0,0,0.38)', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        },
      }, h('svg', {
        viewBox: '0 0 24 24', width: 36, height: 36, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round',
      },
      h('circle', { cx: 10.5, cy: 10.5, r: 6.5 }),
      h('path', { d: 'M15.6 15.6 L21 21' }),
      h('path', { d: 'M8 10.5 H13 M10.5 8 V13' }))) : null,
      showImage ? h('button', {
        type: 'button', title: '清除',
        onClick: (event) => { event.stopPropagation(); onClear() },
        style: {
          position: 'absolute', top: 5, right: 5, width: 20, height: 20, padding: 0,
          borderRadius: 999, border: 'none', background: 'rgba(0,0,0,0.55)', color: '#fff',
          fontSize: 13, lineHeight: '20px', cursor: 'pointer',
        },
      }, '×') : null,
      )
    }

    // One keyframe slot: caption, the square, and its own "choose file" control,
    // so selecting a paste target never has to open the file dialog.
    // A reference slot can hold a clip as well as a still, so it needs its own
    // tile instead of an <img> that would just fail to load.
    function VideoSlot({ label, file, onPlay, onClear }) {
      return h('div', { style: { display: 'grid', gap: 6, width: BOX } },
        h('div', { style: { fontSize: 11.5, color: c.text } }, label),
        h('div', {
          style: {
            width: BOX, height: BOX, borderRadius: 10, background: c.layer2,
            border: '1px solid ' + c.borderStrong, display: 'grid', placeItems: 'center',
            gap: 8, padding: 12, boxSizing: 'border-box', alignContent: 'center',
          },
        },
        h('button', {
          type: 'button', onClick: onPlay,
          style: {
            padding: '6px 16px', borderRadius: 999, fontSize: 12, cursor: 'pointer',
            border: '1px solid ' + c.borderStrong, background: c.layer1, color: c.text,
          },
        }, '▶ 播放'),
        h('span', {
          title: file,
          style: {
            fontSize: 11, color: c.text2, fontFamily: mono, maxWidth: BOX - 24,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
        }, String(file).split(/[\\/]/).pop()),
        h('button', {
          type: 'button', onClick: onClear,
          style: {
            padding: '3px 10px', borderRadius: 999, fontSize: 11, cursor: 'pointer',
            border: '1px solid ' + c.border, background: 'transparent', color: c.text2,
          },
        }, '移除')))
    }

    // Completed results open the same floating player as the keyframe queue:
    // one control bar everywhere, seekable, with a download link.
    function PlayBox({ name, url, saved, path, onOpen }) {
      return h('div', {
        style: {
          display: 'grid', placeItems: 'center', gap: 10, padding: 24, minHeight: 160,
          borderRadius: 10, background: c.layer2, border: '1px solid ' + c.borderStrong,
        },
      },
      h('button', {
        type: 'button', onClick: () => onOpen({ name, url, saved, path }),
        style: {
          padding: '7px 20px', borderRadius: 999, fontSize: 13, cursor: 'pointer',
          border: '1px solid transparent', background: c.brand, color: 'var(--dsw-alias-bg-base)', fontWeight: 600,
        },
      }, '▶ 播放'),
      h('span', {
        title: name,
        style: {
          fontSize: 11, color: c.text2, fontFamily: mono, maxWidth: '100%',
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        },
      }, name))
    }

    // The one player used by every page. Load the complete file into a Blob
    // before playback so seeking never depends on whether Chromium considers
    // the streamed clip seekable. Once loaded, use the browser's native controls.
    function VideoModal({ playing, onClose, onReveal }) {
      useUiLang()
      const [blobUrl, setBlobUrl] = React.useState('')
      const [loading, setLoading] = React.useState(true)
      const [loadError, setLoadError] = React.useState('')
      const [attempt, setAttempt] = React.useState(0)

      React.useEffect(() => {
        let cancelled = false
        let objectUrl = ''
        const controller = new AbortController()
        setBlobUrl('')
        setLoading(true)
        setLoadError('')
        ;(async () => {
          try {
            const response = await fetch(playing.url, { signal: controller.signal })
            if (!response.ok) {
              let detail = 'HTTP ' + response.status
              try {
                const payload = await response.json()
                if (payload && typeof payload.error === 'string') detail = payload.error
              } catch { /* non-JSON error body */ }
              throw new Error(detail)
            }
            const blob = await response.blob()
            if (cancelled) return
            if (!blob.size) throw new Error('empty file')
            objectUrl = URL.createObjectURL(blob)
            setBlobUrl(objectUrl)
            setLoading(false)
          } catch (error) {
            if (cancelled || (error && error.name === 'AbortError')) return
            setLoadError(String((error && error.message) || error))
            setLoading(false)
          }
        })()
        return () => {
          cancelled = true
          controller.abort()
          if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
      }, [playing.url, playing.audio, attempt])

      const toneButton = {
        padding: '4px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
        border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
      }
      const loadingText = uiLang === 'en' ? 'Loading media…' : '正在加载媒体…'
      const errorText = uiLang === 'en' ? 'Media failed to load' : '媒体加载失败'
      const retryText = uiLang === 'en' ? 'Retry' : '重试'
      const playbackErrorText = uiLang === 'en'
        ? 'The browser cannot play this file.'
        : '浏览器无法播放这个文件。'
      const handleMediaError = () => setLoadError(playbackErrorText)
      const mediaStyle = {
        width: '100%', marginTop: 10, borderRadius: 8, background: '#000',
        display: 'block',
        maxHeight: 'min(52vh, max(120px, calc(var(--tw-panel-height, 100vh) - 190px)))',
      }
      const audioStyle = { width: '100%', marginTop: 10, display: 'block' }
      const messageStyle = {
        minHeight: 180, marginTop: 10, padding: 24, borderRadius: 8,
        display: 'grid', placeItems: 'center', gap: 10, textAlign: 'center',
        background: c.layer2, border: '1px solid ' + c.border, color: c.text,
      }
      const errorStyle = Object.assign({}, messageStyle, { border: '1px solid ' + c.error })
      return h('div', {
        style: {
          position: 'fixed',
          top: 'calc(var(--tw-panel-top, 0px) + var(--tw-panel-height, 100vh) / 2)',
          left: 'calc(var(--tw-panel-left, 0px) + var(--tw-panel-width, 100vw) / 2)',
          transform: 'translate(-50%, -50%)', zIndex: 9000,
          width: 'min(760px, calc(var(--tw-panel-width, 100vw) - 32px))',
          maxHeight: 'calc(var(--tw-panel-height, 100vh) - 32px)', overflowY: 'auto',
          boxSizing: 'border-box',
          background: c.layer1, border: '1px solid ' + c.borderStrong,
          borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.30)', padding: 12,
        },
      },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
        h('div', {
          style: {
            fontSize: 13, fontWeight: 600, color: c.text, minWidth: 0,
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
        }, '播放 · ' + playing.name),
        h('div', { style: { flex: 1 } }),
        playing.path && onReveal ? h('button', {
          type: 'button', onClick: () => onReveal(playing.path), style: toneButton,
        }, '在文件夹中查看') : null,
        playing.saved ? h('a', {
          href: playing.url, download: playing.name,
          style: { fontSize: 12, color: c.brand, whiteSpace: 'nowrap' },
        }, '下载') : h('span', { style: { fontSize: 11.5, color: c.text2 } }, '临时预览（未保存）'),
        h('button', { type: 'button', onClick: onClose, style: toneButton }, '关闭')),
      loading
        ? h('div', { style: messageStyle, role: 'status', 'aria-live': 'polite' },
            h('div', { className: 'tw-indet', style: { width: 160, height: 5 } }),
            h('div', null, loadingText))
        : loadError
          ? h('div', { style: errorStyle, role: 'alert' },
              h('div', { style: { fontSize: 13, fontWeight: 600, color: c.error } }, errorText),
              h('div', { style: { fontSize: 11.5, color: c.text2, wordBreak: 'break-word' } }, loadError),
              h('button', {
                type: 'button',
                onClick: () => setAttempt((value) => value + 1),
                style: toneButton,
              }, retryText))
          : playing.audio
            ? h('audio', {
                key: blobUrl, src: blobUrl, controls: true, autoPlay: true,
                preload: 'auto', onError: handleMediaError, style: audioStyle,
              })
            : h('video', {
                key: blobUrl, src: blobUrl, controls: true, autoPlay: true,
                preload: 'auto', playsInline: true, controlsList: 'nodownload',
                onError: handleMediaError, style: mediaStyle,
              })
      )
    }
    function ImageSlot({ label, file, dims, active, onSelect, onFile, onOpen, onMeta, onClear, accept, fill }) {
      const inputRef = React.useRef(null)
      const pick = (event) => {
        event.stopPropagation()
        onSelect()
        if (inputRef.current) inputRef.current.click()
      }
      return h('div', {
        // Focusable so Ctrl+V lands here instead of the chat composer, and the
        // click itself is the selection gesture.
        tabIndex: 0,
        onClick: (event) => { event.currentTarget.focus(); onSelect() },
        onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(event); } },
        style: {
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
          width: fill ? '100%' : BOX, fontSize: 12, outline: 'none', cursor: 'default',
          color: active ? c.brand : (file ? c.text : c.text2),
        },
      },
        h('div', {
          style: {
            display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '0 6px',
            flexWrap: 'wrap', textAlign: 'center', lineHeight: 1.5,
          },
        },
          label,
          dims ? h('span', { style: { fontSize: 11, opacity: 0.8 } }, dims) : null),
        h(ImageBox, { file, active, onFile, onOpen, onMeta, onClear, accept, fill }),
        h('div', { style: { display: 'flex', gap: 6, marginTop: 2, flexWrap: 'wrap', justifyContent: 'center' } },
          h('button', {
            type: 'button', onClick: pick,
            style: {
              padding: '5px 14px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
              border: '1px solid ' + SLOT_BUTTON_BORDER, background: c.layer2, color: c.text,
              boxShadow: '0 1px 2px rgba(0,0,0,0.08)', fontWeight: 500, whiteSpace: 'nowrap',
            },
          }, file ? '更换素材' : (accept && accept.includes('video') ? '上传图片/视频' : '上传图片')),
        ),
        h('input', {
          ref: inputRef, type: 'file',
          accept: accept || 'image/png,image/jpeg,image/webp',
          style: { display: 'none' },
          onChange: (event) => {
            const picked = event.target.files && event.target.files[0]
            event.target.value = ''
            if (picked) onFile(picked)
          },
        }),
      )
    }

    function ImageAddTile({ label, onAdd }) {
      const [hovered, setHovered] = React.useState(false)
      return h('div', {
        style: {
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
          width: BOX, fontSize: 12, color: c.text2,
        },
      },
        h('div', { style: { lineHeight: 1.5, textAlign: 'center' } }, label || '添加参考图'),
        h('button', {
          type: 'button',
          title: '添加参考图方框',
          'aria-label': '添加参考图方框',
          onClick: onAdd,
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
          style: {
            width: BOX, height: BOX, padding: 0, borderRadius: 12,
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: hovered ? c.brand : c.text2,
            border: '1px dashed ' + (hovered ? c.brand : EMPTY_SLOT_BORDER),
            background: hovered ? c.layer1 : EMPTY_SLOT_BG,
          },
        },
          h('span', { style: { fontSize: 40, lineHeight: 1, fontWeight: 200 } }, '+')),
      )
    }

    const MASK_EDITOR_MAX_SIDE = 2048

    function maskPxValue(raw) {
      const value = Number(raw)
      return Number.isInteger(value) && value >= 0 && value <= 256 ? String(value) : '0'
    }

    function maskCanvasHasContent(canvas) {
      if (!canvas) return false
      const data = canvas.getContext('2d', { willReadFrequently: true })
        .getImageData(0, 0, canvas.width, canvas.height).data
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 5) return true
      }
      return false
    }

    // Same hole-filling behavior as the desktop 遮罩画板: paint marks the
    // inside; any unpainted region not reachable from the bounding-box edge is
    // an enclosed hole and becomes part of the mask.
    function floodFillMaskHoles(layer) {
      const w = layer.width
      const h = layer.height
      const src = layer.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data
      const out = new Uint8Array(w * h)
      let minX = w
      let minY = h
      let maxX = -1
      let maxY = -1
      for (let i = 0; i < out.length; i += 1) {
        if (src[i * 4 + 3] <= 5) continue
        out[i] = 1
        const x = i % w
        const y = (i / w) | 0
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
      if (maxX < 0) return null
      minX = Math.max(0, minX - 1)
      minY = Math.max(0, minY - 1)
      maxX = Math.min(w - 1, maxX + 1)
      maxY = Math.min(h - 1, maxY + 1)
      const outside = new Uint8Array(w * h)
      const queue = new Int32Array((maxX - minX + 1) * (maxY - minY + 1))
      let head = 0
      let tail = 0
      const visit = (x, y) => {
        if (x < minX || y < minY || x > maxX || y > maxY) return
        const i = y * w + x
        if (out[i] || outside[i]) return
        outside[i] = 1
        queue[tail] = i
        tail += 1
      }
      for (let x = minX; x <= maxX; x += 1) {
        visit(x, minY)
        visit(x, maxY)
      }
      for (let y = minY; y <= maxY; y += 1) {
        visit(minX, y)
        visit(maxX, y)
      }
      while (head < tail) {
        const i = queue[head]
        head += 1
        const x = i % w
        const y = (i / w) | 0
        visit(x - 1, y)
        visit(x + 1, y)
        visit(x, y - 1)
        visit(x, y + 1)
      }
      const filled = document.createElement('canvas')
      filled.width = w
      filled.height = h
      const fctx = filled.getContext('2d')
      const img = fctx.createImageData(w, h)
      for (let y = minY; y <= maxY; y += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          const i = y * w + x
          if (!out[i] && outside[i]) continue
          const o = i * 4
          img.data[o] = 255
          img.data[o + 1] = 255
          img.data[o + 2] = 255
          img.data[o + 3] = 255
        }
      }
      fctx.putImageData(img, 0, 0)
      return filled
    }

    // The redraw mask is generated by the base-image editor, not uploaded.
    // This tile is only a preview and an entry point to that editor.
    function MaskSlot({ label, file, dims, disabled, onEdit }) {
      const [broken, setBroken] = React.useState(false)
      const [hovered, setHovered] = React.useState(false)
      React.useEffect(() => { setBroken(false) }, [file])
      const showImage = Boolean(file) && !broken
      return h('div', {
        style: {
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
          width: BOX, fontSize: 12, color: c.text2,
        },
      },
        h('div', {
          style: {
            display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '0 6px',
            flexWrap: 'wrap', textAlign: 'center', lineHeight: 1.5,
          },
        },
          label,
          dims ? h('span', { style: { fontSize: 11, opacity: 0.8 } }, dims) : null),
        h('button', {
          type: 'button',
          disabled: Boolean(disabled),
          title: disabled ? '先上传底图，再绘制遮罩' : (file ? '编辑遮罩' : '绘制遮罩'),
          'aria-label': file ? '编辑遮罩' : '绘制遮罩',
          onClick: (event) => { event.stopPropagation(); if (!disabled) onEdit() },
          onDragOver: (event) => { event.preventDefault(); event.stopPropagation() },
          onDrop: (event) => { event.preventDefault(); event.stopPropagation() },
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
          style: {
            position: 'relative', width: BOX, height: BOX, padding: 0, borderRadius: 12,
            overflow: 'hidden', cursor: disabled ? 'not-allowed' : 'pointer',
            border: '1px solid ' + (hovered && !disabled ? c.brand : c.borderStrong),
            background: showImage ? '#000' : c.layer2,
            opacity: disabled ? 0.55 : 1,
          },
        },
          showImage ? h('img', {
            src: API + '/image?path=' + encodeURIComponent(file),
            alt: '', draggable: false,
            onError: () => setBroken(true),
            style: { width: '100%', height: '100%', objectFit: 'contain', display: 'block', background: '#000' },
          }) : h('div', {
            style: {
              width: '100%', height: '100%', padding: 8, boxSizing: 'border-box',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 4, color: c.text2, textAlign: 'center',
            },
          },
            h('span', { style: { fontSize: 30, lineHeight: 1, fontWeight: 200 } }, '✎'),
            h('div', { style: { fontSize: 11, lineHeight: 1.5 } }, disabled ? '先上传底图' : '点击画遮罩')),
          broken ? h('div', {
            style: {
              position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 11, color: c.error, background: c.layer2, padding: 8, textAlign: 'center',
            },
          }, '路径读不到') : null,
          showImage && hovered && !disabled ? h('div', {
            style: {
              position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.38)', color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12,
            },
          }, '编辑遮罩') : null,
        ),
      )
    }

    function MaskEditorModal({
      basePath, maskPath, onClose, onSave, onRemove, maskGrow, maskFeather, maskInvert,
    }) {
      const [loading, setLoading] = React.useState(true)
      const [loadError, setLoadError] = React.useState('')
      const [dims, setDims] = React.useState(null)
      const [tool, setTool] = React.useState('brush')
      const [brushSize, setBrushSize] = React.useState(28)
      const [autoFill, setAutoFill] = React.useState(true)
      const [hasPaint, setHasPaint] = React.useState(false)
      const [saving, setSaving] = React.useState(false)
      const [error, setError] = React.useState('')
      const [zoom, setZoom] = React.useState(null)
      const [stageSize, setStageSize] = React.useState({ w: 0, h: 0 })
      const [overlayOpacity, setOverlayOpacity] = React.useState(55)
      const [historyTick, setHistoryTick] = React.useState(0)
      const [maskGrowValue, setMaskGrowValue] = React.useState(() => maskPxValue(maskGrow))
      const [maskFeatherValue, setMaskFeatherValue] = React.useState(() => maskPxValue(maskFeather))
      const [maskInvertValue, setMaskInvertValue] = React.useState(() => Boolean(maskInvert))
      const initialRef = React.useRef({ basePath, maskPath })
      const viewRef = React.useRef(null)
      const sourceRef = React.useRef(null)
      const paintRef = React.useRef(null)
      const paintCtxRef = React.useRef(null)
      const tintRef = React.useRef(null)
      const stageRef = React.useRef(null)
      const ringRef = React.useRef(null)
      const dialogRef = React.useRef(null)
      const cursorClientRef = React.useRef(null)
      const zoomRef = React.useRef(null)
      const pendingZoomAnchorRef = React.useRef(null)
      const initialPaintRef = React.useRef(null)
      const historyRef = React.useRef([])
      const historyIndexRef = React.useRef(0)
      const currentStrokeRef = React.useRef(null)
      const drawingRef = React.useRef(false)
      const lastPointRef = React.useRef(null)
      const baseSizeRef = React.useRef(null)
      const autoFillRef = React.useRef(true)

      React.useEffect(() => {
        autoFillRef.current = autoFill
      }, [autoFill])

      React.useEffect(() => {
        const stage = stageRef.current
        if (!stage) return undefined
        const measure = () => setStageSize((previous) => {
          const w = stage.clientWidth
          const h = stage.clientHeight
          if (previous.w === w && previous.h === h) return previous
          return { w, h }
        })
        measure()
        let observer = null
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(measure)
          observer.observe(stage)
        }
        window.addEventListener('resize', measure)
        return () => {
          if (observer) observer.disconnect()
          window.removeEventListener('resize', measure)
        }
      }, [])

      React.useEffect(() => {
        let cancelled = false
        setLoading(true)
        setLoadError('')
        setError('')
        setDims(null)
        setHasPaint(false)
        cursorClientRef.current = null
        sourceRef.current = null
        paintRef.current = null
        paintCtxRef.current = null
        tintRef.current = null
        baseSizeRef.current = null
        initialPaintRef.current = null
        historyRef.current = []
        historyIndexRef.current = 0
        currentStrokeRef.current = null
        setHistoryTick((value) => value + 1)

        const loadImage = (src) => new Promise((resolve, reject) => {
          const img = new Image()
          img.onload = () => resolve(img)
          img.onerror = () => reject(new Error('图片读取失败'))
          img.src = src
        })

        ;(async () => {
          try {
            const base = await loadImage(API + '/image?path=' + encodeURIComponent(initialRef.current.basePath))
            if (cancelled) return
            const baseW = base.naturalWidth
            const baseH = base.naturalHeight
            if (!(baseW > 0 && baseH > 0)) throw new Error('底图尺寸无效')
            const scale = Math.min(1, MASK_EDITOR_MAX_SIDE / Math.max(baseW, baseH))
            const w = Math.max(1, Math.round(baseW * scale))
            const h = Math.max(1, Math.round(baseH * scale))

            const sourceCanvas = document.createElement('canvas')
            sourceCanvas.width = w
            sourceCanvas.height = h
            sourceCanvas.getContext('2d').drawImage(base, 0, 0, w, h)

            const paintCanvas = document.createElement('canvas')
            paintCanvas.width = w
            paintCanvas.height = h
            const paintCtx = paintCanvas.getContext('2d', { willReadFrequently: true })
            let warning = ''
            if (initialRef.current.maskPath) {
              try {
                const maskImage = await loadImage(API + '/image?path=' + encodeURIComponent(initialRef.current.maskPath))
                if (cancelled) return
                const temp = document.createElement('canvas')
                temp.width = w
                temp.height = h
                const tempCtx = temp.getContext('2d')
                tempCtx.drawImage(maskImage, 0, 0, w, h)
                const pixels = tempCtx.getImageData(0, 0, w, h).data
                const converted = paintCtx.createImageData(w, h)
                for (let i = 0; i < pixels.length; i += 4) {
                  const luminance = Math.round(
                    0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2],
                  )
                  converted.data[i] = 255
                  converted.data[i + 1] = 255
                  converted.data[i + 2] = 255
                  converted.data[i + 3] = luminance
                }
                paintCtx.putImageData(converted, 0, 0)
              } catch {
                warning = '原遮罩读取失败，当前从空白开始'
              }
            }

            if (cancelled) return
            const tintCanvas = document.createElement('canvas')
            tintCanvas.width = w
            tintCanvas.height = h
            const initialPaint = document.createElement('canvas')
            initialPaint.width = w
            initialPaint.height = h
            initialPaint.getContext('2d').drawImage(paintCanvas, 0, 0)
            sourceRef.current = sourceCanvas
            paintRef.current = paintCanvas
            paintCtxRef.current = paintCtx
            tintRef.current = tintCanvas
            initialPaintRef.current = initialPaint
            baseSizeRef.current = { w: baseW, h: baseH }
            if (warning) setError(warning)
            setHasPaint(maskCanvasHasContent(paintCanvas))
            setDims({ w, h })
            setLoading(false)
          } catch (err) {
            if (cancelled) return
            setLoadError(String((err && err.message) || err))
            setLoading(false)
          }
        })()

        return () => { cancelled = true }
      }, [])

      React.useLayoutEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return undefined
        if (typeof dialog.showModal === 'function') {
          if (!dialog.open) {
            try { dialog.showModal() } catch { dialog.setAttribute('open', '') }
          }
        } else if (!dialog.open) {
          dialog.setAttribute('open', '')
        }
        return () => {
          try { if (dialog.open) dialog.close() } catch { /* ignore */ }
        }
      }, [])

      function renderOverlay(fillHoles) {
        const view = viewRef.current
        const source = sourceRef.current
        const paint = paintRef.current
        const tint = tintRef.current
        if (!view || !source || !paint || !tint) return
        const vctx = view.getContext('2d')
        vctx.imageSmoothingEnabled = true
        vctx.imageSmoothingQuality = 'high'
        vctx.clearRect(0, 0, view.width, view.height)
        vctx.drawImage(source, 0, 0, view.width, view.height)
        const mask = fillHoles ? (floodFillMaskHoles(paint) || paint) : paint
        if (!mask) return
        const tctx = tint.getContext('2d')
        tctx.clearRect(0, 0, tint.width, tint.height)
        tctx.globalCompositeOperation = 'source-over'
        tctx.fillStyle = '#ff3b30'
        if (maskInvertValue) {
          tctx.fillRect(0, 0, tint.width, tint.height)
          tctx.globalCompositeOperation = 'destination-out'
          tctx.drawImage(mask, 0, 0)
        } else {
          tctx.drawImage(mask, 0, 0)
          tctx.globalCompositeOperation = 'source-in'
          tctx.fillRect(0, 0, tint.width, tint.height)
        }
        tctx.globalCompositeOperation = 'source-over'
        vctx.save()
        vctx.globalAlpha = Math.max(0.05, Math.min(1, overlayOpacity / 100))
        vctx.drawImage(tint, 0, 0, view.width, view.height)
        vctx.restore()
      }

      const availableW = Math.max(0, stageSize.w - 28)
      const availableH = Math.max(0, stageSize.h - 28)
      // Keep a small gap from the scrollport: custom scrollbars consume layout
      // size, and a fit that lands on the edge makes them flip on and off.
      const fitScale = dims && availableW > 0 && availableH > 0
        ? Math.min(1, Math.max(1, availableW - 8) / dims.w, Math.max(1, availableH - 8) / dims.h)
        : 1
      const viewScale = zoom == null ? fitScale : zoom
      const displayW = dims ? Math.max(1, Math.round(dims.w * viewScale)) : 0
      const displayH = dims ? Math.max(1, Math.round(dims.h * viewScale)) : 0
      const sizerW = Math.max(Math.max(0, availableW - 4), displayW)
      const sizerH = Math.max(Math.max(0, availableH - 4), displayH)
      const dpr = Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1)
      const backingScale = dims
        ? Math.min(1, (displayW * dpr) / dims.w, (displayH * dpr) / dims.h)
        : 0
      const viewPixelW = dims ? Math.max(1, Math.round(dims.w * backingScale)) : 0
      const viewPixelH = dims ? Math.max(1, Math.round(dims.h * backingScale)) : 0

      React.useLayoutEffect(() => {
        if (!loading && dims) renderOverlay(autoFillRef.current)
      }, [loading, dims, autoFill, overlayOpacity, maskInvertValue, viewPixelW, viewPixelH])

      React.useEffect(() => {
        zoomRef.current = zoom
      }, [zoom])

      const setZoomValue = (next) => {
        zoomRef.current = next
        setZoom(next)
      }

      const zoomBy = (factor) => {
        const base = zoomRef.current == null ? fitScale : zoomRef.current
        const next = Math.max(0.05, Math.min(16, base * factor))
        if (Math.abs(next - base) < 0.0001) return
        setZoomValue(next)
      }

      const resetZoom = () => setZoomValue(null)

      const updateCursorRing = () => {
        const ring = ringRef.current
        const view = viewRef.current
        if (!ring || !view) return
        const cursor = cursorClientRef.current
        if (!cursor) {
          ring.style.display = 'none'
          return
        }
        const rect = view.getBoundingClientRect()
        if (!rect.width || !rect.height) {
          ring.style.display = 'none'
          return
        }
        const relX = cursor.x - rect.left
        const relY = cursor.y - rect.top
        if (relX < 0 || relY < 0 || relX > rect.width || relY > rect.height) {
          ring.style.display = 'none'
          return
        }
        const scale = dims ? rect.width / dims.w : 1
        const diameter = Math.max(2, brushSize * scale)
        ring.style.display = 'block'
        ring.style.width = diameter + 'px'
        ring.style.height = diameter + 'px'
        ring.style.left = relX + 'px'
        ring.style.top = relY + 'px'
        ring.style.borderColor = tool === 'eraser'
          ? 'rgba(116, 192, 255, 0.95)'
          : 'rgba(255, 255, 255, 0.95)'
        ring.style.background = tool === 'eraser'
          ? 'rgba(0, 0, 0, 0.18)'
          : 'rgba(255, 255, 255, 0.10)'
      }

      React.useEffect(() => {
        updateCursorRing()
      }, [brushSize, tool, viewScale, stageSize.w, stageSize.h, loading, dims])

      React.useEffect(() => {
        const stage = stageRef.current
        if (!stage) return undefined
        const onWheel = (event) => {
          if (loading || event.target !== viewRef.current) return
          const view = viewRef.current
          if (!view) return
          event.preventDefault()
          const factor = Math.exp(-event.deltaY * 0.0015)
          const baseValue = zoomRef.current == null ? fitScale : zoomRef.current
          const next = Math.max(0.05, Math.min(16, baseValue * factor))
          if (Math.abs(next - baseValue) < 0.0001) return
          const rect = view.getBoundingClientRect()
          if (!rect.width || !rect.height) return
          pendingZoomAnchorRef.current = {
            x: event.clientX,
            y: event.clientY,
            u: (event.clientX - rect.left) / rect.width,
            v: (event.clientY - rect.top) / rect.height,
          }
          zoomRef.current = next
          setZoom(next)
        }
        stage.addEventListener('wheel', onWheel, { passive: false })
        return () => stage.removeEventListener('wheel', onWheel)
      }, [loading, fitScale])

      React.useLayoutEffect(() => {
        const anchor = pendingZoomAnchorRef.current
        if (!anchor) return
        pendingZoomAnchorRef.current = null
        const stage = stageRef.current
        if (!stage) return
        const canvasOffsetX = (sizerW - displayW) / 2
        const canvasOffsetY = (sizerH - displayH) / 2
        const rect = stage.getBoundingClientRect()
        const viewportX = anchor.x - rect.left - 14
        const viewportY = anchor.y - rect.top - 14
        const targetLeft = canvasOffsetX + anchor.u * displayW - viewportX
        const targetTop = canvasOffsetY + anchor.v * displayH - viewportY
        stage.scrollLeft = Math.max(0, Math.min(stage.scrollWidth - stage.clientWidth, targetLeft))
        stage.scrollTop = Math.max(0, Math.min(stage.scrollHeight - stage.clientHeight, targetTop))
        updateCursorRing()
      }, [viewScale, displayW, displayH, availableW, availableH])

      const drawStrokeAction = (pctx, action) => {
        const points = action.points || []
        if (!points.length) return
        pctx.save()
        pctx.globalCompositeOperation = action.tool === 'eraser' ? 'destination-out' : 'source-over'
        pctx.strokeStyle = '#ffffff'
        pctx.lineWidth = action.size
        pctx.lineCap = 'round'
        pctx.lineJoin = 'round'
        pctx.beginPath()
        pctx.moveTo(points[0].x, points[0].y)
        if (points.length === 1) pctx.lineTo(points[0].x + 0.01, points[0].y)
        else {
          for (let i = 1; i < points.length; i += 1) pctx.lineTo(points[i].x, points[i].y)
        }
        pctx.stroke()
        pctx.restore()
      }

      const replayHistory = (actions) => {
        const paint = paintRef.current
        const pctx = paintCtxRef.current
        const initial = initialPaintRef.current
        if (!paint || !pctx || !initial) return
        pctx.clearRect(0, 0, paint.width, paint.height)
        pctx.drawImage(initial, 0, 0)
        for (const action of actions) {
          if (action.type === 'clear') {
            pctx.clearRect(0, 0, paint.width, paint.height)
          } else {
            drawStrokeAction(pctx, action)
          }
        }
      }

      const commitHistoryAction = (action) => {
        const next = historyRef.current.slice(0, historyIndexRef.current)
        next.push(action)
        historyRef.current = next
        historyIndexRef.current = next.length
        setHistoryTick((value) => value + 1)
      }

      const undo = () => {
        if (loading || saving || drawingRef.current || historyIndexRef.current <= 0) return
        historyIndexRef.current -= 1
        replayHistory(historyRef.current.slice(0, historyIndexRef.current))
        setHasPaint(maskCanvasHasContent(paintRef.current))
        renderOverlay(autoFillRef.current)
        setHistoryTick((value) => value + 1)
      }

      const redo = () => {
        if (loading || saving || drawingRef.current || historyIndexRef.current >= historyRef.current.length) return
        historyIndexRef.current += 1
        replayHistory(historyRef.current.slice(0, historyIndexRef.current))
        setHasPaint(maskCanvasHasContent(paintRef.current))
        renderOverlay(autoFillRef.current)
        setHistoryTick((value) => value + 1)
      }

      React.useEffect(() => {
        const onKey = (event) => {
          if (loading || saving) return
          if (!(event.ctrlKey || event.metaKey) || event.altKey) return
          const target = event.target
          const tag = String((target && target.tagName) || '').toLowerCase()
          if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) {
            return
          }
          const key = String(event.key || '').toLowerCase()
          const isRedo = key === 'y' || (key === 'z' && event.shiftKey)
          const isUndo = key === 'z' && !event.shiftKey
          if (isUndo && historyIndexRef.current > 0) {
            event.preventDefault()
            undo()
          } else if (isRedo && historyIndexRef.current < historyRef.current.length) {
            event.preventDefault()
            redo()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [loading, saving, historyTick])

      const pointFromEvent = (event) => {
        const view = viewRef.current
        if (!view) return null
        const rect = view.getBoundingClientRect()
        if (!rect.width || !rect.height) return null
        const width = dims ? dims.w : view.width
        const height = dims ? dims.h : view.height
        return {
          x: Math.max(0, Math.min(width - 1, (event.clientX - rect.left) * (width / rect.width))),
          y: Math.max(0, Math.min(height - 1, (event.clientY - rect.top) * (height / rect.height))),
        }
      }

      const stroke = (from, to) => {
        const paint = paintRef.current
        const pctx = paintCtxRef.current
        if (!paint || !pctx) return
        pctx.save()
        pctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over'
        pctx.strokeStyle = '#ffffff'
        pctx.lineWidth = brushSize
        pctx.lineCap = 'round'
        pctx.lineJoin = 'round'
        pctx.beginPath()
        pctx.moveTo(from.x, from.y)
        if (to) pctx.lineTo(to.x, to.y)
        else pctx.lineTo(from.x + 0.01, from.y)
        pctx.stroke()
        pctx.restore()
      }

      const onPointerDown = (event) => {
        if (event.button !== 0 || !paintRef.current) return
        event.preventDefault()
        const point = pointFromEvent(event)
        if (!point) return
        cursorClientRef.current = { x: event.clientX, y: event.clientY }
        updateCursorRing()
        drawingRef.current = true
        lastPointRef.current = point
        currentStrokeRef.current = {
          type: 'stroke', tool, size: brushSize, points: [{ x: point.x, y: point.y }],
        }
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* ignore */ }
        stroke(point, null)
        renderOverlay(autoFillRef.current)
      }

      const onPointerMove = (event) => {
        const point = pointFromEvent(event)
        if (!point) return
        cursorClientRef.current = { x: event.clientX, y: event.clientY }
        updateCursorRing()
        if (!drawingRef.current) return
        const last = lastPointRef.current
        if (!last) {
          lastPointRef.current = point
          return
        }
        if (currentStrokeRef.current) {
          currentStrokeRef.current.points.push({ x: point.x, y: point.y })
        }
        stroke(last, point)
        lastPointRef.current = point
        renderOverlay(autoFillRef.current)
      }

      const onPointerEnter = (event) => {
        cursorClientRef.current = { x: event.clientX, y: event.clientY }
        updateCursorRing()
      }

      const onPointerLeave = () => {
        if (drawingRef.current) return
        cursorClientRef.current = null
        updateCursorRing()
      }

      const onPointerUp = (event) => {
        if (!drawingRef.current) return
        drawingRef.current = false
        lastPointRef.current = null
        try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* ignore */ }
        const action = currentStrokeRef.current
        currentStrokeRef.current = null
        if (action && action.points.length) commitHistoryAction(action)
        setHasPaint(maskCanvasHasContent(paintRef.current))
        renderOverlay(autoFillRef.current)
      }

      const clearMask = () => {
        const paint = paintRef.current
        const pctx = paintCtxRef.current
        if (!paint || !pctx) return
        pctx.clearRect(0, 0, paint.width, paint.height)
        commitHistoryAction({ type: 'clear' })
        setHasPaint(false)
        setError('')
        renderOverlay(autoFillRef.current)
      }

      const save = async () => {
        if (saving) return
        const baseSize = baseSizeRef.current
        const paint = paintRef.current
        if (!baseSize || !paint) return
        if (!maskCanvasHasContent(paint)) {
          setError('请先在底图上画遮罩')
          return
        }
        const grow = maskGrowValue.trim() === '' ? 0 : Number(maskGrowValue)
        const feather = maskFeatherValue.trim() === '' ? 0 : Number(maskFeatherValue)
        if (!Number.isInteger(grow) || grow < 0 || grow > 256) {
          setError('扩张必须是 0 到 256 的整数')
          return
        }
        if (!Number.isInteger(feather) || feather < 0 || feather > 256) {
          setError('羽化必须是 0 到 256 的整数')
          return
        }
        setSaving(true)
        setError('')
        try {
          const active = autoFillRef.current ? (floodFillMaskHoles(paint) || paint) : paint
          const finalCanvas = document.createElement('canvas')
          finalCanvas.width = baseSize.w
          finalCanvas.height = baseSize.h
          const fctx = finalCanvas.getContext('2d')
          fctx.fillStyle = '#000'
          fctx.fillRect(0, 0, finalCanvas.width, finalCanvas.height)
          fctx.drawImage(active, 0, 0, finalCanvas.width, finalCanvas.height)
          const blob = await new Promise((resolve, reject) => {
            finalCanvas.toBlob((result) => {
              if (result) resolve(result)
              else reject(new Error('生成遮罩失败'))
            }, 'image/png')
          })
          await onSave(blob, { w: baseSize.w, h: baseSize.h }, {
            grow, feather, invert: maskInvertValue,
          })
          onClose()
        } catch (err) {
          setError(String((err && err.message) || err))
        } finally {
          setSaving(false)
        }
      }

      const remove = async () => {
        if (saving || !onRemove) return
        setSaving(true)
        setError('')
        try {
          await onRemove()
          onClose()
        } catch (err) {
          setError(String((err && err.message) || err))
        } finally {
          setSaving(false)
        }
      }

      const toolButton = (id, label) => h('button', {
        type: 'button',
        onClick: () => setTool(id),
        disabled: saving || loading,
        style: {
          padding: '6px 14px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
          border: '1px solid ' + (tool === id ? c.brand : c.borderStrong),
          background: tool === id ? c.brand : c.layer2,
          color: tool === id ? '#fff' : c.text,
        },
      }, label)

      const actionButton = (label, onClick, options) => {
        const opts = options || {}
        return h('button', {
          type: 'button',
          onClick,
          disabled: opts.disabled,
          title: opts.title,
          style: {
            padding: opts.icon ? '5px 10px' : '6px 14px', borderRadius: 8,
            fontSize: opts.icon ? 17 : 12, lineHeight: opts.icon ? 1 : undefined,
            minWidth: opts.icon ? 32 : undefined,
            cursor: opts.disabled ? 'not-allowed' : 'pointer',
            border: '1px solid ' + (opts.primary ? c.brand : c.borderStrong),
            background: opts.primary ? c.brand : c.layer2,
            color: opts.primary ? '#fff' : c.text,
            opacity: opts.disabled ? 0.55 : 1,
          },
        }, label)
      }

      return h('dialog', {
        ref: dialogRef,
        'aria-label': '编辑遮罩',
        onCancel: (event) => {
          event.preventDefault()
          if (!saving) onClose()
        },
        onDragOver: (event) => { event.preventDefault(); event.stopPropagation() },
        onDrop: (event) => { event.preventDefault(); event.stopPropagation() },
        style: {
          position: 'fixed', inset: 0, zIndex: 10003, width: '100%', height: '100%',
          maxWidth: '100%', maxHeight: '100%', margin: 0, padding: 0,
          border: 'none', outline: 'none', background: 'transparent', overflow: 'hidden',
          overscrollBehavior: 'contain',
        },
      }, h('div', {
        style: {
          position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
          padding: 0, boxSizing: 'border-box',
          background: 'rgba(0,0,0,0.55)', cursor: 'default',
        },
      }, h('section', {
        style: {
          width: 'min(1700px, calc(100% - 160px))',
          height: 'min(1100px, calc(100% - 160px))',
          minHeight: 0,
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          borderRadius: 16,
          border: '1px solid ' + c.borderStrong,
          background: 'var(--dsw-alias-bg-layer-1)', color: c.text,
          boxShadow: '0 28px 80px -20px rgba(0,0,0,.65)',
        },
      },
        h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px',
            borderBottom: '1px solid ' + c.border, flexWrap: 'wrap',
          },
        },
          h('div', { style: { minWidth: 0, flex: '1 1 200px' } },
            h('div', { style: { fontSize: 14, fontWeight: 600 } }, '编辑遮罩')),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto' } },
            actionButton('关闭', onClose, { disabled: saving }))),
        h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
            padding: '10px 16px', borderBottom: '1px solid ' + c.border,
          },
        },
          toolButton('brush', '画笔'),
          toolButton('eraser', '橡皮'),
          h('span', { style: { fontSize: 12, color: c.text2 } }, '大小'),
          h('input', {
            type: 'range', min: 2, max: 120, value: brushSize,
            disabled: saving || loading,
            'aria-label': '笔刷大小',
            title: '画笔和橡皮共用的大小；画布上的圆环会显示实际大小',
            onChange: (event) => setBrushSize(Number(event.target.value)),
            style: { width: 110, accentColor: c.brand },
          }),
          h('span', { style: { fontSize: 12, color: c.text, fontFamily: 'monospace' } }, brushSize + ' px'),
          h('label', {
            title: '勾选后，会自动填满被遮罩完全围住的封闭空洞；取消勾选则保留这些空洞',
            style: {
              display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12,
              color: c.text2, cursor: saving || loading ? 'not-allowed' : 'pointer',
            },
          },
            h('input', {
              type: 'checkbox', checked: autoFill, disabled: saving || loading,
              onChange: (event) => setAutoFill(event.target.checked),
            }),
            '自动填充漏洞'),
          h('label', {
            title: '调整遮罩叠加的显示透明度；不影响保存的遮罩',
            style: { display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: c.text2 },
          },
            '透明度',
            h('input', {
              type: 'range', min: 5, max: 100, value: overlayOpacity,
              disabled: saving || loading,
              'aria-label': '遮罩显示透明度',
              onChange: (event) => setOverlayOpacity(Number(event.target.value)),
              style: { width: 78, accentColor: c.brand },
            }),
            h('span', { style: { color: c.text, fontFamily: 'monospace' } }, overlayOpacity + '%')),
          h('div', { style: { flex: 1 } }),
          actionButton('清空', clearMask, { disabled: saving || loading || !hasPaint })),
        h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
            padding: '10px 16px', borderBottom: '1px solid ' + c.border,
          },
        },
          actionButton('↶', undo, {
            icon: true,
            disabled: saving || loading || historyIndexRef.current <= 0,
            title: '返回上一步 (Ctrl+Z)',
          }),
          actionButton('↷', redo, {
            icon: true,
            disabled: saving || loading || historyIndexRef.current >= historyRef.current.length,
            title: '返回下一步 (Ctrl+Y)',
          }),
          h('span', { style: { width: 1, height: 22, background: c.border, margin: '0 2px' } }),
          h('span', {
            title: '在图片上滚动鼠标滚轮缩放',
            style: { fontSize: 12, color: c.text2 },
          }, '缩放'),
          actionButton('−', () => zoomBy(0.8), { disabled: saving || loading }),
          h('span', {
            style: { fontSize: 12, fontFamily: 'monospace', minWidth: 44, textAlign: 'center' },
          }, Math.round(viewScale * 100) + '%'),
          actionButton('＋', () => zoomBy(1.25), { disabled: saving || loading }),
          actionButton('适应', resetZoom, { disabled: saving || loading }),
          h('span', { style: { width: 1, height: 22, background: c.border, margin: '0 2px' } }),
          h('span', {
            title: '这些是 Tela 的遮罩修饰，在生成时应用',
            style: { fontSize: 12, color: c.text2 },
          }, '遮罩修饰'),
          h('label', {
            title: '向遮罩外围扩张的像素数（0–256）',
            style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: c.text2 },
          },
            '扩张',
            h('input', {
              type: 'number', min: 0, max: 256, step: 1, inputMode: 'numeric',
              value: maskGrowValue, disabled: saving || loading,
              'aria-label': '遮罩扩张像素',
              onChange: (event) => setMaskGrowValue(event.target.value),
              style: {
                width: 56, padding: '3px 6px', borderRadius: 6, boxSizing: 'border-box',
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
                fontSize: 12,
              },
            }),
            'px'),
          h('label', {
            title: '遮罩边缘的羽化像素数（0–256）',
            style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: c.text2 },
          },
            '羽化',
            h('input', {
              type: 'number', min: 0, max: 256, step: 1, inputMode: 'numeric',
              value: maskFeatherValue, disabled: saving || loading,
              'aria-label': '遮罩羽化像素',
              onChange: (event) => setMaskFeatherValue(event.target.value),
              style: {
                width: 56, padding: '3px 6px', borderRadius: 6, boxSizing: 'border-box',
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
                fontSize: 12,
              },
            }),
            'px'),
          h('label', {
            title: '反转遮罩：编辑器同步反转预览，生成时 Tela 也会应用',
            style: { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: c.text2 },
          },
            h('input', {
              type: 'checkbox', checked: maskInvertValue, disabled: saving || loading,
              onChange: (event) => setMaskInvertValue(event.target.checked),
            }),
            '反转'),
          h('div', { style: { flex: 1 } }),
          h('span', { style: { fontSize: 11, color: c.text2, whiteSpace: 'nowrap' } }, 'Tela 生成时应用')),
        h('div', {
          ref: stageRef,
          className: 'tw-mask-stage',
          onScroll: () => updateCursorRing(),
          style: {
            position: 'relative', flex: '1 1 auto', minHeight: 160, overflow: 'auto',
            padding: 14, background: '#111', boxSizing: 'border-box',
          },
        },
          loading
            ? h('div', {
                style: {
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: '100%', height: Math.max(availableH, 160),
                },
              }, h('div', { style: { color: '#ddd', fontSize: 13 } }, '正在读取底图…'))
            : (loadError
              ? h('div', {
                  style: {
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: '100%', height: Math.max(availableH, 160),
                    color: '#ff8a8a', fontSize: 13, whiteSpace: 'pre-wrap', textAlign: 'center',
                  },
                }, loadError)
              : h('div', {
                  style: {
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    width: sizerW,
                    height: sizerH,
                  },
                },
                  h('div', {
                    style: { position: 'relative', width: displayW, height: displayH, flex: '0 0 auto' },
                  },
                    h('canvas', {
                      ref: viewRef,
                      width: dims ? viewPixelW : undefined,
                      height: dims ? viewPixelH : undefined,
                      onPointerDown,
                      onPointerMove,
                      onPointerUp,
                      onPointerCancel: onPointerUp,
                      onPointerEnter,
                      onPointerLeave,
                      style: {
                        display: 'block', width: displayW, height: displayH,
                        touchAction: 'none', userSelect: 'none', cursor: 'crosshair',
                      },
                    }),
                    h('div', {
                      ref: ringRef,
                      style: {
                        position: 'absolute', display: 'none', pointerEvents: 'none', zIndex: 1,
                        transform: 'translate(-50%, -50%)',
                        border: '1.5px solid rgba(255,255,255,0.95)',
                        borderRadius: '50%', background: 'rgba(255,255,255,0.10)',
                        boxShadow: '0 0 0 1px rgba(0,0,0,0.55)',
                        boxSizing: 'border-box',
                      },
                    }))))),
        h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
            padding: '12px 16px', borderTop: '1px solid ' + c.border,
            minHeight: 48, boxSizing: 'border-box',
          },
        },
          error
            ? h('div', { style: { color: c.error, fontSize: 12, flex: '1 1 220px' } }, error)
            : h('div', { style: { flex: 1 } }),
          maskPath && onRemove ? actionButton('移除遮罩', remove, { disabled: saving }) : null,
          actionButton(saving ? '保存中…' : '保存遮罩', save, {
            primary: true, disabled: saving || loading || !hasPaint,
          }),
        ),
      )))
    }

    function ConfirmDialog({ title, detail, confirmLabel, cancelLabel, onConfirm, onCancel, extraLabel, onExtra }) {
      React.useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') onCancel() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [onCancel])
      return h('div', {
        className: 'tw-panel-overlay',
        onClick: onCancel,
        style: {
          background: 'rgba(0,0,0,0.55)', zIndex: 10000,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, cursor: 'default',
        },
      },
      h('div', {
        onClick: (event) => event.stopPropagation(),
        style: {
          width: 'min(460px, 100%)', maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box',
          background: c.layer1, border: '1px solid ' + c.borderStrong,
          borderRadius: 12, boxShadow: '0 24px 70px rgba(0,0,0,0.35)', padding: 18, display: 'grid', gap: 12,
        },
      },
      h('div', { style: { fontSize: 14, fontWeight: 600, color: c.text } }, title),
      detail ? h('div', { style: { fontSize: 12, color: c.text2, lineHeight: 1.7, whiteSpace: 'pre-wrap' } }, detail) : null,
      h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 } },
        h('button', {
          type: 'button', onClick: onCancel,
          style: {
            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
            border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
          },
        }, cancelLabel || '取消'),
        h('button', {
          type: 'button', onClick: onConfirm,
          style: {
            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
            border: '1px solid ' + (extraLabel ? c.borderStrong : 'transparent'),
            background: extraLabel ? c.layer2 : c.error, color: extraLabel ? c.text : 'var(--dsw-alias-bg-base)',
          },
      }, confirmLabel),
        extraLabel ? h('button', {
          type: 'button', onClick: onExtra,
          style: {
            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
            border: '1px solid transparent', background: c.brand, color: 'var(--dsw-alias-bg-base)',
          },
        }, extraLabel) : null)))
    }

    function PromptManagerEntryButton({ onClick, title }) {
      return h('button', {
        type: 'button', className: 'tw-prompt-quiet', onClick,
        title: title || '管理扩写 Skill',
      },
      h('svg', {
        viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('path', { d: 'M7 4h7l4 4v12H7z' }),
      h('path', { d: 'M14 4v4h4' }),
      h('path', { d: 'M10 12h6M10 16h5' })),
      h('span', null, '提示词管理'))
    }

    function PromptProfileMenuButton({ group, profile, profiles, onSelectProfile, onManage, panelRef, leadingAction, unified, buttonStyle }) {
      const [open, setOpen] = React.useState(false)
      const [menuPos, setMenuPos] = React.useState(null)
      const wrapRef = React.useRef(null)
      const buttonRef = React.useRef(null)
      React.useEffect(() => {
        if (!open) return undefined
        const closeOnOutside = (event) => {
          if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false)
        }
        const closeOnEscape = (event) => { if (event.key === 'Escape') setOpen(false) }
        const closeOnScroll = (event) => {
          if (wrapRef.current && wrapRef.current.contains(event.target)) return
          setOpen(false)
        }
        const closeOnResize = () => setOpen(false)
        document.addEventListener('mousedown', closeOnOutside)
        document.addEventListener('keydown', closeOnEscape)
        document.addEventListener('scroll', closeOnScroll, true)
        window.addEventListener('resize', closeOnResize)
        return () => {
          document.removeEventListener('mousedown', closeOnOutside)
          document.removeEventListener('keydown', closeOnEscape)
          document.removeEventListener('scroll', closeOnScroll, true)
          window.removeEventListener('resize', closeOnResize)
        }
      }, [open])
      React.useEffect(() => { setOpen(false) }, [group])
      const profileName = profile && profile.name ? profile.name : PROMPT_DEFAULT_NAME
      const label = profileName
      const toggleMenu = () => {
        if (open) {
          setOpen(false)
          return
        }
        const button = buttonRef.current
        if (button) {
          const rect = button.getBoundingClientRect()
          const panelEl = panelRef && panelRef.current
          const panel = panelEl ? panelEl.getBoundingClientRect() : {
            top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight,
            width: window.innerWidth, height: window.innerHeight,
          }
          const margin = 8
          const width = Math.max(170, Math.min(220, panel.width - margin * 2))
          const left = Math.min(
            Math.max(rect.left, panel.left + margin),
            Math.max(panel.left + margin, panel.right - width - margin))
          let top = rect.bottom + 6
          let maxHeight = panel.bottom - top - 16
          if (maxHeight < 180) {
            top = Math.max(panel.top + 8, panel.bottom - 216)
            maxHeight = panel.bottom - top - 16
          }
          maxHeight = Math.max(120, maxHeight)
          setMenuPos({
            position: 'fixed', top, left, right: 'auto',
            width, minWidth: 0, maxWidth: 'none',
            maxHeight, overflowY: 'auto',
          })
        } else {
          setMenuPos(null)
        }
        setOpen(true)
      }
      const pickProfile = (profileId) => {
        setOpen(false)
        onSelectProfile(profileId)
      }
      const manage = () => {
        setOpen(false)
        if (onManage) onManage()
      }
      const combined = Boolean(leadingAction)
      const unifiedButton = Boolean(unified) && !combined
      const profileLabel = unifiedButton
        ? h('span', {
          style: {
            flex: '0 1 auto', minWidth: 0, overflow: 'hidden',
            textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
        }, '扩写 Skill：' + label)
        : h('span', {
          style: {
            display: 'grid', gap: 0, textAlign: 'left', minWidth: 0, maxWidth: '100%',
          },
        },
        h('span', {
          style: {
            fontSize: 9.5, fontWeight: 600, lineHeight: 1,
            color: c.text2, whiteSpace: 'nowrap',
          },
        }, '扩写 Skill'),
        h('span', {
          style: {
            minWidth: 0, overflow: 'hidden', lineHeight: 1.15,
            textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
        }, label))
      return h('div', {
        ref: wrapRef,
        className: combined ? 'tw-ai-pair' : undefined,
        style: combined ? { minWidth: 0, maxWidth: '100%' } : { display: 'inline-flex', minWidth: 0 },
      },
        combined ? h('button', {
          type: 'button', className: 'tw-ai-action',
          onClick: leadingAction.onClick,
          disabled: Boolean(leadingAction.disabled),
          title: leadingAction.title || leadingAction.label,
        }, leadingAction.label) : null,
        h('button', {
          ref: buttonRef,
          type: 'button', onClick: toggleMenu,
          className: combined ? 'tw-ai-pick' : (unifiedButton ? 'tw-btn' : 'tw-btn tw-soft'),
          'aria-haspopup': 'menu', 'aria-expanded': open,
          title: '选择 AI 扩写使用的扩写 Skill（当前：' + label + '）；菜单底部可以管理扩写 Skill',
          style: combined ? undefined : (unifiedButton
            ? Object.assign({}, PROMPT_BUTTON_STYLE, { maxWidth: 260, minWidth: 0 }, buttonStyle)
            : {
            maxWidth: 230, padding: '2px 6px', borderRadius: 8, fontSize: 11.5, lineHeight: 1.15,
            display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap',
            border: '1px solid ' + c.border, background: c.layer2, color: c.text, cursor: 'pointer',
            }),
        },
        profileLabel,
        h('svg', {
          viewBox: '0 0 24 24', width: 12, height: 12, fill: 'none',
          stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
          'aria-hidden': 'true',
          style: {
            flex: '0 0 auto', opacity: 0.65, transition: 'transform .15s ease',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
          },
        }, h('path', { d: 'M6 9l6 6 6-6' }))),
        open ? h('div', { className: 'tw-menu', role: 'menu', style: menuPos || undefined },
          h('div', { className: 'tw-menu-head' }, '扩写 Skill'),
          (profiles || []).map((item) => h('button', {
            key: item.id, type: 'button', role: 'menuitemradio',
            'aria-checked': Boolean(profile && item.id === profile.id),
            className: 'tw-menu-item' + (profile && item.id === profile.id ? ' is-current' : ''),
            title: item.name,
            onClick: () => pickProfile(item.id),
          },
          h('span', { className: 'tw-menu-check' }, profile && item.id === profile.id ? '✓' : ''),
          h('span', { className: 'tw-menu-name' }, item.name))),
          h('div', { className: 'tw-menu-sep' }),
          h('button', {
            type: 'button', className: 'tw-menu-item', role: 'menuitem', onClick: manage,
          },
          h('span', { className: 'tw-menu-check' }, ''),
          h('span', { className: 'tw-menu-name' }, '管理扩写 Skill…'))
        ) : null)
    }

    function PromptManagerModal({ initialGroup, profiles, prefs, onClose, onSave }) {
      const groups = PROMPT_GROUP_IDS
      const startGroup = groups.includes(initialGroup) ? initialGroup : 'fl'
      const [draft, setDraft] = React.useState(() => JSON.parse(JSON.stringify(profiles || fallbackPromptProfiles())))
      const initialFingerprintRef = React.useRef(JSON.stringify(draft))
      const [group, setGroup] = React.useState(startGroup)
      const [view, setView] = React.useState('list')
      const [profileId, setProfileId] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState('')
      const [closeConfirm, setCloseConfirm] = React.useState(false)
      const list = Array.isArray(draft[group]) ? draft[group] : []
      const current = profileId ? list.find((item) => item.id === profileId) || null : null
      const dirty = JSON.stringify(draft) !== initialFingerprintRef.current
      const activeId = prefs && prefs[group] && prefs[group].profileId

      function makeId(prefix) {
        return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
      }
      function uniqueName(base, items) {
        let candidate = base
        let suffix = 2
        while (items.some((item) => item.name === candidate)) {
          candidate = base + ' ' + suffix
          suffix += 1
        }
        return candidate
      }
      function updateProfile(mutator) {
        if (!current) return
        setDraft((prev) => {
          const next = JSON.parse(JSON.stringify(prev))
          const sourceList = Array.isArray(next[group]) ? next[group] : []
          const target = sourceList.find((item) => item.id === profileId)
          if (target) mutator(target)
          next[group] = sourceList
          return next
        })
        setError('')
      }
      function switchGroup(nextGroup) {
        if (nextGroup === group) return
        setGroup(nextGroup)
        setView('list')
        setProfileId('')
        setError('')
      }
      function openProfile(id) {
        setProfileId(id)
        setView('detail')
        setError('')
      }
      function backToList() {
        setView('list')
        setProfileId('')
        setError('')
      }
      function copyProfile(item) {
        if (!item || busy) return
        const sourceList = list
        const copy = JSON.parse(JSON.stringify(item))
        copy.id = makeId('custom-' + group)
        copy.group = group
        copy.name = uniqueName(String(item.name || '扩写 Skill') + ' 副本', sourceList)
        copy.rules = (copy.rules || []).map((rule) => Object.assign({}, rule, { id: makeId('rule') }))
        setDraft((prev) => {
          const next = JSON.parse(JSON.stringify(prev))
          const targetList = Array.isArray(next[group]) ? next[group] : []
          targetList.push(copy)
          next[group] = targetList
          return next
        })
        setProfileId(copy.id)
        setView('detail')
        setError('')
      }
      function newProfile() {
        if (busy) return
        const profile = {
          id: makeId('custom-' + group),
          group,
          name: uniqueName('新 Skill', list),
          rules: [],
          extra: '',
        }
        setDraft((prev) => {
          const next = JSON.parse(JSON.stringify(prev))
          const targetList = Array.isArray(next[group]) ? next[group] : []
          targetList.push(profile)
          next[group] = targetList
          return next
        })
        setProfileId(profile.id)
        setView('detail')
        setError('')
      }
      function deleteProfile(item) {
        if (!item || busy) return
        if (list.length <= 1) {
          setError('每个功能至少保留一个 Skill')
          return
        }
        setDraft((prev) => {
          const next = JSON.parse(JSON.stringify(prev))
          next[group] = (Array.isArray(next[group]) ? next[group] : []).filter((entry) => entry.id !== item.id)
          return next
        })
        if (profileId === item.id) {
          setView('list')
          setProfileId('')
        }
        setError('')
      }
      function patchProfile(patch) {
        updateProfile((target) => Object.assign(target, patch))
      }
      function addRule() {
        updateProfile((target) => {
          const rules = Array.isArray(target.rules) ? target.rules : []
          rules.push({ id: makeId('rule'), label: '', text: '', enabled: true })
          target.rules = rules
        })
      }
      function patchRule(index, patch) {
        updateProfile((target) => {
          const rules = Array.isArray(target.rules) ? target.rules : []
          rules[index] = Object.assign({}, rules[index], patch)
          target.rules = rules
        })
      }
      function removeRule(index) {
        updateProfile((target) => {
          const rules = Array.isArray(target.rules) ? target.rules : []
          rules.splice(index, 1)
          target.rules = rules
        })
      }
      function requestClose() {
        if (busy) return
        if (dirty) {
          setCloseConfirm(true)
          return
        }
        onClose()
      }
      function saveManager() {
        if (busy) return
        for (const groupId of groups) {
          const groupList = Array.isArray(draft[groupId]) ? draft[groupId] : []
          if (!groupList.length) {
            setGroup(groupId)
            setView('list')
            setProfileId('')
            setError('每个功能至少保留一个 Skill')
            return
          }
          const seenNames = new Set()
          for (const item of groupList) {
            const name = String(item.name || '').trim()
            if (!name) {
              setGroup(groupId)
              setProfileId(item.id)
              setView('detail')
              setError('Skill 名称不能为空')
              return
            }
            if (seenNames.has(name)) {
              setGroup(groupId)
              setProfileId(item.id)
              setView('detail')
              setError('同一功能下的 Skill 名称不能重复：' + name)
              return
            }
            seenNames.add(name)
          }
        }
        const all = []
        for (const groupId of groups) {
          for (const item of (draft[groupId] || [])) {
            all.push({
              id: item.id,
              group: groupId,
              name: String(item.name || '').trim(),
              rules: (item.rules || [])
                .filter((rule) => String(rule.text || '').trim())
                .map((rule) => ({
                  id: rule.id,
                  label: String(rule.label || '').trim(),
                  text: String(rule.text || '').trim(),
                  enabled: rule.enabled !== false,
                })),
              extra: String(item.extra || '').trim(),
            })
          }
        }
        setBusy(true)
        setError('')
        Promise.resolve(onSave(all)).then(
          () => { setBusy(false); onClose() },
          (err) => { setBusy(false); setError(String((err && err.message) || err)) })
      }

      const inputStyle = {
        width: '100%', boxSizing: 'border-box', padding: '6px 9px', borderRadius: 8,
        border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
        font: 'inherit', fontSize: 12, lineHeight: 1.55,
      }
      const smallButtonStyle = {
        padding: '5px 10px', borderRadius: 8, fontSize: 11.5, cursor: 'pointer',
        border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
        whiteSpace: 'nowrap',
      }
      const primaryButtonStyle = {
        padding: '6px 12px', borderRadius: 8, fontSize: 12, cursor: busy ? 'default' : 'pointer',
        border: '1px solid transparent', background: c.brand, color: 'var(--dsw-alias-bg-base)',
        fontWeight: 600, whiteSpace: 'nowrap', opacity: busy ? 0.55 : 1,
      }
      const profileTab = (item) => h('button', {
        key: item[0], type: 'button', onClick: () => switchGroup(item[0]),
        disabled: busy,
        style: {
          padding: '5px 12px', borderRadius: 8, fontSize: 12, cursor: busy ? 'default' : 'pointer',
          border: '1px solid ' + (group === item[0] ? c.brand : c.border),
          background: group === item[0] ? 'color-mix(in srgb, ' + c.brand + ' 14%, transparent)' : c.layer2,
          color: c.text, fontWeight: group === item[0] ? 600 : 400,
        },
      }, item[1])
      const currentBadge = () => h('span', {
        className: 'tw-badge',
        style: { padding: '1px 8px', borderRadius: 999, fontSize: 10.5 },
      }, '当前使用')
      const profileSummary = (item) => {
        const count = (item.rules || [])
          .filter((rule) => rule.enabled !== false && String(rule.text || '').trim()).length
        const extraLength = String(item.extra || '').trim().length
        if (!count && !extraLength) return '仅 H3 固定要求'
        return count + ' 条可选要求' + (extraLength ? ' · 额外要求 ' + extraLength + ' 字' : '')
      }

      const groupTabs = h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
        PROMPT_GROUP_IDS.map((id) => profileTab([id, PROMPT_GROUP_LABELS[id]])))

      const listView = h('div', { style: { display: 'grid', gap: 10 } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          h('div', { style: { fontSize: 13, fontWeight: 600, color: c.text } }, 'Skill 列表'),
          h('span', { style: { fontSize: 11.5, color: c.text2 } }, '共 ' + list.length + ' 个'),
          h('div', { style: { flex: 1 } }),
          h('button', {
            type: 'button', onClick: newProfile, disabled: busy,
            style: primaryButtonStyle,
          }, '＋ 新建 Skill')),
        h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.6 } },
          '当前使用哪个 Skill 仍在 AI 扩写旁的下拉中切换；这里负责新建和编辑。'),
        !list.length ? h('div', {
          style: { padding: '18px 12px', border: '1px dashed ' + c.border, borderRadius: 10, fontSize: 12, color: c.text2 },
        }, '还没有 Skill；点击右上角「＋ 新建 Skill」开始。') :
          list.map((item) => h('div', {
            key: item.id,
            style: {
              display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
              padding: '10px 12px', border: '1px solid ' + c.border, borderRadius: 10, background: c.layer2,
            },
          },
          h('button', {
            type: 'button', onClick: () => openProfile(item.id), disabled: busy,
            style: {
              flex: '1 1 260px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 10,
              border: 'none', background: 'transparent', color: c.text, padding: 0,
              textAlign: 'left', cursor: busy ? 'default' : 'pointer',
            },
          },
          h('div', { style: { minWidth: 0, flex: 1, display: 'grid', gap: 3 } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
              h('span', {
                style: {
                  minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  fontSize: 13, fontWeight: 600, color: c.text,
                },
              }, item.name),
              activeId === item.id ? currentBadge() : null),
            h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.5 } }, profileSummary(item))),
          h('span', { style: { flex: '0 0 auto', fontSize: 11.5, color: c.text2, whiteSpace: 'nowrap' } }, '编辑 ›')),
          h('button', {
            type: 'button', onClick: () => copyProfile(item), disabled: busy,
            style: Object.assign({}, smallButtonStyle, { opacity: busy ? 0.55 : 1 }),
          }, '复制'),
          h('button', {
            type: 'button', onClick: () => deleteProfile(item), disabled: busy || list.length <= 1,
            title: list.length <= 1 ? '每个功能至少保留一个 Skill' : '删除这个 Skill',
            style: Object.assign({}, smallButtonStyle, {
              color: c.error,
              opacity: busy || list.length <= 1 ? 0.55 : 1,
              cursor: busy || list.length <= 1 ? 'default' : 'pointer',
            }),
          }, '删除'))))

      const detailView = current ? h('div', { style: { display: 'grid', gap: 10 } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          h('button', {
            type: 'button', onClick: backToList, disabled: busy,
            style: {
              padding: 0, border: 'none', background: 'transparent', color: c.text2,
              fontSize: 12, cursor: busy ? 'default' : 'pointer',
            },
          }, '← 返回 Skill 列表'),
          h('div', { style: { flex: 1 } }),
          activeId === current.id ? currentBadge() : null),
        h('div', { style: { display: 'grid', gap: 6 } },
          h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, 'Skill 名称'),
          h('input', {
            value: current.name || '',
            onChange: (event) => patchProfile({ name: event.target.value }),
            placeholder: '例如：真实感增强提示词扩写',
            style: inputStyle,
          })),
        h('div', {
          style: {
            display: 'grid', gap: 6, padding: '10px 12px', borderRadius: 10,
            border: '1px solid ' + c.border, background: c.layer2,
          },
        },
        h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, 'H3 固定要求（官方 h3-prompt-writing）'),
        h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.6 } },
          '按官方标准：字段、结构、标签、时间记法和原文保留规则不可修改，所有视频模式的扩写正文固定为英文（旁白、对白、招牌、画面文字等原文保留），标准 Skill FL2VA 偏好单镜头；自定义 Skill 可以调整内容、风格和镜头偏好，但不能改变正文语言。'),
        h('ul', {
          style: {
            margin: 0, paddingLeft: 18, display: 'grid', gap: 4,
            fontSize: 11.5, color: c.text2, lineHeight: 1.65,
          },
        }, (PROMPT_FIXED_REQUIREMENTS[group] || []).map((text, index) => h('li', { key: 'fixed-' + index }, text)))),
        (PROMPT_PLUGIN_REQUIREMENTS[group] || []).length ? h('div', {
          style: {
            display: 'grid', gap: 6, padding: '10px 12px', borderRadius: 10,
            border: '1px solid ' + c.border, background: c.layer2,
          },
        },
        h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, '插件固定约定'),
        h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.6 } },
          '工作台固定约定；不是 H3 官方要求，扩写 Skill 也不能覆盖。'),
        h('ul', {
          style: {
            margin: 0, paddingLeft: 18, display: 'grid', gap: 4,
            fontSize: 11.5, color: c.text2, lineHeight: 1.65,
          },
        }, PROMPT_PLUGIN_REQUIREMENTS[group].map((text, index) => h('li', { key: 'plugin-' + index }, text)))) : null,
        h('div', { style: { display: 'grid', gap: 8 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, '可选要求'),
            h('span', { style: { fontSize: 11, color: c.text2 } }, '勾选后作为要求发给 AI；名称和内容可以修改')),
          h('div', { style: { display: 'grid', gap: 8 } },
            (Array.isArray(current.rules) ? current.rules : []).map((rule, index) => h('div', {
              key: rule.id || index,
              style: { display: 'grid', gridTemplateColumns: 'auto 130px minmax(0,1fr) auto', gap: 8, alignItems: 'start' },
            },
            h('input', {
              type: 'checkbox', checked: rule.enabled !== false,
              style: { marginTop: 8 }, onChange: (event) => patchRule(index, { enabled: event.target.checked }),
            }),
            h('input', {
              value: rule.label || '', placeholder: '要求名称',
              onChange: (event) => patchRule(index, { label: event.target.value }),
              style: inputStyle,
            }),
            h('textarea', {
              value: rule.text || '', placeholder: '写清这条要求', rows: 2,
              onChange: (event) => patchRule(index, { text: event.target.value }),
              style: Object.assign({}, inputStyle, { resize: 'vertical' }),
            }),
            h('button', {
              type: 'button', onClick: () => removeRule(index), disabled: busy,
              style: Object.assign({}, smallButtonStyle, {
                padding: '5px 8px', fontSize: 11, color: c.error,
                opacity: busy ? 0.55 : 1,
              }),
            }, '移除'))),
            !current.rules || !current.rules.length
              ? h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.6 } },
                '还没有可选要求；可以添加，也可以只保留 H3 固定要求。')
              : null),
          h('button', {
            type: 'button', onClick: addRule, disabled: busy,
            style: Object.assign({}, smallButtonStyle, {
              justifySelf: 'start', opacity: busy ? 0.55 : 1,
            }),
          }, '＋ 添加要求')),
        h('div', { style: { display: 'grid', gap: 6 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, '额外要求'),
            h('span', { style: { fontSize: 11, color: c.text2 } }, '可直接粘贴 skill 要求')),
          h('textarea', {
            value: current.extra || '', rows: 5,
            placeholder: '把 skill 的方法要求整理后粘贴在这里…',
            onChange: (event) => patchProfile({ extra: event.target.value }),
            style: Object.assign({}, inputStyle, { resize: 'vertical' }),
          }))) : h('div', { style: { display: 'grid', gap: 8 } },
        h('button', {
          type: 'button', onClick: backToList, disabled: busy,
          style: {
            justifySelf: 'start', padding: 0, border: 'none', background: 'transparent',
            color: c.text2, fontSize: 12, cursor: busy ? 'default' : 'pointer',
          },
        }, '← 返回 Skill 列表'),
        h('div', { style: { fontSize: 12, color: c.text2 } }, '找不到这个 Skill，请返回 Skill 列表。'))

      return h('div', {
        className: 'tw-panel-overlay',
        style: {
          background: 'rgba(0,0,0,0.55)', zIndex: 10001,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, cursor: 'default',
        },
        onClick: (event) => { if (event.target === event.currentTarget) requestClose() },
      },
      h('div', {
        className: 'tw-cfg-card tw-form tw-prompt-style-card',
      },
      h('div', { className: 'tw-cfg-head' },
        h('div', { style: { minWidth: 0, flex: 1 } },
          h('div', { className: 'tw-cfg-title' }, '管理扩写 Skill'),
          h('div', { className: 'tw-cfg-subtitle' }, '按功能管理扩写 Skill；H3 固定结构不变，其余可选和额外要求由你调整。')),
        h('button', {
          type: 'button', className: 'tw-cfg-close', onClick: requestClose,
          disabled: busy, title: '关闭',
        }, '✕')),
      h('div', { className: 'tw-cfg-body' },
        groupTabs,
        view === 'detail' ? detailView : listView),
      h('div', { className: 'tw-cfg-foot' },
        h('span', { style: { fontSize: 11.5, color: error ? c.error : c.text2, flex: '1 1 260px' } },
          error || '修改 Skill 后请点保存并关闭。'),
        h('div', { style: { display: 'flex', gap: 8 } },
          h('button', {
            type: 'button', onClick: requestClose, disabled: busy,
            style: {
              padding: '7px 14px', borderRadius: 8, fontSize: 12.5, cursor: busy ? 'default' : 'pointer',
              border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
            },
          }, '关闭'),
          h('button', {
            type: 'button', onClick: saveManager, disabled: busy,
            style: {
              padding: '7px 14px', borderRadius: 8, fontSize: 12.5, cursor: busy ? 'default' : 'pointer',
              border: '1px solid transparent', background: c.brand, color: 'var(--dsw-alias-bg-base)',
              fontWeight: 600,
            },
          }, busy ? '保存中…' : '保存并关闭')))),
      closeConfirm ? h(ConfirmDialog, {
        title: '放弃未保存的修改？',
        detail: '扩写 Skill 的修改还没有保存。',
        confirmLabel: '放弃并关闭',
        cancelLabel: '继续编辑',
        onConfirm: () => { setCloseConfirm(false); onClose() },
        onCancel: () => setCloseConfirm(false),
      }) : null)
    }

    function ImagePromptTemplateModal({
      modeLabel, templates, startNew, initialName, initialText,
      onClose, onChange,
    }) {
      const list = Array.isArray(templates) ? templates : []
      const [view, setView] = React.useState(startNew ? 'edit' : 'list')
      const [editingId, setEditingId] = React.useState('')
      const [name, setName] = React.useState(initialName || '')
      const [text, setText] = React.useState(initialText || '')
      const [error, setError] = React.useState('')
      const [pendingDelete, setPendingDelete] = React.useState('')
      React.useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [onClose])
      const inputStyle = {
        width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 8,
        fontSize: 12.5, color: c.text, background: 'var(--dsw-alias-bg-base)',
        border: '1px solid ' + c.borderStrong, outline: 'none',
      }
      const smallButton = {
        padding: '5px 9px', borderRadius: 7, fontSize: 11.5, cursor: 'pointer',
        border: '1px solid ' + c.borderStrong, background: c.layer1, color: c.text,
      }
      const beginNew = () => {
        setEditingId('')
        setName('')
        setText('')
        setError('')
        setPendingDelete('')
        setView('edit')
      }
      const beginEdit = (item) => {
        setEditingId(item.id)
        setName(item.name || '')
        setText(item.text || '')
        setError('')
        setPendingDelete('')
        setView('edit')
      }
      const backToList = () => {
        setView('list')
        setEditingId('')
        setError('')
        setPendingDelete('')
      }
      const saveTemplate = () => {
        const cleanName = name.trim()
        const content = text.trim()
        if (!cleanName) { setError('请输入模板名称'); return }
        if (!content) { setError('请输入模板内容'); return }
        if (list.some((item) => item.name.trim() === cleanName && item.id !== editingId)) {
          setError('模板名称已经存在')
          return
        }
        const next = editingId
          ? list.map((item) => (item.id === editingId
            ? Object.assign({}, item, { name: cleanName, text: content })
            : item))
          : list.concat([{ id: newImageTemplateId(), name: cleanName, text: content }])
        onChange(next)
        backToList()
      }
      const removeTemplate = (id) => {
        if (pendingDelete !== id) {
          setPendingDelete(id)
          return
        }
        onChange(list.filter((item) => item.id !== id))
        setPendingDelete('')
      }
      const title = view === 'edit'
        ? (editingId ? '编辑模板' : '新建模板')
        : '提示词模板库'
      return h('div', {
        className: 'tw-panel-overlay',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': title,
        style: {
          background: 'rgba(0,0,0,0.55)', zIndex: 10001,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, cursor: 'default',
        },
        onClick: (event) => { if (event.target === event.currentTarget) onClose() },
      },
      h('div', {
        className: 'tw-cfg-card tw-form',
        style: { width: 'min(720px, 100%)' },
        onClick: (event) => event.stopPropagation(),
      },
        h('div', { className: 'tw-cfg-head' },
          h('div', { style: { minWidth: 0, flex: 1 } },
            h('div', { className: 'tw-cfg-title' }, title),
            h('div', { className: 'tw-cfg-subtitle' },
              [modeLabel, ' · ', '模板只属于当前模式'])),
          h('button', {
            type: 'button', className: 'tw-cfg-close', onClick: onClose, title: '关闭',
          }, '✕')),
        h('div', { className: 'tw-cfg-body' },
          view === 'edit'
            ? h('div', { style: { display: 'grid', gap: 12 } },
              h('div', { style: { display: 'grid', gap: 6 } },
                h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, '模板名称'),
                h('input', {
                  value: name, onChange: (event) => setName(event.target.value),
                  placeholder: '例如：写实棚拍产品', style: inputStyle,
                })),
              h('div', { style: { display: 'grid', gap: 6 } },
                h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, '模板内容'),
                h('textarea', {
                  value: text, rows: 8, spellCheck: false,
                  onChange: (event) => setText(event.target.value),
                  placeholder: '写入提示词模板；套用时会填入当前提示词。',
                  style: Object.assign({}, inputStyle, { lineHeight: 1.7, resize: 'vertical', minHeight: 170 }),
                })),
              error ? h('div', { style: { fontSize: 11.5, color: c.error } }, error) : null)
            : h('div', { style: { display: 'grid', gap: 10 } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
                h('button', {
                  type: 'button',
                  onClick: beginNew,
                  style: Object.assign({}, smallButton, {
                    border: '1px solid transparent', background: c.brand,
                    color: 'var(--dsw-alias-bg-base)', fontWeight: 600,
                  }),
                }, '＋ 新建模板')),
              !list.length
                ? h('div', { style: { fontSize: 12, color: c.text2, lineHeight: 1.7 } },
                  '还没有模板。可以先在提示词框写好后点「存为模板」，或者点上面的「新建模板」。')
                : h('div', { style: { display: 'grid', gap: 8 } },
                  list.map((item) => h('div', {
                    key: item.id,
                    style: {
                      display: 'grid', gap: 6, padding: '9px 10px', borderRadius: 10,
                      border: '1px solid ' + c.border, background: c.layer2,
                    },
                  },
                    h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
                      h('div', {
                        title: item.name || '',
                        style: {
                          fontSize: 12.5, fontWeight: 600, color: c.text, minWidth: 0,
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        },
                      }, item.name || '未命名模板')),
                    h('div', {
                      title: item.text || '',
                      style: {
                        fontSize: 11.5, color: c.text2, lineHeight: 1.6, whiteSpace: 'pre-wrap',
                        display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2,
                        overflow: 'hidden',
                      },
                    }, item.text || ''),
                    h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                      h('button', {
                        type: 'button', onClick: () => beginEdit(item),
                        style: smallButton,
                      }, '编辑'),
                      h('button', {
                        type: 'button', onClick: () => removeTemplate(item.id),
                        style: Object.assign({}, smallButton, {
                          color: pendingDelete === item.id ? c.error : c.text,
                          borderColor: pendingDelete === item.id ? c.error : c.borderStrong,
                        }),
                      }, pendingDelete === item.id ? '确认删除' : '删除'))))))),
        h('div', { className: 'tw-cfg-foot' },
          h('span', { style: { fontSize: 11.5, color: error ? c.error : c.text2, flex: '1 1 260px' } },
            view === 'edit'
              ? (error || '模板只保存正文，不会自动改写提示词或影响其他模式。')
              : '模板独立于草稿保存，清空草稿不会删除。'),
          h('div', { style: { display: 'flex', gap: 8 } },
            view === 'edit'
              ? [
                  h('button', {
                    key: 'back', type: 'button', className: 'tw-btn tw-soft', onClick: backToList,
                    style: { padding: '7px 14px', borderRadius: 8, fontSize: 12.5, color: c.text },
                  }, '返回'),
                  h('button', {
                    key: 'save', type: 'button', onClick: saveTemplate,
                    style: {
                      padding: '7px 14px', borderRadius: 8, fontSize: 12.5, cursor: 'pointer',
                      border: '1px solid transparent', background: c.brand,
                      color: 'var(--dsw-alias-bg-base)', fontWeight: 600,
                    },
                  }, '保存模板'),
                ]
              : h('button', {
                  type: 'button', onClick: onClose,
                  style: {
                    padding: '7px 14px', borderRadius: 8, fontSize: 12.5, cursor: 'pointer',
                    border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
                  },
                }, '关闭')))))
    }

    function MergeDialog({ paths, onMove, onRemove, onConfirm, onCancel }) {
      React.useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') onCancel() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [onCancel])
      const tone = {
        padding: '4px 9px', borderRadius: 7, fontSize: 11.5, cursor: 'pointer',
        border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
      }
      return h('div', {
        className: 'tw-panel-overlay',
        onClick: onCancel,
        style: {
          background: 'rgba(0,0,0,0.55)', zIndex: 10000,
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, cursor: 'default',
        },
      },
      h('div', {
        onClick: (event) => event.stopPropagation(),
        style: {
          width: 'min(540px, 100%)', maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box',
          background: c.layer1, border: '1px solid ' + c.borderStrong,
          borderRadius: 12, boxShadow: '0 24px 70px rgba(0,0,0,0.35)', padding: 18, display: 'grid', gap: 12,
        },
      },
      h('div', { style: { fontSize: 14, fontWeight: 600, color: c.text } }, '合并视频（按顺序）'),
      h('div', { style: { fontSize: 12, color: c.text2, lineHeight: 1.7 } },
        '按下面的顺序拼接。分辨率/编码一致时无损拼接；不一致会自动重新编码，时间会更久。'),
      h('div', { style: { display: 'grid', gap: 6, maxHeight: '46vh', overflow: 'auto' } },
        paths.map((file, index) => h('div', {
          key: file + '-' + index,
          style: {
            display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 8,
            border: '1px solid ' + c.border, background: c.layer2, fontSize: 12, color: c.text,
          },
        },
        h('span', { style: { width: 22, fontFamily: mono, color: c.text2 } }, String(index + 1)),
        h('span', {
          title: file,
          style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
        }, String(file).split(/[\\/]/).pop()),
        h('button', {
          type: 'button', disabled: index === 0, onClick: () => onMove(index, -1),
          style: Object.assign({}, tone, { opacity: index === 0 ? 0.55 : 1, cursor: index === 0 ? 'default' : 'pointer' }),
        }, '上移'),
        h('button', {
          type: 'button', disabled: index === paths.length - 1, onClick: () => onMove(index, 1),
          style: Object.assign({}, tone, {
            opacity: index === paths.length - 1 ? 0.55 : 1,
            cursor: index === paths.length - 1 ? 'default' : 'pointer',
          }),
        }, '下移'),
        h('button', { type: 'button', onClick: () => onRemove(index), style: tone }, '移除')))),
      h('div', { style: { display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 } },
        h('button', {
          type: 'button', onClick: onCancel,
          style: {
            padding: '7px 16px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
            border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
          },
        }, '取消'),
        h('button', {
          type: 'button', onClick: onConfirm, disabled: paths.length < 2,
          style: {
            padding: '7px 16px', borderRadius: 8, fontSize: 13,
            cursor: paths.length < 2 ? 'default' : 'pointer', opacity: paths.length < 2 ? 0.55 : 1,
            border: '1px solid transparent', background: c.brand, color: 'var(--dsw-alias-bg-base)',
          },
        }, '开始合并'))))
    }

    function DocModal({ title, onClose, children, anchorRef }) {
      const [, refresh] = React.useState(0)
      React.useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [onClose])
      React.useEffect(() => {
        const update = () => refresh((value) => value + 1)
        const anchor = anchorRef && anchorRef.current
        window.addEventListener('resize', update)
        let observer = null
        if (anchor && typeof ResizeObserver === 'function') {
          observer = new ResizeObserver(update)
          observer.observe(anchor)
        }
        return () => {
          window.removeEventListener('resize', update)
          if (observer) observer.disconnect()
        }
      }, [anchorRef])
      const anchor = anchorRef && anchorRef.current
      const bounds = anchor ? anchor.getBoundingClientRect() : null
      const closeClick = typeof onClose === 'function' ? onClose : undefined
      const overlayStyle = bounds
        ? {
            position: 'fixed', top: bounds.top, left: bounds.left,
            width: bounds.width, height: bounds.height,
            background: 'rgba(0,0,0,0.55)', zIndex: 10000,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 24, boxSizing: 'border-box', cursor: 'default',
          }
        : {
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 10000,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: 24, boxSizing: 'border-box', cursor: 'default',
          }
      return h('div', {
        onClick: closeClick,
        style: overlayStyle,
      },
      h('section', {
        onClick: (event) => event.stopPropagation(),
        style: {
          width: 'min(760px, 100%)', maxHeight: '100%', overflow: 'auto',
          background: c.layer1, border: '1px solid ' + c.borderStrong, borderRadius: 12,
          boxShadow: '0 24px 70px rgba(0,0,0,0.35)', padding: 20, display: 'grid', gap: 10,
          boxSizing: 'border-box',
        },
      },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, position: 'sticky', top: -20, background: c.layer1, padding: '4px 0 10px', borderBottom: '1px solid ' + c.border } },
        h('div', { style: { fontSize: 16, fontWeight: 600, color: c.text } }, title),
        h('div', { style: { flex: 1 } }),
        h('button', {
          type: 'button', onClick: onClose,
          style: {
            padding: '5px 14px', borderRadius: 8, fontSize: 12.5, cursor: 'pointer',
            border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
          },
        }, '关闭')),
      children))
    }

    const docLink = (href, label) => h('a', {
      href, target: '_blank', rel: 'noreferrer',
      style: { color: c.brand, wordBreak: 'break-all' },
    }, label || href)
    const docHeading = (text) => h('div', {
      style: { fontSize: 13.5, fontWeight: 600, color: c.text, marginTop: 10 },
    }, text)
    const docLine = (...children) => h('div', {
      style: { fontSize: 12.5, color: c.text2, lineHeight: 1.85 },
    }, ...children)
    const docList = (items) => h('div', {
      style: { display: 'grid', gap: 4, fontSize: 12.5, color: c.text2, lineHeight: 1.85 },
    }, items.map((item, index) => h('div', { key: index }, item)))
    const docTable = (headers, rows, widths) => {
      const headStyle = {
        padding: '7px 10px', textAlign: 'left', fontSize: 11.5, fontWeight: 600,
        color: c.text2, background: c.layer1, borderBottom: '1px solid ' + c.borderStrong,
      }
      const cellStyle = {
        padding: '7px 10px', verticalAlign: 'top', fontSize: 12, lineHeight: 1.65,
        color: c.text2, borderBottom: '1px solid ' + c.border, wordBreak: 'break-word',
        whiteSpace: 'pre-line',
      }
      return h('div', {
        style: {
          marginTop: 8, border: '1px solid ' + c.borderStrong, borderRadius: 10,
          overflow: 'hidden', background: c.layer2,
        },
      },
      h('table', {
        style: {
          width: '100%', borderCollapse: 'collapse', fontSize: 12,
          tableLayout: Array.isArray(widths) ? 'fixed' : 'auto',
        },
      },
      Array.isArray(widths) ? h('colgroup', null, widths.map((width, index) =>
        h('col', { key: index, style: { width } }))) : null,
      h('thead', null, h('tr', null, headers.map((header, index) =>
        h('th', {
          key: index,
          style: Object.assign({}, headStyle, index === headers.length - 1
            ? {} : { borderRight: '1px solid ' + c.border }),
        }, header)))),
      h('tbody', null, rows.map((row, rowIndex) => h('tr', { key: rowIndex },
        row.map((cell, cellIndex) => h('td', {
          key: cellIndex,
          style: Object.assign({}, cellStyle, {
            borderRight: cellIndex === row.length - 1 ? 'none' : '1px solid ' + c.border,
            borderBottom: rowIndex === rows.length - 1 ? 'none' : '1px solid ' + c.border,
          }),
        }, cell)))))))
    }
    const docLinkTable = (rows) => {
      const headStyle = {
        padding: '7px 10px', textAlign: 'left', fontSize: 11.5, fontWeight: 600,
        color: c.text2, background: c.layer1, borderBottom: '1px solid ' + c.borderStrong,
      }
      const cellStyle = {
        padding: '7px 10px', verticalAlign: 'top', fontSize: 12, lineHeight: 1.55,
        color: c.text2, borderBottom: '1px solid ' + c.border, wordBreak: 'break-word',
      }
      return h('div', {
        style: {
          marginTop: 8, border: '1px solid ' + c.borderStrong, borderRadius: 10,
          overflow: 'hidden', background: c.layer2,
        },
      },
      h('table', {
        style: { width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: 12 },
      },
      h('colgroup', null,
        h('col', { style: { width: '34%' } }),
        h('col', null)),
      h('thead', null, h('tr', null,
        h('th', { style: Object.assign({}, headStyle, { borderRight: '1px solid ' + c.border }) }, '用途'),
        h('th', { style: headStyle }, '下载地址'))),
      h('tbody', null, rows.map(([label, href], index) => {
        const last = index === rows.length - 1
        return h('tr', { key: href },
          h('td', {
            style: Object.assign({}, cellStyle, {
              color: c.text, borderRight: '1px solid ' + c.border,
              borderBottom: last ? 'none' : '1px solid ' + c.border,
            }),
          }, label),
          h('td', {
            style: Object.assign({}, cellStyle, {
              fontFamily: mono, fontSize: 11.5,
              borderBottom: last ? 'none' : '1px solid ' + c.border,
            }),
          }, docLink(href)))
      }))))
    }

    function GuideDoc({ onModels }) {
      const L = (zh, en) => (uiLang === 'en' ? en : zh)
      const introStyle = {
        padding: '10px 12px', borderRadius: 10, border: '1px solid ' + c.borderStrong,
        background: c.layer2, fontSize: 12.5, color: c.text2, lineHeight: 1.8,
      }
      const noteStyle = {
        padding: '8px 10px', borderRadius: 8, border: '1px solid ' + c.border,
        background: c.layer2, fontSize: 11.5, color: c.text2, lineHeight: 1.7,
        whiteSpace: 'pre-line',
      }
      return h('div', { style: { display: 'grid', gap: 10 } },
        h('div', { style: introStyle },
          h('div', { style: { fontSize: 14, fontWeight: 600, color: c.text } },
            L('Tela 工作台', 'Tela Workbench')),
          h('div', { style: { marginTop: 2 } },
            L('在 DSH 里安装、配置并运行本地 Tela 生成引擎：首尾帧、参考图、分镜剧本、文生图、图生图、重绘、人物替换、场景替换和超分。',
              'Install, configure, and run the local Tela generation engine inside DSH: First/Last frame, Reference, Storyboard, Text to image, Image edit, Redraw, Person replacement, Scene replacement, and Upscale.')),
          h('div', {
            style: {
              marginTop: 6, paddingTop: 6, borderTop: '1px solid ' + c.border,
              fontSize: 11.5, lineHeight: 1.7,
            },
          },
          L('视频和图片由本机 Tela 生成。AI 分镜、AI 写提示词、人物替换等会调用当前 DSH 对话模型，并把必要的文字和首帧/尾帧或参考图发给模型提供方。',
            'Videos and images are generated locally by Tela. AI storyboards, AI prompt writing, Person replacement, and similar features use the current DSH chat model and send the necessary text and first/last-frame or reference images to the model provider.'))),
        docHeading(L('快速开始', 'Quick start')),
        docTable([L('步骤', 'Step'), L('做什么', 'What to do'), L('说明', 'Notes')], [
          [
            L('1. 安装', '1. Install'),
            L('引擎区点「一键下载并安装」，选择安装目录。', 'In the Engine area, click "Download and install", then choose an install folder.'),
            L('建议选空间大的盘；会自动安装 Tela 和 ffmpeg。', 'Pick a drive with free space; Tela and ffmpeg are installed automatically.'),
          ],
          [
            L('2. 下载模型', '2. Download models'),
            L('点顶栏「模型下载」，按显存档位下载。', 'Click "Model downloads" in the top bar and download by VRAM tier.'),
            L('文件放到「安装目录\\model」对应子目录，也可以选择任意已有路径。', 'Place files in the matching subfolder under "Install folder\\model", or choose any existing path.'),
          ],
          [
            L('3. 配置模型', '3. Configure models'),
            L('点「修改模型配置」→ 新建版本 → 选主模型、文本编码器、VAE → 保存并检查。',
              'Click "Edit model configuration" → new version → choose the main model, text encoder, and VAE → Save and check.'),
            L('必填项或文件检查不通过时不能保存。', 'You cannot save until required fields and file checks pass.'),
          ],
          [
            L('4. 启动', '4. Start'),
            L('在引擎区选择功能和模型版本，点「启动当前功能引擎」。',
              'In the Engine area, choose the feature and model version, then click "Start current feature engine".'),
            L('超分不需要启动生成引擎。', 'Upscale does not need the generation engine.'),
          ],
        ], ['18%', '42%', '40%']),
        docHeading(L('模型怎么选', 'Model guide')),
        docTable([L('功能', 'Feature'), L('主模型', 'Main model'), L('还需要', 'Also needs')], [
          [
            L('首尾帧 / 分镜剧本（FL2VA）', 'First/Last frame / Storyboard (FL2VA)'), 'FL2VA',
            L('32B 文本编码器 + 视频 VAE + 音频 VAE', '32B text encoder + Video VAE + Audio VAE'),
          ],
          [
            L('参考图', 'Reference'), 'Ref2VA',
            L('32B 文本编码器 + 视频 VAE + 音频 VAE', '32B text encoder + Video VAE + Audio VAE'),
          ],
          [
            L('重绘', 'Redraw'), 'Ref2VA',
            L('32B 文本编码器 + 图片 VAE + 视频 VAE', '32B text encoder + Image VAE + Video VAE'),
          ],
          [
            L('人物替换 / 场景替换', 'Person replacement / Scene replacement'), 'Viggle',
            L('32B 文本编码器 + 视频 VAE + 音频 VAE', '32B text encoder + Video VAE + Audio VAE'),
          ],
          [
            L('文生图 / 图生图', 'Text to image / Image edit'),
            L('H3-Image 或 Ideogram 4.6', 'H3-Image or Ideogram 4.6'),
            L('H3-Image：32B 文本编码器 + 图片 VAE；图生图可加视频 VAE\nIdeogram 4.6：Qwen3-VL 8B + Flux.2 VAE',
              'H3-Image: 32B text encoder + Image VAE; Image edit can also use a Video VAE\nIdeogram 4.6: Qwen3-VL 8B + Flux.2 VAE'),
          ],
          [
            L('超分', 'Upscale'),
            L('RelayVSR / SeedVR2', 'RelayVSR / SeedVR2'),
            L('匹配的超分 VAE；不用启动生成引擎', 'Matching upscale VAE; no generation engine needed'),
          ],
        ], ['26%', '27%', '47%']),
        h('div', { style: noteStyle },
          L('H3-Image 使用 Tela 支持的版本，不能直接用普通的 ComfyUI / Comfy-Org NVFP4 主模型；H3-Image 与 Ideogram 4.6 的模型文件不能混用。\n模型文件不随插件分发，下载链接和兼容性说明见顶栏「模型下载」。',
            'H3-Image must use a Tela-supported version; ordinary ComfyUI / Comfy-Org NVFP4 main models cannot be used. H3-Image and Ideogram 4.6 files cannot be mixed.\nModels are not bundled with the plugin; see "Model downloads" in the top bar for links and compatibility notes.')),
        typeof onModels === 'function' ? h('button', {
          type: 'button',
          className: 'tw-btn tw-ghost',
          onClick: onModels,
          style: {
            marginTop: 8, padding: '5px 12px', borderRadius: 8, fontSize: 12,
            cursor: 'pointer', color: c.text,
          },
        }, L('打开模型下载', 'Open model downloads')) : null,
        docHeading(L('已有模型或已有 Tela', 'Existing models or Tela')),
        docTable([L('你的情况', 'Situation'), L('怎么做', 'How to')], [
          [
            L('ComfyUI 里已有模型', 'Models already in ComfyUI'),
            L('在「修改模型配置」顶部点「添加 ComfyUI 目录」，选择 models 文件夹，再点「重新扫描」。主模型、LoRA、文本编码器和 VAE 可以留在原处，不用复制；VAE 可以在嵌套子文件夹里。',
              'At the top of "Edit model configuration", click "Add ComfyUI directory", choose the models folder, then click "Rescan". Main models, LoRA, text encoders, and VAEs can stay where they are; no need to copy them. VAEs can be in nested subfolders.'),
          ],
          [
            L('原来就用 Tela', 'Used Tela before'),
            L('首次加载会迁移旧配置并自动备份；核对带「请确认」的版本并勾选确认后再启动。旧预设文件不会被修改。',
              'On first load, old configuration is migrated and backed up automatically; review versions marked "Please confirm", confirm them, then start. Existing preset files are not modified.'),
          ],
        ], ['26%', '74%']),
        docHeading(L('功能速查', 'Features at a glance')),
        docTable([L('功能', 'Feature'), L('怎么用', 'How to use')], [
          [
            L('首尾帧', 'First/Last frame'),
            L('填提示词；可以只给首帧、只给尾帧、首尾都给或纯文字；提交后自动保存。',
              'Write a prompt; use start frame only, end frame only, both, or text only. Finished results are saved automatically.'),
          ],
          [
            L('参考图', 'Reference'),
            L('最多 9 张参考图 + 参考视频；原声自动带入，可「添加额外音频」。',
              'Up to 9 reference images plus reference videos; the original audio is carried over automatically, and you can add extra audio.'),
          ],
          [
            L('文生图 / 图生图', 'Text to image / Image edit'),
            L('文生图直接写提示词；图生图最多 16 张参考图。可用 H3-Image 或 Ideogram 4.6。',
              'Text to image uses a prompt; Image edit supports up to 16 reference images. Use H3-Image or Ideogram 4.6.'),
          ],
          [
            L('重绘', 'Redraw'),
            L('Ref2VA 底图 + 遮罩/降噪；适合局部重画。',
              'Ref2VA base image + mask/denoise; suited to local redrawing.'),
          ],
          [
            L('分镜·首尾帧 / 分镜·参考图', 'Storyboard · First/Last frame / Storyboard · Reference'),
            L('Tela Multi-Shot Storyboard：每镜编辑提示词、时长、首尾帧、参考素材、种子、CFG、负面提示词等，整份分镜一次提交；Tela 按顺序独立渲染、接帧并拼成一条成片。AI 可在提交前写好整份分镜剧本。需要 Tela 0.6.0 或更高版本。',
              'Tela Multi-Shot Storyboard: edit each shot prompt, duration, first/last frames, references, seed, CFG, negative prompt, and more, then submit the whole storyboard at once. Tela renders each shot independently, chains frames, and concatenates one video. AI can write the whole storyboard before submission. Requires Tela 0.6.0 or newer.'),
          ],
          [
            L('人物替换', 'Person replacement'),
            L('上传引导视频、1–4 张参考图并写清目标映射；AI 读图写六段式，可编辑后提交。钉帧/底图可选。',
              'Upload the guide video and 1–4 reference images, and write the target mapping. AI reads the images and writes the six-part prompt; edit it if needed, then submit. Pinned frames/base image are optional.'),
          ],
          [
            L('场景替换', 'Scene replacement'),
            L('上传源视频和目标帧；钉帧可以锁定构图。',
              'Upload the source video and target frame; pinned frames lock the composition.'),
          ],
          [
            L('超分', 'Upscale'),
            L('先停生成引擎；选视频/图片、超分模型和倍率。支持 RelayVSR 和 SeedVR2。',
              'Stop the generation engine first; choose videos/images, the upscale model, and the scale. RelayVSR and SeedVR2 are supported.'),
          ],
          [
            L('图片库 / 视频库', 'Image / Video library'),
            L('播放、打开文件夹、删除；视频库可以合并所选，并续首尾帧/续参考图。',
              'Play, open the folder, and delete; in the Video library you can merge selected clips and continue from the first/last frame or with reference images.'),
          ],
          [
            L('DSH 生图 / 改图', 'DSH image tools'),
            L('顶栏硬件状态行右侧打开「DSH 本地生图 / 改图能力」开关；两个图片模型页都检查通过后，对话里会出现 tela_generate_image 和 tela_edit_image。',
              'Turn on the "DSH local image generation/editing" switch on the right side of the top hardware row. Once both image model pages pass their checks, tela_generate_image and tela_edit_image become available in chat.'),
          ],
        ], ['22%', '78%']),
        docHeading(L('提示词与 AI', 'Prompts and AI')),
        docTable([L('项目', 'Item'), L('说明', 'Notes')], [
          [
            L('规范提示词', 'Format prompt'),
            L('整理已有提示词；不套用扩写 Skill。',
              'Tidies an existing prompt; does not apply the Expansion Skill.'),
          ],
          [
            L('AI 扩写', 'AI expand'),
            L('使用当前 DSH 对话模型；图片扩写可选中文/英文，视频扩写正文固定英文。能否读参考图取决于当前模型。',
              'Uses the current DSH chat model. Image expansion can output Chinese or English; video expansion prose is always English. Whether reference images can be read depends on the current model.'),
          ],
          [
            L('扩写 Skill', 'Expansion Skill'),
            L('在 AI 扩写旁的按钮选择；菜单底部「管理扩写 Skill…」。按首尾帧 / 参考图 / 分镜剧本分页，可新建、复制、删除。',
              'Choose with the button beside AI expand; "Manage Expansion Skill..." is at the bottom of the menu. Tabs for First/Last frame, Reference, and Storyboard; create, copy, or delete Skills.'),
          ],
          [
            L('固定规则', 'Fixed rules'),
            L('对白、画面文字等保留原文；H3 字段、结构、标签和时间格式不可修改。首尾帧的每个时间区间单独一行；首尾帧和参考图的时长按界面请求值执行。分镜剧本采用 Tela shots：1–64 镜、每镜独立提示词、默认接上一镜实际末帧，整份一次提交。',
              'Dialogue, on-screen text, and other source text stay verbatim; H3 fields, structure, tags, and time notation cannot be changed. First/Last frame time ranges each go on their own line; First/Last frame and Reference durations follow the requested value. Storyboards use Tela shots: 1–64 shots, one complete prompt per shot, default chaining from the previous shot\'s actual final frame, submitted as one job.'),
          ],
        ], ['26%', '74%']),
        docHeading(L('相关链接', 'Links')),
        docLinkTable([
          [L('Tela 安装包 / 更新', 'Tela installer / updates'), 'https://github.com/sfumato-ai/tela/releases/latest'],
          [L('Tela 项目主页', 'Tela project'), 'https://github.com/sfumato-ai/tela'],
          [L('ffmpeg（手动下载）', 'ffmpeg (manual download)'), 'https://www.gyan.dev/ffmpeg/builds/'],
        ]),
        h('div', { style: noteStyle },
          L('刷新只重新读取数据，不会离开当前页签；\n清空草稿会清掉工作台表单，并隐藏已完成/已失败的超分、人物替换和分镜生成记录；正在执行或排队中的任务及已生成文件保持不变。',
            'Refresh only reloads data and stays on the current tab;\nClear draft removes workbench forms and hides completed/failed upscale, Person replacement, and Storyboard records; running or queued jobs and generated files remain untouched.'))
      )
    }

    function ModelDownloadDoc() {
      const mirrorBase = 'https://hf-mirror.com'
      const hfBase = 'https://huggingface.co'
      const L = (zh, en) => (uiLang === 'en' ? en : zh)
      const categoryLabels = {
        '公共模型': ['公共模型', 'Shared models'],
        '主模型': ['主模型', 'Main models'],
        '超分': ['超分', 'Upscale'],
        '可选组件': ['可选组件', 'Optional components'],
      }
      const groups = [
        {
          category: '公共模型',
          title: '文本编码器',
          folder: 'model\\text_encoders\\',
          rows: [
            { name: 'INT8 · 默认', repo: 'Comfy-Org/MiniMax-H3', path: 'text_encoders/qwen3vl_32b_minimax_h3_int8_convrot.safetensors', note: '27.14 GB；配 INT8 主模型。' },
            { name: 'INT4 · 低内存', repo: 'sfumato-ai/MiniMax-H3-INT4', path: 'text_encoders/qwen3vl_32b_minimax_h3_int4.safetensors', note: '14.73 GB；配 INT4/W4A8 主模型。' },
            { name: 'NVFP4-AWQ · 仅 Blackwell', repo: 'Comfy-Org/MiniMax-H3', path: 'text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors', note: '15.69 GB；配 NVFP4 主模型。' },
            { name: 'Qwen3-VL 8B · Ideogram 4.6', repo: 'ideogram-ai/Ideogram-4.6-dev-Comfy', path: 'text_encoders/qwen3vl_8b_int8_convrot.safetensors', note: '8.8 GB；Ideogram 4.6 专用，需先接受模型许可证。' },
          ],
        },
        {
          category: '公共模型',
          title: 'VAE',
          folder: 'model\\vae\\',
          rows: [
            { name: '视频 VAE', repo: 'Comfy-Org/MiniMax-H3', path: 'vae/minimax_h3_video_vae_int8_convrot.safetensors' },
            { name: '音频 VAE', repo: 'Comfy-Org/MiniMax-H3', path: 'vae/minimax_h3_audio_vae_fp32.safetensors' },
            { name: '图片 VAE · 推荐（2D）', repo: 'ostris/ostris_h3_image_vae', path: 'ostris_h3_image_vae_fp16.safetensors' },
            { name: '图片 VAE · 官方备用（2D）', repo: 'Comfy-Org/MiniMax-H3-Image', path: 'vae/minimax_h3_image_vae_fp16.safetensors' },
            { name: 'Flux.2 VAE · Ideogram 4.6', repo: 'ideogram-ai/Ideogram-4.6-dev-Comfy', path: 'vae/flux2-vae.safetensors', note: '321 MB；Ideogram 4.6 专用。' },
          ],
        },
        {
          category: '主模型',
          title: '首尾帧 / 分镜剧本（FL2VA）',
          folder: 'model\\diffusion_models\\',
          rows: [
            { name: 'INT8', repo: 'Comfy-Org/MiniMax-H3', path: 'diffusion_models/minimax_h3_fl2va_pruned_int8_convrot.safetensors', note: '21 GB。' },
            { name: 'INT4/W4A8', repo: 'sfumato-ai/MiniMax-H3-INT4', path: 'dit/minimax-h3-fl2va-int4.safetensors', note: '11.78 GB。' },
            { name: 'NVFP4 · 仅 Blackwell', repo: 'sfumato-ai/MiniMax-H3-NVFP4', path: 'dit/minimax-h3-fl2va-nvfp4.safetensors', note: '12.83 GB。' },
          ],
        },
        {
          category: '主模型',
          title: '参考图 / 分镜剧本 / 重绘（Ref2VA）',
          folder: 'model\\diffusion_models\\',
          rows: [
            { name: 'INT8 · 官方基础版', repo: 'Comfy-Org/MiniMax-H3', path: 'diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors', note: '21 GB。' },
            { name: 'INT8 · Singularity 社区版（二选一）', repo: 'WarmBloodAban/Minimax-h3_Singularity', path: 'Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors', note: '21 GB；旧安装说明沿用这个版本。' },
            { name: 'INT4/W4A8', repo: 'sfumato-ai/MiniMax-H3-INT4', path: 'dit/minimax-h3-ref2va-int4.safetensors', note: '11.77 GB。' },
            { name: 'NVFP4 · 仅 Blackwell', repo: 'sfumato-ai/MiniMax-H3-NVFP4', path: 'dit/minimax-h3-ref2va-nvfp4.safetensors', note: '12.83 GB。' },
          ],
        },
        {
          category: '主模型',
          title: '文生图 / 图生图（H3-Image）',
          folder: 'model\\diffusion_models\\',
          rows: [
            { name: 'INT8 · Comfy-Org', repo: 'Comfy-Org/MiniMax-H3-Image', path: 'diffusion_models/minimax_h3_image_pruned_int8_convrot.safetensors', note: '21 GB；Tela 支持的 Comfy-Org 版本。' },
            { name: 'INT4/W4A8 · Sfumato', repo: 'sfumato-ai/MiniMax-H3-INT4', path: 'dit/minimax-h3-image-int4.safetensors', note: '11.78 GB；Tela 校准版。' },
            { name: 'NVFP4 · Sfumato · 仅 Blackwell', repo: 'sfumato-ai/MiniMax-H3-NVFP4', path: 'dit/minimax-h3-image-nvfp4.safetensors', note: '12.83 GB；Tela 校准版。' },
          ],
        },
        {
          category: '主模型',
          title: '文生图 / 图生图（Ideogram 4.6）',
          folder: 'model\\diffusion_models\\',
          rows: [
            { name: 'INT8 ConvRot · 推荐', repo: 'ideogram-ai/Ideogram-4.6-dev-Comfy', path: 'diffusion_models/ideogram_4.6_int8_convrot.safetensors', note: '9.0 GB；需先接受模型许可证。' },
            { name: 'BF16 · 80GB 显存', repo: 'ideogram-ai/Ideogram-4.6-dev-Comfy', path: 'diffusion_models/ideogram_4.6_bf16.safetensors', note: '18 GB；大显存可选。' },
          ],
        },
        {
          category: '主模型',
          title: '人物替换 / 场景替换（Viggle Remake）',
          folder: 'model\\diffusion_models\\',
          rows: [
            { name: '人物替换 · INT8（推荐）', repo: 'Viggle/Viggle-Remake', path: 'int8/viggle_remake_swap_pruned_int8_convrot.safetensors' },
            { name: '场景替换 · INT8（推荐）', repo: 'Viggle/Viggle-Remake', path: 'int8/viggle_remake_edit_pruned_int8_convrot.safetensors' },
            { name: '人物替换 · INT4/W4A8', repo: 'sfumato-ai/Viggle-Remake-INT4', path: 'dit/viggle-remake-swap-int4.safetensors' },
            { name: '场景替换 · INT4/W4A8', repo: 'sfumato-ai/Viggle-Remake-INT4', path: 'dit/viggle-remake-edit-int4.safetensors' },
            { name: '人物替换 · NVFP4 · 仅 Blackwell', repo: 'sfumato-ai/Viggle-Remake-NVFP4', path: 'dit/viggle-remake-swap-nvfp4.safetensors' },
            { name: '场景替换 · NVFP4 · 仅 Blackwell', repo: 'sfumato-ai/Viggle-Remake-NVFP4', path: 'dit/viggle-remake-edit-nvfp4.safetensors' },
          ],
        },
        {
          category: '超分',
          title: 'RelayVSR 2x（可选）',
          folder: 'model\\upscale_models\\ + model\\vae\\',
          rows: [
            { name: '超分模型', repo: 'Comfy-Org/RelayVSR', path: 'diffusion_models/relayvsr_x2_lightx2v_int8_convrot.safetensors', note: '放 model\\upscale_models\\。' },
            { name: '超分 VAE', repo: 'Comfy-Org/RelayVSR', path: 'vae/relayvsr_flash_vae_x2_fp32.safetensors', note: '放 model\\vae\\；必须与 2x 模型匹配。' },
          ],
        },
        {
          category: '可选组件',
          title: 'LoRA 与 DWD 适配器',
          folder: 'model\\loras\\',
          rows: [
            { name: '首尾帧 6 步 LoRA', repo: 'Comfy-Org/MiniMax-H3', path: 'loras/pika_h3_flex_fl2va_v1_bf16.safetensors' },
            { name: '参考图 6 步 LoRA', repo: 'Comfy-Org/MiniMax-H3', path: 'loras/pika_h3_flex_ref2va_v1_bf16.safetensors' },
            { name: 'Pi-H3 1.5 DWD 适配器（4 步）', repo: 'Lakonik/pi-H3', path: 'pi_h3_1_5_4step_dwd_adapter_int8_convrot.safetensors' },
            { name: 'Pi-H3 1.5 DWD 适配器（2 步）', repo: 'Lakonik/pi-H3', path: 'pi_h3_1_5_2step_dwd_adapter_int8_convrot.safetensors' },
          ],
        },
      ]
      const noteStyle = {
        padding: '8px 10px', borderRadius: 8, border: '1px solid ' + c.border,
        background: c.layer2, fontSize: 11.5, color: c.text2, lineHeight: 1.7,
        whiteSpace: 'pre-line',
      }
      const sectionHeadStyle = {
        marginTop: 12, paddingBottom: 4, borderBottom: '1px solid ' + c.border,
        fontSize: 13, fontWeight: 600, color: c.text,
      }
      const tableHeadStyle = {
        padding: '7px 9px', textAlign: 'left', verticalAlign: 'bottom',
        fontSize: 11, fontWeight: 600, color: c.text2, background: c.layer2,
        borderBottom: '1px solid ' + c.borderStrong, whiteSpace: 'normal',
      }
      const tableCellStyle = {
        padding: '7px 9px', verticalAlign: 'top', fontSize: 11.5, color: c.text2,
        borderBottom: '1px solid ' + c.border, wordBreak: 'break-word',
      }
      const sections = []
      for (const group of groups) {
        const last = sections[sections.length - 1]
        if (last && last.category === group.category) last.groups.push(group)
        else sections.push({ category: group.category, groups: [group] })
      }
      const renderGroup = (group, groupIndex) => {
        const rows = group.rows.map((item, index) => {
          const mirrorUrl = mirrorBase + '/' + item.repo + '/resolve/main/' + item.path
          const hfUrl = hfBase + '/' + item.repo + '/resolve/main/' + item.path
          const last = index === group.rows.length - 1
          const cellStyle = Object.assign({}, tableCellStyle, {
            borderBottom: last ? 'none' : tableCellStyle.borderBottom,
          })
          return h('tr', {
            key: index,
            style: {
              background: index % 2 === 1
                ? 'color-mix(in srgb, ' + c.text2 + ' 4%, transparent)'
                : 'transparent',
            },
          },
          h('td', { style: cellStyle },
            h('div', { style: { fontSize: 11.5, fontWeight: 600, color: c.text } }, item.name),
            h('div', {
              style: {
                marginTop: 2, fontSize: 10.5, lineHeight: 1.45,
                color: c.text2, wordBreak: 'break-all',
              },
            }, item.repo)),
          h('td', { style: cellStyle },
            h('div', {
              style: {
                fontFamily: mono, fontSize: 10.5, lineHeight: 1.45,
                color: c.text, wordBreak: 'break-all',
              },
            }, item.path.split('/').pop()),
            item.note ? h('div', {
              style: { marginTop: 2, fontSize: 10.5, lineHeight: 1.45, color: c.text2 },
            }, item.note) : null),
          h('td', { style: cellStyle },
            docLink(mirrorUrl, L('国内', 'Mirror')), ' · ',
            docLink(hfUrl, L('国外', 'Hugging Face'))))
        })
        return h('div', { key: groupIndex, style: { display: 'grid', gap: 4 } },
          h('div', {
            style: {
              display: 'flex', alignItems: 'baseline', justifyContent: 'space-between',
              gap: 8, flexWrap: 'wrap',
            },
          },
          h('div', { style: { fontSize: 13.5, fontWeight: 600, color: c.text } }, group.title),
          group.folder ? h('span', {
            style: { fontFamily: mono, fontSize: 10, color: c.text2, wordBreak: 'break-all' },
          }, group.folder) : null),
          h('div', {
            style: {
              border: '1px solid ' + c.borderStrong, borderRadius: 10,
              overflowX: 'auto', overflowY: 'hidden', background: c.layer1,
            },
          },
          h('table', {
            style: {
              width: '100%', minWidth: 560, borderCollapse: 'collapse',
              tableLayout: 'fixed', fontSize: 11.5,
            },
          },
          h('colgroup', null,
            h('col', { style: { width: '27%' } }),
            h('col', { style: { width: '47%' } }),
            h('col', { style: { width: '26%' } })),
          h('thead', null, h('tr', null,
            h('th', { style: tableHeadStyle, scope: 'col' }, L('版本 / 来源', 'Version / source')),
            h('th', { style: tableHeadStyle, scope: 'col' }, L('文件', 'File')),
            h('th', { style: tableHeadStyle, scope: 'col' }, L('下载', 'Download')))),
          h('tbody', null, rows))))
      }
      return h('div', { style: { display: 'grid', gap: 10 } },
        h('div', { style: noteStyle },
          L('模型文件不随插件分发。每个文件都有国内（hf-mirror）和国外（Hugging Face）两个下载链接；文件名不要改。下载后放到「安装目录\\model」对应子目录，也可以在模型配置里选择任意路径。',
            'Models are not bundled with the plugin. Each file has domestic (hf-mirror) and international (Hugging Face) download links. Do not rename the files. Put them in the matching subfolder under "Install folder\\model", or choose any existing path in model configuration.')),
        docHeading(L('先选显存档位（H3 / H3-Image）', 'Pick a VRAM tier (H3 / H3-Image)')),
        docTable([L('显存 / 硬件', 'VRAM / hardware'), L('推荐档位', 'Recommended tier'), L('说明', 'Notes')], [
          [
            L('RTX 30 / 40 / 50，24GB 左右', 'RTX 30 / 40 / 50, around 24GB'), 'INT8',
            L('画质优先', 'Quality first'),
          ],
          [
            L('16GB 或更低', '16GB or lower'), 'INT4/W4A8',
            L('省显存优先', 'Lower VRAM first'),
          ],
          [
            L('RTX 50 系 / RTX PRO 6000 / GB10', 'RTX 50 series / RTX PRO 6000 / GB10'), 'NVFP4',
            L('仅 Blackwell；必须用本页的 Sfumato Tela 校准版', 'Blackwell only; use the Sfumato Tela-calibrated version listed here'),
          ],
        ], ['33%', '22%', '45%']),
        h('div', {
          style: { marginTop: 2, fontSize: 11.5, color: c.text2, lineHeight: 1.7 },
        },
        L('Ideogram 4.6 不用这张档位表：它固定使用 INT8 ConvRot（推荐）或 BF16，见下方。',
          'Ideogram 4.6 does not use this tier table: it uses INT8 ConvRot (recommended) or BF16, listed below.')),
        docHeading(L('配套规则', 'Matching rules')),
        docTable([L('模型族', 'Model family'), L('固定配套', 'Matching files')], [
          [
            L('H3 / H3-Image', 'H3 / H3-Image'),
            L('主模型 + 同档 32B 文本编码器（INT8 / INT4 / NVFP4-AWQ）+ 对应功能的 VAE（视频 / 音频 / 图片）；LoRA 可选。',
              'Main model + matching-tier 32B text encoder (INT8 / INT4 / NVFP4-AWQ) + the relevant VAE (Video / Audio / Image); LoRA optional.'),
          ],
          [
            L('Viggle（人物替换 / 场景替换）', 'Viggle (Person replacement / Scene replacement)'),
            L('Viggle 主模型 + 32B 文本编码器 + 视频 VAE + 音频 VAE。',
              'Viggle main model + 32B text encoder + Video VAE + Audio VAE.'),
          ],
          [
            L('Ideogram 4.6', 'Ideogram 4.6'),
            L('ideogram_4.6_int8_convrot + qwen3vl_8b_int8_convrot + flux2-vae；不能与 H3 文件混用。',
              'ideogram_4.6_int8_convrot + qwen3vl_8b_int8_convrot + flux2-vae; do not mix with H3 files.'),
          ],
        ], ['27%', '73%']),
        docHeading(L('⚠ 配置提醒', '⚠ Watch out')),
        docTable([L('事项', 'Item'), L('说明', 'Notes')], [
          [
            L('H3-Image', 'H3-Image'),
            L('不要用普通 ComfyUI / Comfy-Org NVFP4 生图主模型；使用本页列出的 Comfy-Org INT8 convrot、Sfumato INT4/W4A8 或 Sfumato NVFP4（仅 Blackwell）。Comfy-Org 的 NVFP4-AWQ 文本编码器可以用。',
              'Do not use ordinary ComfyUI / Comfy-Org NVFP4 image-generation main models. Use the Comfy-Org INT8 convrot, Sfumato INT4/W4A8, or Sfumato NVFP4 (Blackwell only) listed here. The Comfy-Org NVFP4-AWQ text encoder is fine.'),
          ],
          [
            L('Ideogram 4.6', 'Ideogram 4.6'),
            L('先在 Hugging Face 接受许可证；主模型、Qwen3-VL 8B、Flux.2 VAE 必须配套，不能换成 H3 文件。',
              'Accept the license on Hugging Face first; the main model, Qwen3-VL 8B, and Flux.2 VAE must be used together and cannot be swapped for H3 files.'),
          ],
          [
            L('重绘', 'Redraw'),
            L('使用 Ref2VA + 图片 VAE，不要选成 H3-Image 或 Ideogram。',
              'Use Ref2VA + Image VAE; do not choose H3-Image or Ideogram.'),
          ],
        ], ['19%', '81%']),
        sections.map((section, sectionIndex) => h('div', {
          key: sectionIndex, style: { display: 'grid', gap: 8 },
        },
        h('div', { style: sectionHeadStyle },
          L(...(categoryLabels[section.category] || [section.category, section.category]))),
        section.groups.map(renderGroup))),
        h('div', {
          style: { marginTop: 2, fontSize: 11.5, color: c.text2, lineHeight: 1.7 },
        },
        L('更详细的模型说明见项目里的 docs/MODELS.md；Tela 官方支持清单：',
          'More detail: docs/MODELS.md in the project. Tela official support list: '),
        docLink('https://github.com/sfumato-ai/tela/blob/main/docs/cli.md', L('tela CLI 文档', 'Tela CLI docs')))
      )
    }

    function ThanksDoc() {
      return h('div', {
        style: {
          padding: '10px 12px', borderRadius: 10, border: '1px solid ' + c.borderStrong,
          background: c.layer2, fontSize: 12.5, color: c.text2, lineHeight: 1.9,
        },
      },
      docLine('感谢 ',
        h('b', { style: { color: c.text } }, 'tela 团队（sfumato-ai）'),
        ' 开发了本地 MiniMax-H3 视频生成引擎。Tela 工作台只是把它包装成 DSH 里更易用的面板；真正的推理、模型、预设和视频生成能力都来自 tela。'),
      docLine('没有 tela 团队的工作，就没有这个插件。也感谢 MiniMax H3 以及 Comfy-Org 等社区提供的模型与工作流。'),
      docHeading('tela 项目地址'),
      docList([
        h('div', null, '项目主页：', docLink('https://github.com/sfumato-ai/tela')),
        h('div', null, '版本发布：', docLink('https://github.com/sfumato-ai/tela/releases/latest')),
        h('div', null, '模型（Comfy-Org）：', docLink('https://huggingface.co/Comfy-Org/MiniMax-H3')),
        h('div', null, '模型（sfumato-ai INT4）：', docLink('https://huggingface.co/sfumato-ai/MiniMax-H3-INT4')),
      ]),
      docLine(h('span', { style: { fontSize: 11.5, opacity: 0.8 } },
        '如果你也喜欢 tela，欢迎去项目主页点个 Star、反馈问题或参与贡献。')))
    }

    function Lightbox({ file, onClose }) {
      const [view, setView] = React.useState({ scale: 1, x: 0, y: 0 })
      const [dragging, setDragging] = React.useState(false)
      const overlayRef = React.useRef(null)
      const dragRef = React.useRef(null)
      const dragMovedRef = React.useRef(false)
      const suppressClickRef = React.useRef(false)
      React.useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [onClose])
      React.useEffect(() => {
        setView({ scale: 1, x: 0, y: 0 })
        setDragging(false)
        dragRef.current = null
        dragMovedRef.current = false
        suppressClickRef.current = false
      }, [file])
      React.useEffect(() => {
        const node = overlayRef.current
        if (!node) return undefined
        const onWheel = (event) => {
          event.preventDefault()
          const box = node.getBoundingClientRect()
          const dx = event.clientX - (box.left + box.width / 2)
          const dy = event.clientY - (box.top + box.height / 2)
          const factor = Math.min(2, Math.max(0.5, Math.exp(-Number(event.deltaY || 0) * 0.002)))
          setView((prev) => {
            const scale = Math.min(8, Math.max(1, prev.scale * factor))
            if (scale === prev.scale) return prev
            if (scale <= 1) return { scale: 1, x: 0, y: 0 }
            const k = scale / prev.scale
            return {
              scale,
              x: dx - k * (dx - prev.x),
              y: dy - k * (dy - prev.y),
            }
          })
        }
        node.addEventListener('wheel', onWheel, { passive: false })
        return () => node.removeEventListener('wheel', onWheel)
      }, [])
      const startDrag = (event) => {
        if (view.scale <= 1 || event.button !== 0) return
        dragRef.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          originX: view.x,
          originY: view.y,
        }
        dragMovedRef.current = false
        suppressClickRef.current = false
        setDragging(true)
        try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* unavailable */ }
      }
      const moveDrag = (event) => {
        const drag = dragRef.current
        if (!drag || drag.pointerId !== event.pointerId || view.scale <= 1) return
        const dx = event.clientX - drag.startX
        const dy = event.clientY - drag.startY
        if (Math.abs(dx) + Math.abs(dy) > 3) dragMovedRef.current = true
        setView((prev) => ({ scale: prev.scale, x: drag.originX + dx, y: drag.originY + dy }))
      }
      const endDrag = (event) => {
        const drag = dragRef.current
        if (!drag || drag.pointerId !== event.pointerId) return
        dragRef.current = null
        setDragging(false)
        suppressClickRef.current = dragMovedRef.current
        try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* ignore */ }
        window.setTimeout(() => {
          suppressClickRef.current = false
          dragMovedRef.current = false
        }, 60)
      }
      const handleOverlayClick = (event) => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false
          event.stopPropagation()
          return
        }
        onClose()
      }
      return h('div', {
        ref: overlayRef,
        className: 'tw-panel-overlay',
        onClick: handleOverlayClick,
        style: {
          background: 'rgba(0,0,0,0.72)', zIndex: 9999, overflow: 'hidden',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, cursor: 'zoom-out',
        },
      },
      h('img', {
        src: API + '/image?path=' + encodeURIComponent(file), alt: '',
        draggable: false,
        onPointerDown: startDrag,
        onPointerMove: moveDrag,
        onPointerUp: endDrag,
        onPointerCancel: endDrag,
        onClick: (event) => {
          if (suppressClickRef.current || view.scale > 1 || dragging) {
            event.stopPropagation()
            if (!dragging) suppressClickRef.current = false
          }
        },
        onDoubleClick: (event) => {
          event.stopPropagation()
          setView({ scale: 1, x: 0, y: 0 })
          setDragging(false)
        },
        style: {
          maxWidth: '100%', maxHeight: '100%', borderRadius: 10,
          boxShadow: '0 16px 60px rgba(0,0,0,0.55)',
          transform: 'translate(' + view.x + 'px, ' + view.y + 'px) scale(' + view.scale + ')',
          transformOrigin: 'center center',
          cursor: view.scale > 1 ? (dragging ? 'grabbing' : 'grab') : 'zoom-out',
          userSelect: 'none', touchAction: 'none',
        },
      }),
      h('div', {
        style: {
          position: 'absolute', bottom: 18, left: 0, right: 0, textAlign: 'center',
          color: '#fff', fontSize: 12, opacity: 0.85, fontFamily: mono, padding: '0 24px', wordBreak: 'break-all',
        },
      }, file))
    }

    const ENGINE_VRAM_FALLBACK_MAX_GB = 80
    const parseEngineVramBudget = (value) => {
      const text = String(value === undefined || value === null ? '' : value).trim().toLowerCase()
      if (!text || text === 'auto') return null
      const match = /^(\d+(?:\.\d+)?)(gib|gb|mib|mb)$/.exec(text)
      if (!match) return null
      let numericText = match[1]
      if (numericText.includes('.')) numericText = numericText.replace(/0+$/, '').replace(/\.$/, '')
      numericText = numericText.replace(/^0+(?=\d)/, '')
      return {
        amount: numericText,
        unit: /(?:mib|mb)$/.test(match[2]) ? 'mb' : 'gb',
      }
    }
    const engineVramGb = (value) => {
      const parsed = parseEngineVramBudget(value)
      if (!parsed) return null
      const amount = Number(parsed.amount)
      if (!Number.isFinite(amount)) return null
      return parsed.unit === 'mb' ? amount / 1024 : amount
    }

    function EngineCard({ engine, onStart, onStop, busy, onScan, scanning, onPreset, onFree, resources, onResources, vramTotalMB, onSettings, onPresetConfig, onInstallTela, installingTela, onPickTela, onCancelInstall, onInstallFfmpeg, onCancelFfmpeg, modelStatus, startControl, startDisabled, startTitle, utilityTabs, activeTab, onSetTab }) {
      const [installDir, setInstallDir] = React.useState('')
      const maxVramGb = vramTotalMB && vramTotalMB > 0
        ? Math.max(1, Math.round((vramTotalMB / 1024) * 100) / 100)
        : ENGINE_VRAM_FALLBACK_MAX_GB
      const currentVramBudget = String(resources.vramBudget || 'auto')
      const currentGpuLimit = Number.isFinite(Number(resources.gpuLimit)) ? Number(resources.gpuLimit) : 100
      const currentVramAuto = currentVramBudget === 'auto'
      const currentVramGb = engineVramGb(currentVramBudget)
      const initialVramGb = currentVramAuto
        ? maxVramGb
        : Math.min(currentVramGb === null ? maxVramGb : currentVramGb, maxVramGb)
      const [vramAuto, setVramAuto] = React.useState(currentVramAuto)
      const [vramDraft, setVramDraft] = React.useState(
        currentVramAuto ? '' : String(Number(initialVramGb.toFixed(2))),
      )
      const [gpuDraft, setGpuDraft] = React.useState(String(currentGpuLimit))
      const vramDirtyRef = React.useRef(false)
      const gpuDirtyRef = React.useRef(false)
      const [vramSliderOpen, setVramSliderOpen] = React.useState(false)
      const [gpuSliderOpen, setGpuSliderOpen] = React.useState(false)
      React.useEffect(() => {
        vramDirtyRef.current = false
        if (currentVramAuto) {
          setVramAuto(true)
          setVramDraft('')
          return
        }
        setVramAuto(false)
        if (currentVramGb !== null) {
          setVramDraft(String(Number(Math.min(currentVramGb, maxVramGb).toFixed(2))))
        }
      }, [currentVramAuto, currentVramBudget, currentVramGb, maxVramGb])
      React.useEffect(() => {
        gpuDirtyRef.current = false
        setGpuDraft(String(currentGpuLimit))
      }, [currentGpuLimit])
      const installRoot = String(engine.exe || '').replace(/[\\/]bin[\\/]tela\.exe$/i, '')
      const relPath = (value) => {
        const text = String(value || '')
        if (!text) return ''
        if (installRoot && text.toLowerCase().startsWith(installRoot.toLowerCase() + '\\')) {
          return 'tela 安装文件夹下的 ' + text.slice(installRoot.length + 1)
        }
        return text
      }
      // `parked` = process alive, VRAM returned to the system by POST /free. It is
      // still "running", so it must not read as stopped.
      const parked = Boolean(engine.parked) && engine.status === 'ready'
      const resourceInputStyle = {
        padding: '3px 8px', borderRadius: 8, fontSize: 11.5,
        color: c.text, background: c.layer2, border: '1px solid ' + c.border,
        width: 64, boxSizing: 'border-box',
      }
      const autoButtonStyle = {
        padding: '3px 9px', borderRadius: 8, fontSize: 11.5, fontWeight: 600,
        cursor: vramAuto ? 'default' : 'pointer',
        border: '1px solid ' + (vramAuto ? c.accent : c.borderStrong),
        background: vramAuto ? 'color-mix(in srgb, ' + c.accent + ' 16%, transparent)' : c.layer2,
        color: vramAuto ? c.accent : c.text,
      }
      const vramDraftText = String(vramDraft).trim()
      const vramDraftNumber = Number(vramDraftText)
      const vramDraftValid = /^\d+(?:\.\d+)?$/.test(vramDraftText)
        && Number.isFinite(vramDraftNumber) && vramDraftNumber >= 1
        && vramDraftNumber <= maxVramGb
      const gpuDraftText = String(gpuDraft).trim()
      const gpuDraftNumber = Number(gpuDraftText)
      const gpuDraftValid = /^\d+$/.test(gpuDraftText)
        && Number.isInteger(gpuDraftNumber) && gpuDraftNumber >= 10 && gpuDraftNumber <= 100
      const vramSliderValue = vramDraftValid ? vramDraftNumber : maxVramGb
      const gpuSliderValue = gpuDraftValid ? gpuDraftNumber : currentGpuLimit
      const commitVram = () => {
        if (!vramDirtyRef.current || vramAuto || !vramDraftValid) return
        vramDirtyRef.current = false
        onResources({ vramBudget: vramDraftText + 'gb' })
      }
      const commitGpu = () => {
        if (!gpuDirtyRef.current || !gpuDraftValid) return
        gpuDirtyRef.current = false
        onResources({ gpuLimit: gpuDraftNumber })
      }
      const setVramAutoMode = () => {
        setVramSliderOpen(false)
        if (vramAuto) return
        vramDirtyRef.current = false
        setVramAuto(true)
        setVramDraft('')
        onResources({ vramBudget: 'auto' })
      }
      const cancelVramEdit = () => {
        vramDirtyRef.current = false
        setVramAuto(currentVramAuto)
        if (currentVramAuto) {
          setVramDraft('')
        } else {
          setVramDraft(currentVramGb === null
            ? String(maxVramGb)
            : String(Number(Math.min(currentVramGb, maxVramGb).toFixed(2))))
        }
        setVramSliderOpen(false)
      }
      const cancelGpuEdit = () => {
        gpuDirtyRef.current = false
        setGpuDraft(String(currentGpuLimit))
        setGpuSliderOpen(false)
      }
      const closeVramControl = (event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return
        if (vramDirtyRef.current) cancelVramEdit()
        else setVramSliderOpen(false)
      }
      const closeGpuControl = (event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return
        if (gpuDirtyRef.current) cancelGpuEdit()
        else setGpuSliderOpen(false)
      }
      const confirmVram = () => {
        commitVram()
        setVramSliderOpen(false)
      }
      const confirmGpu = () => {
        commitGpu()
        setGpuSliderOpen(false)
      }
      const sliderPopoverStyle = {
        position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 1200,
        display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px',
        borderRadius: 10, border: '1px solid ' + c.borderStrong,
        background: c.layer1, boxShadow: '0 12px 28px rgba(0,0,0,.35)',
        whiteSpace: 'nowrap',
      }
      const confirmButtonStyle = {
        padding: '3px 9px', borderRadius: 8, fontSize: 11.5, fontWeight: 600,
        cursor: 'pointer', border: '1px solid transparent',
        background: c.accent, color: 'var(--dsw-alias-label-primary-foreground)',
      }
      const vramControl = h('span', {
        style: {
          position: 'relative', display: 'inline-flex', alignItems: 'center',
          gap: 4, fontSize: 11.5, color: c.text2,
        },
        onBlur: closeVramControl,
      },
      h('span', { style: { fontWeight: 600, color: c.text } }, uiLang === 'en' ? 'VRAM' : '显存'),
      h('input', {
        type: 'number', value: vramDraft, min: 1, max: maxVramGb, step: 'any',
        inputMode: 'decimal',
        placeholder: vramAuto ? (uiLang === 'en' ? 'Auto' : '自动') : undefined,
        className: 'tw-resource-input' + (vramDraftText !== '' && !vramDraftValid ? ' is-invalid' : ''),
        title: uiLang === 'en'
          ? 'VRAM cap in GB (1–' + maxVramGb + '); focus to adjust with the slider'
          : '显存上限，单位 GB（1–' + maxVramGb + '）；聚焦后可用滑杆调整',
        'aria-label': uiLang === 'en' ? 'VRAM cap in GB' : '显存上限，单位 GB',
        onFocus: () => setVramSliderOpen(true),
        onClick: () => setVramSliderOpen(true),
        onChange: (event) => {
          vramDirtyRef.current = true
          if (vramAuto) setVramAuto(false)
          setVramDraft(event.target.value)
          setVramSliderOpen(true)
        },
        onKeyDown: (event) => { if (event.key === 'Enter') confirmVram() },
        style: Object.assign({}, resourceInputStyle, { width: 64 }),
      }),
      h('span', null, 'GB'),
      vramSliderOpen ? h('div', { style: sliderPopoverStyle },
        h('input', {
          type: 'range', min: 1, max: maxVramGb, step: 0.1, value: vramSliderValue,
          className: 'tw-resource-slider',
          title: uiLang === 'en' ? 'Drag to set the VRAM cap' : '拖动设置显存上限',
          'aria-label': uiLang === 'en' ? 'VRAM cap slider' : '显存上限滑杆',
          onChange: (event) => {
            vramDirtyRef.current = true
            if (vramAuto) setVramAuto(false)
            setVramDraft(event.target.value)
          },
          onKeyDown: (event) => { if (event.key === 'Enter') confirmVram() },
        }),
        h('button', {
          type: 'button', onClick: setVramAutoMode,
          onMouseDown: (event) => event.preventDefault(),
          'aria-pressed': vramAuto,
          title: uiLang === 'en' ? 'Use Tela auto VRAM planning' : '使用 Tela 自动显存规划',
          style: autoButtonStyle,
        }, uiLang === 'en' ? 'Auto' : '自动'),
        h('button', {
          type: 'button', onClick: confirmVram, style: confirmButtonStyle,
        }, uiLang === 'en' ? 'Done' : '确定')) : null)
      const gpuControl = h('span', {
        style: {
          position: 'relative', display: 'inline-flex', alignItems: 'center',
          gap: 4, fontSize: 11.5, color: c.text2,
        },
        onBlur: closeGpuControl,
      },
      h('span', { style: { fontWeight: 600, color: c.text } }, 'GPU'),
      h('input', {
        type: 'number', value: gpuDraft, min: 10, max: 100, step: 1,
        inputMode: 'numeric',
        className: 'tw-resource-input' + (gpuDraftText !== '' && !gpuDraftValid ? ' is-invalid' : ''),
        title: '10–100%',
        'aria-label': uiLang === 'en' ? 'GPU limit percentage' : 'GPU 上限百分比',
        onFocus: () => setGpuSliderOpen(true),
        onClick: () => setGpuSliderOpen(true),
        onChange: (event) => {
          gpuDirtyRef.current = true
          setGpuDraft(event.target.value)
          setGpuSliderOpen(true)
        },
        onKeyDown: (event) => { if (event.key === 'Enter') confirmGpu() },
        style: Object.assign({}, resourceInputStyle, { width: 54 }),
      }),
      h('span', null, '%'),
      gpuSliderOpen ? h('div', { style: sliderPopoverStyle },
        h('input', {
          type: 'range', min: 10, max: 100, step: 1, value: gpuSliderValue,
          className: 'tw-resource-slider',
          title: uiLang === 'en' ? 'Drag to set the GPU limit' : '拖动设置 GPU 上限',
          'aria-label': uiLang === 'en' ? 'GPU limit slider' : 'GPU 上限滑杆',
          onChange: (event) => {
            gpuDirtyRef.current = true
            setGpuDraft(event.target.value)
          },
          onKeyDown: (event) => { if (event.key === 'Enter') confirmGpu() },
        }),
        h('button', {
          type: 'button', onClick: confirmGpu, style: confirmButtonStyle,
        }, uiLang === 'en' ? 'Done' : '确定')) : null)
      const tone = engine.status === 'ready' ? (parked ? c.text2 : c.ok) : (engine.status === 'starting' ? c.warn : (engine.status === 'error' ? c.error : c.idle))
      const label = engine.status === 'ready'
        ? (parked ? '就绪 · 显存已释放' : '就绪')
        : (engine.status === 'starting' ? '启动中…' : (engine.status === 'error' ? '出错' : '已停止'))
      const health = engine.health
      const detected = engine.detected || null
      const effective = detected && detected.effective ? detected.effective : null
      const missing = effective && Array.isArray(effective.missing) ? effective.missing : []
      const noModels = Boolean(effective && effective.mainModels === 0)
      const mediaMissing = Boolean(effective && (effective.mediaFfmpeg === false || effective.mediaFfprobe === false))
      const envTone = !detected || !detected.exe ? c.error : (mediaMissing ? c.warn : c.ok)
      const envText = !detected
        ? '未检测'
        : (!detected.exe ? '没找到 tela.exe' : (mediaMissing ? '缺少 ffmpeg / ffprobe' : '环境就绪'))
      return h('section', {
        className: 'tw-card',
        style: { padding: 16 },
      },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' } },
        h('div', { style: { fontSize: 14, fontWeight: 600, color: c.text } }, '引擎'),
        chip(label, tone),
        vramControl,
        gpuControl,
        health ? h('span', { style: { fontSize: 12, color: c.text2 } },
          '显存 ' + Math.round((health.vram_total_mb - health.vram_free_mb) / 1024 * 10) / 10 + ' / '
          + Math.round(health.vram_total_mb / 1024 * 10) / 10 + ' GB') : null,
        h('div', { style: { flex: 1 } }),
        onSettings ? button('引擎设置', onSettings, {
          title: 'tela.exe 的本机路径',
          style: { height: 36 },
        }) : null,
        // Same idea as ComfyUI's "free model and node cache": give the VRAM back
        // without paying a 20–40 s reload, because the process stays warm.
        engine.status === 'ready'
          ? button(parked ? '显存已释放' : '释放显存', onFree, {
              disabled: busy || parked,
              title: parked
                ? '显存已释放；下次出片会自动恢复（约 0.5 秒）'
                : '释放权重占用的显存，进程保留；下次出片约 0.5 秒恢复',
              style: { height: 36 },
            })
          : null,
        engine.status === 'ready'
          ? button('停止', onStop, { disabled: busy, style: { height: 36 } })
          : (startControl || (startDisabled
            ? button('启动引擎', onStart, { primary: true, disabled: true, title: startTitle, style: { height: 36 } })
            : button('启动引擎', onStart, { primary: true, disabled: busy || engine.status === 'starting', style: { height: 36 } }))),
      ),
      modelStatus ? h('div', { style: { width: '100%' } }, modelStatus) : null,
      // Discovery: which binary we found, and whether the model layout it sees
      // is complete. This is the row a first-time user reads first.
      detected && !detected.exe
        ? h('div', {
            style: {
              marginTop: 10, padding: 12, borderRadius: 10, display: 'grid', gap: 10,
              border: '1px solid color-mix(in srgb, ' + c.warn + ' 40%, transparent)',
              background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)',
            },
          },
          h('div', { style: { fontSize: 13, fontWeight: 600, color: c.warn } }, '还没安装 tela'),
          h('div', { style: { fontSize: 12, color: c.text2, lineHeight: 1.7 } },
            'tela 是底层的视频/音频生成引擎，需要先单独安装（约 500 MB）。'),
          engine.install && engine.install.running
            ? h('div', { style: { display: 'grid', gap: 6 } },
                h('div', { style: { display: 'flex', gap: 10, alignItems: 'center', fontSize: 12, color: c.text2 } },
                  h('span', { style: { color: c.text } }, (engine.install.stage || '安装中') + '…'),
                  h('div', { style: { flex: 1 } }),
                  h('span', { style: { fontFamily: mono, color: c.text } },
                    engine.install.stage === '下载中'
                      ? ((engine.install.percent || 0) + '% · ' + Math.round((engine.install.received || 0) / 1048576) + ' / ' + Math.round((engine.install.total || 0) / 1048576) + ' MB')
                      : '')),
                h('div', { style: { height: 6, borderRadius: 999, overflow: 'hidden', background: c.layer2 } },
                  h('div', { style: { width: (engine.install.stage === '下载中' ? (engine.install.percent || 0) : 100) + '%', height: '100%', background: c.brand, transition: 'width .3s ease' } })),
                h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
                  h('span', { style: { fontSize: 11, color: c.text2 } },
                    engine.install.stage === '解压中' ? '正在解压（可能要几十秒）' : (engine.install.stage === '验证中' ? '正在验证版本' : '很慢或卡住可以取消，改用「打开发布页」手动下载')),
                  h('div', { style: { flex: 1 } }),
                  onCancelInstall ? button('取消安装', onCancelInstall, { style: { height: 32, fontSize: 12 } }) : null))
            : h('div', { style: { display: 'grid', gap: 8 } },
                h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, flexWrap: 'wrap' } },
                  h('span', { style: { color: c.text2 } }, '安装到'),
                  h('input', {
                    value: installDir,
                    placeholder: '请选择安装目录（必须选；建议放在空间大的盘）',
                    onChange: (event) => setInstallDir(event.target.value),
                    style: { flex: '1 1 260px', minWidth: 0, padding: '6px 10px', borderRadius: 8, fontSize: 12,
                      fontFamily: mono, color: c.text, background: c.layer1, border: '1px solid ' + c.borderStrong, outline: 'none' },
                  }),
                  h('button', {
                    type: 'button', className: 'tw-btn tw-ghost',
                    onClick: async () => {
                      const out = await call('POST', '/pick-file', { kind: 'folder' })
                      if (out && out.path) setInstallDir(out.path)
                    },
                    style: { padding: '6px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer', color: c.text },
                  }, '选择文件夹…')),
                h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                onInstallTela ? button('一键下载并安装', () => onInstallTela(installDir.trim() || undefined), {
                  primary: true, disabled: Boolean(installingTela) || !String(installDir || '').trim(), style: { height: 36 },
                }) : null,
                h('a', {
                  href: 'https://github.com/sfumato-ai/tela/releases/latest',
                  target: '_blank', rel: 'noreferrer noopener',
                  style: {
                    padding: '8px 14px', borderRadius: 8, fontSize: 13, textDecoration: 'none',
                    border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
                  },
                }, '打开发布页'),
                onPickTela ? button('已经装好了？选 tela.exe…', onPickTela, { style: { height: 36 } }) : null)),
          engine.install && !engine.install.running && engine.install.error
            ? h('div', { style: { fontSize: 11.5, color: c.error } }, '安装失败：' + engine.install.error)
            : null,
          h('div', { style: { fontSize: 11, color: c.text2, lineHeight: 1.7 } },
            '一键安装会下载约 500 MB 的压缩包，存到安装目录旁边的 tela-install 文件夹里，再解压到你选的目录（约 1.5 GB），还会自动下载安装 ffmpeg/ffprobe（下载约 35 MB，解压后约 210 MB）。压缩包不会自动删除，不需要的话可以自己删。安装位置必须自己选，建议选空间大的盘。可能遇到的问题：需要能访问 GitHub，网络慢或不通时安装会失败，可以改用「打开发布页」手动下载；版本按显卡驱动自动选（CUDA 13.4 或 12.8），驱动太旧会装不上；安装完成后还需要下载模型（新用户）或配置模型（comfyui用户）。'))
        : null,
      h('div', {
        style: {
          display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap',
          marginTop: 10, paddingTop: 10, borderTop: '1px solid ' + c.border, fontSize: 11.5,
        },
      },
      h('span', { style: { color: c.text2, flex: '0 0 auto' } }, '环境'),
      h('span', { style: { color: envTone, flex: '0 0 auto' } }, envText),
      detected && detected.exe
        ? h('span', {
            title: detected.exe,
            style: {
              fontFamily: mono, color: c.text2, maxWidth: 260,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            },
          }, detected.exe)
        : null,
      false && effective && effective.modelsDir
        ? h('span', { style: { color: c.text2 } },
            '· VAE ' + effective.vaes + ' · 主模型 ' + effective.checkpoints + ' · LoRA ' + effective.loras)
        : null,
      h('div', { style: { flex: 1 } }),
      utilityTabs && utilityTabs.length
        ? h('div', {
            style: { display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' },
          }, utilityTabs.map(([id, label]) => h('button', {
            key: id,
            type: 'button',
            className: 'tw-nav-tab' + (activeTab === id ? ' is-active' : ''),
            'aria-current': activeTab === id ? 'page' : undefined,
            title: label,
            onClick: () => onSetTab && onSetTab(id),
          }, label)))
        : null),
      false && detected && detected.exe && effective && effective.mainModels === 0
        ? h('div', {
            style: {
              marginTop: 10, padding: '10px 12px', borderRadius: 10, display: 'grid', gap: 6,
              border: '1px solid color-mix(in srgb, ' + c.warn + ' 40%, transparent)',
              background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)', fontSize: 11.5,
              color: c.text2, lineHeight: 1.7,
            },
          },
          h('div', { style: { fontSize: 12.5, fontWeight: 600, color: c.warn } }, '还没有模型'),
          h('div', null, 'tela 本身不带模型。至少需要：'),
          h('div', null, '· 主模型（首尾帧或参考图）'),
          h('div', null, '· 文本编码器'),
          h('div', null, '· 视频 / 音频 VAE'),
          h('div', null, '下载后放到 tela 安装文件夹下的 model 里的 diffusion_models、text_encoders、vae 文件夹。'),
          h('div', null, '如果已经有 ComfyUI，在「路径设置」填 ComfyUI 模型目录。'),
          h('div', null, '放好以后点「重新扫描」。'),
          h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
            h('a', {
              href: 'https://huggingface.co/Comfy-Org/MiniMax-H3',
              target: '_blank', rel: 'noreferrer noopener',
              style: { color: c.brand, textDecoration: 'none' },
            }, 'INT8 模型下载页'),
            h('a', {
              href: 'https://huggingface.co/sfumato-ai/MiniMax-H3-INT4',
              target: '_blank', rel: 'noreferrer noopener',
              style: { color: c.brand, textDecoration: 'none' },
            }, 'INT4 模型下载页'),
            h('span', { style: { flex: 1 } }),
            onSettings ? h('button', {
              type: 'button', onClick: onSettings, className: 'tw-btn tw-ghost',
              style: { padding: '4px 12px', borderRadius: 8, fontSize: 11.5, cursor: 'pointer', color: c.text },
            }, '引擎与扫描目录') : null,
            onScan ? h('button', {
              type: 'button', onClick: onScan, disabled: scanning, className: 'tw-btn tw-ghost',
              style: { padding: '4px 12px', borderRadius: 8, fontSize: 11.5, cursor: scanning ? 'default' : 'pointer', color: c.text },
            }, scanning ? '扫描中…' : '重新扫描') : null))
        : null,
      (() => {
        const other = []
        if (!detected || !detected.exe || !other.length) return null
        const names = { vae: 'VAE（视频/音频）', loras: 'LoRA', diffusion_models: '主模型', upscale_models: '超分模型' }
        return h('div', {
          style: {
            marginTop: 10, padding: '10px 12px', borderRadius: 10, display: 'grid', gap: 6,
            border: '1px solid color-mix(in srgb, ' + c.warn + ' 40%, transparent)',
            background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)', fontSize: 11.5,
            color: c.text2, lineHeight: 1.7,
          },
        },
        h('div', { style: { fontSize: 12.5, fontWeight: 600, color: c.warn } },
          '缺少：' + other.map((m) => names[m] || m).join('、')),
        other.includes('vae') ? h('div', { style: { display: 'grid', gap: 2 } },
          h('div', null, '需要 MiniMax H3 的视频 VAE 和音频 VAE：'),
          h('div', null, '· 视频 VAE：如 minimax_h3_video_vae_int8_convrot.safetensors（或 minimax_h3_video_vae_fp16.safetensors）'),
          h('div', null, '· 音频 VAE：如 minimax_h3_audio_vae_fp32.safetensors'),
          h('div', null, '放到当前模型目录下的 vae 里（默认是 tela 安装文件夹下的 model\\vae；直接放进去，不要放子文件夹）。'),
          h('div', null, 'ComfyUI 用户：打开 ComfyUI 的 vae 文件夹，把里面的 minimax_h3_video_vae_*.safetensors 和 minimax_h3_audio_vae_fp32.safetensors 复制到当前模型目录下的 vae 里（默认是 tela 安装文件夹下的 model\\vae）。'),
          h('div', null, '注意：不要设置错了路径——ComfyUI 的 models 文件夹请填到「ComfyUI 模型目录」，「模型目录」留空（只有模型放在别处才填）；VAE 要平铺放在当前模型目录的 vae 里。'),
          h('div', null, '放完以后点下面「重新扫描」。')
        ) : null,
        other.filter((m) => m !== 'vae').map((m) => h('div', { key: m },
          '缺 ' + (names[m] || m) + '：把对应文件放到模型目录的 ' + m + ' 文件夹里。')),
        other.includes('vae') ? h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
          h('a', {
            href: 'https://huggingface.co/Comfy-Org/MiniMax-H3/tree/main/vae',
            target: '_blank', rel: 'noreferrer noopener',
            style: { color: c.brand, textDecoration: 'none' },
          }, 'INT8 VAE 下载页'),
          h('a', {
            href: 'https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/tree/main/vae',
            target: '_blank', rel: 'noreferrer noopener',
            style: { color: c.brand, textDecoration: 'none' },
          }, 'INT4 VAE 下载页'),

          h('span', { style: { flex: 1 } }),
          onScan ? h('button', {
            type: 'button', onClick: onScan, disabled: scanning, className: 'tw-btn tw-ghost',
            style: { padding: '4px 12px', borderRadius: 8, fontSize: 11.5, cursor: scanning ? 'default' : 'pointer', color: c.text },
          }, scanning ? '扫描中…' : '重新扫描') : null) : null)
      })(),
      false && detected && detected.exe && missing.includes('text_encoders')
        && !(detected.textEncoder && detected.textEncoder.exists)
        ? h('div', {
            style: {
              marginTop: 10, padding: '10px 12px', borderRadius: 10, display: 'grid', gap: 6,
              border: '1px solid color-mix(in srgb, ' + c.warn + ' 40%, transparent)',
              background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)', fontSize: 11.5,
              color: c.text2, lineHeight: 1.7,
            },
          },
          h('div', { style: { fontSize: 12.5, fontWeight: 600, color: c.warn } }, '缺少文本编码器（text_encoders）'),
          h('div', null, '需要 MiniMax H3 的文本编码器：'),
          h('div', null, '· INT8 主模型：qwen3vl_32b_minimax_h3_int8_convrot.safetensors（约 27 GB）'),
          h('div', null, '· INT4 主模型：qwen3vl_32b_minimax_h3_int4.safetensors（约 14.7 GB）'),
          h('div', null, '放到 tela 安装文件夹下的 model\\text_encoders 里（直接放进去）。'),
          h('div', null, 'ComfyUI 用户：在「路径设置」填好 ComfyUI 模型目录后，插件会自动用那边的文本编码器，不用另外下载；找不到的话，也可以把文本编码器文件复制到 tela 安装文件夹下的 model\\text_encoders 里。'),
          h('div', null, '放好以后点「重新扫描」。'),
          h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
            h('a', {
              href: 'https://huggingface.co/Comfy-Org/MiniMax-H3/tree/main/text_encoders',
              target: '_blank', rel: 'noreferrer noopener',
              style: { color: c.brand, textDecoration: 'none' },
            }, 'INT8 下载页'),
            h('a', {
              href: 'https://huggingface.co/sfumato-ai/MiniMax-H3-INT4/tree/main/text_encoders',
              target: '_blank', rel: 'noreferrer noopener',
              style: { color: c.brand, textDecoration: 'none' },
            }, 'INT4 下载页'),
            h('span', { style: { flex: 1 } }),
            onSettings ? h('button', {
              type: 'button', onClick: onSettings, className: 'tw-btn tw-ghost',
              style: { padding: '4px 12px', borderRadius: 8, fontSize: 11.5, cursor: 'pointer', color: c.text },
            }, '路径设置（可指定文件）') : null,
            onScan ? h('button', {
              type: 'button', onClick: onScan, disabled: scanning, className: 'tw-btn tw-ghost',
              style: { padding: '4px 12px', borderRadius: 8, fontSize: 11.5, cursor: scanning ? 'default' : 'pointer', color: c.text },
            }, scanning ? '扫描中…' : '重新扫描') : null))
        : null,
      detected && detected.exe && effective
        && (effective.mediaFfmpeg === false || effective.mediaFfprobe === false)
        ? h('div', {
            style: {
              marginTop: 10, padding: '10px 12px', borderRadius: 10, display: 'grid', gap: 6,
              border: '1px solid color-mix(in srgb, ' + c.warn + ' 40%, transparent)',
              background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)', fontSize: 11.5,
              color: c.text2, lineHeight: 1.7,
            },
          },
          h('div', { style: { fontSize: 12.5, fontWeight: 600, color: c.warn } }, '缺少 ffmpeg'),
          h('div', null, 'tela 读取视频、抽帧、转码需要 ffmpeg 和 ffprobe。'),
          engine.ffmpegInstall && engine.ffmpegInstall.running
            ? h('div', { style: { display: 'grid', gap: 6 } },
                h('div', { style: { display: 'flex', gap: 10, alignItems: 'center', fontSize: 12, color: c.text2 } },
                  h('span', { style: { color: c.text } }, (engine.ffmpegInstall.stage || '安装中') + '…'),
                  h('div', { style: { flex: 1 } }),
                  h('span', { style: { fontFamily: mono, color: c.text } },
                    engine.ffmpegInstall.stage === '下载 ffmpeg'
                      ? ((engine.ffmpegInstall.percent || 0) + '% · ' + Math.round((engine.ffmpegInstall.received || 0) / 1048576)
                        + ' / ' + Math.round((engine.ffmpegInstall.total || 0) / 1048576) + ' MB')
                      : '')),
                h('div', { style: { height: 6, borderRadius: 999, overflow: 'hidden', background: c.layer2 } },
                  h('div', { style: { width: (engine.ffmpegInstall.stage === '下载 ffmpeg' ? (engine.ffmpegInstall.percent || 0) : 100) + '%', height: '100%', background: c.brand, transition: 'width .3s ease' } })),
                h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
                  h('span', { style: { fontSize: 11, color: c.text2 } },
                    engine.ffmpegInstall.stage === '下载 ffmpeg' ? '下载完成后会自动解压并放到 tela 的 bin 文件夹' : '正在处理，请稍等'),
                  h('div', { style: { flex: 1 } }),
                  onCancelFfmpeg ? button('取消安装', onCancelFfmpeg, { style: { height: 32, fontSize: 12 } }) : null))
            : h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                onInstallFfmpeg ? button('一键下载并安装 ffmpeg（约 35 MB）', onInstallFfmpeg, { primary: true, style: { height: 34, fontSize: 12 } }) : null,
                onScan ? h('button', {
                  type: 'button', onClick: onScan, disabled: scanning, className: 'tw-btn tw-ghost',
                  style: { padding: '4px 12px', borderRadius: 8, fontSize: 11.5, cursor: scanning ? 'default' : 'pointer', color: c.text },
                }, scanning ? '扫描中…' : '重新扫描') : null,
                h('a', {
                  href: 'https://www.gyan.dev/ffmpeg/builds/',
                  target: '_blank', rel: 'noreferrer noopener',
                  style: { color: c.brand, textDecoration: 'none' },
                }, '手动下载页')),
          engine.ffmpegInstall && !engine.ffmpegInstall.running && engine.ffmpegInstall.error
            ? h('div', { style: { fontSize: 11.5, color: c.error } }, '安装失败：' + engine.ffmpegInstall.error)
            : null,
          h('div', { style: { fontSize: 11, color: c.text2, lineHeight: 1.7 } },
            '自动安装会把 ffmpeg.exe 和 ffprobe.exe 放到 tela 安装文件夹下的 bin 里；手动下载的话也放这里。'))
        : null,
      false && detected && detected.exe && engine.install && engine.install.stage === '完成'
        && (!effective || !effective.ok || missing.length > 0 || noModels)
        ? h('div', {
            style: {
              marginTop: 10, padding: '8px 12px', borderRadius: 10, display: 'flex', alignItems: 'center',
              gap: 10, flexWrap: 'wrap', fontSize: 12, color: c.ok,
              border: '1px solid color-mix(in srgb, ' + c.ok + ' 40%, transparent)',
              background: 'color-mix(in srgb, ' + c.ok + ' 8%, transparent)',
            },
          },
          h('span', null, 'tela 已装好（v' + (engine.install.version || detected.version || '?') + '）。下一步：配置模型。'),
          h('div', { style: { flex: 1 } }),
          onPresetConfig ? button('配置模型', onPresetConfig, { primary: true, style: { height: 32, fontSize: 12 } }) : null)
        : null,
      false && (onPresetConfig || (engine.presets && engine.presets.length))
        ? h('div', {
            style: {
              display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap',
              marginTop: 8, fontSize: 11.5, color: c.text2,
            },
          },
          h('span', { style: { flex: '0 0 auto' } }, '配置'),
          onPresetConfig ? h('button', {
            type: 'button', onClick: onPresetConfig, className: 'tw-btn',
            title: '配置每个功能的模型和参数',
            style: { padding: '7px 18px', borderRadius: 9, fontSize: 13, fontWeight: 600, cursor: 'pointer',
              border: '1px solid transparent', background: c.brand, color: 'var(--dsw-alias-bg-base)' },
          }, '配置模型') : null,
          h('span', { style: { flex: '1 1 auto' } }, '首次使用请先配置你的本地模型参数；修改后重新启动引擎才生效'))
        : null)
    }

    function PageModelSummary({ tab, pages, engine, busy, workRunning, onEdit, onManage, onEnsure, onSetTab }) {
      const pageId = MODEL_PAGE_FOR_TAB[tab]
      if (!pageId || !pages || !pages[pageId]) return null
      const page = pages[pageId]
      const summary = page.summary || {}
      const fields = Array.isArray(summary.fields) ? summary.fields : []
      const session = (engine && engine.session) || {}
      const ready = Boolean(engine && engine.status === 'ready')
      const matches = ready && session.pageId === pageId && session.versionId === page.activeVersionId
        && String(session.fingerprint || '') === String(summary.fingerprint || '')
      const toneFor = (state) => {
        if (state === 'invalid' || state === 'missing') return c.error
        if (state === 'confirm' || state === 'warning') return c.warn
        if (state === 'ok') return c.text
        return c.text2
      }
      const footer = []
      if (summary.migrationPending) {
        footer.push(h('span', {
          key: 'migration',
          style: { color: c.warn, fontSize: 11.5 },
        }, '旧配置已迁移，请在「修改配置」中核对并确认'))
      }
      if (pageId !== 'upscale') {
        if (!ready) {
          footer.push(h('span', {
            key: 'engine',
            style: { color: c.text2, fontSize: 11.5 },
          }, engine && engine.status === 'starting' ? '引擎启动中…' : '引擎未启动，生成时会自动启动'))
        } else if (matches) {
          footer.push(h('span', {
            key: 'engine',
            style: { color: c.ok, fontSize: 11.5 },
          }, '引擎当前使用同一模型版本'))
        } else {
          footer.push(h('span', {
            key: 'engine',
            style: { color: c.warn, fontSize: 11.5 },
          }, '引擎当前使用其他模型版本'))
        }
      }
      return h('div', { style: { marginTop: 10, display: 'grid', gap: 8 } },
        h('div', {
          style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
        },
        h('span', { style: { fontSize: 12.5, fontWeight: 600, color: c.text } },
          (page.label || '') + ' · 当前模型配置'),
        h('div', { style: { flex: 1 } }),
        onEdit ? button('修改配置', () => onEdit(pageId, page.activeVersionId), { style: { padding: '4px 10px', fontSize: 11.5 } }) : null,
        onManage ? button('管理版本', () => onManage(pageId), { style: { padding: '4px 10px', fontSize: 11.5 } }) : null),
        h('div', {
          style: {
            borderRadius: 10, border: '1px solid ' + c.borderStrong,
            background: c.layer2, overflow: 'hidden', display: 'grid',
            gridTemplateColumns: '1fr 1fr', fontSize: 12.5,
          },
        }, fields.map((field, index) => h('div', {
          key: 'field-' + index,
          title: field.title || '',
          style: {
            minWidth: 0, padding: '8px 12px',
            borderTop: index >= 2 ? '1px solid ' + c.border : 'none',
            borderLeft: index % 2 === 1 ? '1px solid ' + c.border : 'none',
            display: 'flex', alignItems: 'baseline', gap: 8,
          },
        },
        field.label ? h('span', {
          style: { flex: '0 0 58px', color: c.text2, fontSize: 11 },
        }, field.label) : null,
        h('span', {
          style: {
            minWidth: 0, flex: 1, fontFamily: mono,
            color: toneFor(field.state), overflow: 'hidden',
            textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          },
        }, field.value || (field.pad ? '' : '无')))),
        ),
        (footer.length || (ready && pageId !== 'upscale' && !matches))
          ? h('div', {
              style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
            },
            footer.map((item) => item),
            ready && pageId !== 'upscale' && !matches && onEnsure
              ? button('切换并重启', () => onEnsure(pageId), {
                  primary: true,
                  disabled: Boolean(busy || workRunning),
                  style: { padding: '4px 10px', fontSize: 11.5 },
                })
              : null)
          : null
      )
    }

    function VersionManagerModal({ pageId, label, pageInfo, workRunning, busy, onClose, onEdit, onNew, onActivate, onDuplicate, onDelete }) {
      const [pendingDelete, setPendingDelete] = React.useState('')
      const versions = (pageInfo && pageInfo.versions) || []
      const activeId = pageInfo && pageInfo.activeVersionId
      const kinds = MODEL_VERSION_KINDS[pageId] || []
      const kindLabel = (id) => (kinds.find((item) => item.id === id) || {}).label || id || ''
      return h('div', {
        style: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 10001, display: 'grid', placeItems: 'center' },
        onClick: (event) => { if (event.target === event.currentTarget) onClose() },
      },
      h('section', {
        className: 'tw-card tw-form',
        style: { padding: 18, display: 'grid', gap: 12, width: 'min(720px, 94vw)', maxHeight: '88vh', overflowY: 'auto', boxSizing: 'border-box' },
      },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
        h('div', { style: { fontSize: 14, fontWeight: 600 } }, (label || '') + ' · 版本管理'),
        h('div', { style: { flex: 1 } }),
        h('button', {
          type: 'button', onClick: onClose, title: '关闭',
          style: { border: 'none', background: 'transparent', color: c.text2, fontSize: 15, cursor: 'pointer', padding: 4, lineHeight: 1 },
        }, '✕')),
      h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.7 } },
        '每个版本保存完整的模型文件路径、LoRA 和采样参数。切换版本后，引擎会在下次生成前自动重启。'),
      h('div', { style: { display: 'grid', gap: 8 } },
        versions.map((version) => h('div', {
          key: version.id,
          style: {
            display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
            padding: '9px 10px', borderRadius: 9, border: '1px solid ' + c.borderStrong, background: c.layer2,
          },
        },
        h('div', { style: { minWidth: 0, flex: '1 1 220px', display: 'grid', gap: 2 } },
          h('span', { style: { fontSize: 12.5, fontWeight: 600, color: c.text } }, version.name),
        h('span', { style: { fontSize: 11, color: c.text2 } }, kindLabel(version.kind))),
        version.id === activeId ? chip('当前', c.ok) : null,
        version.migrationPending ? chip('迁移待确认', c.warn) : null,
        h('div', { style: { flex: 1 } }),
        version.id === activeId ? null : button('设为当前', () => onActivate(pageId, version.id), {
          disabled: busy || workRunning, style: { padding: '4px 10px', fontSize: 11.5 },
        }),
        button('编辑', () => onEdit(pageId, version.id), { style: { padding: '4px 10px', fontSize: 11.5 } }),
        button('复制', () => onDuplicate(pageId, version.id), {
          disabled: busy, style: { padding: '4px 10px', fontSize: 11.5 },
        }),
        pendingDelete === version.id
          ? button('确认删除', () => { setPendingDelete(''); onDelete(pageId, version.id) }, {
              disabled: busy || workRunning || versions.length <= 1,
              style: { padding: '4px 10px', fontSize: 11.5, color: c.error, border: '1px solid ' + c.error },
            })
          : button('删除', () => setPendingDelete(version.id), {
              disabled: busy || workRunning || versions.length <= 1,
              style: { padding: '4px 10px', fontSize: 11.5 },
            })))),
      h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
        kinds.map((kind) => button('新建 ' + kind.label + ' 版本', () => onNew(pageId, kind.id), {
          primary: kind.id === (kinds[0] && kinds[0].id),
          style: { padding: '6px 12px', fontSize: 12 },
        }))),
      h('div', { style: { fontSize: 11, color: c.text2 } },
        workRunning ? '当前有任务在运行，暂时不能切换或删除版本。' : '新建的版本需要选择模型文件并通过检查后，才能在生成时使用。')))
    }

    function ModelConfigHomeModal({ pages, workRunning, busy, onClose, onAdd, onEdit, onActivate, onDuplicate, onDelete }) {
      const [pendingDelete, setPendingDelete] = React.useState('')
      const [scanDirs, setScanDirs] = React.useState(null)
      const [scanning, setScanning] = React.useState(true)
      const [scanError, setScanError] = React.useState('')
      const loadScanInfo = async (rescan) => {
        setScanning(true)
        setScanError('')
        try {
          const out = await call(rescan ? 'POST' : 'GET', '/model-candidates')
          setScanDirs((out && out.scanDirs) || null)
        } catch (error) {
          setScanError(String((error && error.message) || error))
        } finally {
          setScanning(false)
        }
      }
      React.useEffect(() => { loadScanInfo(false) }, [])
      const addComfyDirectory = async () => {
        setScanError('')
        try {
          const picked = await call('POST', '/pick-file', {
            kind: 'folder', description: '选择 ComfyUI 的 models 模型目录',
          })
          if (!picked || !picked.path) {
            if (picked && picked.error) setScanError(String(picked.error))
            return
          }
          await call('POST', '/settings', { comfyDir: picked.path })
          await loadScanInfo(true)
        } catch (error) {
          setScanError(String((error && error.message) || error))
        }
      }
      const allPages = pages || {}
      const kindLabel = (pageId, kindId) => {
        const kinds = MODEL_VERSION_KINDS[pageId] || []
        return (kinds.find((item) => item.id === kindId) || {}).label || kindId || ''
      }
      const lockNote = workRunning
        ? '当前有任务在运行：可以新增或修改非当前版本；切换版本和删除要先等任务结束。'
        : '新增版本或修改后，都要先通过必填项和文件检查才能保存；取消不会留下空版本。'
      const versionRow = (pageId, version, activeId, count) => {
        const canDelete = !busy && !workRunning && version.id !== activeId && count > 1
        return h('div', {
          key: 'home-version-' + pageId + '-' + version.id,
          style: {
            display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
            padding: '9px 11px', borderRadius: 9,
            border: '1px solid ' + (version.id === activeId ? c.borderStrong : c.border),
            background: c.layer2,
          },
        },
        h('div', { style: { minWidth: 0, flex: '1 1 220px', display: 'grid', gap: 2 } },
          h('span', { style: { fontSize: 12.5, fontWeight: 600, color: c.text } }, version.name || '未命名'),
          h('span', { style: { fontSize: 11, color: c.text2 } }, kindLabel(pageId, version.kind))),
        version.id === activeId ? h('span', { className: 'tw-cfg-pill ok' }, '当前') : null,
        version.migrationPending ? h('span', { className: 'tw-cfg-pill warn' }, '待确认') : null,
        h('span', { style: { flex: 1 } }),
        version.id === activeId ? null : button('设为当前', () => onActivate(pageId, version.id), {
          disabled: Boolean(busy || workRunning),
          style: { padding: '4px 10px', fontSize: 11.5 },
        }),
        button('修改', () => onEdit(pageId, version.id), {
          disabled: busy,
          style: { padding: '4px 10px', fontSize: 11.5 },
        }),
        button('复制', () => onDuplicate(pageId, version.id), {
          disabled: busy,
          style: { padding: '4px 10px', fontSize: 11.5 },
        }),
        pendingDelete === version.id
          ? h('span', { style: { display: 'inline-flex', gap: 4 } },
              button('确认删除', () => {
                setPendingDelete('')
                onDelete(pageId, version.id)
              }, {
                disabled: !canDelete,
                style: { padding: '4px 10px', fontSize: 11.5, color: c.error, border: '1px solid ' + c.error },
              }),
              button('取消', () => setPendingDelete(''), {
                style: { padding: '4px 10px', fontSize: 11.5 },
              }))
          : button('删除', () => setPendingDelete(version.id), {
              disabled: !canDelete,
              title: version.id === activeId
                ? '当前版本不能删除，请先切换到其他版本'
                : (count <= 1 ? '至少要保留一个模型版本' : (workRunning ? '任务运行中，完成后再删除版本' : '删除这个模型版本（不会删除磁盘文件）')),
              style: { padding: '4px 10px', fontSize: 11.5 },
            }))
      }
      const pageSection = (page) => {
        const pageInfo = allPages[page.id] || {}
        const versions = pageInfo.versions || []
        const activeId = pageInfo.activeVersionId || ''
        const summary = pageInfo.summary || {}
        return h('div', { key: 'home-page-' + page.id, className: 'tw-cfg-section' },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h('div', { style: { fontSize: 13, fontWeight: 650, color: c.text } }, page.label),
            h('span', { style: { fontSize: 11, color: c.text2 } }, versions.length + ' 个版本'),
            versions.length > 0 && summary.ok === false
              ? h('span', { className: 'tw-cfg-pill warn', title: '当前版本未通过检查，请打开修改' }, '当前版本需检查')
              : null,
            h('span', { style: { flex: 1 } }),
            button('＋ 新增版本', () => onAdd(page.id), {
              disabled: busy,
              style: { padding: '5px 10px', fontSize: 11.5 },
            })),
          versions.length
            ? h('div', { style: { display: 'grid', gap: 7 } },
                versions.map((version) => versionRow(page.id, version, activeId, versions.length)))
            : h('div', { className: 'tw-cfg-note' }, '暂无模型版本；点右上角新增。'))
      }
      const scanBar = h('div', {
        style: {
          padding: '10px 12px', borderRadius: 9, border: '1px solid ' + c.borderStrong,
          background: c.layer2, display: 'grid', gap: 6,
        },
      },
      h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' } },
        h('div', { style: { flex: '1 1 300px', minWidth: 0, display: 'grid', gap: 2, fontSize: 11.5, color: c.text2, lineHeight: 1.6 } },
          h('div', { style: { fontSize: 12.5, fontWeight: 600, color: c.text } }, '扫描目录'),
          h('div', { style: { wordBreak: 'break-all' } },
            'Tela 模型目录：' + (scanDirs && scanDirs.tela ? scanDirs.tela : (scanning ? '正在读取…' : '未找到（请先安装 tela）'))),
          h('div', { style: { wordBreak: 'break-all' } },
            'ComfyUI 模型目录：' + (scanDirs && scanDirs.comfy ? scanDirs.comfy : (scanning ? '正在读取…' : '未添加'))),
          h('div', { style: { fontSize: 10.5, opacity: 0.9 } },
            '扫描结果只是候选；选中后才会填入模型路径，仍要「保存并检查」。')),
        h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, flexWrap: 'wrap', flex: '0 1 auto' } },
          button(scanDirs && scanDirs.comfy ? '更换 ComfyUI 目录…' : '添加 ComfyUI 目录…', addComfyDirectory, {
            disabled: scanning || busy,
            style: { padding: '5px 10px', fontSize: 11.5 },
          }),
          button(scanning ? '扫描中…' : '重新扫描', () => loadScanInfo(true), {
            disabled: scanning || busy,
            style: { padding: '5px 10px', fontSize: 11.5 },
          }))),
      scanError
        ? h('div', { style: { fontSize: 11, color: c.error, lineHeight: 1.6 } }, scanError)
        : null)
      return h('div', {
        className: 'tw-cfg-overlay',
        onClick: (event) => { if (event.target === event.currentTarget) onClose() },
      },
      h('section', { className: 'tw-cfg-card tw-form' },
        h('div', { className: 'tw-cfg-head' },
          h('div', { style: { minWidth: 0, flex: 1 } },
            h('div', { className: 'tw-cfg-title' }, '模型配置'),
            h('div', { className: 'tw-cfg-subtitle' }, '各功能和各功能下的模型版本；可以在这里新增、修改、删除或切换当前版本。')),
          h('button', {
            type: 'button', className: 'tw-cfg-close', onClick: onClose,
            disabled: busy, title: '关闭',
          }, '✕')),
        h('div', { className: 'tw-cfg-body' }, scanBar, MODEL_PAGES.map(pageSection)),
        h('div', { className: 'tw-cfg-foot' },
          h('span', { className: 'tw-cfg-note', style: { flex: '1 1 240px', lineHeight: 1.7 } }, lockNote),
          button('关闭', onClose, { disabled: busy }))))
    }

    function ModelEditorModal({ pageId, versionId, newKind, workRunning, onClose, onChanged, flash }) {
      const [data, setData] = React.useState(null)
      const [draft, setDraft] = React.useState(null)
      const [validation, setValidation] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [saving, setSaving] = React.useState(false)
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [dirty, setDirty] = React.useState(false)
      const [confirmRoles, setConfirmRoles] = React.useState({})
      const [confirmMigration, setConfirmMigration] = React.useState(false)
      const [picking, setPicking] = React.useState('')

      const modalStyle = {
        padding: 18, display: 'grid', gap: 12, width: 'min(820px, 96vw)', maxWidth: '96vw',
        maxHeight: '90vh', overflowY: 'auto', overflowX: 'hidden', boxSizing: 'border-box',
        alignContent: 'start', wordBreak: 'break-word',
      }
      const pathInputStyle = {
        padding: '5px 8px', borderRadius: 7, fontSize: 11.5, color: c.text, fontFamily: mono,
        background: c.layer1, border: '1px solid ' + c.borderStrong, outline: 'none', minWidth: 0,
      }
      const localInput = {
        padding: '7px 10px', borderRadius: 8, fontSize: 12.5, color: c.text,
        background: c.layer1, border: '1px solid ' + c.borderStrong, outline: 'none', minWidth: 0,
      }

      React.useEffect(() => {
        let alive = true
        setLoading(true)
        setError('')
        call('GET', '/model-config?page=' + encodeURIComponent(pageId)).then((payload) => {
          if (!alive) return
          setData(payload)
          const defaultKind = newKind || (payload.kinds && payload.kinds[0] && payload.kinds[0].id) || 'standard'
          if (versionId) {
            const found = (payload.versions || []).find((item) => item.id === versionId)
            if (!found) throw new Error('这个版本不存在')
            const copy = JSON.parse(JSON.stringify(found))
            delete copy.validation
            setDraft(copy)
            setValidation(found.validation || null)
          } else {
            const defaults = (payload.defaults && payload.defaults[defaultKind]) || {}
            setDraft({
              id: '', name: defaults.name || defaultKind, kind: defaultKind,
              files: Object.fromEntries(editorFileRoles(pageId, defaultKind).map((item) => [item.role, ''])),
              loras: [],
              params: Object.assign({}, defaults.params || {}),
              confirmations: {},
              migrationPending: false,
            })
            setValidation(null)
          }
          setDirty(false)
          setConfirmMigration(false)
          setConfirmRoles({})
          setNotice('')
          setLoading(false)
        }).catch((err) => {
          if (!alive) return
          setError(String((err && err.message) || err))
          setLoading(false)
        })
        return () => { alive = false }
      }, [pageId, versionId, newKind])

      if (loading) {
        return h('div', {
          style: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 10002, display: 'grid', placeItems: 'center' },
        }, h('section', { className: 'tw-card tw-form', style: { padding: 18 } }, '正在读取模型配置…'))
      }
      if (error && !draft) {
        return h('div', {
          style: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 10002, display: 'grid', placeItems: 'center' },
          onClick: (event) => { if (event.target === event.currentTarget) onClose() },
        }, h('section', { className: 'tw-card tw-form', style: modalStyle },
          h('div', { style: { fontSize: 14, fontWeight: 600 } }, '无法打开模型配置'),
          h('div', { style: { color: c.error, fontSize: 12.5 } }, error),
          h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, button('关闭', onClose))))
      }
      if (!data || !draft) {
        return h('div', {
          style: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 10002, display: 'grid', placeItems: 'center' },
        }, h('section', { className: 'tw-card tw-form', style: { padding: 18 } }, '没有可编辑的版本'))
      }

      const candidates = data.candidates || {}
      const kinds = data.kinds || []
      const roles = editorFileRoles(pageId, draft.kind)
      const roleResults = (validation && validation.results) || {}
      const pendingMigration = Boolean(validation ? validation.migrationPending : draft.migrationPending)
      const confirmable = (validation && validation.confirmRequired) || []
      const errors = (validation && validation.errors) || []
      const warnings = (validation && validation.warnings) || []

      const touch = (next) => {
        setDraft(next)
        setDirty(true)
        setValidation(null)
        setConfirmRoles({})
        setConfirmMigration(false)
        setError('')
        setNotice('')
      }
      const setFile = (role, value) => {
        const files = Object.assign({}, draft.files, { [role]: value })
        touch(Object.assign({}, draft, { files }))
      }
      const changeKind = (kind) => {
        const files = Object.assign({}, draft.files)
        for (const item of editorFileRoles(pageId, kind)) {
          if (files[item.role] === undefined) files[item.role] = ''
        }
        const params = Object.assign({}, draft.params)
        const defaults = (data.defaults && data.defaults[kind] && data.defaults[kind].params) || {}
        if (kind === 'dwd') {
          for (const [key, value] of Object.entries(defaults)) if (!params[key]) params[key] = value
        }
        if (kind === 'pika') {
          for (const key of ['steps', 'knots', 'sampler', 'cfg', 'shift']) delete params[key]
        }
        if (kind === 'latent') {
          if (draft.kind !== 'latent') {
            delete params.steps
            delete params.knots
            delete params.sampler
            delete params.shift
          }
          for (const [key, value] of Object.entries(defaults)) params[key] = value
        }
        touch(Object.assign({}, draft, { kind, files, params }))
      }
      const setParam = (key, value) => {
        touch(Object.assign({}, draft, { params: Object.assign({}, draft.params, { [key]: value }) }))
      }
      const updateLoras = (next) => touch(Object.assign({}, draft, { loras: next }))

      const candidateRows = (role, current) => {
        const list = ((candidates && candidates[role]) || []).slice()
        if (current && !list.some((row) => String(row.path).toLowerCase() === String(current).toLowerCase())) {
          list.unshift({ name: pathName(current) + '（当前）', path: current })
        }
        return list
      }
      const chooseFromSelect = (role, value) => setFile(role, value)
      const pickRoleFile = async (role, index) => {
        const key = role + ':' + (index === undefined ? '' : index)
        setPicking(key)
        try {
          const out = await call('POST', '/pick-file', { kind: 'safetensors' })
          if (out && out.path) {
            if (role === 'lora') {
              const rows = draft.loras.slice()
              rows[index] = Object.assign({}, rows[index], { path: out.path })
              updateLoras(rows)
            } else {
              setFile(role, out.path)
            }
          } else if (out && out.error) {
            setError(out.error)
          }
        } catch (err) {
          setError(String((err && err.message) || err))
        } finally {
          setPicking('')
        }
      }
      const save = async () => {
        if (!draft || saving) return
        setSaving(true)
        setError('')
        setNotice('')
        try {
          const createdInactive = !draft.id && Boolean(workRunning)
          const files = Object.assign({}, draft.files)
          for (const item of roles) if (typeof files[item.role] !== 'string') files[item.role] = ''
          const version = Object.assign({}, draft, { files, confirmations: undefined })
          delete version.validation
          delete version.confirmations
          const out = await call('POST', '/model-config/save', {
            page: pageId,
            version,
            confirmRoles: Object.keys(confirmRoles).filter((role) => confirmRoles[role]),
            confirmMigration,
            activate: !draft.id && !workRunning,
          })
          const saved = (out && out.version) || {}
          const nextValidation = saved.validation || null
          const nextDraft = JSON.parse(JSON.stringify(saved))
          delete nextDraft.validation
          setDraft(nextDraft)
          setValidation(nextValidation)
          setDirty(false)
          setConfirmRoles({})
          setConfirmMigration(false)
          if (onChanged) onChanged()
          if (nextValidation && nextValidation.ok) {
            if (createdInactive) {
              setNotice('已保存为新版本；当前有任务运行，新版本尚未设为当前。任务结束后到「管理版本」里设为当前。')
            } else {
              setNotice('已保存')
              if (onClose) onClose()
            }
          } else {
            setNotice('已保存，请处理下面的检查项')
          }
        } catch (err) {
          setError(String((err && err.message) || err))
        } finally {
          setSaving(false)
        }
      }
      const requestClose = () => {
        if (saving) return
        if (dirty && !window.confirm('有未保存的修改，直接关闭？')) return
        onClose()
      }
      const statusTone = (state) => {
        if (state === 'invalid' || state === 'missing') return c.error
        if (state === 'confirm' || state === 'warning') return c.warn
        if (state === 'ok') return c.text
        return c.text2
      }

      const roleField = (item) => {
        const role = item.role
        const label = MODEL_ROLE_LABELS[role] || role
        const current = String((draft.files && draft.files[role]) || '')
        const rows = candidateRows(role, current)
        const result = roleResults[role]
        return h('div', { key: 'role-' + role, style: { display: 'grid', gap: 5 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 } },
            h('span', { style: { fontWeight: 600, color: c.text } }, label),
            h('span', { style: { color: c.text2, fontSize: 11 } }, item.required ? '必需' : '可选'),
            role === 'dwdAdapter' ? h('span', { style: { color: c.text2, fontSize: 11 } }, '（启动前检查；不显示在功能六格摘要里）') : null),
          h('div', { style: { display: 'flex', gap: 8 } },
            h('select', {
              className: 'tw-select',
              value: rows.some((row) => String(row.path).toLowerCase() === current.toLowerCase()) ? current : '',
              onChange: (event) => chooseFromSelect(role, event.target.value),
              style: { flex: '1 1 auto', minWidth: 0, padding: '0 26px 0 10px', borderRadius: 8, fontSize: 12.5, cursor: 'pointer', border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text },
            }, [h('option', { key: 'empty', value: '' }, '（未选择）')].concat(
              rows.map((row) => h('option', { key: row.path, value: row.path }, row.name)))),
            h('button', {
              type: 'button', onClick: () => pickRoleFile(role), disabled: picking === role + ':',
              className: 'tw-btn tw-ghost',
              style: { padding: '6px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap', color: c.text },
            }, picking === role + ':' ? '选择中…' : '选择文件…')),
          h('input', {
            value: current,
            onChange: (event) => setFile(role, event.target.value),
            placeholder: '绝对路径（也可以从上面的候选里选择）',
            title: current,
            style: pathInputStyle,
          }),
          result && result.message
            ? h('div', { style: { fontSize: 11, color: statusTone(result.state), lineHeight: 1.6 } }, result.message)
            : null)
      }

      const loraSection = pageId === 'upscale' ? null : h('div', { style: { display: 'grid', gap: 8 } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          h('span', { style: { fontSize: 12.5, fontWeight: 600, color: c.text } }, 'LoRA（可选，可多个）'),
          h('div', { style: { flex: 1 } }),
          h('button', {
            type: 'button', onClick: () => updateLoras((draft.loras || []).concat([{ path: '', strength: 1, apply: 'fold' }])),
            className: 'tw-btn', style: { padding: '4px 10px', borderRadius: 8, fontSize: 11.5, cursor: 'pointer', color: c.text, background: c.layer2, border: '1px solid ' + c.borderStrong },
          }, '添加 LoRA')),
        (draft.loras || []).length
          ? (draft.loras || []).map((row, index) => {
              const rows = candidateRows('lora', row.path)
              return h('div', {
                key: 'lora-' + index,
                style: { display: 'grid', gap: 6, padding: 8, borderRadius: 8, border: '1px solid ' + c.border, background: c.layer2 },
              },
              h('div', { style: { display: 'flex', gap: 8 } },
                h('select', {
                  className: 'tw-select',
                  value: rows.some((item) => String(item.path).toLowerCase() === String(row.path || '').toLowerCase()) ? String(row.path || '') : '',
                  onChange: (event) => {
                    const next = (draft.loras || []).slice()
                    next[index] = Object.assign({}, next[index], { path: event.target.value })
                    updateLoras(next)
                  },
                  style: { flex: '1 1 auto', minWidth: 0, padding: '0 26px 0 10px', borderRadius: 8, fontSize: 12.5, cursor: 'pointer', border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text },
                }, [h('option', { key: 'empty', value: '' }, '（未选择）')].concat(
                  rows.map((item) => h('option', { key: item.path, value: item.path }, item.name)))),
                h('button', {
                  type: 'button', onClick: () => pickRoleFile('lora', index), disabled: picking === 'lora:' + index,
                  className: 'tw-btn tw-ghost',
                  style: { padding: '5px 10px', borderRadius: 8, fontSize: 11.5, cursor: 'pointer', color: c.text },
                }, picking === 'lora:' + index ? '选择中…' : '选择文件…')),
              h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
                h('input', {
                  value: row.path || '',
                  onChange: (event) => {
                    const next = (draft.loras || []).slice()
                    next[index] = Object.assign({}, next[index], { path: event.target.value })
                    updateLoras(next)
                  },
                  placeholder: 'LoRA 绝对路径', title: row.path || '', style: pathInputStyle,
                }),
                h('input', {
                  value: String(row.strength === undefined ? 1 : row.strength),
                  inputMode: 'decimal', title: 'LoRA 强度',
                  onChange: (event) => {
                    const next = (draft.loras || []).slice()
                    next[index] = Object.assign({}, next[index], { strength: event.target.value })
                    updateLoras(next)
                  },
                  style: Object.assign({ width: 70 }, localInput),
                }),
                h('select', {
                  value: row.apply || 'fold', title: '应用方式',
                  onChange: (event) => {
                    const next = (draft.loras || []).slice()
                    next[index] = Object.assign({}, next[index], { apply: event.target.value })
                    updateLoras(next)
                  },
                  style: { padding: '5px 8px', borderRadius: 8, fontSize: 11.5, color: c.text, background: c.layer1, border: '1px solid ' + c.borderStrong },
                }, ['fold', 'branch', 'ref'].map((value) => h('option', { key: value, value }, value))),
                h('div', { style: { flex: 1 } }),
                h('button', {
                  type: 'button', onClick: () => updateLoras((draft.loras || []).filter((_, i) => i !== index)),
                  className: 'tw-btn tw-ghost', style: { padding: '4px 8px', borderRadius: 7, fontSize: 11, cursor: 'pointer', color: c.error },
                }, '移除')))
            })
          : h('div', { style: { fontSize: 11.5, color: c.text2 } }, '无'),
        ((validation && validation.loras) || []).filter((item) => item.state !== 'ok').map((item, index) =>
          h('div', { key: 'lora-error-' + index, style: { fontSize: 11, color: c.error } },
            (item.message || 'LoRA 无效') + '：' + pathName(item.path || ''))),
        )

      const paramSection = pageId === 'upscale'
        ? null
        : (pageId === 'remake' || pageId === 'scene')
          ? h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.7, padding: '8px 10px', borderRadius: 8, background: c.layer2 } },
              '人物替换 / 场景替换的采样参数使用官方固定值；这里只配置模型文件。')
          : h('div', { style: { display: 'grid', gap: 10 } },
              h('div', { style: { fontSize: 12.5, fontWeight: 600, color: c.text } }, '采样参数（保存在这个版本里）'),
              h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 } },
                field('采样方式', h('select', {
                  value: draft.params.sampler || '',
                  onChange: (event) => setParam('sampler', event.target.value),
                  style: localInput,
                }, MODEL_SAMPLERS.map((name) => h('option', { key: name, value: name }, name || '默认')))),
                field('步数', h('input', {
                  value: draft.params.steps || '', inputMode: 'numeric', placeholder: '默认',
                  onChange: (event) => setParam('steps', event.target.value), style: localInput,
                })),
                field('CFG', h('input', {
                  value: draft.params.cfg || '', inputMode: 'decimal', placeholder: '默认',
                  onChange: (event) => setParam('cfg', event.target.value), style: localInput,
                })),
                field('shift（视频/音频）', h('input', {
                  value: draft.params.shift || '', placeholder: '例如 12/3',
                  onChange: (event) => setParam('shift', event.target.value), style: localInput,
                }))),
              field('knots（递减并以 0 结尾）', h('input', {
                value: draft.params.knots || '', placeholder: '1.0,0.9,...,0.0',
                onChange: (event) => setParam('knots', event.target.value), style: localInput,
              })),
              h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12, color: c.text2, cursor: 'pointer' } },
                h('input', {
                  type: 'checkbox', checked: (draft.params.spark || 'on') !== 'off',
                  onChange: (event) => setParam('spark', event.target.checked ? 'on' : 'off'),
                }), '加速开关（spark）'))

      const migrationRow = pendingMigration
        ? h('label', {
            style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: c.warn, cursor: 'pointer' },
          },
          h('input', {
            type: 'checkbox', checked: Boolean(confirmMigration),
            onChange: (event) => { setConfirmMigration(event.target.checked); setDirty(true); setNotice('') },
          }), '旧配置已迁移，我已核对这个版本的文件和参数，确认使用')
        : null
      const confirmRows = confirmable.length
        ? h('div', { style: { display: 'grid', gap: 6, padding: '8px 10px', borderRadius: 8, border: '1px solid color-mix(in srgb, ' + c.warn + ' 40%, transparent)', background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)' } },
            h('div', { style: { fontSize: 12, color: c.warn, fontWeight: 600 } }, '请确认这些无法从文件名确认角色的文件：'),
            confirmable.map((item) => h('label', {
              key: 'confirm-' + item.role,
              style: { display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 11.5, color: c.text2, lineHeight: 1.6, cursor: 'pointer' },
            },
            h('input', {
              type: 'checkbox',
              checked: Boolean(confirmRoles[item.role]),
              onChange: (event) => {
                setConfirmRoles((prev) => Object.assign({}, prev, { [item.role]: event.target.checked }))
                setDirty(true)
              },
            }),
            h('span', null, (MODEL_ROLE_LABELS[item.role] || item.roleLabel || item.role) + '：' + (item.message || '无法确认角色') + ' — ' + (item.path || '')))))
        : null
      const issueRows = h('div', { style: { display: 'grid', gap: 5 } },
        errors.map((item, index) => h('div', { key: 'err-' + index, style: { fontSize: 11.5, color: c.error, lineHeight: 1.6 } },
          '✕ ' + (MODEL_ROLE_LABELS[item.role] || item.roleLabel || item.role) + '：' + item.message)),
        warnings.map((item, index) => h('div', { key: 'warn-' + index, style: { fontSize: 11.5, color: c.warn, lineHeight: 1.6 } },
          '! ' + (MODEL_ROLE_LABELS[item.role] || item.roleLabel || item.role) + '：' + item.message)))

      return h('div', {
        style: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 10002, display: 'grid', placeItems: 'center' },
        onClick: (event) => { if (event.target === event.currentTarget) requestClose() },
      },
      h('section', { className: 'tw-card tw-form', style: modalStyle },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
          h('div', { style: { fontSize: 14, fontWeight: 600 } }, (data.label || '') + ' · 模型配置'),
          h('div', { style: { flex: 1 } }),
          h('button', {
            type: 'button', onClick: requestClose, title: '关闭',
            style: { border: 'none', background: 'transparent', color: c.text2, fontSize: 15, cursor: 'pointer', padding: 4, lineHeight: 1 },
          }, '✕')),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(160px, 1fr) minmax(180px, 1fr)', gap: 10 } },
          field('版本名称', h('input', {
            value: draft.name || '',
            onChange: (event) => touch(Object.assign({}, draft, { name: event.target.value })),
            style: localInput,
          })),
          field('版本类型', h('select', {
            value: draft.kind,
            onChange: (event) => changeKind(event.target.value),
            disabled: kinds.length <= 1,
            style: localInput,
          }, kinds.map((kind) => h('option', { key: kind.id, value: kind.id }, kind.label))))),
        workRunning
          ? h('div', {
              style: {
                fontSize: 11.5, color: c.warn, padding: '7px 9px', borderRadius: 8,
                background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)',
                border: '1px solid color-mix(in srgb, ' + c.warn + ' 35%, transparent)', lineHeight: 1.6,
              },
            }, '当前有任务运行：可以编辑或保存未激活的版本；新的版本不会自动设为当前，当前激活的版本要等任务结束后才能修改。')
          : null,
        h('div', { style: { display: 'grid', gap: 10 } }, roles.map((item) => roleField(item))),
        migrationRow,
        errors.length || warnings.length ? issueRows : null,
        confirmRows,
        loraSection,
        paramSection,
        notice || error
          ? h('div', {
              style: {
                fontSize: 11.5, color: error ? c.error : c.text2,
                padding: '7px 9px', borderRadius: 8, background: c.layer2,
              },
            }, error || notice)
          : null,
        validation && !validation.ok && !errors.length && !confirmRows && !pendingMigration
          ? h('div', { style: { fontSize: 11.5, color: c.text2 } }, '配置未通过检查；请保存后再查看具体问题。')
          : null,
        h('div', {
          style: {
            display: 'flex', gap: 10, justifyContent: 'flex-end', borderTop: '1px solid ' + c.border,
            paddingTop: 12, paddingBottom: 2, position: 'sticky', bottom: 0, background: c.layer1, zIndex: 2, marginTop: 2,
          },
        },
        button('关闭', requestClose, { disabled: saving }),
        button(saving ? '保存中…' : '保存并检查', save, { primary: true, disabled: saving }))))
    }

    function PreflightModal({ preflight, onClose, onOpenConfig }) {
      const details = (preflight && preflight.details) || {}
      const errors = Array.isArray(details.errors) ? details.errors : []
      const confirmRequired = Array.isArray(details.confirmRequired) ? details.confirmRequired : []
      const warnings = Array.isArray(details.warnings) ? details.warnings : []
      const label = (item) => MODEL_ROLE_LABELS[item.role] || item.roleLabel || item.role || ''
      return h('div', {
        className: 'tw-panel-overlay',
        style: { background: 'rgba(0,0,0,0.55)', zIndex: 10003, display: 'grid', placeItems: 'center', padding: 18 },
        onClick: (event) => { if (event.target === event.currentTarget) onClose() },
      },
      h('section', {
        className: 'tw-card tw-form',
        style: { padding: 18, display: 'grid', gap: 12, width: 'min(700px, 100%)', maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box' },
      },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
        h('div', { style: { fontSize: 14, fontWeight: 600 } }, '模型配置检查未通过'),
        h('div', { style: { flex: 1 } }),
        h('button', {
          type: 'button', onClick: onClose, title: '关闭',
          style: { border: 'none', background: 'transparent', color: c.text2, fontSize: 15, cursor: 'pointer', padding: 4, lineHeight: 1 },
        }, '✕')),
      h('div', { style: { fontSize: 12, color: c.text2, lineHeight: 1.7 } },
        '当前功能还没有满足启动条件。请打开对应版本的配置，补齐、修正或确认文件后再试。'),
      details.migrationPending
        ? h('div', { style: { fontSize: 12, color: c.warn } }, '旧配置已经迁移，还需要在版本配置里确认。')
        : null,
      errors.length
        ? h('div', { style: { display: 'grid', gap: 5 } },
            errors.map((item, index) => h('div', { key: 'pf-err-' + index, style: { fontSize: 12, color: c.error, lineHeight: 1.6 } },
              '✕ ' + label(item) + '：' + (item.message || '文件不可用'))))
        : null,
      confirmRequired.length
        ? h('div', { style: { display: 'grid', gap: 5 } },
            confirmRequired.map((item, index) => h('div', { key: 'pf-confirm-' + index, style: { fontSize: 12, color: c.warn, lineHeight: 1.6 } },
              '! ' + label(item) + '：' + (item.message || '需要确认') + ' — ' + (item.path || ''))))
        : null,
      warnings.length
        ? h('div', { style: { display: 'grid', gap: 5 } },
            warnings.map((item, index) => h('div', { key: 'pf-warn-' + index, style: { fontSize: 11.5, color: c.text2, lineHeight: 1.6 } },
              '· ' + label(item) + '：' + item.message)))
        : null,
      h('div', { style: { display: 'flex', gap: 10, justifyContent: 'flex-end' } },
        button('关闭', onClose),
        onOpenConfig ? button('打开配置', () => onOpenConfig(preflight.pageId, preflight.versionId), {
          primary: true, disabled: !preflight.pageId,
        }) : null)))
    }

    function ModelNavTab({ id, label, active, pageId, pageInfo, busy, workRunning, onSetTab, onActivate, onOpenConfig, onNewVersion, panelRef }) {
      const [open, setOpen] = React.useState(false)
      const [menuPos, setMenuPos] = React.useState(null)
      const wrapRef = React.useRef(null)
      const versionRef = React.useRef(null)
      React.useEffect(() => {
        if (!open) return undefined
        const closeOnOutside = (event) => {
          if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false)
        }
        const closeOnEscape = (event) => { if (event.key === 'Escape') setOpen(false) }
        const closeOnScroll = (event) => {
          if (wrapRef.current && wrapRef.current.contains(event.target)) return
          setOpen(false)
        }
        const closeOnResize = () => setOpen(false)
        document.addEventListener('mousedown', closeOnOutside)
        document.addEventListener('keydown', closeOnEscape)
        document.addEventListener('scroll', closeOnScroll, true)
        window.addEventListener('resize', closeOnResize)
        return () => {
          document.removeEventListener('mousedown', closeOnOutside)
          document.removeEventListener('keydown', closeOnEscape)
          document.removeEventListener('scroll', closeOnScroll, true)
          window.removeEventListener('resize', closeOnResize)
        }
      }, [open])
      React.useEffect(() => { if (!active) setOpen(false) }, [active])

      if (!active || !pageId || !pageInfo) {
        return h('button', {
          type: 'button', onClick: () => onSetTab(id),
          className: 'tw-nav-tab' + (active ? ' is-active' : ''),
          'aria-current': active ? 'page' : undefined,
          title: label,
        }, label)
      }

      const versions = (pageInfo && pageInfo.versions) || []
      const currentVersion = versions.find((item) => item.id === pageInfo.activeVersionId) || null
      const summary = (pageInfo && pageInfo.summary) || {}
      const versionName = (currentVersion && currentVersion.name) || summary.versionName || '未配置'
      const attention = summary.migrationPending || summary.visibleOk === false
      const attentionTitle = summary.migrationPending ? '旧配置已迁移，需要确认' : '当前模型配置需要检查'
      const selectVersion = (versionId) => {
        setOpen(false)
        if (versionId === pageInfo.activeVersionId) return
        onActivate(pageId, versionId)
      }
      const openConfig = (versionId) => {
        setOpen(false)
        onOpenConfig(pageId, versionId)
      }
      const addVersion = () => {
        setOpen(false)
        onNewVersion(pageId)
      }
      const toggleMenu = () => {
        if (open) {
          setOpen(false)
          return
        }
        const button = versionRef.current
        if (button) {
          const rect = button.getBoundingClientRect()
          const panelEl = panelRef && panelRef.current
          const panel = panelEl ? panelEl.getBoundingClientRect() : {
            top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight,
            width: window.innerWidth, height: window.innerHeight,
          }
          const margin = 8
          const width = Math.max(180, Math.min(300, panel.width - margin * 2))
          const left = Math.min(
            Math.max(rect.left, panel.left + margin),
            Math.max(panel.left + margin, panel.right - width - margin))
          let top = rect.bottom + 6
          let maxHeight = panel.bottom - top - 16
          if (maxHeight < 160) {
            top = Math.max(panel.top + 8, panel.bottom - 176)
            maxHeight = panel.bottom - top - 16
          }
          maxHeight = Math.max(120, maxHeight)
          setMenuPos({
            position: 'fixed', top, left, right: 'auto',
            width, minWidth: 0, maxWidth: 'none',
            maxHeight, overflowY: 'auto',
          })
        } else {
          setMenuPos(null)
        }
        setOpen(true)
      }

      return h('div', { ref: wrapRef, className: 'tw-nav-pair' },
        h('button', {
          type: 'button', className: 'tw-nav-tab is-active',
          onClick: () => { setOpen(false); onSetTab(id) },
          'aria-current': 'page',
          title: label,
        }, label),
        h('button', {
          ref: versionRef,
          type: 'button', className: 'tw-nav-version', onClick: toggleMenu,
          'aria-haspopup': 'menu', 'aria-expanded': open,
          'aria-label': '切换' + label + '的模型版本：' + versionName,
          title: '模型版本：' + versionName + '；点击切换或修改模型配置',
        },
        attention ? h('span', { className: 'tw-nav-warn', title: attentionTitle }) : null,
        h('span', { className: 'tw-nav-version-name' }, versionName),
        h('span', { className: 'tw-nav-chevron', 'aria-hidden': 'true' })),
        open ? h('div', { className: 'tw-menu', role: 'menu', style: menuPos || undefined },
          h('div', { className: 'tw-menu-head' }, '模型版本'),
          versions.length
            ? versions.map((version) => h('button', {
                key: version.id, type: 'button', role: 'menuitemradio',
                'aria-checked': version.id === pageInfo.activeVersionId,
                className: 'tw-menu-item' + (version.id === pageInfo.activeVersionId ? ' is-current' : ''),
                disabled: Boolean(busy || workRunning) && version.id !== pageInfo.activeVersionId,
                onClick: () => selectVersion(version.id),
                title: version.name,
              },
              h('span', { className: 'tw-menu-check' }, version.id === pageInfo.activeVersionId ? '✓' : ''),
              h('span', { className: 'tw-menu-name' }, version.name),
              version.kind === 'latent' ? h('span', { className: 'tw-cfg-pill latent' }, '二采') : null,
              version.id === pageInfo.activeVersionId ? h('span', { className: 'tw-cfg-pill ok' }, '当前') : null,
              version.migrationPending ? h('span', { className: 'tw-menu-pill' }, '待确认') : null))
            : h('div', { className: 'tw-menu-note' }, '还没有模型版本'),
          workRunning ? h('div', { className: 'tw-menu-note' }, '任务运行中，暂不能切换版本；可以继续查看或修改模型配置。') : null,
          h('div', { className: 'tw-menu-sep' }),
          h('button', {
            type: 'button', className: 'tw-menu-item', role: 'menuitem',
            onClick: () => openConfig(pageInfo.activeVersionId || ''),
          }, '修改模型配置…'),
          h('button', {
            type: 'button', className: 'tw-menu-item', role: 'menuitem',
            onClick: addVersion,
          }, '＋ 新增模型版本'))
        : null)
    }

    function EngineModelBar({ tab, pages, engine, busy, workRunning, onSwitch }) {
      const pageId = MODEL_PAGE_FOR_TAB[tab]
      const functionInfo = FUNCTION_BY_TAB[tab] || null
      const status = (engine && engine.status) || 'stopped'
      const starting = status === 'starting'
      const ready = status === 'ready'
      const renderBar = (label, currentLabel, stateText, tone, switchButton, currentTitle) => h('div', {
        className: 'tw-engine-model',
      },
      h('span', { className: 'tw-engine-model-label' }, label),
      h('strong', {
        className: 'tw-engine-model-current',
        title: currentTitle || currentLabel,
      }, currentLabel),
      h('span', { className: 'tw-engine-model-session', title: stateText },
        h('span', { className: 'tw-engine-model-state', style: { background: tone } }),
        h('span', { className: 'tw-engine-model-status' }, stateText)),
      switchButton || null)

      const isModelPage = Boolean(pageId && pageId !== 'upscale')
      if (!isModelPage) {
      const tabLabel = tab === 'outputs' ? '视频库'
        : (tab === 'images' ? '图片库' : (tab === 'logs' ? '引擎日志' : (MODEL_PAGE_LABELS[pageId] || '当前功能')))
        const viewLabel = pageId ? '当前功能' : '当前页签'
        let tone = c.idle
        let stateText = tab === 'upscale' ? '超分不需要启动生成引擎' : '引擎未启动'
        if (starting) {
          tone = c.warn
          stateText = '引擎启动中…'
        } else if (ready) {
          if (tab === 'upscale') {
            tone = c.warn
            stateText = '开始超分前请先停止生成引擎'
          } else {
            tone = c.ok
            const sessionInfo = engineSessionText(pages, engine)
            stateText = sessionInfo.text
              ? '引擎正在使用：' + sessionInfo.text + (engine && engine.parked ? ' · 显存已释放' : '')
              : (engine && engine.parked ? '引擎就绪 · 显存已释放' : '引擎就绪')
          }
        } else if (status === 'error' && tab !== 'upscale') {
          tone = c.error
          stateText = '引擎出错'
        }
        return renderBar(viewLabel, tabLabel, stateText, tone, null, viewLabel + '：' + tabLabel)
      }

      const info = pageEngineMatch(pageId, pages, engine)
      if (!info) {
        const pageLabel = (functionInfo && functionInfo.label) || MODEL_PAGE_LABELS[pageId] || pageId
        let tone = c.idle
        let stateText = '正在读取模型配置…'
        if (status === 'error') { tone = c.error; stateText = '引擎出错' }
        else if (ready) { tone = c.ok; stateText = '引擎就绪' }
        else if (starting) { tone = c.warn; stateText = '引擎启动中…' }
        return renderBar('当前模型', pageLabel + ' · 正在读取…', stateText, tone, null)
      }

      const needsConfig = pageModelNeedsConfig(info.page)
      const migrationPending = Boolean(info.summary.migrationPending)
      let tone = needsConfig ? (migrationPending ? c.warn : c.error) : c.idle
      let stateText = needsConfig
        ? (migrationPending ? '旧配置待确认 · 请修改并确认' : '模型配置未完成 · 请先完成配置')
        : '引擎未启动 · 提交时自动启动'
      if (starting) {
        tone = c.warn
        stateText = '引擎启动中…'
      } else if (needsConfig) {
        tone = migrationPending ? c.warn : c.error
        stateText = migrationPending ? '旧配置待确认 · 请修改并确认' : '模型配置未完成 · 请先完成配置'
      } else if (info.ready) {
        if (info.matches) {
          tone = c.ok
          stateText = '引擎已加载此模型'
        } else if (info.stale) {
          tone = c.warn
          stateText = '引擎加载的是这个版本的旧配置'
        } else {
          tone = c.warn
          stateText = info.engineModel ? '引擎正在使用：' + info.engineModel : '引擎正在使用未知模型'
        }
      } else if (status === 'error') {
        tone = c.error
        stateText = '引擎出错'
      }
      const showSwitch = info.ready && !info.matches && !info.starting && !needsConfig
      const currentLabel = functionInfo
        ? functionInfo.label + ' · ' + info.versionName : info.currentLabel
      return renderBar('当前模型', currentLabel, stateText, tone,
        showSwitch && onSwitch
          ? h('button', {
              type: 'button', className: 'tw-file-btn', disabled: Boolean(busy || workRunning),
              title: workRunning ? '当前有任务运行，完成后再切换引擎' : '切换到当前功能的模型',
              onClick: () => onSwitch(pageId),
              style: { padding: '4px 9px', fontSize: 11.5 },
            }, '切换并重启')
          : null)
    }

    function SubmitEngineHint({ pageId, taskLabel, pages, engine, workRunning }) {
      const info = pageId ? pageEngineMatch(pageId, pages, engine) : null
      const taskName = taskLabel || (info && info.pageLabel)
        || (pageId ? (MODEL_PAGE_LABELS[pageId] || pageId) : '')
      let tone = 'idle'
      let headline = '正在读取模型配置…'
      let meta = '请稍候'
      if (info) {
        const inUse = info.engineModel || '其他模型'
        const taskMeta = '当前任务：' + taskName
        if (pageModelNeedsConfig(info.page)) {
          const migration = Boolean(info.summary.migrationPending)
          tone = migration ? 'warn' : 'error'
          headline = migration ? '旧配置待确认，暂时不能提交' : '模型配置未通过，暂时不能提交'
          meta = taskMeta + ' · 请先点上方「修改模型配置」' + (migration ? '并确认' : '')
        } else if (info.status === 'error') {
          tone = 'error'
          headline = '引擎出错，请先查看「引擎日志」再提交'
          meta = taskMeta
        } else if (info.starting) {
          tone = 'warn'
          headline = '引擎正在启动，提交后会继续等待'
          meta = taskMeta + ' · 引擎启动中'
        } else if (workRunning && !(info.ready && info.matches)) {
          tone = 'warn'
          headline = info.ready
            ? '当前有任务正在运行，完成后再切换引擎'
            : '当前有任务正在运行，完成后再启动或切换引擎'
          meta = taskMeta + ' · 引擎' + (info.ready ? '正在使用：' + inUse : '未启动')
        } else if (info.ready) {
          if (info.matches) {
            tone = 'ok'
            headline = '引擎已加载此配置，可直接提交'
            meta = taskMeta + ' · 引擎正在使用：' + (info.engineModel || inUse)
          } else if (info.stale) {
            tone = 'warn'
            headline = '提交任务将重启引擎加载最新配置，需要等待几秒'
            meta = taskMeta + ' · 引擎加载的是该版本的旧配置'
          } else {
            tone = 'warn'
            headline = '提交任务将切换并重启引擎，需要等待几秒'
            meta = taskMeta + ' · 引擎正在使用：' + inUse
          }
        } else {
          headline = '提交任务将启动引擎，需要等待几秒'
          meta = taskMeta + ' · 引擎未启动'
        }
      }
      const fullText = meta ? headline + '。' + meta : headline
      return h('div', {
        className: 'tw-submit-hint' + (tone === 'idle' ? '' : ' is-' + tone),
        title: fullText,
        'aria-label': fullText,
      },
      h('span', { className: 'tw-submit-hint-dot' }),
      h('span', { className: 'tw-submit-hint-text' },
        h('span', { className: 'tw-submit-hint-main' }, headline),
        h('span', { className: 'tw-submit-hint-meta' }, meta)))
    }

    function EngineStartControl({ pageId, functionId, pages, engine, busy, workRunning, onStart, onChooseVersion, onConfigure, panelRef }) {
      const [open, setOpen] = React.useState(false)
      const [groupFunction, setGroupFunction] = React.useState(functionId || 'fl')
      const [menuPos, setMenuPos] = React.useState(null)
      const wrapRef = React.useRef(null)
      React.useEffect(() => {
        if (!open) return undefined
        const onPointer = (event) => {
          if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false)
        }
        const onKey = (event) => { if (event.key === 'Escape') setOpen(false) }
        const onScroll = (event) => {
          if (wrapRef.current && wrapRef.current.contains(event.target)) return
          setOpen(false)
        }
        const onResize = () => setOpen(false)
        document.addEventListener('mousedown', onPointer)
        document.addEventListener('keydown', onKey)
        document.addEventListener('scroll', onScroll, true)
        window.addEventListener('resize', onResize)
        let observer = null
        const panel = panelRef && panelRef.current
        if (panel && typeof ResizeObserver === 'function') {
          const panelWidth = panel.clientWidth
          const panelHeight = panel.clientHeight
          observer = new ResizeObserver(() => {
            const current = panelRef && panelRef.current
            if (!current) return
            if (current.clientWidth !== panelWidth || current.clientHeight !== panelHeight) setOpen(false)
          })
          observer.observe(panel)
        }
        return () => {
          document.removeEventListener('mousedown', onPointer)
          document.removeEventListener('keydown', onKey)
          document.removeEventListener('scroll', onScroll, true)
          window.removeEventListener('resize', onResize)
          if (observer) observer.disconnect()
        }
      }, [open, panelRef])

      const page = pages && pages[pageId]
      const currentFunction = FUNCTION_BY_ID[functionId] || null
      const pageLabel = (currentFunction && currentFunction.label)
        || (page && page.label) || MODEL_PAGE_LABELS[pageId] || pageId || '当前功能'
      const versionName = page && page.summary && page.summary.versionName
        ? page.summary.versionName : '未配置'
      const currentLabel = pageLabel + ' · ' + versionName
      const starting = Boolean(engine && engine.status === 'starting')
      const blocked = Boolean(busy || starting || workRunning)
      const needsConfig = pageModelNeedsConfig(page)
      const blockReason = starting ? '引擎正在启动'
        : (busy ? '正在处理其他操作'
          : (workRunning ? '当前有任务在运行，完成后再启动或切换引擎' : ''))
      const mainTitle = blockReason || (needsConfig
        ? '打开模型配置，补全当前功能的模型文件'
        : '使用当前功能选中的模型版本启动引擎')
      const pickerTitle = blockReason || '选择要启动的功能和模型版本（当前：' + currentLabel + '）'
      const positionMenu = () => {
        const trigger = wrapRef.current
        if (!trigger) return null
        const triggerRect = trigger.getBoundingClientRect()
        const panelEl = panelRef && panelRef.current
        const panel = panelEl ? panelEl.getBoundingClientRect() : {
          top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight,
          width: window.innerWidth, height: window.innerHeight,
        }
        const margin = 8
        const gap = 6
        const width = Math.max(160, Math.min(320, panel.width - margin * 2))
        const left = Math.min(
          Math.max(triggerRect.right - width, panel.left + margin),
          Math.max(panel.left + margin, panel.right - width - margin))
        const below = Math.max(0, panel.bottom - triggerRect.bottom - gap - margin)
        const above = Math.max(0, triggerRect.top - panel.top - gap - margin)
        const openUp = below < 220 && above > below
        const paneHeight = Math.max(80, Math.min(520, (openUp ? above : below) - 16))
        return {
          width, left, openUp, paneHeight,
          top: openUp ? null : triggerRect.bottom + gap,
          bottom: openUp ? window.innerHeight - triggerRect.top + gap : null,
        }
      }
      const toggleMenu = () => {
        if (!open) {
          setGroupFunction(functionId || 'fl')
          setMenuPos(positionMenu())
        }
        setOpen((value) => !value)
      }
      const menuStyle = menuPos ? Object.assign({
        position: 'fixed', left: menuPos.left, width: menuPos.width,
        maxWidth: menuPos.width, minWidth: 0, right: 'auto',
      }, menuPos.openUp
        ? { top: 'auto', bottom: menuPos.bottom }
        : { top: menuPos.top, bottom: 'auto' }) : undefined
      const submenuFunction = FUNCTION_BY_ID[groupFunction] || START_FUNCTIONS[0]
      const submenuPageId = submenuFunction.pageId
      const submenuMeta = pages && pages[submenuPageId]
      const submenuUpscale = submenuFunction.id === 'upscale'
      const submenuPageLabel = submenuFunction.label
      const submenuHead = submenuUpscale
        ? '超分 · 模型配置'
        : (submenuPageLabel + ' · 模型版本')
      const submenuVersions = submenuMeta && Array.isArray(submenuMeta.versions)
        ? submenuMeta.versions : []
      const versionRow = (version) => h('button', {
        key: submenuFunction.id + ':' + version.id,
        type: 'button', role: 'menuitem',
        className: 'tw-menu-item'
          + (submenuMeta && submenuMeta.activeVersionId === version.id ? ' is-current' : ''),
        disabled: blocked,
        'aria-label': submenuPageLabel + ' · ' + version.name
          + (submenuMeta && submenuMeta.activeVersionId === version.id ? '，当前版本' : '')
          + (version.migrationPending ? '，待确认' : ''),
        title: submenuUpscale
          ? '选择超分功能 · ' + version.name + '（不需要启动引擎）'
          : '选择 ' + submenuPageLabel + ' · ' + version.name + '（不会自动启动）',
        onClick: () => {
          if (blocked) return
          setOpen(false)
          onChooseVersion(submenuFunction.id, version.id)
        },
      },
      h('span', { className: 'tw-menu-check' },
        submenuMeta && submenuMeta.activeVersionId === version.id ? '✓' : ''),
      h('span', { className: 'tw-menu-name' }, version.name),
      version.kind === 'latent' ? h('span', { className: 'tw-cfg-pill latent' }, '二采') : null,
      version.migrationPending
        ? h('span', { className: 'tw-menu-pill' }, '待确认') : null);
      return h('div', { ref: wrapRef, className: 'tw-start-pair' },
        h('button', {
          type: 'button', className: 'tw-start-main', disabled: blocked,
          title: mainTitle,
          onClick: () => {
            if (blocked) return
            setOpen(false)
            if (needsConfig) {
              if (onConfigure) onConfigure(pageId)
              return
            }
            onStart(pageId, false)
          },
        }, starting ? '引擎启动中…' : (needsConfig ? '先完成模型配置' : '启动当前功能引擎')),
        h('button', {
          type: 'button', className: 'tw-start-pick', disabled: blocked,
          'aria-haspopup': 'menu', 'aria-expanded': open,
          'aria-label': '选择功能和模型版本',
          title: pickerTitle,
          onClick: toggleMenu,
        },
        h('span', { className: 'tw-start-pick-label' }, currentLabel),
        h('span', { className: 'tw-nav-chevron', 'aria-hidden': 'true' })),
        open ? h('div', {
          className: 'tw-menu tw-menu-cascade', role: 'menu', style: menuStyle,
        },
          h('div', {
            className: 'tw-menu-pane tw-menu-pages',
            style: menuPos ? { maxHeight: menuPos.paneHeight + 'px' } : undefined,
          },
            h('div', { className: 'tw-menu-head' }, '功能选择'),
            START_FUNCTIONS.map((item) => h('button', {
              key: item.id, type: 'button', role: 'menuitem',
              className: 'tw-menu-item' + (item.id === groupFunction ? ' is-open' : ''),
              'aria-haspopup': 'menu',
              'aria-expanded': item.id === groupFunction,
              title: '查看 ' + item.label + ' 的模型版本',
              onClick: () => setGroupFunction(item.id),
            },
            h('span', { className: 'tw-menu-name' }, item.label),
            h('span', { className: 'tw-menu-arrow', 'aria-hidden': 'true' }, '›')))
          ),
          h('div', {
            className: 'tw-menu-pane tw-menu-versions',
            style: menuPos ? { maxHeight: menuPos.paneHeight + 'px' } : undefined,
          },
            h('div', { className: 'tw-menu-head' }, submenuHead),
            submenuVersions.length
              ? submenuVersions.map((version) => versionRow(version))
              : h('div', { className: 'tw-menu-note' }, '还没有模型版本'),
            submenuUpscale ? h('button', {
              type: 'button', role: 'menuitem', className: 'tw-menu-item', disabled: blocked,
              title: '打开超分模型配置',
              onClick: () => {
                if (blocked) return
                setOpen(false)
                if (onConfigure) onConfigure('upscale', true)
              },
            },
            h('span', { className: 'tw-menu-check' }, ''),
            h('span', { className: 'tw-menu-name' }, '修改超分模型配置…')) : null,
            h('div', { className: 'tw-menu-note' }, submenuUpscale
              ? '无需启动引擎；选版本只切功能。'
              : '选版本不启动，选好后点启动按钮。'),
            workRunning ? h('div', { className: 'tw-menu-note' },
              '任务运行中，暂不能切换。') : null
          )
        ) : null)
    }

    function ModelConfigModal({ initialPageId, initialVersionId, startNew, startKind, workRunning, fromHome, onClose, onChanged, onSaved }) {
      const [pageId, setPageId] = React.useState(initialPageId || 'fl')
      const [data, setData] = React.useState(null)
      const [draft, setDraft] = React.useState(null)
      const [validation, setValidation] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [loadError, setLoadError] = React.useState('')
      const [saving, setSaving] = React.useState(false)
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [dirty, setDirty] = React.useState(false)
      const [confirmRoles, setConfirmRoles] = React.useState({})
      const [confirmMigration, setConfirmMigration] = React.useState(false)
      const [picking, setPicking] = React.useState('')
      const [confirmDialog, setConfirmDialog] = React.useState(null)
      const initialSelectionRef = React.useRef(startNew
        ? { mode: 'new', kind: startKind || '' }
        : { mode: 'existing', versionId: initialVersionId || '' })
      const lastSelectionRef = React.useRef(initialSelectionRef.current)
      const seqRef = React.useRef(0)
      const autoActivateRef = React.useRef(Boolean(startNew))

      function runWithDiscard(action) {
        if (!dirty) {
          action()
          return
        }
        setConfirmDialog({
          title: '有未保存的修改',
          detail: '放弃当前修改并继续？',
          confirmLabel: '放弃并继续',
          onConfirm: () => {
            setConfirmDialog(null)
            action()
          },
          onCancel: () => setConfirmDialog(null),
        })
      }

      function resetTransient() {
        setDirty(false)
        setError('')
        setNotice('')
        setConfirmRoles({})
        setConfirmMigration(false)
      }

      function makeNewDraft(pageData, kind, targetPageId) {
        const defaults = (pageData.defaults && pageData.defaults[kind]) || {}
        return {
          id: '', name: '', kind,
          files: Object.fromEntries(editorFileRoles(targetPageId, kind).map((item) => [item.role, ''])),
          loras: [],
          params: Object.assign({}, defaults.params || {}),
          latentPlan: '',
          latentCustomSteps: '',
          latentRecipe: '',
          scheduleMode: '',
          confirmations: {},
          migrationPending: false,
        }
      }

      function loadExistingVersion(versionId) {
        if (!data) return false
        const versions = data.versions || []
        const version = versions.find((item) => item.id === versionId)
          || versions.find((item) => item.id === data.activeVersionId)
          || versions[0]
        if (!version) return false
        const copy = JSON.parse(JSON.stringify(version))
        delete copy.validation
        setDraft(copy)
        setValidation(version.validation || null)
        resetTransient()
        return true
      }

      async function fetchPage(targetPage, selection) {
        const seq = ++seqRef.current
        lastSelectionRef.current = selection || { mode: 'existing', versionId: '' }
        setPageId(targetPage)
        setLoading(true)
        setLoadError('')
        setData(null)
        setDraft(null)
        setValidation(null)
        resetTransient()
        try {
          const payload = await call('GET', '/model-config?page=' + encodeURIComponent(targetPage))
          if (seq !== seqRef.current) return
          setData(payload)
          if (selection && selection.mode === 'new') {
            const requestedKind = (payload.kinds || []).find((item) => item.id === selection.kind)
            const kind = requestedKind ? selection.kind
              : ((payload.kinds && payload.kinds[0] && payload.kinds[0].id) || 'standard')
            setDraft(makeNewDraft(payload, kind, targetPage))
            setValidation(null)
            autoActivateRef.current = true
          } else {
            autoActivateRef.current = false
            const versions = payload.versions || []
            const version = versions.find((item) => item.id === (selection && selection.versionId))
              || versions.find((item) => item.id === payload.activeVersionId)
              || versions[0]
            if (version) {
              const copy = JSON.parse(JSON.stringify(version))
              delete copy.validation
              setDraft(copy)
              setValidation(version.validation || null)
            } else {
              setLoadError('这个功能还没有可编辑的模型版本')
            }
          }
          setLoading(false)
        } catch (err) {
          if (seq !== seqRef.current) return
          setLoadError(String((err && err.message) || err))
          setLoading(false)
        }
      }

      function switchPage(nextPageId) {
        if (saving || !nextPageId || nextPageId === pageId) return
        runWithDiscard(() => {
          autoActivateRef.current = false
          fetchPage(nextPageId, { mode: 'existing', versionId: '' })
        })
      }

      function selectExisting(versionId) {
        if (saving) return
        if (draft && draft.id === versionId) return
        runWithDiscard(() => {
          autoActivateRef.current = false
          if (!loadExistingVersion(versionId)) setError('这个版本已不存在，请重新选择。')
        })
      }

      function selectNewVersion() {
        if (saving || !data || (draft && !draft.id)) return
        runWithDiscard(() => {
          const kind = (data.kinds && data.kinds[0] && data.kinds[0].id) || 'standard'
          autoActivateRef.current = true
          setDraft(makeNewDraft(data, kind, pageId))
          setValidation(null)
          resetTransient()
        })
      }

      function cancelNewVersion() {
        if (saving) return
        runWithDiscard(() => {
          autoActivateRef.current = false
          if (!data || !loadExistingVersion(data.activeVersionId)) setError('取消新增失败，请重试。')
        })
      }

      function touch(next) {
        setDraft(next)
        setDirty(true)
        setValidation(null)
        setConfirmRoles({})
        setConfirmMigration(false)
        setError('')
        setNotice('')
      }

      function setFile(role, value) {
        const files = Object.assign({}, draft.files, { [role]: value })
        touch(Object.assign({}, draft, { files }))
      }

      function setDwdStep(step) {
        const current = String((draft.files && draft.files.dwdAdapter) || '')
        const next = replaceDwdStepPath(current, step)
        if (!next) {
          setError('请先在“模型文件”里选择 DWD Adapter（文件名需包含 2step 或 4step），再切换 2 步 / 4 步。')
          setNotice('')
          return
        }
        if (next !== current) setFile('dwdAdapter', next)
      }

      function changeKind(kind) {
        const files = Object.assign({}, draft.files)
        for (const item of editorFileRoles(pageId, kind)) {
          if (files[item.role] === undefined) files[item.role] = ''
        }
        const params = Object.assign({}, draft.params)
        const defaults = (data.defaults && data.defaults[kind] && data.defaults[kind].params) || {}
        if (kind === 'dwd') {
          for (const [key, value] of Object.entries(defaults)) if (!params[key]) params[key] = value
        }
        if (kind === 'latent') {
          if (draft.kind !== 'latent') {
            delete params.steps
            delete params.knots
            delete params.sampler
            delete params.shift
          }
          for (const [key, value] of Object.entries(defaults)) params[key] = value
        }
        touch(Object.assign({}, draft, {
          kind, files, params,
          latentPlan: '',
          latentCustomSteps: '',
          latentRecipe: '',
          scheduleMode: '',
        }))
      }

      function setParam(key, value) {
        touch(Object.assign({}, draft, { params: Object.assign({}, draft.params, { [key]: value }) }))
      }

      function setLatentPlan(plan) {
        touch(Object.assign({}, draft, { latentPlan: plan }))
      }

      function setLatentCustomSteps(value) {
        touch(Object.assign({}, draft, { latentCustomSteps: value }))
      }

      function setLatentRecipe(recipe) {
        const params = Object.assign({}, draft.params)
        if (recipe === 'pika') {
          for (const key of ['steps', 'knots', 'sampler', 'cfg', 'shift']) delete params[key]
        }
        touch(Object.assign({}, draft, {
          latentRecipe: recipe,
          latentPlan: recipe === 'pika' ? '6' : '',
          latentCustomSteps: '',
          params,
        }))
      }

      function setScheduleMode(mode) {
        const params = Object.assign({}, draft.params)
        if (mode === 'sigma') delete params.steps
        if (mode === 'steps') delete params.knots
        touch(Object.assign({}, draft, { scheduleMode: mode, params }))
      }

      function updateLoras(next) {
        touch(Object.assign({}, draft, { loras: next }))
      }

      async function pickRoleFile(role, index) {
        if (saving) return
        const key = role + ':' + (index === undefined ? '' : index)
        setPicking(key)
        setError('')
        try {
          const current = role === 'lora'
            ? String((draft.loras && draft.loras[index] && draft.loras[index].path) || '')
            : String((draft.files && draft.files[role]) || '')
          const out = await call('POST', '/pick-file', { kind: 'safetensors', current })
          if (out && out.path) {
            if (role === 'lora') {
              const rows = (draft.loras || []).slice()
              rows[index] = Object.assign({}, rows[index], { path: out.path })
              updateLoras(rows)
            } else {
              setFile(role, out.path)
            }
          } else if (out && out.error) {
            setError(String(out.error))
          }
        } catch (err) {
          setError(String((err && err.message) || err))
        } finally {
          setPicking('')
        }
      }

      function savePayload(name) {
        const roles = editorFileRoles(pageId, draft.kind)
        const files = Object.assign({}, draft.files)
        for (const item of roles) if (typeof files[item.role] !== 'string') files[item.role] = ''
        const version = Object.assign({}, draft, { name, files })
        if (version.kind === 'latent') {
          version.params = Object.assign({}, version.params)
          delete version.params.steps
          if (version.latentRecipe === 'pika') {
            version.latentPlan = '6'
            version.latentCustomSteps = ''
            for (const key of ['knots', 'sampler', 'cfg', 'shift']) delete version.params[key]
          }
        }
        if ((pageId === 'fl' || pageId === 'ref') && version.kind === 'standard') {
          version.params = Object.assign({}, version.params)
          if (version.scheduleMode === 'sigma') {
            delete version.params.steps
          }
          if (version.scheduleMode === 'steps') {
            delete version.params.knots
          }
        }
        if ((pageId === 'fl' || pageId === 'ref') && version.kind === 'pika') {
          version.params = Object.assign({}, version.params)
          for (const key of ['steps', 'knots', 'sampler', 'cfg', 'shift']) {
            delete version.params[key]
          }
          version.scheduleMode = ''
        }
        delete version.validation
        delete version.confirmations
        return {
          page: pageId,
          version,
          confirmRoles: Object.keys(confirmRoles).filter((role) => confirmRoles[role]),
          confirmMigration,
          activate: false,
        }
      }

      function issueSummary(validation) {
        const lines = []
        if (!validation) return lines
        if (validation.migrationPending) lines.push('- 旧配置迁移尚未确认')
        for (const error of validation.errors || []) {
          lines.push('- ' + (error.roleLabel || error.role || '模型文件') + '：' + (error.message || '未通过检查'))
        }
        for (const item of validation.confirmRequired || []) {
          lines.push('- ' + (item.roleLabel || item.role || '模型文件') + '：需要确认使用这个文件')
        }
        if (!lines.length && validation.loraOk === false) lines.push('- LoRA 文件未通过检查')
        if (!lines.length) lines.push('- 模型配置未通过检查')
        if (lines.length > 8) return lines.slice(0, 8).concat(['- 还有更多问题，请返回修改查看完整列表。'])
        return lines
      }

      function applySavedResult(out) {
        const saved = (out && out.version) || {}
        if (!saved.id) throw new Error('保存失败：Host 没有返回版本 ID')
        const nextValidation = saved.validation || null
        const savedEntry = Object.assign({}, saved, { validation: nextValidation })
        const nextDraft = JSON.parse(JSON.stringify(saved))
        delete nextDraft.validation
        setDraft(nextDraft)
        setValidation(nextValidation)
        setData((prev) => {
          if (!prev) return prev
          const versions = (prev.versions || []).slice()
          const index = versions.findIndex((item) => item.id === savedEntry.id)
          if (index >= 0) versions[index] = savedEntry
          else versions.push(savedEntry)
          return Object.assign({}, prev, {
            versions,
            activeVersionId: (out && out.activeVersionId) || prev.activeVersionId,
          })
        })
        setDirty(false)
        setConfirmRoles({})
        setConfirmMigration(false)
        return { nextDraft, nextValidation }
      }

      async function commitSave(body) {
        setSaving(true)
        setError('')
        setNotice('')
        try {
          const out = await call('POST', '/model-config/save', body)
          const { nextDraft, nextValidation } = applySavedResult(out)
          if (nextValidation && nextValidation.ok) {
            let activated = false
            let activateError = ''
            const wantsAutoActivate = autoActivateRef.current
            if (wantsAutoActivate && !workRunning && nextDraft.id) {
              try {
                await call('POST', '/model-config/active', { page: pageId, versionId: nextDraft.id })
                activated = true
                autoActivateRef.current = false
                setData((prev) => (prev ? Object.assign({}, prev, { activeVersionId: nextDraft.id }) : prev))
              } catch (activeErr) {
                activateError = String((activeErr && activeErr.message) || activeErr)
              }
            }
            if (activateError) {
              setError('已保存，但设为当前版本失败：' + activateError)
              setNotice('配置已保存，之后可以在这个功能点「设为当前」。')
              setSaving(false)
              if (onChanged) await Promise.resolve(onChanged())
              return
            }
            if (onChanged) await Promise.resolve(onChanged())
            if (onSaved) {
              onSaved(
                activated ? '模型配置已保存，并设为当前版本。'
                  : (wantsAutoActivate && workRunning ? '模型配置已保存；当前有任务在运行，稍后可设为当前版本。' : '模型配置已保存。'),
                c.ok)
            }
            setSaving(false)
            onClose()
            return
          }
          setSaving(false)
          if (onChanged) await Promise.resolve(onChanged())
          setError('模型配置未通过检查，未保存；请修正后再试。')
          setNotice('')
        } catch (err) {
          setSaving(false)
          setError(String((err && err.message) || err))
        }
      }

      async function save() {
        if (!draft || saving) return
        const name = String(draft.name || '').trim()
        if (!name) {
          setError('请先填写模型版本名称，例如 Pika H3 或 Pi-H3 1.5（DWD）。')
          setNotice('')
          return
        }
        const latentRecipe = draft.kind === 'latent' ? String(draft.latentRecipe || '') : ''
        if (draft.kind === 'latent') {
          if (!['pika', 'h3'].includes(latentRecipe)) {
            setError('请先选择二采配方：Pika 二采或其他 H3 二采。')
            setNotice('')
            return
          }
        }
        if (draft.kind === 'latent' && latentRecipe === 'h3') {
          const plan = String(draft.latentPlan || '')
          if (!['6', '8', 'custom'].includes(plan)) {
            setError('请先选择二采总步数方案：6步二采、8步二采或自定义。')
            setNotice('')
            return
          }
          if (plan === 'custom') {
            const raw = String(draft.latentCustomSteps === undefined || draft.latentCustomSteps === null
              ? '' : draft.latentCustomSteps).trim()
            const value = Number(raw)
            if (!/^\d+$/.test(raw) || !Number.isInteger(value)
              || value < 2 || value > 2147483647) {
              setError('自定义二采总步数必须是 2 到 2147483647 的整数。')
              setNotice('')
              return
            }
          }
        }
        if ((pageId === 'fl' || pageId === 'ref') && draft.kind === 'standard') {
          const mode = String(draft.scheduleMode || '')
          if (!['steps', 'sigma'].includes(mode)) {
            setError('请先选择调度方案：按步数或手动 Sigma。')
            setNotice('')
            return
          }
          if (mode === 'steps') {
            const raw = String(draft.params && draft.params.steps !== undefined
              && draft.params.steps !== null ? draft.params.steps : '').trim()
            const value = Number(raw)
            if (!/^\d+$/.test(raw) || !Number.isInteger(value) || value < 1 || value > 2147483647) {
              setError('按步数调度需要填写步数，且必须是 1 到 2147483647 的整数。')
              setNotice('')
              return
            }
          }
          if (mode === 'sigma' && !String((draft.params && draft.params.knots) || '').trim()) {
            setError('手动 Sigma 需要填写 Sigma 值列表。')
            setNotice('')
            return
          }
        }
        const needsPikaLora = draft.kind === 'pika' || latentRecipe === 'pika'
        if ((pageId === 'fl' || pageId === 'ref') && needsPikaLora
          && !(draft.loras || []).some((item) => /pika/i.test(pathName(item && item.path)))) {
          setError((draft.kind === 'pika' ? 'Pika H3' : 'Pika 二采')
            + ' 需要至少一个文件名包含 Pika 的 LoRA。')
          setNotice('')
          return
        }
        const body = savePayload(name)
        setSaving(true)
        setError('')
        setNotice('')
        try {
          const checked = await call('POST', '/model-config/check', body)
          const checkValidation = checked && checked.version && checked.version.validation
          if (checkValidation && !checkValidation.ok) {
            setValidation(checkValidation)
            setSaving(false)
            setError('模型配置未通过检查，本次没有保存；请补齐必填项或修正错误后再保存。')
            setNotice('')
            return
          }
          await commitSave(body)
        } catch (err) {
          setSaving(false)
          setError(String((err && err.message) || err))
        }
      }

      async function makeActive() {
        if (!draft || !draft.id || saving || dirty || workRunning) return
        if (!validation || !validation.ok) {
          setError('配置检查通过后才能设为当前版本。')
          return
        }
        setSaving(true)
        setError('')
        setNotice('')
        try {
          await call('POST', '/model-config/active', { page: pageId, versionId: draft.id })
          autoActivateRef.current = false
          setData((prev) => (prev ? Object.assign({}, prev, { activeVersionId: draft.id }) : prev))
          setNotice('已设为当前版本。')
          if (onChanged) onChanged()
        } catch (err) {
          setError(String((err && err.message) || err))
        } finally {
          setSaving(false)
        }
      }

      async function deleteCurrentVersionNow(versionId) {
        if (!versionId || saving || dirty || workRunning) return
        setSaving(true)
        setError('')
        setNotice('')
        try {
          await call('POST', '/model-config/delete', { page: pageId, versionId })
          autoActivateRef.current = false
          if (onChanged) onChanged()
          await fetchPage(pageId, { mode: 'existing', versionId: '' })
          setNotice('已删除版本。')
        } catch (err) {
          setError(String((err && err.message) || err))
        } finally {
          setSaving(false)
        }
      }

      function deleteCurrentVersion() {
        if (!draft || !draft.id || saving || dirty || workRunning) return
        if (!data || (data.versions || []).length <= 1) return
        if (draft.id === data.activeVersionId) return
        const target = draft
        setConfirmDialog({
          title: '删除模型版本',
          detail: '删除「' + (target.name || '未命名') + '」？\n\n只会删除配置，磁盘上的模型文件不会删除。',
          confirmLabel: '删除版本',
          onConfirm: () => {
            setConfirmDialog(null)
            deleteCurrentVersionNow(target.id)
          },
          onCancel: () => setConfirmDialog(null),
        })
      }

      function requestClose() {
        if (saving) return
        runWithDiscard(onClose)
      }

      function shell(content, footer) {
        return h('div', {
          className: 'tw-cfg-overlay',
          onClick: (event) => { if (event.target === event.currentTarget) requestClose() },
        },
        h('section', { className: 'tw-cfg-card tw-form' },
          h('div', { className: 'tw-cfg-head' },
            h('div', { style: { minWidth: 0, flex: 1 } },
              h('div', { className: 'tw-cfg-title' }, '模型配置'),
              h('div', { className: 'tw-cfg-subtitle' },
                fromHome
                  ? '填写当前功能的模型版本；必填项未补齐时不能保存，可以返回模型配置主页。'
                  : '按 1 → 2 → 3 选择功能和模型版本，再填写文件路径；保存后会检查文件。')),
            h('button', {
              type: 'button', className: 'tw-cfg-close', onClick: requestClose,
              disabled: saving, title: '关闭',
            }, '✕')),
          h('div', { className: 'tw-cfg-body' }, ...(Array.isArray(content) ? content : [content])),
          footer ? h('div', { className: 'tw-cfg-foot' }, footer) : null),
        confirmDialog ? h(ConfirmDialog, {
          title: confirmDialog.title,
          detail: confirmDialog.detail,
          confirmLabel: confirmDialog.confirmLabel,
          cancelLabel: confirmDialog.cancelLabel,
          onConfirm: confirmDialog.onConfirm,
          onCancel: confirmDialog.onCancel,
        }) : null
      )
      }

      React.useEffect(() => {
        fetchPage(initialPageId || 'fl', initialSelectionRef.current)
        return () => { seqRef.current += 1 }
      }, [])

      if (loading) {
        return shell(h('div', { className: 'tw-cfg-note', style: { padding: '16px 0' } }, '正在读取模型配置…'),
          h('div', { className: 'tw-cfg-actions', style: { marginLeft: 'auto' } },
            button(fromHome ? '返回模型配置' : '关闭', requestClose, { disabled: saving })))
      }
      if (loadError && !data) {
        return shell(h('div', { className: 'tw-cfg-error' }, loadError),
          h('div', { className: 'tw-cfg-actions', style: { marginLeft: 'auto' } },
            button('重试', () => fetchPage(pageId, lastSelectionRef.current), {}),
            button(fromHome ? '返回模型配置' : '关闭', requestClose, {})))
      }
      if (!data || !draft) {
        return shell(h('div', { className: 'tw-cfg-error' }, '没有可编辑的模型版本。'),
          h('div', { className: 'tw-cfg-actions', style: { marginLeft: 'auto' } },
            button(fromHome ? '返回模型配置' : '关闭', requestClose, {})))
      }

      const kinds = data.kinds || []
      const roles = editorFileRoles(pageId, draft.kind)
      const roleResults = (validation && validation.results) || {}
      const pendingMigration = Boolean(validation ? validation.migrationPending : draft.migrationPending)
      const confirmable = (validation && validation.confirmRequired) || []
      const errors = (validation && validation.errors) || []
      const warnings = (validation && validation.warnings) || []
      const loraErrors = ((validation && validation.loras) || []).filter((item) => item.state !== 'ok')
      const versions = data.versions || []
      const isNewDraft = !draft.id
      const pageLabel = MODEL_PAGE_LABELS[pageId] || data.label || pageId
      const latentRecipeValue = draft.kind === 'latent' ? String(draft.latentRecipe || '') : ''
      const latentPika = draft.kind === 'latent' && latentRecipeValue === 'pika'
      const latentH3 = draft.kind === 'latent' && latentRecipeValue === 'h3'
      const pikaLoRARequired = draft.kind === 'pika' || latentPika

      const messageClass = (result) => {
        if (!result) return 'tw-file-msg'
        return (result.state === 'confirm' || result.state === 'warning'
          || (result.state === 'ok' && result.warning))
          ? 'tw-file-msg warn'
          : 'tw-file-msg'
      }

      const candidates = data.candidates || {}
      const candidateRowsFor = (role, current) => {
        const list = ((candidates && candidates[role]) || []).slice()
        if (current && !list.some((row) => String(row.path).toLowerCase() === String(current).toLowerCase())) {
          list.unshift({ name: pathName(current) + '（当前）', path: current })
        }
        return list
      }
      const candidateSelect = (role, current, onChoose) => {
        const rows = candidateRowsFor(role, current)
        return h('select', {
          className: 'tw-select',
          value: rows.some((row) => String(row.path).toLowerCase() === String(current).toLowerCase()) ? current : '',
          disabled: saving,
          title: '从扫描结果中选择文件（也可以继续手动填写）',
          style: {
            width: '100%', padding: '0 26px 0 10px', borderRadius: 8, fontSize: 12,
            cursor: 'pointer', border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
          },
          onChange: (event) => onChoose(event.target.value),
        }, [h('option', { key: 'empty', value: '' },
          rows.length ? '从扫描结果选择（可选）' : '没有扫描到候选；可手动填写')].concat(
          rows.map((row) => h('option', { key: row.path, value: row.path }, row.name))))
      }

      const roleField = (item) => {
        const role = item.role
        const label = MODEL_ROLE_LABELS[role] || role
        const current = String((draft.files && draft.files[role]) || '')
        const result = roleResults[role]
        const resultMessage = result && (result.message || result.warning)
        return h('div', { key: 'role-' + role, className: 'tw-file-field' },
          h('div', { className: 'tw-file-label' },
            h('span', null, label),
            h('span', { className: 'tw-cfg-note' }, item.required ? '必需' : '可选')),
          candidateSelect(role, current, (value) => setFile(role, value)),
          (pageId === 'imgedit' || pageId === 'repaint') && role === 'videoVae'
            ? h('div', { style: { fontSize: 11, color: c.text2, lineHeight: 1.6 } },
                '图生图/改图需要视频 VAE 来编码参考图；只做纯文字生图可以留空。')
            : null,
          h('div', { className: 'tw-file-row' },
            h('input', {
              className: 'tw-file-input',
              value: current,
              placeholder: item.required ? '输入完整路径' : '可留空',
              title: current,
              disabled: saving,
              onChange: (event) => setFile(role, event.target.value),
            }),
            h('button', {
              type: 'button', className: 'tw-file-btn',
              disabled: saving || picking === role + ':',
              onClick: () => pickRoleFile(role),
              style: { padding: '7px 11px' },
            }, picking === role + ':' ? '选择中…' : '选择文件')),
          resultMessage
            ? h('div', { className: messageClass(result) }, resultMessage)
            : null,
          (pageId === 'image' || pageId === 'imgedit') && role === 'checkpoint'
            ? h('div', { style: { fontSize: 11, color: c.warn, lineHeight: 1.6 } },
                '提醒：NVFP4 H3-Image 主模型只能用 Tela 支持清单里的 Sfumato 版本；普通 ComfyUI / Comfy-Org NVFP4 H3-Image 主模型不能用于 Tela。')
            : null)
      }

      const loraList = draft.loras || []
      const loraVariantHint = pageId === 'fl' || pageId === 'ref'
        ? '请确认文件变体与当前页面匹配：首尾帧用 FL2VA，参考图用 Ref2VA（LoRA 变体不会自动拦截）。'
        : ''
      const loraSection = pageId === 'upscale' ? null : h('div', { className: 'tw-cfg-section' },
        h('div', { className: 'tw-cfg-section-head' },
          h('div', { className: 'tw-cfg-section-title' }, pikaLoRARequired ? 'LoRA（至少一个 Pika）' : 'LoRA（可选）'),
          h('div', { className: 'tw-cfg-section-hint' }, pikaLoRARequired
            ? 'Pika 配方需要至少一个文件名包含 Pika 的 LoRA；其它 LoRA 可以继续添加。' + loraVariantHint
            : '每个 LoRA 单独填写路径；不需要就留空。' + loraVariantHint),
          h('button', {
            type: 'button', className: 'tw-file-btn', disabled: saving,
            onClick: () => updateLoras(loraList.concat([{ path: '', strength: 1, apply: 'fold' }])),
          }, '＋ 添加 LoRA')),
        loraList.length
          ? loraList.map((row, index) => h('div', { key: 'lora-' + index, className: 'tw-lora-card' },
              candidateSelect('lora', row.path || '', (value) => {
                const next = loraList.slice()
                next[index] = Object.assign({}, next[index], { path: value })
                updateLoras(next)
              }),
              h('div', { className: 'tw-lora-row' },
                h('input', {
                  className: 'tw-file-input', value: row.path || '',
                  placeholder: 'LoRA 完整路径', title: row.path || '',
                  disabled: saving,
                  onChange: (event) => {
                    const next = loraList.slice()
                    next[index] = Object.assign({}, next[index], { path: event.target.value })
                    updateLoras(next)
                  },
                }),
                h('button', {
                  type: 'button', className: 'tw-file-btn',
                  disabled: saving || picking === 'lora:' + index,
                  onClick: () => pickRoleFile('lora', index),
                }, picking === 'lora:' + index ? '选择中…' : '选择文件')),
              h('div', { className: 'tw-lora-row' },
                h('span', { className: 'tw-cfg-note' }, '强度'),
                h('input', {
                  className: 'tw-lora-control', value: String(row.strength === undefined ? 1 : row.strength),
                  inputMode: 'decimal', title: 'LoRA 强度', disabled: saving,
                  onChange: (event) => {
                    const next = loraList.slice()
                    next[index] = Object.assign({}, next[index], { strength: event.target.value })
                    updateLoras(next)
                  },
                }),
                h('span', { className: 'tw-cfg-note' }, '应用'),
                h('select', {
                  className: 'tw-lora-control', value: row.apply || 'fold', title: '应用方式',
                  disabled: saving, style: { width: 92 },
                  onChange: (event) => {
                    const next = loraList.slice()
                    next[index] = Object.assign({}, next[index], { apply: event.target.value })
                    updateLoras(next)
                  },
                }, ['fold', 'branch', 'ref'].map((value) => h('option', { key: value, value }, value))),
                h('span', { style: { flex: 1 } }),
                h('button', {
                  type: 'button', className: 'tw-file-btn',
                  style: { color: c.error }, disabled: saving,
                  onClick: () => updateLoras(loraList.filter((_, i) => i !== index)),
                }, '移除'))))
            : h('div', { className: 'tw-cfg-note' }, '没有添加 LoRA。'),
        loraErrors.map((item, index) => h('div', { key: 'lora-error-' + index, className: 'tw-cfg-error' },
          (item.message || 'LoRA 无效') + '：' + pathName(item.path || ''))))

      const showParams = pageId === 'fl' || pageId === 'ref'
      const ordinaryH3 = showParams && draft.kind === 'standard'
      const pikaH3 = showParams && draft.kind === 'pika'
      const scheduleMode = String(draft.scheduleMode || '')
      const standardModeReady = !ordinaryH3 || ['steps', 'sigma'].includes(scheduleMode)
      const dwdAdapterName = pathName(draft.files && draft.files.dwdAdapter).toLowerCase()
      const dwdMatch = /(\d+)[\s_-]*step/.exec(dwdAdapterName)
      const dwdSteps = dwdMatch && Number(dwdMatch[1]) >= 1 && Number(dwdMatch[1]) <= 64
        ? Number(dwdMatch[1]) : 0
      const dwdAdapterText = String((draft.files && draft.files.dwdAdapter) || '')
      const dwdStepSwitchable = Boolean(dwdAdapterText) && /(\d+)[\s_-]*step/i.test(dwdAdapterName)
      const dwdChoice = (step, label) => h('label', {
        key: 'dwd-step-' + step,
        style: {
          display: 'inline-flex', alignItems: 'center', gap: 6,
          cursor: 'pointer', color: c.text, fontSize: 12.5,
          opacity: saving || !dwdStepSwitchable ? 0.55 : 1,
        },
      },
      h('input', {
        type: 'radio', name: 'tw-dwd-step', value: String(step),
        checked: dwdSteps === Number(step), disabled: saving || !dwdStepSwitchable,
        accentColor: c.brand,
        onChange: () => setDwdStep(step),
      }), h('span', null, label))
      const PIKA_DEFAULT_SIGMA = '1.0, 0.972973, 0.923077, 0.8, 0.571429, 0.333333, 0.0'
      const hideStepField = draft.kind === 'latent' || draft.kind === 'dwd' || draft.kind === 'pika'
        || (ordinaryH3 && scheduleMode !== 'steps')
      const stepHint = draft.kind === 'latent'
        ? (latentPika
          ? 'Pika 二采：固定使用 Tela 默认 Pika 6步，不需要填写步数或 Sigma'
          : (latentH3
            ? '二采总步数由上方方案决定；不需要覆盖默认值时留空即可'
            : '请先选择二采配方'))
        : (draft.kind === 'dwd'
          ? 'Pi-H3 1.5（DWD）：只选择 2 步或 4 步，其它采样参数固定'
          : (draft.kind === 'pika'
            ? 'Pika H3：固定使用 Tela 默认 Pika 6步，不需要填写步数或 Sigma'
            : (ordinaryH3
              ? (scheduleMode === 'steps'
                ? '按步数：Tela 按步数和 shift 生成调度，步数必填'
                : (scheduleMode === 'sigma'
                  ? '手动 Sigma：按下方 Sigma 运行，步数由列表长度决定'
                  : '请先选择调度方案'))
              : '不需要覆盖默认值时留空即可')))
      const scheduleModeHint = scheduleMode === 'steps'
        ? '适合其他 H3 或没有固定 Sigma 的 LoRA；必须填写步数。'
        : (scheduleMode === 'sigma'
          ? '适合自带 Sigma 列表的 LoRA 或 H3 底模；请填写下方 Sigma 值。'
          : 'Pika LoRA 版本请使用 Pika H3 类型；其他 H3 请选择按步数或手动 Sigma。')
      const scheduleModeSection = ordinaryH3 ? h('div', { style: { display: 'grid', gap: 6 } },
        field('调度方案（必选）', h('select', {
          className: 'tw-cfg-select', value: scheduleMode, disabled: saving,
          onChange: (event) => setScheduleMode(event.target.value),
        }, [
          h('option', { key: 'blank', value: '' }, '请选择调度方案'),
          h('option', { key: 'steps', value: 'steps' }, '按步数'),
          h('option', { key: 'sigma', value: 'sigma' }, '手动 Sigma'),
        ])),
        h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } }, scheduleModeHint)) : null
      const scheduleFieldGrid = h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 } },
        field(draft.kind === 'dwd'
          ? '采样方式（Pi-H3 DWD 使用 piflow）'
          : '采样方式（不填使用默认值 lcm）', h('select', {
          className: 'tw-cfg-select', value: draft.params.sampler || '', disabled: saving,
          onChange: (event) => setParam('sampler', event.target.value),
        }, MODEL_SAMPLERS.map((name) => h('option', { key: name, value: name }, name || '默认（lcm）')))),
        hideStepField ? null : field(scheduleMode === 'steps'
          ? '步数（必填；Tela 按步数和 shift 生成）'
          : '步数（不填使用 Tela 默认值）', h('input', {
            className: 'tw-cfg-input', value: draft.params.steps || '', inputMode: 'numeric',
            disabled: saving,
            onChange: (event) => setParam('steps', event.target.value),
          })),
        field('CFG（不填使用默认值 1.0）', h('input', {
          className: 'tw-cfg-input', value: draft.params.cfg || '', inputMode: 'decimal',
          disabled: saving,
          onChange: (event) => setParam('cfg', event.target.value),
        })),
        field('shift（视频 / 音频，不填使用默认值 12/3）', h('input', {
          className: 'tw-cfg-input', value: draft.params.shift || '',
          disabled: saving,
          onChange: (event) => setParam('shift', event.target.value),
        })))
      const sparkField = h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12, color: c.text2, cursor: 'pointer' } },
        h('input', {
          type: 'checkbox', checked: (draft.params.spark || 'on') !== 'off',
          disabled: saving, accentColor: c.brand,
          onChange: (event) => setParam('spark', event.target.checked ? 'on' : 'off'),
        }), '加速开关（spark）')
      const dwdStepBlock = h('div', { style: { display: 'grid', gap: 8 } },
        field('DWD 步数方案', h('div', { style: { display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' } },
          dwdChoice('2', '2 步（2step）'),
          dwdChoice('4', '4 步（4step）'))),
        h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
          dwdStepSwitchable
            ? '切换步数会自动把 DWD Adapter 路径替换成对应的 2step / 4step 文件。'
            : '请先在“模型文件”里选择文件名包含 2step 或 4step 的 DWD Adapter。'),
        h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
          '固定配方：采样方式 piflow；步数 ' + (dwdSteps ? dwdSteps + ' 步（' + dwdSteps + 'step 适配器）' : '由适配器决定')
          + '；CFG 1.0；shift 12/3。'))
      const pikaScheduleBlock = h('div', { style: { display: 'grid', gap: 8 } },
        h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
          '固定调度：Tela 默认 Pika 6步；采样方式 lcm；步数 6；CFG 1.0；shift 12/3。'),
        h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
          '不需要填写步数、Sigma 或调度方案。更换底模或额外 LoRA 时仍使用同一套 Pika 调度。'))
      const pikaLatentScheduleBlock = h('div', { style: { display: 'grid', gap: 8 } },
        h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
          '固定调度：Tela 默认 Pika 6步；二采总步数 6；采样方式 lcm；CFG 1.0；shift 12/3。'),
        h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
          '不需要填写步数或 Sigma；潜空间放大器继续使用。'))
      const paramSection = showParams ? h('div', { className: 'tw-cfg-section' },
        h('div', { className: 'tw-cfg-section-head' },
          h('div', { className: 'tw-cfg-section-title' }, '调度'),
          h('div', { className: 'tw-cfg-section-hint' }, stepHint)),
        scheduleModeSection,
        ordinaryH3
          ? (standardModeReady ? scheduleFieldGrid : null)
          : (draft.kind === 'dwd'
            ? dwdStepBlock
            : (draft.kind === 'pika'
              ? pikaScheduleBlock
              : (draft.kind === 'latent'
                ? (latentPika ? pikaLatentScheduleBlock : (latentH3 ? scheduleFieldGrid : null))
                : scheduleFieldGrid))),
        sparkField
      ) : null
      const sigmaInput = h('input', {
        className: 'tw-cfg-input', value: draft.params.knots || '',
        disabled: saving,
        onChange: (event) => setParam('knots', event.target.value),
      })
      let sigmaSection = null
      if (showParams && pikaH3) {
        sigmaSection = h('div', { className: 'tw-cfg-section' },
          h('div', { className: 'tw-cfg-section-head' },
            h('div', { className: 'tw-cfg-section-title' }, 'Sigma 值'),
            h('div', { className: 'tw-cfg-section-hint' }, 'Pika 默认 6步')),
          h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
            '默认 Sigma：' + PIKA_DEFAULT_SIGMA + '。Pika H3 直接使用这套曲线，不需要填写。'))
      } else if (showParams && ordinaryH3) {
        if (scheduleMode === 'steps') {
          sigmaSection = h('div', { className: 'tw-cfg-section' },
            h('div', { className: 'tw-cfg-section-head' },
              h('div', { className: 'tw-cfg-section-title' }, 'Sigma 值'),
              h('div', { className: 'tw-cfg-section-hint' }, '按步数生成')),
            h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
              '当前调度方案按步数和 shift 生成 Sigma，不使用手填 Sigma。'
              + '要使用 LoRA 自带的固定 Sigma，请把调度方案改成「手动 Sigma」。'))
        } else if (scheduleMode === 'sigma') {
          sigmaSection = h('div', { className: 'tw-cfg-section' },
            h('div', { className: 'tw-cfg-section-head' },
              h('div', { className: 'tw-cfg-section-title' }, 'Sigma 值'),
              h('div', { className: 'tw-cfg-section-hint' }, '手动模式必填')),
            field('Sigma 值（手动模式必填）', sigmaInput),
            h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
              '用逗号分隔，数字从高到低、最后必须是 0。填写后步数由列表长度决定。'))
        } else {
          sigmaSection = h('div', { className: 'tw-cfg-section' },
            h('div', { className: 'tw-cfg-section-head' },
              h('div', { className: 'tw-cfg-section-title' }, 'Sigma 值')),
            h('div', { className: 'tw-cfg-note' }, '请先选择调度方案。'))
        }
      } else if (showParams && draft.kind === 'dwd') {
        sigmaSection = h('div', { className: 'tw-cfg-section' },
          h('div', { className: 'tw-cfg-section-head' },
            h('div', { className: 'tw-cfg-section-title' }, 'Sigma 值'),
            h('div', { className: 'tw-cfg-section-hint' }, '自动生成')),
          h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
            'Sigma 由 piflow 按 pi-H3 1.5 方案自动生成，不需要填写，也没有手动 Sigma 覆盖。'))
      } else if (showParams && latentPika) {
        sigmaSection = h('div', { className: 'tw-cfg-section' },
          h('div', { className: 'tw-cfg-section-head' },
            h('div', { className: 'tw-cfg-section-title' }, 'Sigma 值'),
            h('div', { className: 'tw-cfg-section-hint' }, 'Pika 默认 6步')),
          h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
            '默认 Sigma：' + PIKA_DEFAULT_SIGMA + '。Pika 二采直接使用这套曲线，不需要填写。'))
      } else if (showParams && latentH3) {
        sigmaSection = h('div', { className: 'tw-cfg-section' },
          h('div', { className: 'tw-cfg-section-head' },
            h('div', { className: 'tw-cfg-section-title' }, 'Sigma 值'),
            h('div', { className: 'tw-cfg-section-hint' }, '可留空')),
          field('Sigma 值（不填由 Tela 自动生成）', sigmaInput),
          h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7 } },
            '用逗号分隔，数字从高到低、最后必须是 0。留空时由 Tela 自动生成；'
            + '填写时数量必须等于上方总步数加一，否则不能保存。'))
      }

      const migrationRow = pendingMigration
        ? h('div', { className: 'tw-cfg-warning' },
            h('label', { style: { display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer' } },
              h('input', {
                type: 'checkbox', checked: Boolean(confirmMigration),
                disabled: saving, accentColor: c.brand,
                onChange: (event) => { setConfirmMigration(event.target.checked); setDirty(true); setNotice('') },
              }),
              h('span', null, '旧配置已迁移，我已核对这个版本的文件和参数，确认使用。')))
        : null

      const confirmRows = confirmable.length
        ? h('div', { className: 'tw-cfg-warning' },
            h('div', { style: { fontWeight: 600, marginBottom: 6 } }, '请确认这些无法从文件名判断角色的文件：'),
            confirmable.map((item) => h('label', {
              key: 'confirm-' + item.role,
              style: { display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 11.5, color: c.text2, lineHeight: 1.6, cursor: 'pointer', marginTop: 4 },
            },
            h('input', {
              type: 'checkbox', checked: Boolean(confirmRoles[item.role]),
              disabled: saving, accentColor: c.brand,
              onChange: (event) => {
                setConfirmRoles((prev) => Object.assign({}, prev, { [item.role]: event.target.checked }))
                setDirty(true)
              },
            }),
            h('span', null, (MODEL_ROLE_LABELS[item.role] || item.roleLabel || item.role) + '：' + (item.message || '无法确认角色') + ' — ' + (item.path || '')))))
        : null

      const issueRows = errors.length || warnings.length
        ? h('div', { className: 'tw-cfg-section' },
            h('div', { className: 'tw-cfg-section-title' }, '检查信息'),
            errors.map((item, index) => h('div', { key: 'err-' + index, className: 'tw-cfg-error' },
              '✕ ' + (MODEL_ROLE_LABELS[item.role] || item.roleLabel || item.role) + '：' + item.message)),
            warnings.map((item, index) => h('div', { key: 'warn-' + index, className: 'tw-cfg-note' },
              '! ' + (MODEL_ROLE_LABELS[item.role] || item.roleLabel || item.role) + '：' + item.message)))
        : null

      const pageLevel = h('div', { className: 'tw-cfg-level' },
        h('div', { className: 'tw-cfg-level-label' }, '1 · 选择功能'),
        h('div', { className: 'tw-cfg-pages' },
          MODEL_PAGES.map((page) => h('button', {
            key: page.id, type: 'button',
            className: 'tw-cfg-page' + (page.id === pageId ? ' is-active' : ''),
            disabled: saving,
            onClick: () => switchPage(page.id),
          }, page.label))))

      const versionLevel = h('div', { className: 'tw-cfg-level' },
        h('div', { className: 'tw-cfg-level-label' }, '2 · 选择模型版本'),
        h('div', { className: 'tw-cfg-versions' },
          versions.map((version) => h('button', {
            key: version.id, type: 'button',
            className: 'tw-cfg-version' + (draft.id === version.id ? ' is-selected' : ''),
            disabled: saving,
            title: version.name,
            onClick: () => selectExisting(version.id),
          },
          h('span', { className: 'tw-cfg-version-name' }, version.name),
          version.kind === 'latent' ? h('span', { className: 'tw-cfg-pill latent' }, '二采') : null,
          version.id === data.activeVersionId ? h('span', { className: 'tw-cfg-pill ok' }, '当前') : null,
          version.migrationPending ? h('span', { className: 'tw-cfg-pill warn' }, '待确认') : null)),
          isNewDraft
            ? h('div', { className: 'tw-cfg-version is-add is-selected' },
                h('span', { className: 'tw-cfg-version-name' }, draft.name || '新模型版本'),
                h('span', { className: 'tw-cfg-pill warn' }, '未保存'))
            : h('button', {
                type: 'button', className: 'tw-cfg-version is-add', disabled: saving,
                onClick: selectNewVersion,
              }, '＋ 新增模型版本')))

      const actions = []
      if (!fromHome) {
        if (isNewDraft) {
          actions.push(button('取消新增', cancelNewVersion, {
            disabled: saving, title: '放弃这个尚未保存的新版本',
          }))
        } else {
          if (draft.id !== data.activeVersionId) {
            actions.push(button('设为当前', makeActive, {
              disabled: saving || workRunning || dirty || !validation || !validation.ok,
              title: workRunning ? '任务运行中，完成后再切换当前版本'
                : (dirty ? '请先保存当前修改' : (validation && validation.ok ? '把当前版本设为功能正在使用的版本' : '检查通过后才能设为当前版本')),
            }))
          }
          if (versions.length > 1 && draft.id !== data.activeVersionId) {
            actions.push(button('删除版本', deleteCurrentVersion, {
              disabled: saving || workRunning || dirty,
              title: dirty ? '请先保存当前修改' : (workRunning ? '任务运行中，完成后再删除版本' : '删除这个模型版本（不会删除磁盘文件）'),
              style: {
                color: c.error,
                border: '1px solid color-mix(in srgb, ' + c.error + ' 55%, transparent)',
                background: 'transparent',
              },
            }))
          }
        }
      }

      const latentPlanValue = String(draft.latentPlan || '')
      const latentRecipeChoice = (value, label) => h('label', {
        key: 'latent-recipe-' + value,
        style: { display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: c.text, fontSize: 12.5 },
      },
      h('input', {
        type: 'radio', name: 'tw-latent-recipe', value,
        checked: latentRecipeValue === value, disabled: saving,
        accentColor: c.brand,
        onChange: () => setLatentRecipe(value),
      }), h('span', null, label))
      const latentRecipeHint = latentRecipeValue === 'pika'
        ? 'Pika 二采需要 Pika LoRA，固定使用 Tela 默认 Pika 6步；不用填写步数或采样参数。'
        : (latentRecipeValue === 'h3'
          ? '其他 H3 二采按下方总步数方案和采样参数运行。'
          : '必选：Pika LoRA 配方选 Pika 二采；其他配方选其他 H3 二采。')
      const latentRecipeSection = draft.kind === 'latent' ? h('div', { className: 'tw-cfg-section' },
        h('div', { className: 'tw-cfg-section-head' },
          h('div', { className: 'tw-cfg-section-title' }, '二采配方'),
          h('div', { className: 'tw-cfg-section-hint' }, '必填；决定二采调度方式')),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' } },
          latentRecipeChoice('pika', 'Pika 二采（固定 6步）'),
          latentRecipeChoice('h3', '其他 H3 二采（按步数 / Sigma）')),
        h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7, marginTop: 8 } }, latentRecipeHint))
        : null
      const planChoice = (value, label) => h('label', {
        key: 'latent-plan-' + value,
        style: { display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: c.text, fontSize: 12.5 },
      },
      h('input', {
        type: 'radio', name: 'tw-latent-plan', value,
        checked: latentPlanValue === value, disabled: saving,
        accentColor: c.brand,
        onChange: () => setLatentPlan(value),
      }), h('span', null, label))
      const latentPlanHint = latentPlanValue === '6'
        ? '总步数 6；下方调度留空时，Tela 会按步数和 shift 生成调度。'
        : (latentPlanValue === '8'
          ? '总步数设为 8。Tela 不会自动按 8步 LoRA 切换采样方案；如该 LoRA 需要专用采样器或 Sigma 值，请在下方按它的说明填写。'
          : (latentPlanValue === 'custom'
            ? '输入总步数（≥2）；下方调度可留空，Sigma 留空时 Tela 按总步数自动生成。'
            : '必选：请选择 6步二采、8步二采，或自定义总步数。'))
      const latentPlanSection = draft.kind === 'latent' && latentRecipeValue === 'h3' ? h('div', { className: 'tw-cfg-section' },
        h('div', { className: 'tw-cfg-section-head' },
          h('div', { className: 'tw-cfg-section-title' }, '二采总步数方案'),
          h('div', { className: 'tw-cfg-section-hint' }, '必填；生成页的一采/二采拆分以此总步数为准')),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' } },
          planChoice('6', '6步二采'),
          planChoice('8', '8步二采'),
          h('label', {
            key: 'latent-plan-custom',
            style: { display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: c.text, fontSize: 12.5 },
          },
          h('input', {
            type: 'radio', name: 'tw-latent-plan', value: 'custom',
            checked: latentPlanValue === 'custom', disabled: saving,
            accentColor: c.brand,
            onChange: () => setLatentPlan('custom'),
          }),
          h('span', null, '自定义'),
          h('input', {
            className: 'tw-cfg-input', value: draft.latentCustomSteps || '',
            inputMode: 'numeric', placeholder: '总步数',
            disabled: saving || latentPlanValue !== 'custom',
            style: { width: 92, display: 'inline-block' },
            'aria-label': '自定义二采总步数',
            onChange: (event) => setLatentCustomSteps(event.target.value),
          }))),
        h('div', { className: 'tw-cfg-note', style: { lineHeight: 1.7, marginTop: 8 } }, latentPlanHint))
        : null

      const body = [
        ...(fromHome ? [] : [pageLevel, versionLevel]),
        h('div', { className: 'tw-cfg-level' },
          h('div', { className: 'tw-cfg-level-label' }, '3 · 配置文件与参数'),
          h('div', { className: 'tw-cfg-toolbar' },
            h('div', { className: 'tw-cfg-toolbar-title' },
              h('span', null, pageLabel),
              h('span', { style: { opacity: 0.45 } }, '·'),
              h('strong', { title: draft.name || '' }, draft.name || (isNewDraft ? '新模型版本' : '未命名版本')),
              draft.id && draft.id === data.activeVersionId ? h('span', { className: 'tw-cfg-pill ok' }, '当前使用') : null,
              pendingMigration ? h('span', { className: 'tw-cfg-pill warn' }, '待确认') : null),
            h('div', { className: 'tw-cfg-actions' }, ...actions)),
          pageId === 'repaint'
            ? h('div', {
                className: 'tw-cfg-note',
                style: {
                  padding: '10px 12px', marginTop: 10, borderRadius: 8,
                  border: '1px solid ' + c.border, background: c.layer2, lineHeight: 1.75,
                },
              },
              h('div', { style: { color: c.text, fontWeight: 600 } }, '重绘模型说明'),
              h('div', null, '大模型：用 Ref2VA 主模型，不要选 H3-Image'),
              h('div', null, '图片 VAE：H3 图片 VAE，不要选视频或音频 VAE'),
              h('div', null, 'LoRA：官方建议用 Pika 的 Ref2VA 加速 LoRA，强度 1、应用选 fold'),
              h('div', null, '这些文件可直接复用「参考图」页和「文生图」页里的同款文件；采样参数保持当前官方默认'))
            : null,
          workRunning
            ? h('div', { className: 'tw-cfg-warning' }, '当前有任务运行：可以编辑或保存未激活的版本；当前使用中的版本要等任务结束后才能修改；新版本也不会自动设为当前。')
            : null,
          latentRecipeSection,
          latentPlanSection,
          h('div', { className: 'tw-cfg-section' },
            h('div', { className: 'tw-cfg-section-head' },
              h('div', { className: 'tw-cfg-section-title' }, '基本信息')),
            h('div', {
              style: {
                display: 'grid',
                gridTemplateColumns: kinds.length > 1 ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
                gap: 10,
              },
            },
            field('版本名称', h('input', {
        className: 'tw-cfg-input', value: draft.name || '', placeholder: '例如：Pika H3、Pi-H3 1.5（DWD）',
              disabled: saving, autoFocus: isNewDraft,
              onChange: (event) => touch(Object.assign({}, draft, { name: event.target.value })),
            })),
            kinds.length > 1 ? field('模型类型', h('select', {
              className: 'tw-cfg-select', value: draft.kind, disabled: saving,
              onChange: (event) => changeKind(event.target.value),
            }, kinds.map((kind) => h('option', { key: kind.id, value: kind.id }, kind.label)))) : null),
            kinds.length > 1
              ? h('div', { className: 'tw-cfg-note' }, draft.kind === 'dwd'
              ? 'Pi-H3 1.5（DWD）版本使用 DWD Adapter，不使用视频 VAE。'
                : (draft.kind === 'latent'
              ? '二采版本使用 Pika H3 / 其他 H3 的视频模型，并额外需要潜空间放大器；不使用 DWD Adapter。'
              : 'Pika H3 / 其他 H3 使用视频 VAE 和音频 VAE。'))
              : null),
          draft.kind === 'latent' ? h('div', {
            className: 'tw-cfg-note',
            style: {
              padding: '10px 12px', marginTop: 10, borderRadius: 8,
              border: '1px solid ' + c.border, background: c.layer2, lineHeight: 1.75,
            },
          },
            h('div', { style: { color: c.text, fontWeight: 600 } }, '二采使用建议'),
            h('div', null,
              h('span', { style: { color: c.ok, fontWeight: 600, marginRight: 6 } }, '可用'),
              '标准 H3 的首尾帧（文生、首帧、尾帧）和参考图（Ref2VA，含参考图/视频/音频），可搭配 Pika 或其它兼容 LoRA；按模型总步数自由拆分（一采 + 二采 = 总步数）；普通音频生成。'),
            h('div', null,
              h('span', { style: { color: c.error, fontWeight: 600, marginRight: 6 } }, '不可用'),
              'Pi-H3 1.5（DWD）、人物替换、场景替换、重绘/局部重绘、分窗长视频、文生图/改图、成品超分。'),
            h('div', { style: { color: c.text2 } },
              '总步数由上方「二采步数方案」决定；6步二采默认使用 Tela 的 Pika 6步 Sigma，8步二采需要和 8步 LoRA 的采样方案匹配（Tela 不会自动识别）。'),
            h('div', { style: { color: c.text2 } },
              '生成时选择一采/二采步数，二者相加必须等于总步数；每步 sigma 由 Tela 自动生成。潜空间放大器请选择 latent_upscale_models 目录下的 .safetensors；其它基础文件可选择本页 Pika 版本所使用的相同文件。'),
            h('div', { style: { color: c.text2 } },
              '二采是可选的模型类型；不需要时可以不创建、删除或改成其他类型。'))
            : null,
          h('div', { className: 'tw-cfg-section' },
            h('div', { className: 'tw-cfg-section-head' },
          h('div', { className: 'tw-cfg-section-title' }, '模型文件'),
          h('div', { className: 'tw-cfg-section-hint' }, '直接填写完整路径，或点右侧按钮选择文件'
            + (pageId === 'fl' || pageId === 'ref'
              ? '；请确认文件变体与当前页面匹配：首尾帧用 FL2VA，参考图用 Ref2VA' : ''))),
            roles.map((item) => roleField(item))),
          loraSection,
          paramSection,
          sigmaSection,
          migrationRow,
          confirmRows,
          issueRows,
        ),
      ]

      const footer = h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', width: '100%' } },
        h('span', {
          className: error ? 'tw-cfg-error' : 'tw-cfg-note',
          style: { flex: '1 1 240px' },
        },
        error || notice || (isNewDraft
          ? '保存并通过检查后，新版本会自动设为当前版本。'
          : '保存只更新当前版本；要切换功能正在使用的版本，请点「设为当前」或页签旁的版本按钮。')),
        button(fromHome ? '返回模型配置' : '关闭', requestClose, { disabled: saving }),
        button(saving ? '保存中…' : '保存并检查', save, { primary: true, disabled: saving }))

      return shell(body, footer)
    }

    function JobRow({ job, onSave, onPreview, onDiscard, onReveal, onContinue }) {
      const done = job.status === 'completed'
      const failed = job.status === 'failed'
      const tone = done ? c.ok : (failed ? c.error : c.brand)
      const clock = (ms) => {
        if (!ms) return '—'
        const d = new Date(ms)
        return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
          + ':' + String(d.getSeconds()).padStart(2, '0')
      }
      const elapsed = Math.round(job.elapsed || 0)
      const took = elapsed >= 60 ? Math.floor(elapsed / 60) + '分' + String(elapsed % 60).padStart(2, '0') + '秒' : elapsed + '秒'
      const actionButton = (label, onClick, tone) => h('button', {
        type: 'button', onClick, className: 'tw-btn tw-soft',
        style: {
          padding: '6px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
          whiteSpace: 'nowrap',
          border: '1px solid ' + (tone === 'primary' ? 'transparent' : 'transparent'),
          background: tone === 'primary' ? c.brand : undefined,
          color: tone === 'primary' ? 'var(--dsw-alias-bg-base)' : (tone === 'danger' ? c.error : c.text),
          fontWeight: tone === 'primary' ? 600 : 500,
        },
      }, label)
      // Two full-width lines: nothing is left floating in an empty middle column.
      return h('div', {
        className: 'tw-row',
        style: {
          display: 'grid', gap: 7, padding: '10px 12px',
          borderTop: '1px solid ' + c.border, borderRadius: 8,
        },
      },
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 } },
        h('div', {
          style: {
            flex: '1 1 auto', minWidth: 0,
            fontSize: 13, fontWeight: 500, color: c.text,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          },
        }, job.name || job.promptHead || job.id),
        h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: tone, flex: '0 0 auto' } },
          h('span', { style: { width: 6, height: 6, borderRadius: 999, background: tone, flex: '0 0 auto' } }),
          job.status === 'in_progress' ? '渲染中' : (done ? '完成' : (failed ? '失败' : '排队'))),
        job.status === 'queued' ? actionButton('取消', () => onDiscard(job.id), 'danger') : null,
        done && !job.savedTo ? actionButton('预览', () => onPreview(job), 'neutral') : null,
        done && !job.savedTo ? actionButton('保存', () => onSave(job.id), 'primary') : null,
        done && !job.savedTo ? actionButton('放弃', () => onDiscard(job.id), 'danger') : null,
        job.savedTo ? h('span', {
          style: {
            fontSize: 11, color: c.ok, whiteSpace: 'nowrap', flex: '0 0 auto',
            padding: '2px 8px', borderRadius: 999,
            background: 'color-mix(in srgb, ' + c.ok + ' 15%, transparent)',
            border: '1px solid color-mix(in srgb, ' + c.ok + ' 35%, transparent)',
          },
        }, '已保存') : null,
        job.savedTo ? actionButton('播放', () => onPreview(job), 'neutral') : null,
        job.savedTo ? actionButton('在文件夹中查看', () => onReveal(job), 'neutral') : null,
        job.savedTo ? actionButton('续首尾帧', () => onContinue(job.savedTo, 'fl'), 'neutral') : null,
        job.savedTo ? actionButton('续参考图', () => onContinue(job.savedTo, 'ref'), 'neutral') : null,
        failed ? actionButton('放弃', () => onDiscard(job.id), 'danger') : null),
      // Second line: facts on the left, the bar fills the rest, timings on the right.
      h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 } },
        // The facts line gets the flexible width so a long seed is never cut for
        // the sake of the bar; the bar itself stays a fixed, short block.
        h('div', {
          title: job.id,
          style: {
            flex: '1 1 auto', minWidth: 0,
            fontSize: 11, color: c.text2, fontFamily: mono,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          },
        }, [
          job.id.slice(0, 18),
          job.size,
          job.frames + ' 帧',
          job.seed ? '种子 ' + job.seed : null,
        ].filter(Boolean).join('  ·  ')),
        h('div', { style: { flex: '0 0 132px', display: 'grid', gap: 3 } },
          bar(job.progress, tone)),
        h('div', { style: { flex: '0 0 auto', fontSize: 10.5, color: c.text2, fontFamily: mono, whiteSpace: 'nowrap' } },
          Math.round(job.progress || 0) + '% · ' + took),
        h('div', { style: { flex: '0 0 auto', fontSize: 10.5, color: c.text2, fontFamily: mono, whiteSpace: 'nowrap' } },
          clock(job.createdAt) + (done && job.completedAt ? ' → ' + clock(job.completedAt) : '')),
        failed && job.error ? h('span', {
          title: job.error,
          style: { flex: '0 1 auto', maxWidth: 200, fontSize: 10.5, color: c.error, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        }, job.error) : null),
      )
    }

    // Lives in the conversation header: one click puts the workbench beside the
    // conversation, where a page tab is allowed to open.
    function OpenInSidebar() {
      useUiLang()
      const open = () => {
        try {
          const right = clientCtx && (clientCtx.sidebarRight || clientCtx.get('sidebarRight'))
          if (!right || typeof right.openTab !== 'function') return
          right.openTab(WORKBENCH_KIND)
        } catch (error) {
          console.error('[tela-workbench] open failed:', error && error.message)
        }
      }
      return h('button', {
          type: 'button', onClick: open, title: '在右侧栏打开 Tela 工作台',
        style: {
          display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px',
          borderRadius: 8, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap',
          border: '1px solid ' + c.border, background: 'transparent', color: c.text2,
        },
      }, h(Icon, { size: 14 }), brandTitle())
    }

    // A render crash used to leave a blank panel with no clue. Show the stack and
    // report it, so the cause is visible without a browser console.
    class PanelBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: null }
      }
      static getDerivedStateFromError(error) {
        return { error }
      }
      componentDidCatch(error) {
        try {
          fetch(API + '/diag', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: 'render crash: ' + String((error && error.stack) || error).slice(0, 900) }),
          }).catch(() => undefined)
        } catch { /* diagnostics never throw */ }
      }
      render() {
        if (this.state.error) {
          return h('div', {
            style: {
              padding: 20, fontFamily: mono, fontSize: 12, lineHeight: 1.6,
              color: c.error, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
            },
          }, 'tela 面板渲染失败：\n\n' + String((this.state.error && this.state.error.stack) || this.state.error))
        }
        return this.props.children
      }
    }

    function PanelSafe() {
      return h(PanelBoundary, null, h(Panel))
    }

    function Panel() {
      useUiLang()
      // The tab survives unmounting: leaving the panel and coming back used to
      // drop the user on the first tab every time.
      const [tab, setTab] = React.useState(() => {
        try {
          const saved = window.localStorage.getItem(TAB_KEY) || 'fl'
          return saved === 'jobs' ? 'fl' : saved
        } catch { return 'fl' }
      })
  const panelRootRef = React.useRef(null)
  // Keyboard paste is handled on the window, so remember whether the pointer
  // or keyboard focus is currently inside this panel. Without this gate, a
  // screenshot pasted into the chat composer can be consumed by the workbench.
  const panelEngagedRef = React.useRef(false)
  React.useEffect(() => {
    const mark = (event) => {
      const root = panelRootRef.current
      const target = event.target
      panelEngagedRef.current = Boolean(
        root && target && target.nodeType && root.contains(target))
    }
    document.addEventListener('pointerdown', mark, true)
    document.addEventListener('focusin', mark, true)
    return () => {
      document.removeEventListener('pointerdown', mark, true)
      document.removeEventListener('focusin', mark, true)
    }
  }, [])
  const workbenchOwnsPaste = (event) => {
    const root = panelRootRef.current
    if (!root) return false
    if (panelEngagedRef.current) return true
    const target = event.target
    const active = document.activeElement
    return Boolean(
      (target && target.nodeType && root.contains(target))
      || (active && root.contains(active)))
  }
  const navScrollRef = React.useRef(null)
      const skipNavScrollRef = React.useRef(null)
      const syncPanelVars = () => {
        const element = panelRootRef.current
        if (!element) return
        const rect = element.getBoundingClientRect()
        element.style.setProperty('--tw-panel-top', rect.top + 'px')
        element.style.setProperty('--tw-panel-left', rect.left + 'px')
        element.style.setProperty('--tw-panel-width', rect.width + 'px')
        element.style.setProperty('--tw-panel-height', rect.height + 'px')
      }
      React.useEffect(() => {
        syncPanelVars()
        const onResize = () => syncPanelVars()
        window.addEventListener('resize', onResize)
        let observer = null
        if (typeof ResizeObserver === 'function' && panelRootRef.current) {
          observer = new ResizeObserver(onResize)
          observer.observe(panelRootRef.current)
        }
        return () => {
          window.removeEventListener('resize', onResize)
          if (observer) observer.disconnect()
        }
      }, [])
      React.useEffect(() => { syncPanelVars() })
      React.useEffect(() => {
        try { window.localStorage.setItem(TAB_KEY, tab) } catch { /* storage blocked */ }
      }, [tab])
      React.useEffect(() => {
        const skip = skipNavScrollRef.current === tab
        skipNavScrollRef.current = null
        if (skip) return
        const container = navScrollRef.current
        if (!container) return
        const active = container.querySelector('.tw-nav-tab.is-active')
        if (!active) return
        const view = container.getBoundingClientRect()
        const item = active.getBoundingClientRect()
        if (item.left < view.left) {
          container.scrollLeft = Math.max(0, container.scrollLeft - (view.left - item.left + 8))
        } else if (item.right > view.right) {
          container.scrollLeft += item.right - view.right + 8
        }
      }, [tab])
      const [playing, setPlaying] = React.useState(null)
      const [zoom, setZoom] = React.useState(null)
      const [dims, setDims] = React.useState({})
      const [toast, setToast] = React.useState(null)
      // Super-resolution tab: sources to process, chosen model, factor.
      const [upscaleSel, setUpscaleSel] = React.useState({})
      const [upscaleExtra, setUpscaleExtra] = React.useState([])
      const [upscaleSourceKind, setUpscaleSourceKind] = React.useState('video')
      const [upscaleLibraryImages, setUpscaleLibraryImages] = React.useState(null)
      // Viggle Remake: one guide clip, up to four painted reference frames.
      // Restored from localStorage so switching panels does not wipe the draft.
      const [remakeGuide, setRemakeGuide] = React.useState(() => readRemakeDraft().guide || '')
      const [remakeGuideFrames, setRemakeGuideFrames] = React.useState(() => readRemakeDraft().frames || 0)
      const [remakeGuideFps, setRemakeGuideFps] = React.useState(() => readRemakeDraft().fps || 0)
      const [remakeGuideSeconds, setRemakeGuideSeconds] = React.useState(() => readRemakeDraft().seconds || 0)
      const [remakeGuideW, setRemakeGuideW] = React.useState(() => readRemakeDraft().width || 0)
      const [remakeGuideH, setRemakeGuideH] = React.useState(() => readRemakeDraft().height || 0)
      const [remakeRefs, setRemakeRefs] = React.useState(() => normalizeRefSlots(readRemakeDraft().refs, 4))
      const [remakePrompt, setRemakePrompt] = React.useState(() => readRemakeDraft().prompt || '')
      const [remakeIdea, setRemakeIdea] = React.useState(() => readRemakeDraft().idea || '')
      const [remakeSkillNotes, setRemakeSkillNotes] = React.useState(() => readRemakeDraft().skillNotes || '')
      const [remakePinsOpen, setRemakePinsOpen] = React.useState(false)
      const [remakeActiveRef, setRemakeActiveRef] = React.useState(null)
      const [remakePromptBusy, setRemakePromptBusy] = React.useState(false)
      // Output = aspect × megapixels; the concrete WxH is computed from both.
      const [remakeAspect, setRemakeAspect] = React.useState(() => readRemakeDraft().aspect || 'auto')
      const [remakeMP, setRemakeMP] = React.useState(() => readRemakeDraft().mp || '0.38')
      // Base frame extracted for painting; never submitted as a reference by itself.
      const [remakeBase, setRemakeBase] = React.useState(() => readRemakeDraft().base || '')
      const [remakeBaseAt, setRemakeBaseAt] = React.useState('0')
      const [remakeBaseFrame, setRemakeBaseFrame] = React.useState(() => readRemakeDraft().baseFrame || 0)
      // Modal for the ffmpeg tools (trim / transcode).
      const [remakeTool, setRemakeTool] = React.useState(null)
      // 预设配置 / 路径设置 弹窗
      const [presetForm, setPresetForm] = React.useState(null)
      const [presetCloseOpen, setPresetCloseOpen] = React.useState(false)
      const [presetTextEncoder, setPresetTextEncoder] = React.useState('')
      const presetTextEncoderBase = React.useRef('')
      // Unsaved edits per tab, so switching 首尾帧/参考图/人物替换/场景替换 keeps them.
      const presetDrafts = React.useRef({})
      const [modelEditor, setModelEditor] = React.useState(null)
      const [modelConfigHome, setModelConfigHome] = React.useState(false)
      const [versionManager, setVersionManager] = React.useState(null)
      const [preflight, setPreflight] = React.useState(null)
      const [settingsForm, setSettingsForm] = React.useState(null)
      const [comfyDirHint, setComfyDirHint] = React.useState(null)
      const [installingTela, setInstallingTela] = React.useState(false)
      // Persist the remake draft whenever anything in it changes.
      React.useEffect(() => {
        try {
          window.localStorage.setItem(REMAKE_KEY, JSON.stringify({
            guide: remakeGuide,
            frames: remakeGuideFrames,
            fps: remakeGuideFps,
            seconds: remakeGuideSeconds,
            width: remakeGuideW,
            height: remakeGuideH,
            refs: remakeRefs,
            refSemantics: 'generic-references',
            prompt: remakePrompt,
            idea: remakeIdea,
            skillNotes: remakeSkillNotes,
            aspect: remakeAspect,
            mp: remakeMP,
            base: remakeBase,
            baseFrame: remakeBaseFrame,
          }))
        } catch { /* storage blocked */ }
      }, [remakeGuide, remakeGuideFrames, remakeGuideFps, remakeGuideSeconds, remakeGuideW, remakeGuideH, remakeRefs, remakePrompt, remakeIdea, remakeSkillNotes, remakeAspect, remakeMP, remakeBase, remakeBaseFrame])
      // Viggle Edit (场景替换): same engine family, edit LoRA checkpoint.
      const [sceneGuide, setSceneGuide] = React.useState(() => readSceneDraft().guide || '')
      const [sceneFrames, setSceneFrames] = React.useState(() => readSceneDraft().frames || 0)
      const [sceneFps, setSceneFps] = React.useState(() => readSceneDraft().fps || 0)
      const [sceneSeconds, setSceneSeconds] = React.useState(() => readSceneDraft().seconds || 0)
      const [scenePxW, setScenePxW] = React.useState(() => readSceneDraft().width || 0)
      const [scenePxH, setScenePxH] = React.useState(() => readSceneDraft().height || 0)
      const [sceneRefs, setSceneRefs] = React.useState(() => normalizeRefSlots(readSceneDraft().refs, 2))
      const [scenePrompt, setScenePrompt] = React.useState(() => readSceneDraft().prompt || '')
      const [sceneActiveRef, setSceneActiveRef] = React.useState(null)
      const [sceneAspect, setSceneAspect] = React.useState(() => readSceneDraft().aspect || 'auto')
      const [sceneMP, setSceneMP] = React.useState(() => readSceneDraft().mp || '0.38')
      const [sceneUpload, setSceneUpload] = React.useState(null)
      // H3-Image text-to-image draft. The image-edit mode will reuse this
      // function page and model version, so it gets its own compact draft.
      const [imageName, setImageName] = React.useState(() => readImageModeDraft().text.name)
      const [imageEditName, setImageEditName] = React.useState(() => readImageModeDraft().edit.name)
      const [imageRedrawName, setImageRedrawName] = React.useState(() => readImageModeDraft().redraw.name)
      const [imagePrompt, setImagePrompt] = React.useState(() => readImagePromptDraft(tab).text)
      const [imageEditPrompt, setImageEditPrompt] = React.useState(() => readImagePromptDraft(tab).edit)
      const [imageRedrawPrompt, setImageRedrawPrompt] = React.useState(() => readImagePromptDraft(tab).redraw)
      const [imageAspect, setImageAspect] = React.useState(() => readImageModeDraft().text.aspect)
      const [imageMP, setImageMP] = React.useState(() => readImageModeDraft().text.mp)
      const [imageSeed, setImageSeed] = React.useState(() => readImageModeDraft().text.seed)
      const [imageCount, setImageCount] = React.useState(() => readImageModeDraft().text.count)
      const [imageEditMP, setImageEditMP] = React.useState(() => readImageModeDraft().edit.mp)
      const [imageEditSeed, setImageEditSeed] = React.useState(() => readImageModeDraft().edit.seed)
      const [imageEditCount, setImageEditCount] = React.useState(() => readImageModeDraft().edit.count)
      const [imageEditSources, setImageEditSources] = React.useState(() => {
        const draft = readImageDraft()
        const saved = Array.isArray(draft.editSlots)
          ? draft.editSlots
          : (Array.isArray(draft.editSources) ? draft.editSources : (draft.editSource ? [draft.editSource] : []))
        const slots = saved.filter((item) => typeof item === 'string').slice(0, IMAGE_EDIT_MAX_REFS)
        while (slots.length < 2) slots.push('')
        return slots
      })
      const [imageEditAspect, setImageEditAspect] = React.useState(() => readImageModeDraft().edit.aspect)
      const [imageEditDims, setImageEditDims] = React.useState({})
      const [imageEditActive, setImageEditActive] = React.useState(null)
      const [imageRedrawFocus, setImageRedrawFocus] = React.useState('')
      const [imageRedrawSource, setImageRedrawSource] = React.useState(() => readImageDraft().redrawSource || '')
      const [imageRedrawDenoise, setImageRedrawDenoise] = React.useState(() => {
        const saved = readImageDraft().denoise
        const value = Number(saved)
        return saved === undefined || saved === null || saved === ''
          || !Number.isFinite(value) || value <= 0 || value > 1 ? '0.65' : String(value)
      })
      const [imageRedrawDims, setImageRedrawDims] = React.useState(null)
      const [imageRedrawSeed, setImageRedrawSeed] = React.useState(() => readImageModeDraft().redraw.seed)
      const [imageRedrawCount, setImageRedrawCount] = React.useState(() => readImageModeDraft().redraw.count)
      const [imageRedrawMask, setImageRedrawMask] = React.useState(() => readImageDraft().redrawMask || '')
      const [imageRedrawMaskDims, setImageRedrawMaskDims] = React.useState(null)
      const [imageRedrawFacefix, setImageRedrawFacefix] = React.useState(() => Boolean(readImageDraft().redrawFacefix))
      const [imageRedrawMaskGrow, setImageRedrawMaskGrow] = React.useState(
        () => maskPxValue(readImageDraft().redrawMaskGrow),
      )
      const [imageRedrawMaskFeather, setImageRedrawMaskFeather] = React.useState(
        () => maskPxValue(readImageDraft().redrawMaskFeather),
      )
      const [imageRedrawMaskInvert, setImageRedrawMaskInvert] = React.useState(
        () => Boolean(readImageDraft().redrawMaskInvert),
      )
      const [imageRedrawRefs, setImageRedrawRefs] = React.useState(() => {
        const saved = readImageDraft().redrawRefs
        const slots = (Array.isArray(saved) ? saved : [])
          .filter((item) => typeof item === 'string').slice(0, IMAGE_EDIT_MAX_REFS)
        while (slots.length < 2) slots.push('')
        return slots
      })
      const [redrawMaskOpen, setRedrawMaskOpen] = React.useState(false)
      const [imageProgress, setImageProgress] = React.useState(null)
      const [imagePromptBusy, setImagePromptBusy] = React.useState(false)
      const [imagePromptUndo, setImagePromptUndo] = React.useState('')
      const [imageEditPromptBusy, setImageEditPromptBusy] = React.useState(false)
      const [imageEditPromptUndo, setImageEditPromptUndo] = React.useState('')
      const [imageRedrawPromptBusy, setImageRedrawPromptBusy] = React.useState(false)
      const [imageRedrawPromptUndo, setImageRedrawPromptUndo] = React.useState('')
      const [imageTextPromptSettings, setImageTextPromptSettings] = React.useState(() => readImagePromptSettings().text)
      const [imageEditPromptSettings, setImageEditPromptSettings] = React.useState(() => readImagePromptSettings().edit)
      const [imageRedrawPromptSettings, setImageRedrawPromptSettings] = React.useState(() => readImagePromptSettings().redraw)
      const [imageTemplateManager, setImageTemplateManager] = React.useState(null)
      const [imageResults, setImageResults] = React.useState(() => readImageResults())
      const [storyForms, setStoryForms] = React.useState(() => {
        const fallback = { fl: freshStoryboardForm(), ref: freshStoryboardForm() }
        try {
          const raw = window.localStorage.getItem(STORYBOARD_KEY)
          if (!raw) return fallback
          const saved = JSON.parse(raw) || {}
          const legacy = Number(saved.version || 0) < STORYBOARD_DRAFT_VERSION
          return {
            fl: normalizeStoryboardDraft(saved.fl, legacy),
            ref: normalizeStoryboardDraft(saved.ref, legacy),
          }
        } catch { return fallback }
      })
      const [longPromptBusy, setLongPromptBusy] = React.useState(false)
      const [storyboardImageTarget, setStoryboardImageTarget] = React.useState(null)
      const storyPipeline = tab === 'feature_ref' ? 'ref' : 'fl'
      const longForm = storyForms[storyPipeline]
      const setLongForm = (updater) => setStoryForms((prev) => {
        const current = prev[storyPipeline]
        const next = typeof updater === 'function' ? updater(current) : updater
        return Object.assign({}, prev, { [storyPipeline]: next })
      })
      const setStoryFormFor = (pipeline, updater) => setStoryForms((prev) => {
        const key = pipeline === 'ref' ? 'ref' : 'fl'
        const current = prev[key]
        const next = typeof updater === 'function' ? updater(current) : updater
        return Object.assign({}, prev, { [key]: next })
      })
      React.useEffect(() => {
        try {
          window.localStorage.setItem(STORYBOARD_KEY, JSON.stringify({
            version: STORYBOARD_DRAFT_VERSION, fl: storyForms.fl, ref: storyForms.ref,
          }))
          window.localStorage.removeItem(LONG_KEY)
        } catch { /* storage blocked */ }
      }, [storyForms])
      React.useEffect(() => {
        try {
          window.localStorage.setItem(SCENE_KEY, JSON.stringify({
            guide: sceneGuide, frames: sceneFrames, fps: sceneFps, seconds: sceneSeconds,
            width: scenePxW, height: scenePxH, refs: sceneRefs, prompt: scenePrompt,
            aspect: sceneAspect, mp: sceneMP,
          }))
        } catch { /* storage blocked */ }
      }, [sceneGuide, sceneFrames, sceneFps, sceneSeconds, scenePxW, scenePxH, sceneRefs, scenePrompt, sceneAspect, sceneMP])
      React.useEffect(() => {
        try {
          window.localStorage.setItem(IMAGE_KEY, JSON.stringify({
            name: imageName, prompt: imagePrompt, aspect: imageAspect, mp: imageMP, seed: imageSeed, count: imageCount,
            editPrompt: imageEditPrompt, redrawPrompt: imageRedrawPrompt,
            editName: imageEditName, editMP: imageEditMP, editSeed: imageEditSeed, editCount: imageEditCount,
            redrawName: imageRedrawName, redrawSeed: imageRedrawSeed, redrawCount: imageRedrawCount,
            editSlots: imageEditSources, editAspect: imageEditAspect,
            redrawSource: imageRedrawSource, denoise: imageRedrawDenoise,
            redrawMask: imageRedrawMask, redrawFacefix: imageRedrawFacefix, redrawRefs: imageRedrawRefs,
            redrawMaskGrow: imageRedrawMaskGrow, redrawMaskFeather: imageRedrawMaskFeather,
            redrawMaskInvert: imageRedrawMaskInvert,
          }))
        } catch { /* storage blocked */ }
      }, [
        imageName, imagePrompt, imageEditPrompt, imageRedrawPrompt, imageAspect, imageMP, imageSeed, imageCount,
        imageEditName, imageEditMP, imageEditSeed, imageEditCount,
        imageRedrawName, imageRedrawSeed, imageRedrawCount,
        imageEditSources, imageEditAspect, imageRedrawSource, imageRedrawDenoise,
        imageRedrawMask, imageRedrawFacefix, imageRedrawRefs,
        imageRedrawMaskGrow, imageRedrawMaskFeather, imageRedrawMaskInvert,
      ])
      React.useEffect(() => {
        try {
          window.sessionStorage.setItem(IMAGE_RESULTS_KEY, JSON.stringify(imageResults || []))
        } catch { /* storage blocked */ }
      }, [imageResults])
      React.useEffect(() => {
        try {
          window.localStorage.setItem(IMAGE_PROMPT_SETTINGS_KEY, JSON.stringify({
            text: imageTextPromptSettings,
            edit: imageEditPromptSettings,
            redraw: imageRedrawPromptSettings,
          }))
        } catch { /* storage blocked */ }
      }, [imageTextPromptSettings, imageEditPromptSettings, imageRedrawPromptSettings])
      // Result of the last ffmpeg tool, shown in place so it is not just a toast.
      const [remakeToolResult, setRemakeToolResult] = React.useState(null)
      // Live upload progress for the (possibly large) guide video.
      const [remakeUpload, setRemakeUpload] = React.useState(null)
      const columnRef = React.useRef(null)
      const [columnCenter, setColumnCenter] = React.useState(null)

      // The banner belongs to this panel's content column, not the whole window,
      // so its horizontal centre comes from the column's real position.
      React.useEffect(() => {
        const measure = () => {
          const el = columnRef.current
          if (!el) return
          const box = el.getBoundingClientRect()
          if (box.width > 0) setColumnCenter(box.left + box.width / 2)
        }
        measure()
        window.addEventListener('resize', measure)
        let observer = null
        if (typeof ResizeObserver === 'function' && columnRef.current) {
          observer = new ResizeObserver(measure)
          observer.observe(columnRef.current)
        }
        return () => {
          window.removeEventListener('resize', measure)
          if (observer) observer.disconnect()
        }
      }, [])
      const [promptBusy, setPromptBusy] = React.useState(null)
      const [undoMap, setUndoMap] = React.useState({})
      const [checkingUpdate, setCheckingUpdate] = React.useState(false)
      const [checkingPluginUpdate, setCheckingPluginUpdate] = React.useState(false)
      const [scanning, setScanning] = React.useState(false)
      const [clips, setClips] = React.useState(null)
      const [selected, setSelected] = React.useState({})
      const [pendingDelete, setPendingDelete] = React.useState(null)
      const [imageClips, setImageClips] = React.useState(null)
      const [imagePage, setImagePage] = React.useState(1)
      const [imagePageInfo, setImagePageInfo] = React.useState({ page: 1, pages: 1, total: 0 })
      const [pendingImageDelete, setPendingImageDelete] = React.useState(null)
      const [imageSelected, setImageSelected] = React.useState({})
      async function loadImageLibrary(targetPage) {
        const info = await call('GET', '/images?page=' + targetPage + '&size=48')
        setImageClips(info.images || [])
        setImagePageInfo({ page: info.page || 1, pages: info.pages || 1, total: info.total || 0 })
        if (info.page !== targetPage) setImagePage(info.page || 1)
      }
      const toggleImageSelected = (target) => setImageSelected((prev) => {
        const next = Object.assign({}, prev)
        if (next[target]) delete next[target]
        else next[target] = true
        return next
      })
      async function loadAllImagesForUpscale() {
        const rows = []
        let page = 1
        let pages = 1
        // /images caps one page at 200 rows; walk until the last page so the
        // upscale source list is not silently limited to the first page.
        while (page <= pages && page <= 200) {
          const info = await call('GET', '/images?page=' + page + '&size=200')
          rows.push(...(info.images || []))
          pages = info.pages || 1
          page += 1
        }
        return rows
      }
      const [clearOpen, setClearOpen] = React.useState(false)
      const [helpModal, setHelpModal] = React.useState('')
      const [mergeList, setMergeList] = React.useState(null)
      const [page, setPage] = React.useState(1)
      const [pageInfo, setPageInfo] = React.useState({ page: 1, pages: 1, total: 0 })

      // One transient surface for every message, so nothing shifts the page.
      const flash = (text, tone) => {
        setToast({ text, tone: tone || c.ok })
        // Errors also go to the Host log: the toast is transient and a screenshot
        // is a poor debugging channel.
        if (tone === c.error) {
          fetch(API + '/diag', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: 'client error: ' + String(text).slice(0, 600) }),
          }).catch(() => undefined)
        }
      }

      React.useEffect(() => {
        if (!toast) return undefined
        const timer = setTimeout(() => setToast(null), toast.tone === c.error ? 6000 : 2600)
        return () => clearTimeout(timer)
      }, [toast])
      const [state, setState] = React.useState(null)
      const [promptPrefs, setPromptPrefs] = React.useState(loadPromptPrefs)
      const [promptManager, setPromptManager] = React.useState(null)
      const promptProfilesView = React.useMemo(() => {
        const source = state && state.promptProfiles
        const base = fallbackPromptProfiles()
        if (!source || typeof source !== 'object') return base
        const out = {}
        for (const group of PROMPT_GROUP_IDS) {
          const list = Array.isArray(source[group]) ? source[group] : []
          out[group] = list.length ? list : base[group]
        }
        return out
      }, [state && state.promptProfiles])
      React.useEffect(() => {
        try { window.localStorage.setItem(PROMPT_PREF_KEY, JSON.stringify(promptPrefs)) } catch { /* storage blocked */ }
      }, [promptPrefs])
      React.useEffect(() => {
        const source = state && state.promptProfiles
        if (!source) return
        setPromptPrefs((prev) => {
          let changed = false
          const next = Object.assign({}, prev)
          for (const group of PROMPT_GROUP_IDS) {
            const list = Array.isArray(source[group]) ? source[group] : []
            const current = prev[group] || {}
            if (list.length && !list.some((item) => item.id === current.profileId)) {
              next[group] = Object.assign({}, current, { profileId: list[0].id })
              changed = true
            }
          }
          return changed ? next : prev
        })
      }, [state && state.promptProfiles])
      function promptProfilesForGroup(group) {
        return promptProfilesView[group] || fallbackPromptProfiles()[group] || []
      }
      function activePromptProfile(group) {
        const list = promptProfilesForGroup(group)
        const wanted = promptPrefs[group] && promptPrefs[group].profileId
        return list.find((item) => item.id === wanted) || list[0] || {
          id: PROMPT_DEFAULT_IDS[group], group, name: PROMPT_DEFAULT_NAME, rules: [], extra: '',
        }
      }
      function changePromptProfile(group, profileId) {
        const list = promptProfilesForGroup(group)
        if (!list.some((item) => item.id === profileId)) return
        setPromptPrefs((prev) => Object.assign({}, prev, {
          [group]: Object.assign({}, prev[group] || {}, { profileId }),
        }))
      }
      function openPromptManager(group) {
        if (!state || !state.promptProfiles) {
          flash('扩写 Skill 还在读取，请稍后再试', c.warn)
          return
        }
        setPromptManager({
          group: PROMPT_GROUP_IDS.includes(group) ? group : promptGroupForTab(tab),
          stamp: Date.now() + Math.random(),
        })
      }
      async function savePromptProfileEdits(profileList) {
        const out = await call('POST', '/prompt-profiles/save', { profiles: profileList })
        if (out && out.promptProfiles) {
          setState((prev) => (prev ? Object.assign({}, prev, { promptProfiles: out.promptProfiles }) : prev))
        }
        flash('扩写 Skill 已保存', c.ok)
      }
      const updateImagePromptTemplates = (mode, templates) => {
        const apply = (setter) => setter((prev) => Object.assign({}, prev, {
          templates: sanitizeImageTemplates(templates),
        }))
        if (mode === 'edit') apply(setImageEditPromptSettings)
        else if (mode === 'redraw') apply(setImageRedrawPromptSettings)
        else apply(setImageTextPromptSettings)
      }
      function imagePromptSettingsForMode(mode) {
        if (mode === 'edit') return imageEditPromptSettings
        if (mode === 'redraw') return imageRedrawPromptSettings
        return imageTextPromptSettings
      }
      const openImageTemplateManager = (mode, modeLabel, options) => {
        setImageTemplateManager(Object.assign({
          mode,
          modeLabel,
          startNew: false,
          initialName: '',
          initialText: '',
          stamp: Date.now() + Math.random(),
        }, options || {}))
      }
      const [busy, setBusy] = React.useState(false)
      // Two pipelines, two independent drafts: keyframes never leak into
      // references. `form` always points at the active queue tab.
      const [drafts, setDrafts] = React.useState(() => {
        const fresh = (mode) => ({
          version: 2,
          shots: [newShot(mode === 'fl' ? 'generate' : 'auto')],
        })
        try {
          const raw = window.localStorage.getItem(DRAFT_KEY)
          if (!raw) return { fl: fresh('fl'), ref: fresh('ref') }
          const saved = JSON.parse(raw)
          // Drafts written before the seed default changed hold an empty seed,
          // which reads as "fixed 0". Fold those into the new random default once.
          const migrating = saved.version !== 2
          // Drafts written before every clip carried its own settings keep those
          // values on the first clip only.
          const carried = {
            ratio: saved.ratio || '9:16',
            mp: saved.mp === undefined || saved.mp === '' ? 1 : saved.mp,
            audio: saved.audio || 'generate',
            manual: Boolean(saved.manual),
            sizeText: saved.sizeText || '',
            framesText: saved.framesText || '',
          }
          const reviveWith = (shot, mode) => {
            const merged = Object.assign(newShot(mode === 'fl' ? 'generate' : 'auto'), carried, shot)
            merged.id = shot && shot.id ? shot.id : freshShotId()
            if (migrating && !merged.seed) merged.seed = '-1'
            if (mode === 'fl' && merged.audio === 'auto') merged.audio = 'generate'
            return merged
          }
          const reviveForm = (bucket, mode) => {
            if (!bucket) return null
            if (Array.isArray(bucket.shots) && bucket.shots.length) {
              return { version: 2, shots: bucket.shots.map((shot) => reviveWith(shot, mode)) }
            }
            if (bucket.first || bucket.last || bucket.prompt) {
              return {
                version: 2,
                shots: [reviveWith({
                  first: bucket.first, last: bucket.last, prompt: bucket.prompt,
                  seconds: bucket.seconds, seed: bucket.seed,
                }, mode)],
              }
            }
            return null
          }
          if (saved.version === 3 && saved.tabs) {
            return {
              fl: reviveForm(saved.tabs.fl, 'fl') || fresh('fl'),
              ref: reviveForm(saved.tabs.ref, 'ref') || fresh('ref'),
            }
          }
          return { fl: reviveForm(saved, 'fl') || fresh('fl'), ref: fresh('ref') }
        } catch { /* first run, or storage blocked */ }
        return { fl: fresh('fl'), ref: fresh('ref') }
      })
      const bucket = tab === 'ref' ? 'ref' : 'fl'
      const form = drafts[bucket]
      const setForm = React.useCallback((updater) => {
        setDrafts((prev) => {
          const current = prev[bucket]
          const next = typeof updater === 'function' ? updater(current) : updater
          return Object.assign({}, prev, { [bucket]: next })
        })
      }, [bucket])
      const [slot, setSlot] = React.useState(null)
      React.useEffect(() => { setSlot(null) }, [tab])
      const [videoAudioMeta, setVideoAudioMeta] = React.useState({})
      const [audioPanelsOpen, setAudioPanelsOpen] = React.useState({})
      const referenceVideoKey = ((form && form.shots) || [])
        .flatMap((shot) => REFERENCE_SLOT_KEYS.map((key) => shot[key]))
        .filter((file) => file && isVideoPath(file))
        .join('|')
      React.useEffect(() => {
        const paths = Array.from(new Set(referenceVideoKey ? referenceVideoKey.split('|') : []))
        const missing = paths.filter((file) => !Object.prototype.hasOwnProperty.call(videoAudioMeta, file))
        if (!missing.length) return undefined
        let alive = true
        Promise.all(missing.map(async (file) => {
          try {
            const response = await fetch(API + '/clip-meta?path=' + encodeURIComponent(file))
            const info = response.ok ? await response.json() : null
            return [file, info && typeof info.hasAudio === 'boolean' ? info.hasAudio : null]
          } catch {
            return [file, null]
          }
        })).then((pairs) => {
          if (!alive) return
          setVideoAudioMeta((prev) => {
            const next = Object.assign({}, prev)
            for (const [file, hasAudio] of pairs) next[file] = hasAudio
            return next
          })
        })
        return () => { alive = false }
      }, [referenceVideoKey, videoAudioMeta])
      // A forced-audio selection can become invalid after the user removes the
      // only guide video, adds a second video, adds a standalone audio, or the
      // probe discovers the guide is silent. Once that is known, fall back to
      // auto instead of leaving a form that the Host must reject.
      React.useEffect(() => {
        if (!form || !Array.isArray(form.shots)) return
        const needsFix = form.shots.some((shot) => {
          if (shot.audio !== 'forced') return false
          const map = buildTelaReferenceLabels(shot, videoAudioMeta)
          return !map.forcedAllowed
        })
        if (!needsFix) return
        setForm((prev) => {
          let changed = false
          const shots = prev.shots.map((shot) => {
            if (shot.audio !== 'forced') return shot
            const map = buildTelaReferenceLabels(shot, videoAudioMeta)
            if (map.forcedAllowed) return shot
            changed = true
            return Object.assign({}, shot, { audio: 'auto' })
          })
          return changed ? Object.assign({}, prev, { shots }) : prev
        })
      }, [form.shots, videoAudioMeta, setForm])
      // Drop draft file references that no longer exist (old install folder,
      // cleaned input dir, ...) so stale previews don't pile up forever.
      React.useEffect(() => {
        const candidates = new Set()
        const add = (value) => {
          if (typeof value === 'string' && /^([A-Za-z]:[\\/]|\\\\)/.test(value)) candidates.add(value)
        }
        add(remakeGuide)
        add(remakeBase)
        for (const row of remakeRefs || []) add(row && row.path)
        add(sceneGuide)
        for (const row of sceneRefs || []) add(row && row.path)
        for (const bucketName of ['fl', 'ref']) {
          for (const shot of (drafts[bucketName] && drafts[bucketName].shots) || []) {
            add(shot.first)
            add(shot.last)
            for (let n = 1; n <= 9; n += 1) add(shot['ref' + n])
            for (let n = 1; n <= 4; n += 1) add(shot['audio' + n])
          }
        }
        const list = [...candidates]
        if (!list.length) return undefined
        let alive = true
        call('POST', '/check-paths', { paths: list }).then((out) => {
          if (!alive) return
          const map = (out && out.exists) || {}
          const ok = (value) => !value || map[value] !== false
          const missing = list.filter((item) => map[item] === false)
          if (!missing.length) return
          flash('草稿里有 ' + missing.length + ' 个文件已不在（目录变了或被删了），已自动去掉', c.warn)
          if (remakeGuide && !ok(remakeGuide)) {
            setRemakeGuide('')
            setRemakeGuideFrames(0)
            setRemakeGuideFps(0)
            setRemakeGuideSeconds(0)
            setRemakeGuideW(0)
            setRemakeGuideH(0)
          }
          if (remakeBase && !ok(remakeBase)) {
            setRemakeBase('')
            setRemakeBaseFrame(0)
          }
          setRemakeRefs((prev) => normalizeRefSlots((prev || []).map((row) => (
            ok(row && row.path) ? row : { path: '', pin: '' }
          )), 4))
          if (sceneGuide && !ok(sceneGuide)) {
            setSceneGuide('')
            setSceneFrames(0)
            setSceneFps(0)
            setSceneSeconds(0)
            setScenePxW(0)
            setScenePxH(0)
          }
          setSceneRefs((prev) => normalizeRefSlots((prev || []).map((row) => (
            ok(row && row.path) ? row : { path: '', pin: '' }
          )), 2))
          setDrafts((prev) => {
            let changed = false
            const fixBucket = (bucketName) => {
              if (!prev[bucketName]) return prev[bucketName]
              let bucketChanged = false
              const shots = (prev[bucketName].shots || []).map((shot) => {
                const copy = Object.assign({}, shot)
                for (const key of ['first', 'last']) {
                  if (copy[key] && !ok(copy[key])) { copy[key] = ''; bucketChanged = true }
                }
                for (let n = 1; n <= 9; n += 1) {
                  const key = 'ref' + n
                  if (copy[key] && !ok(copy[key])) { copy[key] = ''; bucketChanged = true }
                }
                for (let n = 1; n <= 4; n += 1) {
                  const key = 'audio' + n
                  if (copy[key] && !ok(copy[key])) { copy[key] = ''; bucketChanged = true }
                }
                return copy
              })
              if (!bucketChanged) return prev[bucketName]
              changed = true
              return Object.assign({}, prev[bucketName], { shots })
            }
            const next = Object.assign({}, prev, { fl: fixBucket('fl'), ref: fixBucket('ref') })
            return changed ? next : prev
          })
        }).catch(() => undefined)
        return () => { alive = false }
      }, [])
      const patch = (part) => setForm((prev) => Object.assign({}, prev, part))
      const patchShot = (id, part) => setForm((prev) => Object.assign({}, prev, {
        shots: prev.shots.map((shot) => (shot.id === id ? Object.assign({}, shot, part) : shot)),
      }))
      const addShot = () => setForm((prev) => {
        const last = prev.shots[prev.shots.length - 1]
        const defaultAudio = bucket === 'fl' ? 'generate' : 'auto'
        return Object.assign({}, prev, {
          shots: prev.shots.concat([Object.assign(newShot(defaultAudio), {
            seconds: last ? last.seconds : 15,
            seed: last ? last.seed : '',
            ratio: last ? last.ratio : '9:16',
            mp: last ? last.mp : 1,
            audio: last
              ? (bucket === 'fl' && last.audio === 'auto' ? 'generate' : last.audio)
              : defaultAudio,
          })]),
        })
      })
      const removeShot = (id) => {
        if (slot && slot.shotId === id) setSlot(null)
        setForm((prev) => (prev.shots.length <= 1
          ? prev
          : Object.assign({}, prev, { shots: prev.shots.filter((shot) => shot.id !== id) })))
      }

      const framesFor = (shot) => (shot.manual
        ? snapFrameCount(Number(shot.framesText) || framesForSeconds(shot.seconds))
        : framesForSeconds(shot.seconds))
      const sizeFor = (shot) => {
        if (shot.manual) {
          const manual = normalizeSize(shot.sizeText)
          if (manual) return manual
        }
        const solved = solveSize(RATIO_MAP[shot.ratio] || RATIOS[0][1], shot.mp)
        return solved.w + 'x' + solved.h
      }
      const mpFor = (shot) => {
        const [w, hh] = sizeFor(shot).split('x').map(Number)
        return ((w * hh) / 1048576).toFixed(2)
      }
      // One measured point: 362 frames at 736x1312 took 606 s on this machine.
      // Scaled by frame count and pixel area, with a floor for fixed overheads.
      const estimate = (shot) => {
        const [w, hh] = sizeFor(shot).split('x').map(Number)
        const mp = (w * hh) / 1048576
        const seconds = Math.max(20, Math.round(framesFor(shot) * 1.674 * (mp / 0.9216)))
        return seconds < 120 ? seconds + ' 秒' : (Math.round(seconds / 30) / 2).toFixed(1) + ' 分钟'
      }

      // Selecting another sidebar entry unmounts this panel, so the draft has to
      // live outside React or the image paths vanish on every round trip.
      React.useEffect(() => {
        try {
          window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ version: 3, tab, tabs: drafts }))
        } catch { /* quota */ }
      }, [drafts, tab])

      // Ctrl+V on a storyboard tab drops a screenshot into shot 1's first
      // frame (the same affordance the keyframe/remake/scene slots have).
      React.useEffect(() => {
        if (tab !== 'feature' && tab !== 'feature_ref') return undefined
        const pipeline = tab === 'feature_ref' ? 'ref' : 'fl'
        const target = storyboardImageTarget && storyboardImageTarget.pipeline === pipeline
          ? storyboardImageTarget : null
        const onPaste = (event) => {
          if (!workbenchOwnsPaste(event)) return
          const items = event.clipboardData && event.clipboardData.items
            ? Array.from(event.clipboardData.items)
            : []
          const image = items.find((entry) => entry.type && entry.type.indexOf('image/') === 0)
          if (!image) return
          const file = image.getAsFile()
          if (!file) return
          const name = file.name || ('paste-' + Date.now() + '.png')
          fetch(API + '/upload?name=' + encodeURIComponent(name), {
            method: 'POST',
            headers: { 'Content-Type': file.type || 'image/png' },
            body: file,
          })
            .then((response) => response.json())
            .then((payload) => {
              if (!payload || !payload.path) return
              setStoryForms((prev) => {
                const form = prev[pipeline]
                if (!form || !Array.isArray(form.shots) || !form.shots.length) return prev
                const wanted = target ? form.shots.findIndex((shot) => shot.id === target.shotId) : 0
                const index = wanted >= 0 ? wanted : 0
                const field = target && wanted >= 0 ? target.field : 'first'
                const shots = form.shots.slice()
                shots[index] = Object.assign({}, shots[index], { [field]: payload.path })
                return Object.assign({}, prev, { [pipeline]: Object.assign({}, form, { shots }) })
              })
              flash(uiLang === 'en'
                ? (target ? 'Pasted into the selected first/last-frame slot' : 'Pasted into shot 1 first frame')
                : (target ? '已粘贴到选中的首帧/尾帧槽位' : '已粘贴为第 1 镜首帧'), c.ok)
            })
            .catch(() => undefined)
        }
        window.addEventListener('paste', onPaste)
        return () => window.removeEventListener('paste', onPaste)
      }, [tab, storyboardImageTarget])

      const refresh = React.useCallback(async () => {
        try {
          const next = await call('GET', '/state')
          setState(next)
        } catch (error) {
          flash(String(error.message || error), c.error)
        }
      }, [])

      const upscaleDoneCount = state && Array.isArray(state.upscales)
        ? state.upscales.filter((row) => row && row.status === 'done').length
        : 0
      React.useEffect(() => {
        // The SSE frame only carries engine/job progress, not the output list;
        // refresh when entering the tab and whenever a new upscale finishes.
        if (tab !== 'upscale') return undefined
        refresh()
        let alive = true
        loadAllImagesForUpscale()
          .then((rows) => { if (alive) setUpscaleLibraryImages(rows) })
          .catch(() => { if (alive) setUpscaleLibraryImages((prev) => prev || []) })
        return () => { alive = false }
      }, [tab, upscaleDoneCount, refresh])

      const stateRef = React.useRef(null)
      React.useEffect(() => { stateRef.current = state }, [state])

      React.useEffect(() => {
        // One fetch for the full picture, then a single event stream. Nothing here
        // polls: the Host pushes when engine status or job progress changes.
        refresh()
        let stream = null
        let fallback = null
        if (typeof window.EventSource !== 'function') {
          fallback = setInterval(refresh, 10000)
          return () => clearInterval(fallback)
        }
        stream = new window.EventSource(API + '/events')
        stream.onmessage = (event) => {
          let frame = null
          try { frame = JSON.parse(event.data) } catch { return }
          if (!frame) return
          setState((prev) => {
            if (!prev) return prev
            const known = new Map((prev.jobs || []).map((job) => [job.id, job]))
            const jobs = (frame.jobs || []).map((job) => Object.assign({}, known.get(job.id) || {}, job))
            return Object.assign({}, prev, {
              engine: Object.assign({}, prev.engine, frame.engine || {}),
              jobs,
              imageBusy: Boolean(frame.imageBusy),
              imageTools: frame.imageTools || prev.imageTools,
              sys: frame.sys || prev.sys,
              // Without this the upscale list only refreshed on a full /state,
              // so a running job looked frozen at "排队中".
              upscales: Array.isArray(frame.upscales) ? frame.upscales : prev.upscales,
            })
          })
        }
        // EventSource reconnects on its own; a long outage falls back to polling.
        stream.onerror = () => {
          if (!fallback) fallback = setInterval(refresh, 15000)
        }
        stream.onopen = () => {
          if (fallback) { clearInterval(fallback); fallback = null }
        }
        return () => {
          if (stream) stream.close()
          if (fallback) clearInterval(fallback)
        }
      }, [refresh])

      const run = async (fn) => {
        setBusy(true)
        try { await fn() } catch (error) {
          const payload = error && error.payload
          if (payload && payload.code === 'MODEL_CONFIG_INVALID') {
            setPreflight({
              pageId: payload.pageId || '',
              versionId: payload.versionId || '',
              details: payload.details || {},
              message: payload.error || String(error.message || error),
            })
          } else {
            const at = new Date().toLocaleTimeString()
            flash(at + ' · ' + String(error.message || error), c.error)
          }
        } finally {
          setBusy(false)
          refresh()
          try { window.dispatchEvent(new CustomEvent(TELA_IMAGE_TOOLS_EVENT)) } catch { /* ignore */ }
        }
      }
      const toggleImageTools = () => run(async () => {
        const enabled = Boolean(state && state.imageTools && state.imageTools.enabled)
        const out = await call('POST', '/image-tools', { enabled: !enabled })
        if (out && out.imageTools) {
          setState((prev) => prev ? Object.assign({}, prev, { imageTools: out.imageTools }) : prev)
        }
        flash(uiLang === 'en'
          ? (enabled ? 'Disabled DSH local image generation / editing.' : 'Enabled DSH local image generation / editing.')
          : (enabled ? '已关闭 DSH 本地生图 / 改图能力' : '已开启 DSH 本地生图 / 改图能力'), c.ok)
      })
      const openModelEditor = (pageId, versionId, options) => {
        const opts = options || {}
        setVersionManager(null)
        setModelConfigHome(false)
        setModelEditor({
          pageId: pageId || 'fl',
          versionId: versionId || '',
          newKind: opts.newKind || '',
          startNew: Boolean(opts.startNew),
          returnHome: Boolean(opts.returnHome),
          stamp: Date.now() + Math.random(),
        })
      }
      const openModelHome = () => {
        setVersionManager(null)
        setModelEditor(null)
        setModelConfigHome(true)
      }
      const openVersionManager = (pageId) => setVersionManager({ pageId })
      const activateModelVersion = (pageId, versionId) => run(async () => {
        await call('POST', '/model-config/active', { page: pageId, versionId })
        flash('已切换模型版本，生成时会自动应用', c.ok)
      })
      const duplicateModelVersion = (pageId, versionId) => run(async () => {
        await call('POST', '/model-config/duplicate', { page: pageId, versionId })
        flash('已复制模型版本', c.ok)
      })
      const deleteModelVersion = (pageId, versionId) => run(async () => {
        await call('POST', '/model-config/delete', { page: pageId, versionId })
        flash('已删除模型版本', c.ok)
      })
      const ensureEngineForPage = async (pageId, versionId) => {
        const body = { page: pageId }
        if (versionId) body.versionId = versionId
        await call('POST', '/engine/ensure', body)
      }
      const switchCurrentEngine = (pageId) => run(async () => {
        await ensureEngineForPage(pageId)
        flash('引擎已切换到当前模型版本', c.ok)
      })

      // Switching the pipeline means switching the checkpoint, which only a
      // restart can do; one call does both.
      const [switching, setSwitching] = React.useState(false)
      const switchPipeline = (presetPath) => run(async () => {
        setSwitching(true)
        try {
          const out = await call('POST', '/switch', { preset: presetPath })
          if (out && out.error) throw new Error(out.error)
          flash('引擎启动成功', c.ok)
        } finally {
          setSwitching(false)
        }
      })

      // 预设配置：读取固定预设 → 表单 → 写回。
      const closePresetForm = () => {
        const dirty = Boolean(presetForm && presetForm.dirty)
          || String(presetTextEncoder).trim() !== String(presetTextEncoderBase.current).trim()
          || Object.values(presetDrafts.current).some((draft) => draft && draft.dirty
            && (!presetForm || draft.target !== presetForm.target))
        if (dirty) setPresetCloseOpen(true)
        else setPresetForm(null)
      }

      const openPresetForm = (target) => run(async () => {
        const opening = !presetForm
        if (presetForm) {
          if (presetForm.target && presetForm.target !== target) {
            presetDrafts.current[presetForm.target] = Object.assign({}, presetForm, { saving: false, error: '' })
          }
        } else {
          presetDrafts.current = {}
        }
        const cached = presetDrafts.current[target]
        if (cached) {
          setPresetForm(Object.assign({}, cached, { saving: false, error: '' }))
          return
        }
        const data = await call('GET', '/preset-config?target=' + encodeURIComponent(target))
        if (opening) {
          const encoder = String(data.textEncoder || '')
          presetTextEncoderBase.current = encoder
          setPresetTextEncoder(encoder)
        }
        const keys = data.keys || {}
        const form = {
          target: data.target, label: data.label, file: data.file, exists: data.exists,
          fixed: data.fixed, models: data.models || [], loras: data.loras || [],
          checkpoint: keys.checkpoint || '', manualPath: '',
          lora: data.loraFile || 'none',
          loraStrength: data.loraStrength || '1.0', sampler: keys.sampler || '',
          cfg: keys.cfg || '', knots: keys.knots || '', spark: (keys.spark || 'on') !== 'off',
          saving: false, error: '', dirty: false,
        }
        presetDrafts.current[target] = form
        setPresetForm(form)
      })

      const savePresetForm = () => {
        const form = presetForm
        if (!form) return
        const encoderValue = String(presetTextEncoder).trim()
        const encoderChanged = encoderValue !== String(presetTextEncoderBase.current).trim()
        const valid = (item) => Boolean(item && (item.checkpoint || String(item.manualPath || '').trim()))
        // One "保存" saves every tab that was edited in this session, not just
        // the one currently on screen.
        const pending = new Map()
        for (const [key, draft] of Object.entries(presetDrafts.current)) {
          if (draft && draft.dirty) pending.set(draft.target || key, Object.assign({}, draft, { target: draft.target || key }))
        }
        if (form.dirty || valid(form)) pending.set(form.target, form)
        const order = ['fl', 'ref', 'remake', 'scene']
        const forms = [...pending.values()].sort((a, b) => {
          const ia = order.indexOf(a.target)
          const ib = order.indexOf(b.target)
          return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
        })
        if (!forms.length && !encoderChanged) {
          flash('没有需要保存的改动', c.warn)
          return
        }
        run(async () => {
          setPresetForm(Object.assign({}, form, { saving: true, error: '' }))
          try {
            const saved = []
            for (const item of forms) {
              const body = {
                target: item.target,
                checkpoint: String(item.manualPath || '').trim() || item.checkpoint,
              }
              if (!item.fixed) {
                body.lora = item.lora
                body.loraStrength = Number(item.loraStrength)
                body.sampler = item.sampler
                body.cfg = item.cfg
                body.knots = item.knots
                body.spark = item.spark
              }
              try {
                const out = await call('POST', '/preset-save', body)
                saved.push(String(out.file || '').split(/[\\/]/).pop())
              } catch (error) {
                throw new Error((item.label || item.target) + '：' + String(error.message || error))
              }
            }
            if (encoderChanged) {
              await call('POST', '/settings', { textEncoder: encoderValue })
              presetTextEncoderBase.current = encoderValue
              setPresetTextEncoder(encoderValue)
            }
            const bits = []
            if (saved.length) bits.push('已保存：' + saved.join('、'))
            if (encoderChanged) bits.push('文本编码器已更新')
            flash(bits.join('；'), c.ok)
            presetDrafts.current = {}
            setPresetForm(null)
          } catch (error) {
            setPresetForm(Object.assign({}, form, { saving: false, error: String(error.message || error) }))
          }
        })
      }

      const openSettings = () => run(async () => {
        const info = await call('GET', '/settings')
        setSettingsForm({
          exe: info.settings.exe || '',
          saving: false, error: '',
        })
      })

      const persistSettings = (form) => {
        run(async () => {
          setSettingsForm(Object.assign({}, form, { saving: true, error: '' }))
          try {
            await call('POST', '/settings', { exe: form.exe })
            flash('已保存，并重新检测引擎环境', c.ok)
            setSettingsForm(null)
          } catch (error) {
            setSettingsForm(Object.assign({}, form, { saving: false, error: String(error.message || error) }))
          }
        })
      }
      const saveSettings = () => {
        const form = settingsForm
        if (!form) return
        persistSettings(form)
      }

      const installTela = (dir) => run(async () => {
        setInstallingTela(true)
        try {
          const out = await call('POST', '/install-tela', dir ? { dir } : {})
          flash('tela 已安装：v' + (out.version || '?'), c.ok)
        } finally {
          setInstallingTela(false)
        }
      })

      const pickTela = () => run(async () => {
        const out = await call('POST', '/pick-file', { kind: 'all' })
        if (out && out.path) {
          await call('POST', '/settings', { exe: out.path })
          flash('已选择 tela.exe', c.ok)
        }
      })

      const cancelInstall = () => run(async () => {
        await call('POST', '/install-tela/cancel', {})
        flash('正在取消安装…', c.warn)
      })

      const installFfmpeg = () => run(async () => {
        await call('POST', '/install-ffmpeg', {})
        flash('ffmpeg 已安装', c.ok)
      })

      const cancelFfmpeg = () => run(async () => {
        await call('POST', '/install-ffmpeg/cancel', {})
        flash('正在取消安装 ffmpeg…', c.warn)
      })

      const clearDraftsNow = () => {
        try {
          window.localStorage.removeItem(DRAFT_KEY)
          window.localStorage.removeItem(REMAKE_KEY)
          window.localStorage.removeItem(SCENE_KEY)
          window.localStorage.removeItem(LONG_KEY)
          window.localStorage.removeItem(STORYBOARD_KEY)
          window.localStorage.removeItem(IMAGE_KEY)
          window.sessionStorage.removeItem(IMAGE_RESULTS_KEY)
        } catch { /* storage blocked */ }
        const blank = (mode) => ({
          version: 2,
          shots: [newShot(mode === 'fl' ? 'generate' : 'auto')],
        })
        setDrafts({ fl: blank('fl'), ref: blank('ref') })
        setSlot(null)
        setRemakeGuide('')
        setRemakeGuideFrames(0)
        setRemakeGuideFps(0)
        setRemakeGuideSeconds(0)
        setRemakeGuideW(0)
        setRemakeGuideH(0)
        setRemakeRefs(normalizeRefSlots([], 4))
        setRemakeActiveRef(null)
        setRemakePinsOpen(false)
        setRemakePrompt('')
        setRemakeIdea('')
        setRemakeSkillNotes('')
        setRemakeAspect('auto')
        setRemakeMP('0.38')
        setRemakeBase('')
        setRemakeBaseAt('0')
        setRemakeBaseFrame(0)
        setRemakeTool(null)
        setRemakeToolResult(null)
        setRemakeUpload(null)
        setSceneGuide('')
        setSceneFrames(0)
        setSceneFps(0)
        setSceneSeconds(0)
        setScenePxW(0)
        setScenePxH(0)
        setSceneRefs(normalizeRefSlots([], 2))
        setSceneActiveRef(null)
        setScenePrompt('')
        setSceneAspect('auto')
        setSceneMP('0.38')
        setSceneUpload(null)
        setImageName('')
        setImageEditName('')
        setImageRedrawName('')
        setImagePrompt('')
        setImageEditPrompt('')
        setImageRedrawPrompt('')
        setImagePromptBusy(false)
        setImagePromptUndo('')
        setImageEditPromptBusy(false)
        setImageEditPromptUndo('')
        setImageRedrawPromptBusy(false)
        setImageRedrawPromptUndo('')
        setImageAspect('1:1')
        setImageMP('4')
        setImageSeed('-1')
        setImageCount('1')
        setImageEditMP('4')
        setImageEditSeed('-1')
        setImageEditCount('1')
        setImageRedrawSeed('-1')
        setImageRedrawCount('1')
        setImageEditSources(['', ''])
        setImageEditAspect('auto')
        setImageEditDims({})
        setImageEditActive(null)
        setImageRedrawFocus('')
        setImageRedrawSource('')
        setImageRedrawDenoise('0.65')
        setImageRedrawDims(null)
        setImageRedrawMask('')
        setImageRedrawMaskDims(null)
        setImageRedrawFacefix(false)
        setImageRedrawMaskGrow('0')
        setImageRedrawMaskFeather('0')
        setImageRedrawMaskInvert(false)
        setImageRedrawRefs(['', ''])
        setRedrawMaskOpen(false)
        setImageProgress(null)
        setImageResults([])
        setUpscaleSel({})
        setUpscaleExtra([])
        setSelected({})
        setStoryForms({ fl: freshStoryboardForm(), ref: freshStoryboardForm() })
        setLongPromptBusy(false)
        setZoom(null)
        setClearOpen(false)
        const en = uiLang === 'en'
        const clearRecords = (endpoint, payload) => call('POST', endpoint, payload || {})
          .catch((error) => ({ error: String((error && error.message) || error) }))
        Promise.all([
          clearRecords('/upscale/clear'),
          clearRecords('/jobs/clear', { kind: 'remake' }),
          clearRecords('/jobs/clear', { kind: 'storyboard' }),
        ]).then(([upscale, remake, storyboard]) => {
          const removed = Number(upscale && upscale.removed) || 0
          const cleared = Number(remake && remake.cleared) || 0
          const clearedStoryboard = Number(storyboard && storyboard.cleared) || 0
          const parts = [en ? 'Draft cleared; configuration and files untouched' : '草稿已清空，配置和文件没动']
          if (removed) parts.push(en ? 'cleared ' + removed + ' upscale record(s)' : '已清除 ' + removed + ' 条超分任务记录')
          if (cleared) parts.push(en ? 'cleared ' + cleared + ' Person replacement result(s)' : '已清空 ' + cleared + ' 条人物替换结果')
          if (clearedStoryboard) parts.push(en ? 'cleared ' + clearedStoryboard + ' Storyboard generation record(s)' : '已清除 ' + clearedStoryboard + ' 条分镜生成记录')
          const failures = []
          if (upscale && upscale.error) failures.push((en ? 'upscale records: ' : '超分任务记录：') + upscale.error)
          if (remake && remake.error) failures.push((en ? 'Person replacement results: ' : '人物替换结果：') + remake.error)
          if (storyboard && storyboard.error) failures.push((en ? 'Storyboard generation records: ' : '分镜生成记录：') + storyboard.error)
          if (failures.length) {
            flash((en ? 'Draft cleared, but not cleared: ' : '草稿已清空，但没清掉：')
              + failures.join(en ? '; ' : '；'), c.error)
          } else {
            flash(parts.join(en ? ' · ' : '；'), c.ok)
          }
          refresh()
        })
      }

      const softRefresh = () => run(async () => {
        await refresh()
        if (tab === 'outputs') {
          const info = await call('GET', '/outputs?page=' + page + '&size=50')
          setClips(info.outputs || [])
          setPageInfo({ page: info.page || 1, pages: info.pages || 1, total: info.total || 0 })
          if (info.page !== page) setPage(info.page)
        }
        if (tab === 'images') await loadImageLibrary(imagePage)
        flash('已刷新当前数据', c.ok)
      })

      // Pull the last frame of a finished clip and start the next shot with it:
      // as the first frame (首尾帧) or as reference image 1 (参考图).
      const continueFromFrame = (sourcePath, target) => run(async () => {
        const out = await call('POST', '/extract-last-frame', { path: sourcePath, lang: uiLang })
        setDrafts((prev) => {
          const bucket = prev[target] || { version: 2, shots: [] }
          const shots = Array.isArray(bucket.shots) ? bucket.shots : []
          const previous = shots[shots.length - 1]
          const fresh = newShot(target === 'fl' ? 'generate' : 'auto')
          if (previous) {
            for (const key of ['ratio', 'mp', 'seconds', 'audio', 'manual', 'sizeText', 'framesText']) {
              if (previous[key] !== undefined) fresh[key] = previous[key]
            }
          }
          if (target === 'fl' && fresh.audio === 'auto') fresh.audio = 'generate'
          fresh.seed = '-1'
          fresh.name = ''
          if (target === 'ref') fresh.ref1 = out.path
          else fresh.first = out.path
          return Object.assign({}, prev, {
            [target]: Object.assign({}, bucket, { shots: [fresh].concat(shots) }),
          })
        })
        setTab(target)
        window.setTimeout(() => {
          let node = columnRef.current
          while (node) {
            if (node.scrollHeight > node.clientHeight + 4) { node.scrollTop = 0; break }
            node = node.parentElement
          }
        }, 60)
        flash(target === 'ref'
          ? '已新建参考图镜头（在最上面）：参考图 1 = 上段尾帧，填好提示词再生成'
          : '已新建首尾帧镜头（在最上面）：首帧 = 上段尾帧，填好提示词再生成', c.ok)
      })

      // The same task rows are used by every page: keyframe shots, Viggle
      // remake and scene replacements all get the same preview/save/discard/continue
      // actions instead of page-specific result cards.
      const renderTaskPanel = (rows, title, saveName, showEngineNote = true) => {
        if (!rows || !rows.length) return null
        const ordered = rows.slice().sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
        return h('div', {
          style: {
            border: '1px solid ' + c.borderStrong, borderRadius: 10, background: c.layer1,
            boxShadow: '0 1px 3px rgba(0,0,0,0.07)', padding: '2px 12px 8px',
          },
        },
        h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text2, padding: '8px 0 2px' } },
          title,
          showEngineNote
            ? h('span', { style: { fontWeight: 400, marginLeft: 6 } }, '（引擎不支持中断渲染）')
            : null),
        ordered.map((job) => h(JobRow, {
          key: job.id, job,
          onContinue: (source, target) => continueFromFrame(source, target),
          onReveal: (target) => run(async () => {
            await call('POST', '/reveal', { path: target.savedTo })
          }),
          onPreview: (target) => setPlaying({
            name: target.savedTo ? target.savedTo.split(/[\\/]/).pop() : (target.name || target.id),
            url: target.savedTo
              ? API + '/clip?path=' + encodeURIComponent(target.savedTo)
              : API + '/preview?id=' + encodeURIComponent(target.id),
            saved: Boolean(target.savedTo),
            path: target.savedTo || '',
          }),
          onSave: (id) => run(async () => {
            const saved = await call('POST', '/save', { id, name: saveName || '' })
            flash('已保存到 ' + saved.path)
          }),
          onDiscard: (id) => run(async () => {
            await call('POST', '/discard', { id })
            flash('已放弃这条，临时文件已删除')
          }),
        })))
      }

      const moveMerge = (index, delta) => setMergeList((prev) => {
        if (!prev) return prev
        const next = prev.slice()
        const to = index + delta
        if (to < 0 || to >= next.length) return prev
        const item = next.splice(index, 1)[0]
        next.splice(to, 0, item)
        return next
      })

      const removeMerge = (index) => setMergeList((prev) => (prev ? prev.filter((_, at) => at !== index) : prev))

      const confirmMerge = () => {
        const paths = mergeList
        if (!paths || paths.length < 2) return
        run(async () => {
          const out = await call('POST', '/concat', {
            paths, name: defaultNamePrefix('long') + shortStamp(),
          })
          setMergeList(null)
          setSelected({})
          const info = await call('GET', '/outputs?page=' + page + '&size=50')
          setClips(info.outputs || [])
          setPageInfo({ page: info.page || 1, pages: info.pages || 1, total: info.total || 0 })
          if (info.page !== page) setPage(info.page)
          flash('已合并：' + out.name + (out.mode === 'reencode' ? '（参数不一致，已重新编码）' : '（无损拼接）'), c.ok)
        })
      }

      // Tela Multi-Shot Storyboard editing. The AI writes the whole shots array
      // before rendering; Tela itself chains frames and concatenates the clips.
      const patchStoryboardShot = (id, patch) => setLongForm((prev) => Object.assign({}, prev, {
        shots: prev.shots.map((shot) => (shot.id === id ? Object.assign({}, shot, patch) : shot)),
      }))

      const addStoryboardShot = () => setLongForm((prev) => {
        if (prev.shots.length >= STORYBOARD_MAX_SHOTS) {
          flash(uiLang === 'en' ? 'Add at most 64 shots' : '最多添加 64 个镜头', c.warn)
          return prev
        }
        return Object.assign({}, prev, { shots: prev.shots.concat([newStoryboardShot()]) })
      })

      const removeStoryboardShot = (id) => setLongForm((prev) => Object.assign({}, prev, {
        shots: prev.shots.filter((shot) => shot.id !== id),
      }))

      const moveStoryboardShot = (id, delta) => setLongForm((prev) => {
        const index = prev.shots.findIndex((shot) => shot.id === id)
        const to = index + delta
        if (index < 0 || to < 0 || to >= prev.shots.length) return prev
        const shots = prev.shots.slice()
        const item = shots.splice(index, 1)[0]
        shots.splice(to, 0, item)
        return Object.assign({}, prev, { shots })
      })

      const uploadStoryboardImage = (pipeline, shotId, field, file) => run(async () => {
        if (!file) throw new Error('没有读到图片')
        if (!/^image\//.test(file.type || '') && !isStoryboardImagePath(file.name)) {
          throw new Error(uiLang === 'en' ? 'Only PNG / JPEG / WebP images are supported' : '首帧和尾帧只支持 PNG / JPEG / WebP 图片')
        }
        const payload = await uploadWithProgress(file, () => undefined)
        if (!payload || !payload.path) throw new Error('上传后没有返回文件路径')
        setStoryFormFor(pipeline, (prev) => Object.assign({}, prev, {
          shots: prev.shots.map((shot) => (shot.id === shotId
            ? Object.assign({}, shot, { [field]: payload.path })
            : shot)),
        }))
        flash(uiLang === 'en'
          ? (field === 'first' ? 'First frame uploaded' : 'Last frame uploaded')
          : (field === 'first' ? '首帧已上传' : '尾帧已上传'), c.ok)
      })

      const uploadStoryboardRefs = (pipeline, shotId, files) => run(async () => {
        const list = Array.from(files || []).filter(Boolean)
        if (!list.length) return
        const allowed = /\.(png|jpe?g|webp|mp4|mov|webm|wav|mp3|flac|ogg)$/i
        for (const file of list) {
          if (!allowed.test(file.name || '')) {
            throw new Error(uiLang === 'en'
              ? 'Unsupported reference file: ' + (file.name || 'unknown')
              : '参考素材只支持 PNG / JPEG / WebP、MP4 / MOV / WebM、WAV / MP3 / FLAC / OGG：' + (file.name || '未知文件'))
          }
        }
        const paths = []
        for (const file of list) {
          const payload = await uploadWithProgress(file, () => undefined)
          if (!payload || !payload.path) throw new Error('上传后没有返回文件路径')
          paths.push(payload.path)
        }
        setStoryFormFor(pipeline, (prev) => Object.assign({}, prev, {
          shots: prev.shots.map((shot) => (shot.id === shotId
            ? Object.assign({}, shot, { refs: (shot.refs || []).concat(paths) })
            : shot)),
        }))
        flash(uiLang === 'en'
          ? 'Added ' + paths.length + ' reference file(s)'
          : '已添加 ' + paths.length + ' 个参考素材', c.ok)
      })

      const runStoryboardAi = () => run(async () => {
        const pipeline = storyPipeline
        const form = storyForms[pipeline]
        const idea = String(form.idea || '').trim()
        if (!idea) {
          flash(uiLang === 'en'
            ? 'Write a story or idea first.'
            : '先写故事或想法，再让 AI 帮你生成分镜。', c.warn)
          return
        }
        if ((form.shots || []).length && !window.confirm(uiLang === 'en'
          ? 'AI will replace all current shots. Continue?'
          : 'AI 生成会替换当前所有镜头，继续吗？')) return
        const targetText = String(form.targetSeconds || '').trim()
        let targetSeconds = 0
        if (targetText) {
          targetSeconds = Number(targetText)
          if (!Number.isFinite(targetSeconds) || targetSeconds <= 0) {
            throw new Error(uiLang === 'en'
              ? 'Video length must be greater than 0 seconds'
              : '视频时长必须大于 0 秒')
          }
        }
        setLongPromptBusy(true)
        try {
          const out = await call('POST', '/storyboard/plan', {
            pipeline: pipeline === 'ref' ? 'ref2va' : 'fl2va',
            idea,
            targetSeconds: targetSeconds || '',
            promptProfileId: activePromptProfile('long').id,
            language: uiLang === 'en' ? 'en' : 'zh',
          })
          const incoming = Array.isArray(out && out.shots) ? out.shots : []
          if (!incoming.length) throw new Error(uiLang === 'en' ? 'AI returned no shots' : 'AI 没有返回镜头')
          const shots = incoming.map((shot) => normalizeStoryboardShot({
            prompt: shot.prompt,
            seconds: shot.seconds,
            chain: shot.chain,
          }))
          setStoryFormFor(pipeline, (prev) => Object.assign({}, prev, { shots }))
          flash(uiLang === 'en'
            ? 'AI storyboard ready: ' + shots.length + ' shots. Review them, then generate when ready.'
            : 'AI 分镜已生成：' + shots.length + ' 个镜头；检查后可以继续修改，准备好了再生成。', c.ok)
        } finally {
          setLongPromptBusy(false)
        }
      })

      const submitStoryboardJob = () => run(async () => {
        const pipeline = storyPipeline
        const form = storyForms[pipeline]
        const pageId = pipeline
        const summary = (modelPages[pageId] || {}).summary || {}
        if (summary.kind === 'latent') {
          throw new Error(uiLang === 'en'
            ? 'The current model does not support storyboards. Switch back to Pika H3 or another H3 model first.'
            : '当前模型不支持分镜。请切换回 Pika H3 或其他 H3 模型后再试。')
        }
        const shots = (form.shots || []).map((shot, index) => {
          const label = (uiLang === 'en' ? 'Shot ' : '镜头 ') + (index + 1)
          const prompt = String(shot.prompt || '').trim()
          if (!prompt) throw new Error(uiLang === 'en'
            ? label + ' has no prompt'
            : label + '还没有提示词')
          const seconds = Number(shot.seconds)
          if (!Number.isFinite(seconds) || seconds <= 0) {
            throw new Error(uiLang === 'en'
              ? label + ' needs a duration greater than 0'
              : label + '的时长必须大于 0')
          }
          const cfgText = String(shot.cfg || '').trim()
          if (cfgText && Number(shot.cfg) > 1 && !String(shot.promptNeg || '').trim()) {
            throw new Error(uiLang === 'en'
              ? label + ': CFG is above 1, so fill in a negative prompt'
              : label + '：调高提示词贴合度（CFG）后，需要填写「不想出现的内容（负面提示词）」')
          }
          return {
            prompt,
            seconds,
            chain: shot.chain !== false,
            seed: String(shot.seed || ''),
            cfg: String(shot.cfg || ''),
            promptNeg: String(shot.promptNeg || ''),
            refmod: String(shot.refmod || ''),
            first: shot.first || '',
            last: shot.last || '',
            refs: Array.isArray(shot.refs) ? shot.refs.filter(Boolean) : [],
          }
        })
        if (!shots.length) throw new Error(uiLang === 'en' ? 'Add at least one shot' : '至少添加 1 个镜头')
        if (shots.length > STORYBOARD_MAX_SHOTS) throw new Error(uiLang === 'en' ? 'Add at most 64 shots' : '最多支持 64 个镜头')
        const seedText = String(form.seed || '').trim()
        if (seedText && seedText !== '-1' && !/^-?\d+$/.test(seedText)) {
          throw new Error(uiLang === 'en' ? 'The base seed must be an integer' : '基础种子必须是整数')
        }
        await ensureEngineForPage(pageId)
        const name = String(form.name || '').trim() || (defaultNamePrefix('storyboard') + shortStamp())
        await call('POST', '/storyboard/jobs', {
          page: pageId,
          language: uiLang === 'en' ? 'en' : 'zh',
          name,
          source: 'storyboard',
          size: sizeFor({ ratio: form.ratio, mp: form.mp }),
          audio: form.audio === 'none' ? 'none' : 'generate',
          seed: seedText,
          shots,
        })
        flash(uiLang === 'en'
          ? 'Submitted. The shots will be generated in order and combined into one video.'
          : '已提交。会按镜头顺序生成，完成后合成一条视频。', c.ok)
      })

      // A pasted or dropped image is uploaded to the Host, saved under
      // D:\tela\input, and its path lands in the armed shot field.
      const acceptImage = (file, target, allowVideo) => run(async () => {
        if (!file) throw new Error('没有读到文件')
        const video = /^video\//.test(file.type || '') || isVideoPath(file.name)
        if (video && !allowVideo) throw new Error('这个位置只收图片，参考视频请放到「参考图」槽')
        if (!video && file.type && !/^image\//.test(file.type)) {
          throw new Error('只支持图片或视频：' + (file.type || '未知类型'))
        }
        const name = file.name || ('paste-' + Date.now() + '.png')
        const res = await fetch(API + '/upload?name=' + encodeURIComponent(name), {
          method: 'POST',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        })
        const payload = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(payload.error || ('上传失败 HTTP ' + res.status))
        const dest = target || pasteSlot()
        if (!dest) throw new Error('没有可以放置图片的位置')
        patchShot(dest.shotId, { [dest.field]: payload.path })
        flash((isVideoPath(payload.path) ? '视频' : '图片') + '已存入输入文件夹')
      })

      // The field you clicked takes the paste; with nothing selected yet, fill the
      // first empty field of the first shot that still has room.
      // Voice references travel the same upload path as images; the Host stores
      // them under D:\tela\input and returns the absolute path the draft keeps.
      const acceptAudio = (file, target) => run(async () => {
        if (!file) throw new Error('没有读到文件')
        if (!/\.(wav|mp3|flac|ogg|m4a)$/i.test(file.name || '')) {
          throw new Error('只支持 wav / mp3 / flac / ogg / m4a')
        }
        const name = file.name || ('audio-' + Date.now() + '.wav')
        const response = await fetch(API + '/upload?name=' + encodeURIComponent(name), {
          method: 'POST',
          headers: { 'Content-Type': file.type || 'audio/wav' },
          body: file,
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(payload.error || ('上传失败 HTTP ' + response.status))
        if (!target) throw new Error('没有可以放置音频的位置')
        patchShot(target.shotId, { [target.field]: payload.path })
        flash('音频已存入输入文件夹')
      })

      const uploadImageSourceFile = async (file) => {
        if (!file) throw new Error('没有读到文件')
        const looksLikeImage = /^image\//.test(file.type || '')
          || /\.(png|jpe?g|webp)$/i.test(file.name || '')
        if (!looksLikeImage) throw new Error('这里只收图片文件：' + (file.type || '未知类型'))
        const name = file.name || ('paste-' + Date.now() + '.png')
        const response = await fetch(API + '/upload?name=' + encodeURIComponent(name), {
          method: 'POST',
          headers: { 'Content-Type': file.type || 'application/octet-stream' },
          body: file,
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(payload.error || ('上传失败 HTTP ' + response.status))
        if (!payload.path) throw new Error('上传后没有返回文件路径')
        return payload.path
      }

      const acceptImageSource = (file, onPath, onDims) => run(async () => {
        const path = await uploadImageSourceFile(file)
        onPath(path)
        if (onDims) onDims(null)
        flash('图片已存入输入文件夹')
      })

      const acceptRedrawBase = (file) => run(async () => {
        const path = await uploadImageSourceFile(file)
        setImageRedrawSource(path)
        setImageRedrawDims(null)
        setImageRedrawMask('')
        setImageRedrawMaskDims(null)
        setImageRedrawFacefix(false)
        setImageRedrawMaskGrow('0')
        setImageRedrawMaskFeather('0')
        setImageRedrawMaskInvert(false)
        flash('图片已存入输入文件夹')
      })

      const saveRedrawMask = async (blob, dims, modifiers) => {
        const file = new File(
          [blob], 'redraw-mask-' + Date.now() + '.png', { type: 'image/png' },
        )
        const path = await uploadImageSourceFile(file)
        setImageRedrawMask(path)
        setImageRedrawMaskDims({ w: dims.w, h: dims.h })
        setImageRedrawMaskGrow(maskPxValue(modifiers && modifiers.grow))
        setImageRedrawMaskFeather(maskPxValue(modifiers && modifiers.feather))
        setImageRedrawMaskInvert(Boolean(modifiers && modifiers.invert))
        flash('遮罩已保存')
      }

      const removeRedrawMask = () => {
        setImageRedrawMask('')
        setImageRedrawMaskDims(null)
        setImageRedrawFacefix(false)
        setImageRedrawMaskGrow('0')
        setImageRedrawMaskFeather('0')
        setImageRedrawMaskInvert(false)
        flash('遮罩已移除')
      }

      const openRedrawMaskEditor = () => {
        if (!imageRedrawSource) {
          flash('请先上传底图，再编辑遮罩', c.warn)
          return
        }
        setRedrawMaskOpen(true)
      }

      const appendImageEditRef = (file) => run(async () => {
        const path = await uploadImageSourceFile(file)
        const nextIndex = imageEditSources.length
        setImageEditSources((prev) => (prev.length >= IMAGE_EDIT_MAX_REFS ? prev : prev.concat(path)))
        if (nextIndex < IMAGE_EDIT_MAX_REFS) setImageEditActive(nextIndex)
        flash('参考图已存入输入文件夹')
      })

      const appendImageEditSlot = () => {
        const nextIndex = imageEditSources.length
        if (nextIndex >= IMAGE_EDIT_MAX_REFS) return
        setImageEditSources((prev) => (prev.length >= IMAGE_EDIT_MAX_REFS ? prev : prev.concat('')))
        setImageEditActive(nextIndex)
      }

      const replaceImageEditRef = (index, file) => run(async () => {
        const path = await uploadImageSourceFile(file)
        setImageEditSources((prev) => {
          if (index < 0 || index >= prev.length) return prev
          const next = prev.slice()
          next[index] = path
          return next
        })
        setImageEditActive(index)
        flash('参考图已更新')
      })

      const clearImageEditRef = (index) => {
        setImageEditSources((prev) => prev.map((item, i) => (i === index ? '' : item)))
      }

      const removeImageEditSlot = (index) => {
        if (index < 2) return
        setImageEditSources((prev) => prev.filter((_, i) => i !== index))
        setImageEditActive((current) => {
          if (typeof current !== 'number') return current
          if (current === index) return null
          if (current > index) return current - 1
          return current
        })
      }

      const appendImageRedrawRefSlot = () => {
        const nextIndex = imageRedrawRefs.length
        if (nextIndex >= IMAGE_EDIT_MAX_REFS) return
        setImageRedrawRefs((prev) => (prev.length >= IMAGE_EDIT_MAX_REFS ? prev : prev.concat('')))
        setImageRedrawFocus('ref:' + nextIndex)
      }

      const replaceImageRedrawRef = (index, file) => run(async () => {
        const path = await uploadImageSourceFile(file)
        setImageRedrawRefs((prev) => {
          if (index < 0 || index >= prev.length) return prev
          const next = prev.slice()
          next[index] = path
          return next
        })
        setImageRedrawFocus('ref:' + index)
        flash('参考图已更新')
      })

      const clearImageRedrawRef = (index) => {
        setImageRedrawRefs((prev) => prev.map((item, i) => (i === index ? '' : item)))
      }

      const removeImageRedrawRefSlot = (index) => {
        if (index < 2) return
        setImageRedrawRefs((prev) => prev.filter((_, i) => i !== index))
        setImageRedrawFocus((current) => {
          if (typeof current !== 'string' || !current.startsWith('ref:')) return current
          const currentIndex = Number(current.slice(4))
          if (currentIndex === index) return ''
          if (currentIndex > index) return 'ref:' + (currentIndex - 1)
          return current
        })
      }

      // Paste fills the selected slot; with nothing selected it fills the first
      // empty box, or appends one more when every box is already full.
      React.useEffect(() => {
        if (redrawMaskOpen || (tab !== 'imgedit' && tab !== 'redraw')) return undefined
        const onPaste = (event) => {
          if (!workbenchOwnsPaste(event)) return
          const items = event.clipboardData && event.clipboardData.items
            ? Array.from(event.clipboardData.items)
            : []
          const image = items.find((entry) => entry.type && entry.type.indexOf('image/') === 0)
          if (!image) return
          const file = image.getAsFile()
          if (!file) return
          event.preventDefault()
          if (tab === 'imgedit') {
            let target = -1
            if (typeof imageEditActive === 'number'
              && imageEditActive >= 0 && imageEditActive < imageEditSources.length) {
              target = imageEditActive
            } else {
              target = imageEditSources.findIndex((item) => !item)
            }
            if (target >= 0) {
              replaceImageEditRef(target, file)
            } else if (imageEditSources.length >= IMAGE_EDIT_MAX_REFS) {
              flash('最多支持 ' + IMAGE_EDIT_MAX_REFS + ' 张参考图', c.warn)
            } else {
              appendImageEditRef(file)
            }
          } else {
            const focus = imageRedrawFocus
            if (focus.startsWith('ref:')) {
              const index = Number(focus.slice(4))
              if (Number.isInteger(index) && index >= 0 && index < imageRedrawRefs.length) {
                replaceImageRedrawRef(index, file)
                return
              }
            }
            setImageRedrawFocus('base')
            acceptRedrawBase(file)
          }
        }
        window.addEventListener('paste', onPaste)
        return () => window.removeEventListener('paste', onPaste)
      }, [tab, imageEditActive, imageEditSources, imageRedrawFocus, imageRedrawRefs, redrawMaskOpen])

      const emptyRefField = (shot) => {
        for (let index = 1; index <= 9; index += 1) {
          if (!shot['ref' + index]) return 'ref' + index
        }
        return 'ref9'
      }
      const validSlot = () => (slot && form.shots.some((shot) => shot.id === slot.shotId) ? slot : null)
      const pasteSlot = () => {
        const currentSlot = validSlot()
        if (currentSlot) return currentSlot
        // In the reference tab the visible slots are the ref ones; filling an
        // invisible `first` field would swallow the file silently.
        if (tab === 'ref') {
          const shot = form.shots[0]
          return shot ? { shotId: shot.id, field: emptyRefField(shot) } : null
        }
        for (const shot of form.shots) {
          if (!shot.first) return { shotId: shot.id, field: 'first' }
          if (!shot.last) return { shotId: shot.id, field: 'last' }
        }
        return form.shots[0] ? { shotId: form.shots[0].id, field: 'first' } : null
      }

      const onPaste = (event) => {
        const items = event.clipboardData && event.clipboardData.items
        if (!items) return
        for (const item of items) {
          if (item.kind !== 'file') continue
          const file = item.getAsFile()
          if (!file) continue
          const video = /^video\//.test(file.type || '') || isVideoPath(file.name)
          if (!video && !/^image\//.test(file.type || '')) continue
          const dest = validSlot() || pasteSlot()
          if (video && !(dest && String(dest.field).startsWith('ref'))) {
            flash('视频只能放在「参考图」槽，切到参考图页签再粘贴', c.warn)
            return
          }
          event.preventDefault()
          acceptImage(file, dest, video)
          return
        }
      }

      const onDrop = (event) => {
        event.preventDefault()
        const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
        if (!file) return
        const dest = validSlot() || pasteSlot()
        const allowVideo = Boolean(dest && String(dest.field).startsWith('ref'))
        acceptImage(file, dest, allowVideo)
      }

      const imageField = (shot, field, label) => {
        const key = shot.id + ':' + field
        const allowVideo = field.startsWith('ref')
        if (allowVideo && isVideoPath(shot[field])) {
          return h(VideoSlot, {
          label,
          file: shot[field],
          onPlay: () => setPlaying({
              name: String(shot[field]).split(/[\\/]/).pop(),
              url: API + '/clip?path=' + encodeURIComponent(shot[field]),
              saved: false,
              path: shot[field],
            }),
            onClear: () => patchShot(shot.id, { [field]: '' }),
          })
        }
        return h(ImageSlot, {
          label,
          file: shot[field],
          dims: dims[key],
          active: Boolean(slot && slot.shotId === shot.id && slot.field === field),
          onSelect: () => setSlot({ shotId: shot.id, field }),
          onFile: (file) => acceptImage(file, { shotId: shot.id, field }, allowVideo),
          onOpen: () => setZoom({ path: shot[field] }),
          onMeta: (w, hh) => setDims((prev) => Object.assign({}, prev, { [key]: w + '×' + hh })),
          onClear: () => patchShot(shot.id, { [field]: '' }),
          accept: allowVideo ? 'image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm' : undefined,
        })
      }

      // Two different jobs on the same box: `format` only restructures and
      // translates what is already written; `expand` invents the missing detail.
      const runPrompt = (shot, mode, pipeline) => run(async () => {
        const idea = shot.prompt.trim()
        if (!idea) {
          throw new Error(mode === 'format'
            ? '先把要转换的文字写进提示词框'
            : '先在提示词框里写一句话，比如「两个人在夕阳下接吻」')
        }
        setPromptBusy({ shotId: shot.id, mode })
        try {
          const request = {
            idea, seconds: framesFor(shot) / FPS, mode,
            first: shot.first || '', last: shot.last || '',
            // The tab id is 'ref'; the Host wants the pipeline name.
            pipeline: (pipeline === 'ref' || pipeline === 'ref2va') ? 'ref2va' : 'fl2va',
            refs: (pipeline === 'ref' || pipeline === 'ref2va')
              ? ['ref1', 'ref2', 'ref3', 'ref4', 'ref5', 'ref6', 'ref7', 'ref8', 'ref9'].map((key) => shot[key]).filter(Boolean)
              : [],
            audios: (pipeline === 'ref' || pipeline === 'ref2va')
              ? ['audio1', 'audio2', 'audio3', 'audio4'].map((key) => shot[key]).filter(Boolean)
              : [],
            refItems: (pipeline === 'ref' || pipeline === 'ref2va')
              ? REFERENCE_SLOT_KEYS.map((key, index) => ({
                  slot: key, slotIndex: index + 1, path: shot[key],
                })).filter((item) => item.path)
              : [],
            audioItems: (pipeline === 'ref' || pipeline === 'ref2va')
              ? AUDIO_SLOT_KEYS.map((key, index) => ({
                  slot: key, slotIndex: index + 1, path: shot[key],
                })).filter((item) => item.path)
              : [],
            audioMode: shot.audio || 'auto',
          }
          if (mode === 'expand') {
            const promptGroup = (pipeline === 'ref' || pipeline === 'ref2va') ? 'ref' : 'fl'
            request.promptProfileId = activePromptProfile(promptGroup).id
          }
          const out = await call('POST', '/prompt', request)
          setUndoMap((prev) => Object.assign({}, prev, { [shot.id]: shot.prompt }))
          patchShot(shot.id, { prompt: out.text })
          flash(
            (mode === 'format' ? '已转成 H3 格式 · ' : '已扩写 · ') + (out.model || '模型')
              + (out.profileName ? ' · ' + out.profileName : '')
              + (out.images ? ' · 读取 ' + out.images + ' 张图/帧' : ' · 未读取任何图片')
              + (out.note ? ' · ' + out.note : ''),
            (out.note || !out.images) ? c.warn : c.ok,
          )
        } finally {
          setPromptBusy(null)
        }
      })

      // Read-only: never replaces the binary, just compares versions.
      const checkUpdate = () => run(async () => {
        setCheckingUpdate(true)
        try {
          const info = await call('GET', '/update')
          if (info.error) {
            throw new Error(uiLang === 'en'
              ? 'Tela engine update check failed: ' + info.error
              : '检查 Tela 引擎更新失败：' + info.error)
          }
          if (!info.installed) {
            throw new Error(uiLang === 'en'
              ? 'Could not read the local Tela engine version'
              : '读不到本地 Tela 引擎版本')
          }
          flash(info.upToDate
            ? (uiLang === 'en'
                ? 'Tela engine is up to date (v' + info.installed + ')'
                : 'Tela 引擎已是最新 v' + info.installed)
            : (uiLang === 'en'
                ? 'Tela engine update available: v' + info.latest + ' (current v' + info.installed + ')'
                : 'Tela 引擎有新版本 v' + info.latest + '（当前 v' + info.installed + '）'),
            info.upToDate ? c.ok : c.warn)
        } finally {
          setCheckingUpdate(false)
        }
      })

      const checkPluginUpdate = () => run(async () => {
        setCheckingPluginUpdate(true)
        try {
          const info = await call('GET', '/plugin-update')
          if (info.error) {
            throw new Error(uiLang === 'en'
              ? 'Plugin update check failed: ' + info.error
              : '检查插件更新失败：' + info.error)
          }
          if (!info.installed || !info.latest) {
            throw new Error(uiLang === 'en'
              ? 'Could not compare the plugin version'
              : '无法比较插件版本')
          }
          flash(info.upToDate
            ? (uiLang === 'en'
                ? 'Workbench plugin is up to date (v' + info.installed + ')'
                : 'Tela 工作台插件已是最新 v' + info.installed)
            : (uiLang === 'en'
                ? 'Workbench plugin update available: v' + info.latest + ' (current v' + info.installed + ')'
                : 'Tela 工作台插件有新版本 v' + info.latest + '（当前 v' + info.installed + '）'),
            info.upToDate ? c.ok : c.warn)
        } finally {
          setCheckingPluginUpdate(false)
        }
      })

      const scanTela = async () => {
        setScanning(true)
        try {
          const result = await call('POST', '/scan')
          const detected = result.detected || {}
          if (!detected.exe) {
            flash('没有找到 tela.exe，请先安装 tela', c.error)
            return
          }
          flash('找到 tela ' + (detected.version || '') + '；模型文件请在页签栏右侧「修改模型配置」里检查', c.ok)
        } finally {
          setScanning(false)
          refresh()
        }
      }

      const engine = state ? state.engine : { status: 'stopped', canSubmit: false, healthOnline: false, version: '', port: 0, exe: '', preset: '', models: '', health: null }
      const jobs = state ? state.jobs : []
      const outputs = state ? state.outputs : []
      const log = state ? state.log : []
      const modelPages = (state && state.modelPages) || {}

      const imageBusyNow = Boolean(state && state.imageBusy)
      const upscalesActiveNow = Boolean(state && Array.isArray(state.upscales)
        && state.upscales.some((row) => row.status === 'running' || row.status === 'queued' || row.status === 'orphan'))
      const workInProgress = Boolean(longPromptBusy
        || jobs.some((job) => job.status !== 'completed' && job.status !== 'failed')
        || imageBusyNow
        || upscalesActiveNow)
      const storyboardSectionStyle = {
        border: '1px solid ' + c.borderStrong, borderRadius: 12, background: c.layer1,
        boxShadow: '0 1px 3px rgba(0,0,0,0.07)', padding: 14, display: 'grid', gap: 10,
      }
      const storyboardTextArea = {
        width: '100%', minHeight: 48, padding: '8px 10px', borderRadius: 8, fontSize: 13,
        fontFamily: mono, color: c.text, background: c.layer1,
        border: '1px solid ' + c.borderStrong, resize: 'vertical', boxSizing: 'border-box',
      }
      const storyboardPrimary = {
        padding: '8px 18px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
        border: '1px solid transparent', background: c.brand, color: 'var(--dsw-alias-bg-base)',
        fontWeight: 600,
      }
      const storyboardAction = {
        padding: '4px 10px', borderRadius: 7, fontSize: 11.5, cursor: 'pointer',
        border: '1px solid ' + c.borderStrong, background: c.layer1, color: c.text,
      }
      const storyboardSelectStyle = {
        padding: '7px 10px', borderRadius: 8, fontSize: 13, color: c.text,
        background: c.layer1, border: '1px solid ' + c.borderStrong, boxSizing: 'border-box',
      }
      const storyboardView = () => {
        const en = uiLang === 'en'
        const board = longForm
        const shots = Array.isArray(board.shots) ? board.shots : []
        let totalSeconds = 0
        shots.forEach((shot) => {
          const value = Number(shot.seconds)
          if (Number.isFinite(value) && value > 0) totalSeconds += value
        })
        const allDurationsFilled = shots.length > 0 && shots.every((shot) => {
          const value = Number(shot.seconds)
          return Number.isFinite(value) && value > 0
        })
        const modelSummary = (modelPages[storyPipeline] || {}).summary || {}
        const latentBlocked = modelSummary.kind === 'latent'
        const storyboardJobs = jobs.filter((job) => job.kind === 'storyboard'
          && job.storyboardPipeline === storyPipeline)
        const compactButtonStyle = { height: 30, padding: '0 12px' }
        const aiButtonStyle = Object.assign({}, PROMPT_BUTTON_STYLE, compactButtonStyle, {
          background: c.brand, color: 'var(--dsw-alias-bg-base)', border: '1px solid transparent',
        })
        const titleRow = (number, title, hint) => h('div', {
          style: { display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
        },
        h('span', { style: { fontSize: 13, fontWeight: 600, color: c.text } }, number + '. ' + title),
        hint ? h('span', { style: { fontSize: 11.5, color: c.text2 } }, hint) : null)
        const colorBlock = (content) => h('div', {
          style: {
            padding: '8px 10px', borderRadius: 8, border: '1px solid ' + c.error,
            background: c.layer2, color: c.error, fontSize: 12, lineHeight: 1.65,
          },
        }, content)
        const section = (number, title, hint, ...children) => h('section', {
          style: storyboardSectionStyle,
        }, titleRow(number, title, hint), ...children)
        const shotCard = (shot, index) => {
          const refs = Array.isArray(shot.refs) ? shot.refs : []
          const refCounts = { image: 0, video: 0, audio: 0 }
          const refEntries = refs.map((file, refIndex) => {
            const kind = storyboardRefKind(file)
            if (kind) refCounts[kind] += 1
            return { file, refIndex, kind, number: refCounts[kind] || 0 }
          })
          const detailLabel = en
            ? 'More settings: first/last frame, references, advanced options'
            : '更多设置：首帧、尾帧、参考素材、高级参数'
          const askRemove = () => {
            const hasContent = Boolean(String(shot.prompt || '').trim() || shot.first || shot.last || refs.length)
            if (hasContent && !window.confirm(en ? 'Delete this shot?' : '删除这个镜头？')) return
            removeStoryboardShot(shot.id)
          }
          const imageSlot = (fieldName, label) => h(ImageSlot, {
            label,
            file: shot[fieldName],
            active: Boolean(storyboardImageTarget
              && storyboardImageTarget.pipeline === storyPipeline
              && storyboardImageTarget.shotId === shot.id
              && storyboardImageTarget.field === fieldName),
            onSelect: () => setStoryboardImageTarget({ pipeline: storyPipeline, shotId: shot.id, field: fieldName }),
            onFile: (file) => uploadStoryboardImage(storyPipeline, shot.id, fieldName, file),
            onOpen: () => { if (shot[fieldName]) setZoom({ path: shot[fieldName] }) },
            onMeta: () => undefined,
            onClear: () => patchStoryboardShot(shot.id, { [fieldName]: '' }),
            accept: 'image/png,image/jpeg,image/webp',
          })
          return h('div', {
            key: shot.id,
            style: {
              border: '1px solid ' + c.border, borderRadius: 10, background: c.layer2,
              padding: 10, display: 'grid', gap: 8,
            },
          },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h('div', { style: { fontSize: 12.5, fontWeight: 600, color: c.text } },
              (en ? 'Shot ' : '镜头 ') + (index + 1)),
            index > 0
              ? h('label', {
                  title: en
                    ? 'Continue from the previous shot. A first frame overrides this.'
                    : '勾选后从上一镜结尾继续；填了首帧就以首帧为准。',
                  style: {
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    fontSize: 11.5, color: c.text2, cursor: 'pointer',
                  },
                },
                h('input', {
                  type: 'checkbox', checked: shot.chain !== false, disabled: longPromptBusy,
                  onChange: (event) => patchStoryboardShot(shot.id, { chain: event.target.checked }),
                }),
                en ? 'Continue from the previous shot' : '接着上一镜结尾')
              : h('span', { style: { fontSize: 11.5, color: c.text2 } }, en ? 'First shot' : '第一镜'),
            h('div', { style: { flex: 1 } }),
            h('button', {
              type: 'button', disabled: index === 0 || busy || longPromptBusy,
              title: en ? 'Move up' : '上移',
              onClick: () => moveStoryboardShot(shot.id, -1),
              style: Object.assign({}, storyboardAction, {
                opacity: index === 0 || busy || longPromptBusy ? 0.45 : 1,
              }),
            }, '↑'),
            h('button', {
              type: 'button', disabled: index === shots.length - 1 || busy || longPromptBusy,
              title: en ? 'Move down' : '下移',
              onClick: () => moveStoryboardShot(shot.id, 1),
              style: Object.assign({}, storyboardAction, {
                opacity: index === shots.length - 1 || busy || longPromptBusy ? 0.45 : 1,
              }),
            }, '↓'),
            h('button', {
              type: 'button', disabled: busy || longPromptBusy,
              onClick: askRemove,
              style: Object.assign({}, storyboardAction, {
                opacity: busy || longPromptBusy ? 0.45 : 1,
              }),
            }, en ? 'Delete' : '删除')),
          h('textarea', {
            value: shot.prompt, disabled: longPromptBusy,
            placeholder: en
              ? 'What happens in this shot, how the camera moves, and what we hear.'
              : '这一镜拍什么、镜头怎么动、有什么声音，写在这里。',
            onChange: (event) => patchStoryboardShot(shot.id, { prompt: event.target.value }),
            style: Object.assign({}, storyboardTextArea, { minHeight: 112 }),
          }),
          h('div', { style: { display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' } },
            h('div', { style: { width: 160 } },
              field(en ? 'Duration (seconds)' : '时长（秒）', input({
                type: 'number', min: '0.1', step: '0.1', value: shot.seconds,
                placeholder: en ? 'e.g. 5' : '例如 5',
                disabled: longPromptBusy,
                onChange: (event) => patchStoryboardShot(shot.id, { seconds: event.target.value }),
              })))),
            h('div', { style: { width: 220 } },
              field(en ? 'This shot\'s seed (optional)' : '本镜种子（可不填）', input({
                type: 'number', step: '1', value: shot.seed,
                placeholder: en ? 'uses the video seed' : '不填就沿用全片种子',
                disabled: longPromptBusy,
                onChange: (event) => patchStoryboardShot(shot.id, { seed: event.target.value }),
              }))),
          h('details', {
            style: {
              border: '1px solid ' + c.border, borderRadius: 8, padding: '8px 10px', background: c.layer1,
            },
          },
          h('summary', { style: { cursor: 'pointer', fontSize: 11.5, color: c.text2 } }, detailLabel),
          h('div', {
            style: {
              display: 'grid', gap: 10, marginTop: 8,
              pointerEvents: longPromptBusy ? 'none' : 'auto',
              opacity: longPromptBusy ? 0.6 : 1,
            },
          },
          h('div', { style: { display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' } },
            imageSlot('first', en ? 'First frame (optional)' : '首帧（可不填）'),
            imageSlot('last', en ? 'Last frame (optional)' : '尾帧（可不填）')),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, alignItems: 'start' } },
            field(en ? 'Prompt strength (CFG)' : '提示词贴合度（CFG）', input({
              type: 'number', step: '0.1', min: '0.1', value: shot.cfg,
              placeholder: en ? 'default' : '默认', disabled: longPromptBusy,
              onChange: (event) => patchStoryboardShot(shot.id, { cfg: event.target.value }),
            })),
            field(en ? 'What to avoid (negative prompt)' : '不想出现的内容（负面提示词）', h('textarea', {
              value: shot.promptNeg, disabled: longPromptBusy,
              placeholder: en ? 'Optional' : '可不填',
              onChange: (event) => patchStoryboardShot(shot.id, { promptNeg: event.target.value }),
              style: Object.assign({}, storyboardTextArea, { minHeight: 36 }),
            }))),
          h('div', { style: { display: 'grid', gap: 4 } },
            field(en ? 'Saved reference module (RefMod, optional)' : '已保存的参考模块（RefMod，可不填）', input({
              value: shot.refmod, disabled: longPromptBusy,
              placeholder: en ? 'Module name; leave blank if none' : '模块名称；没有就留空',
              onChange: (event) => patchStoryboardShot(shot.id, { refmod: event.target.value }),
            })),
            h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.6 } },
              en
                ? 'If you already have a saved character, scene, or style module, enter its name here. Separate multiple names with commas.'
                : '如果事先保存过人物、场景或风格模块，可以填名称；多个用逗号分隔。普通生成留空即可。')),
          h('div', { style: { display: 'grid', gap: 6 } },
            h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.6 } },
              en
                ? 'References for this shot (images, videos, or audio; added in order)'
                : '参考素材（图片、视频或音频；按添加顺序生效）'),
            refEntries.length
              ? h('div', { style: { display: 'grid', gap: 4 } }, refEntries.map((item) => h('div', {
                  key: item.file + ':' + item.refIndex,
                  style: {
                    display: 'flex', alignItems: 'center', gap: 6, padding: '4px 6px',
                    borderRadius: 6, border: '1px solid ' + c.border, background: c.layer2, fontSize: 11.5,
                  },
                },
                h('span', { style: { color: c.text2, whiteSpace: 'nowrap' } },
                  item.kind === 'image'
                    ? (en ? 'Image ' : '图片 ') + item.number
                    : (item.kind === 'video'
                      ? (en ? 'Video ' : '视频 ') + item.number
                      : (en ? 'Audio ' : '音频 ') + item.number)),
                h('span', {
                  title: item.file,
                  style: {
                    flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap', fontFamily: mono, color: c.text,
                  },
                }, String(item.file).split(/[\\/]/).pop()),
                h('button', {
                  type: 'button', disabled: longPromptBusy,
                  title: en ? 'Remove' : '移除',
                  onClick: () => patchStoryboardShot(shot.id, {
                    refs: refs.filter((_, at) => at !== item.refIndex),
                  }),
                  style: Object.assign({}, storyboardAction, { padding: '2px 8px' }),
                }, '×'))))
              : h('div', { style: { fontSize: 11.5, color: c.text2 } },
                en ? 'No reference files yet' : '还没有参考素材'),
            h('label', {
              style: Object.assign({}, storyboardAction, {
                display: 'inline-flex', alignItems: 'center', cursor: longPromptBusy ? 'default' : 'pointer',
                opacity: longPromptBusy ? 0.55 : 1,
              }),
            },
            en ? 'Add reference files' : '添加参考素材',
            h('input', {
              type: 'file', multiple: true, accept: STORYBOARD_REF_ACCEPT,
              disabled: longPromptBusy, style: { display: 'none' },
              onChange: (event) => {
                const files = Array.from(event.target.files || [])
                event.target.value = ''
                uploadStoryboardRefs(storyPipeline, shot.id, files)
              },
            })))))
          )
        }
        return h('div', { style: { display: 'grid', gap: 14 } },
          h('div', { style: { fontSize: 14, fontWeight: 600, color: c.text } },
            en ? 'Storyboard' : '分镜剧本'),
          section(1, en ? 'Story' : '故事', '',
            h('div', { style: { display: 'grid', gap: 6 } },
              h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } },
                en ? 'What do you want to make?' : '想拍什么'),
              h('textarea', {
                value: board.idea, disabled: longPromptBusy,
                placeholder: en
                  ? 'Write a story, or describe the shots you have in mind. AI can turn it into a full storyboard.'
                  : '写一句故事，或者按镜头写下你的想法；AI 可以帮你扩写成整份分镜。',
                onChange: (event) => setLongForm((prev) => Object.assign({}, prev, { idea: event.target.value })),
                style: Object.assign({}, storyboardTextArea, { minHeight: 90 }),
              })),
            h('div', { style: { display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' } },
              h('div', { style: { flex: '0 1 210px', minWidth: 150 } },
                field(en ? 'How long? (seconds, optional)' : '希望多长（秒，可不填）', input({
                  type: 'number', min: '0.1', step: '1', value: board.targetSeconds,
                  disabled: longPromptBusy, placeholder: en ? 'Let AI decide' : '留空由 AI 决定',
                  onChange: (event) => setLongForm((prev) => Object.assign({}, prev, { targetSeconds: event.target.value })),
                }))),
              h('button', {
                type: 'button', disabled: busy || longPromptBusy, onClick: runStoryboardAi,
                className: 'tw-btn',
                title: en ? 'Let AI write the whole storyboard' : '让 AI 按你的想法写出整份分镜',
                style: Object.assign({}, aiButtonStyle, {
                  opacity: busy || longPromptBusy ? 0.55 : 1,
                  cursor: busy || longPromptBusy ? 'default' : 'pointer',
                }),
              }, longPromptBusy
                ? (en ? 'AI is writing the storyboard…' : 'AI 正在写分镜…')
                : (en ? 'AI expand' : 'AI 扩写')),
              h(PromptProfileMenuButton, {
                group: 'long',
                profile: activePromptProfile('long'),
                profiles: promptProfilesForGroup('long'),
                unified: true,
                buttonStyle: compactButtonStyle,
                onSelectProfile: (id) => changePromptProfile('long', id),
                onManage: () => openPromptManager('long'),
                panelRef: panelRootRef,
              })),
            h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.7 } },
              en
                ? 'AI writes the whole storyboard, up to 64 shots. It does not read the media you add; add first/last frames, references, and advanced settings per shot afterward. It asks before replacing existing shots.'
                : 'AI 会写好整份分镜，最多 64 个镜头；不会读取你上传的素材，生成后再逐镜添加首帧、参考素材等。已有镜头时会先确认是否替换。')),
          section(2, en ? 'Video settings' : '视频设置',
            en ? 'These settings apply to the whole video.' : '这些设置对整条视频生效。',
            h('div', { style: { maxWidth: 260 } },
              field(en ? 'Name (optional)' : '名称（可选）', input({
                value: board.name,
                placeholder: en ? 'e.g. Rainy street' : '比如：雨夜街头',
                onChange: (event) => setLongForm((prev) => Object.assign({}, prev, { name: event.target.value })),
              }))),
            h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, alignItems: 'end' } },
              field(en ? 'Aspect' : '画面比例', h('select', {
                value: board.ratio, style: storyboardSelectStyle,
                onChange: (event) => setLongForm((prev) => Object.assign({}, prev, { ratio: event.target.value })),
              }, RATIOS.map(([label]) => h('option', { key: label, value: label }, label)))),
              field(en ? 'Resolution (MP)' : '清晰度（MP）', input({
                type: 'number', step: '0.1', min: '0.1', max: '16', value: board.mp,
                onChange: (event) => setLongForm((prev) => Object.assign({}, prev, { mp: event.target.value })),
              })),
              field(en ? 'Audio' : '音频', h('select', {
                value: board.audio, style: storyboardSelectStyle,
                onChange: (event) => setLongForm((prev) => Object.assign({}, prev, { audio: event.target.value })),
              }, [['generate', en ? 'Generate audio' : '生成音频'], ['none', en ? 'No audio' : '无音频']]
                .map(([value, label]) => h('option', { key: value, value }, label)))),
              field(en ? 'Whole-video seed (optional)' : '全片种子（可不填）', input({
                type: 'number', step: '1', value: board.seed,
                placeholder: en ? 'random' : '不填就自动随机',
                onChange: (event) => setLongForm((prev) => Object.assign({}, prev, { seed: event.target.value })),
              }))),
            h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.7 } },
              en
                ? 'Leave it blank to use a random seed. Each shot can also set its own seed.'
                : '不填会自动随机；每个镜头也可以单独设置种子。')),
          section(3, en ? 'Shots' : '镜头', '',
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              shots.length
                ? h('div', { style: { fontSize: 12.5, fontWeight: 600, color: c.text } },
                  en ? shots.length + (shots.length === 1 ? ' shot' : ' shots') : '共 ' + shots.length + ' 个镜头')
                : null,
              allDurationsFilled
                ? h('div', { style: { fontSize: 11.5, color: c.text2 } },
                  en ? 'About ' + Number(totalSeconds.toFixed(2)) + ' s' : '总时长约 ' + Number(totalSeconds.toFixed(2)) + ' 秒')
                : null,
              h('div', { style: { flex: 1 } }),
              h('button', {
                type: 'button', disabled: shots.length >= STORYBOARD_MAX_SHOTS || busy || longPromptBusy,
                onClick: addStoryboardShot,
                title: en ? 'Up to 64 shots' : '最多 64 个镜头',
                style: Object.assign({}, storyboardAction, {
                  opacity: shots.length >= STORYBOARD_MAX_SHOTS || busy || longPromptBusy ? 0.55 : 1,
                }),
              }, en ? '＋ Add shot' : '＋ 添加镜头')),
            shots.length
              ? h('div', { style: { display: 'grid', gap: 10 } }, shots.map(shotCard))
              : h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.7 } },
                en ? 'No shots yet. Write a story for AI, or add a shot yourself.' : '还没有镜头。可以写故事让 AI 生成，也可以点「添加镜头」自己写。')),
          section(4, en ? 'Generate' : '生成', '',
            latentBlocked
              ? colorBlock(en
                ? 'The current model does not support storyboards. Switch back to Pika H3 or another H3 model first.'
                : '当前模型不支持分镜。请切换回 Pika H3 或其他 H3 模型后再试。')
              : null,
            h('div', { style: { display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' } },
              h('button', {
                type: 'button', disabled: busy || longPromptBusy || latentBlocked || !shots.length,
                onClick: submitStoryboardJob,
                style: Object.assign({}, storyboardPrimary, {
                  opacity: busy || longPromptBusy || latentBlocked || !shots.length ? 0.55 : 1,
                  cursor: busy || longPromptBusy || latentBlocked || !shots.length ? 'default' : 'pointer',
                }),
              }, en ? 'Generate video' : '生成整条视频'),
              h('span', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.7, flex: '1 1 280px' } },
                en
                  ? 'Individual shots are not saved separately.'
                  : '中间不会单独保存每个镜头。')),
            storyboardJobs.length
              ? renderTaskPanel(storyboardJobs, en ? 'Generation history' : '生成记录', undefined, false)
              : h('div', { style: { fontSize: 11.5, color: c.text2 } },
                en ? 'Progress and the finished video will appear here.' : '生成后会在这里显示进度和结果。'))
        )
      }
      // One click, one clip: the segment owns its own submission.
      const submitShot = (shot) => run(async () => {
        if (!shot.prompt.trim()) throw new Error('这一段还没有提示词')
        const pageId = tab === 'ref' ? 'ref' : 'fl'
        const summary = (modelPages[pageId] || {}).summary || {}
        let latentSplit = shot.latentSplit || '4+2'
        if (summary.kind === 'latent') {
          latentSplit = resolveLatentSplit(Number(summary.latentSteps), shot.latentSplit)
          if (!latentSplit) {
        throw new Error('当前二采版本的步数方案无效，请先在模型配置的「二采总步数方案」里重新选择')
          }
        }
        const refs = ['ref1', 'ref2', 'ref3', 'ref4', 'ref5', 'ref6', 'ref7', 'ref8', 'ref9'].map((key) => shot[key]).filter(Boolean)
        const audios = ['audio1', 'audio2', 'audio3', 'audio4'].map((key) => shot[key]).filter(Boolean)
        const windowPayload = (() => {
          if ((pageId !== 'fl' && pageId !== 'ref') || !shot.windowEnabled) return {}
          if (summary.kind === 'dwd' || summary.kind === 'latent') {
            throw new Error('当前模型版本（DWD / 二采）不支持自定义长视频分窗，请关闭该选项或切换其他 H3 版本')
          }
          const windowFrames = windowFramesTextOf(shot).trim()
          const windowOverlap = windowOverlapTextOf(shot).trim()
          if (!/^\d+$/.test(windowFrames) || Number(windowFrames) < 1) throw new Error('窗口帧数必须填写正整数')
          if (!/^\d+$/.test(windowOverlap)) throw new Error('窗口重叠帧数必须填写非负整数')
          return {
            windowEnabled: true,
            windowFrames,
            windowOverlap,
            windowBlend: windowBlendValueOf(shot),
            windowRope: windowRopeOf(shot),
          }
        })()
        await ensureEngineForPage(pageId)
  await call('POST', '/jobs', {
    name: shot.name || (defaultNamePrefix(tab === 'ref' ? 'ref' : 'fl') + shortStamp()),
    source: shot.id,
    page: pageId,
    first: shot.first, last: shot.last, prompt: shot.prompt,
          size: sizeFor(shot), frames: framesFor(shot), seed: shot.seed, audio: shot.audio,
          latentSplit, latentScale: shot.latentScale || '2',
          refs, audios,
          ...windowPayload,
        })
        flash(new Date().toLocaleTimeString() + ' · 已提交「' + (shot.name || ('片段 ' + (form.shots.indexOf(shot) + 1))) + '」')
      })

      // Reference audio: tela reads a voice clip as `--ref file.wav` and labels it
      // <Audio N> in the prompt, so it needs the same drop affordances as images.
    function AudioSlot({ file, label, tag, onFile, onClear, onPlay }) {
        const [over, setOver] = React.useState(false)
        const [meta, setMeta] = React.useState(null)
        React.useEffect(() => {
          if (!file) { setMeta(null); return undefined }
          let alive = true
          fetch(API + '/audio-meta?path=' + encodeURIComponent(file))
            .then((response) => (response.ok ? response.json() : null))
            .then((info) => { if (alive) setMeta(info) })
            .catch(() => undefined)
          return () => { alive = false }
        }, [file])
        const pick = (input) => {
          const chosen = input && input.files && input.files[0]
          if (chosen) onFile(chosen)
          if (input) input.value = ''
        }
        return h('div', {
          className: 'tw-slot',
          onDragOver: (event) => { event.preventDefault(); setOver(true) },
          onDragLeave: () => setOver(false),
          onDrop: (event) => {
            event.preventDefault()
            event.stopPropagation()
            setOver(false)
            const dropped = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
            if (dropped) onFile(dropped)
          },
  style: {
    display: 'grid', gap: 6, padding: '8px 10px', borderRadius: 10,
    minHeight: 74, alignContent: 'center',
    background: over ? c.layer1 : (file ? c.layer2 : EMPTY_SLOT_BG),
    border: '1px ' + (file ? 'solid' : 'dashed') + ' '
      + (file ? c.borderStrong : EMPTY_SLOT_BORDER),
          },
        },
        file
          ? h('div', { style: { display: 'grid', gap: 4 } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                h('span', {
                  title: file,
                  style: {
                    flex: '1 1 auto', minWidth: 0, fontSize: 12,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  },
                }, pathName(file)),
                h('button', {
                  type: 'button', className: 'tw-btn tw-soft', onClick: onPlay,
                  style: { padding: '2px 8px', borderRadius: 7, fontSize: 11, cursor: 'pointer', color: c.text },
                }, '▶'),
                h('button', {
                  type: 'button', className: 'tw-btn tw-soft', onClick: onClear,
                  style: { padding: '2px 8px', borderRadius: 7, fontSize: 11, cursor: 'pointer', color: c.error },
                }, '✕')),
  h('div', { style: { fontSize: 11, color: c.text, fontFamily: mono } },
    (tag || '<Audio ?>')
    + (meta && meta.duration ? ' · ' + meta.duration.toFixed(2) + ' 秒' : '')))
          : h('label', { style: { display: 'grid', gap: 3, justifyItems: 'center', cursor: 'pointer' } },
              h('input', {
                type: 'file', accept: 'audio/wav,audio/mpeg,audio/flac,audio/ogg,audio/mp4,.wav,.mp3,.flac,.ogg,.m4a',
                style: { display: 'none' },
                onChange: (event) => pick(event.target),
              }),
              h('span', { style: { fontSize: 19, lineHeight: 1, color: c.text2 } }, '＋'),
              h('span', { style: { fontSize: 12, color: c.text, fontWeight: 500 } }, label),
              h('span', { style: { fontSize: 11, color: c.text2 } }, '点击或拖入')))
      }

      // Global auto-save switch, reused by every tab that creates jobs.
      const autoSaveToggle = (text) => h('label', {
        style: { display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, color: c.text2, cursor: 'pointer' },
        title: '开启后，任务完成会自动下载到视频库，不用手动点保存',
      },
      h('input', {
        type: 'checkbox',
        checked: Boolean(state && state.autoSave),
        onChange: (event) => run(async () => {
          await call('POST', '/autosave', { enabled: event.target.checked })
          flash(event.target.checked ? '已开启：完成后自动保存' : '已关闭自动保存', c.ok)
        }),
      }),
      text || '完成后自动保存到视频库')
      // One card per clip: its own keyframes, prompt, duration and seed. Ratio and
      // pixel budget stay global because a batch is normally delivered in one format.
      const shotCard = (shot, index, mode) => {
        const frames = framesFor(shot)
        const manualTypedText = shot.manual ? String(shot.framesText || '').trim() : ''
        const manualTypedFrames = Number(manualTypedText)
        const manualFrameAdjusted = Boolean(manualTypedText
          && (!Number.isFinite(manualTypedFrames) || manualTypedFrames !== frames))
        const busyMode = promptBusy && promptBusy.shotId === shot.id ? promptBusy.mode : null
        const stored = undoMap[shot.id]
        const canUndo = typeof stored === 'string'
        const refKeys = ['ref1', 'ref2', 'ref3', 'ref4', 'ref5', 'ref6', 'ref7', 'ref8', 'ref9']
        const audioKeys = ['audio1', 'audio2', 'audio3', 'audio4']
        const refUsed = refKeys.filter((key) => shot[key]).length
        const audioUsed = audioKeys.filter((key) => shot[key]).length
        const promptGroup = mode === 'ref' ? 'ref' : 'fl'
        const promptProfile = activePromptProfile(promptGroup)
        const promptProfiles = promptProfilesForGroup(promptGroup)
        const promptTools = h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('span', { style: { color: c.text, fontWeight: 600 } }, '提示词'),
              h('div', {
                style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginLeft: 'auto', minWidth: 0 },
              },
              canUndo ? h('button', {
                type: 'button',
                className: 'tw-btn',
                onClick: () => {
                  patchShot(shot.id, { prompt: stored })
                  setUndoMap((prev) => {
                    const next = Object.assign({}, prev)
                    delete next[shot.id]
                    return next
                  })
                },
                title: '撤销上一次提示词生成',
                style: PROMPT_BUTTON_STYLE,
              },
              h('svg', {
                viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none',
                stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
                'aria-hidden': 'true',
              },
              h('path', { d: 'M9 14 4 9l5-5' }),
              h('path', { d: 'M4 9h10a6 6 0 0 1 0 12h-2' })),
              h('span', null, '撤销')) : null,
              h('button', {
                type: 'button', className: 'tw-btn',
                onClick: () => runPrompt(shot, 'format', mode),
                disabled: promptBusy !== null,
                title: '把提示词整理成 H3 格式，并把口语化的素材引用改成正确标签（不新增内容）',
                style: Object.assign({}, PROMPT_BUTTON_STYLE, {
                  cursor: promptBusy !== null ? 'default' : 'pointer',
                  opacity: promptBusy !== null ? 0.55 : 1,
                }),
              }, busyMode === 'format' ? '整理中…' : '规范提示词'),
              h('button', {
                type: 'button', className: 'tw-btn',
                onClick: () => runPrompt(shot, 'expand', mode),
                disabled: promptBusy !== null,
                title: '使用当前扩写 Skill 做 AI 扩写。使用 DSH 默认对话模型（不是 Tela 视频引擎模型）；要更换请修改 DSH 官方配置后重启。',
                style: Object.assign({}, PROMPT_BUTTON_STYLE, {
                  cursor: promptBusy !== null ? 'default' : 'pointer',
                  opacity: promptBusy !== null ? 0.55 : 1,
                }),
              }, busyMode === 'expand' ? '扩写中…' : 'AI 扩写'),
              h(PromptProfileMenuButton, {
                group: promptGroup,
                profile: promptProfile,
                profiles: promptProfiles,
                unified: true,
                onSelectProfile: (id) => changePromptProfile(promptGroup, id),
                onManage: () => openPromptManager(promptGroup),
                panelRef: panelRootRef,
              }),
            ))
        const shotBadge = h('span', {
          className: 'tw-badge',
          style: {
            display: 'inline-flex', alignItems: 'center', flex: '0 0 auto',
            padding: '2px 10px', borderRadius: 999, fontSize: 11,
          },
        }, '片段 ' + (index + 1))
        const shotNameInput = h('input', {
          value: shot.name,
          placeholder: '请输入名称（默认用提示词开头）',
          onChange: (e) => patchShot(shot.id, { name: e.target.value }),
          style: {
            flex: '0 1 340px', minWidth: 180, padding: '7px 12px', borderRadius: 8,
            fontSize: 13, color: c.text, background: c.layer1, boxSizing: 'border-box',
            border: '1px solid ' + c.borderStrong, outline: 'none',
            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
          },
        })
        const shotDelete = form.shots.length > 1 ? h('button', {
          type: 'button', onClick: () => removeShot(shot.id),
          className: 'tw-prompt-manage is-danger', title: '删除这个片段',
        },
        h('svg', {
          viewBox: '0 0 24 24', width: 14, height: 14, fill: 'none',
          stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
          'aria-hidden': 'true',
        },
        h('path', { d: 'M4 7h16' }),
        h('path', { d: 'M9 7V4h6v3' }),
        h('path', { d: 'M6 7l1 13h10l1-13' }),
        h('path', { d: 'M10 11v5M14 11v5' })),
        h('span', null, '删除')) : null
        const shotHeader = h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          shotBadge, shotNameInput, h('div', { style: { flex: 1 } }), shotDelete)
        // Tela numbers pictures/videos independently; a video's reference audio
        // takes an Audio label before extra audio. Show both the input slot and
        // the canonical label so users can write prompts unambiguously.
        const referenceMap = buildTelaReferenceLabels(shot, videoAudioMeta)
        const refLabels = {}
        for (let index = 0; index < refKeys.length; index += 1) {
          const key = refKeys[index]
          const file = shot[key]
          const map = referenceMap.labels[key]
          if (!file) {
            refLabels[key] = '参考图 / 视频'
          } else if (isVideoPath(file)) {
            refLabels[key] = '槽 ' + (index + 1) + ' · 参考视频 ' + map.tag
              + (map.hasAudio === true ? ' · 参考原声 ' + map.audioTag
                : (map.hasAudio === false ? ' · 没有声音' : ''))
          } else {
            refLabels[key] = '槽 ' + (index + 1) + ' · 参考图 ' + map.tag
          }
        }
        const audioLabels = {}
        for (const key of audioKeys) {
          const map = referenceMap.labels[key]
          audioLabels[key] = shot[key]
            ? { label: '额外添加的音频', tag: map.tag }
            : { label: '额外音频（可选）', tag: '' }
        }
        const videoItems = referenceMap.items.filter((item) => item.kind === 'video')
        const videoAudioTags = videoItems.filter((item) => item.audioTag).map((item) => item.audioTag)
        let audioNumberingNote = ''
        if (mode === 'ref') {
          if (videoItems.some((item) => item.hasAudio === null)) {
            audioNumberingNote = '正在检测参考视频有没有声音；检测完成后再确定下面额外音频的编号。'
          } else if (videoAudioTags.length) {
            audioNumberingNote = '参考视频的声音 ' + videoAudioTags.join('、')
              + ' 已占用；下面第一个额外音频是 <Audio ' + (videoAudioTags.length + 1) + '>，不是 <Audio 1>。'
          } else {
            audioNumberingNote = '参考视频没有声音；下面第一个额外音频是 <Audio 1>。'
          }
        }
        const showAudioPanel = mode === 'ref' && (audioUsed > 0 || Boolean(audioPanelsOpen[shot.id]))
        let audioChoice = ['auto', 'forced', 'generate', 'none'].includes(shot.audio)
          ? shot.audio
          : 'generate'
        if (mode !== 'ref' && audioChoice === 'auto') audioChoice = 'generate'
        const autoWouldForce = mode === 'ref' && referenceMap.forcedAllowed
        let audioModeHint = ''
        let audioModeWarn = false
        if (mode === 'ref') {
          if (audioChoice === 'auto') {
            audioModeHint = autoWouldForce
              ? '自动：将沿用参考视频原声（Tela forced）；提示词不要写 (S1) 或 <d> 新对白标签，改为保留原声并让嘴型同步。'
              : '自动：将生成音频（Tela generate）。'
          } else if (audioChoice === 'forced') {
            audioModeHint = referenceMap.forcedAllowed
              ? '沿用参考视频原声（Tela forced）；提示词不要写 (S1) 或 <d> 新对白标签，改为保留原声并让嘴型同步。'
              : '不可用：' + referenceMap.forcedReason
            audioModeWarn = !referenceMap.forcedAllowed
          } else if (audioChoice === 'none') {
            audioModeHint = '输出无音频（Tela none）。'
          } else {
            audioModeHint = '生成音频（Tela generate）；新对白用 (S1) 和 <d> 标签，音色参考用 <Audio N>。'
            if (autoWouldForce) {
              audioModeHint += ' 检测到带原声的参考视频；想保留原声请改成「自动」或「沿用参考视频原声」。'
              audioModeWarn = true
            }
          }
        }
        const audioModeOptions = mode === 'ref' ? [
          ['auto', '自动（按素材）'],
          ['forced', '沿用参考视频原声'],
          ['generate', '生成音频'],
          ['none', '无音频'],
        ] : [
          ['generate', '生成音频'],
          ['none', '无音频'],
        ]
        const audioModeSelect = h('select', {
          value: audioChoice,
          onChange: (e) => patchShot(shot.id, { audio: e.target.value }),
          title: mode === 'ref' ? '参考视频原声、生成音频或无音频' : '生成音频或无音频',
          style: {
            padding: '6px 9px', borderRadius: 8, fontSize: 12, color: c.text,
            background: c.layer1, border: '1px solid ' + c.borderStrong,
            boxSizing: 'border-box', maxWidth: '100%',
          },
        }, audioModeOptions.map(([value, label]) => h('option', {
          key: value, value,
          disabled: value === 'forced' && !referenceMap.forcedAllowed,
        }, label)))
        const audioModeNote = mode === 'ref' ? h('div', {
          style: {
            fontSize: 11, lineHeight: 1.55, color: audioModeWarn ? c.warn : c.text2,
            display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
            overflowWrap: 'anywhere',
          },
        },
          h('span', null, audioModeHint),
          audioChoice === 'generate' && autoWouldForce ? h('button', {
            type: 'button',
            onClick: () => patchShot(shot.id, { audio: 'auto' }),
            style: {
              padding: '2px 8px', borderRadius: 6, border: '1px solid ' + SLOT_BUTTON_BORDER,
              background: c.layer2, color: c.text, fontSize: 10.5, cursor: 'pointer',
            },
          }, '改用自动') : null) : null
        // All eight slots are always on screen: what you can see is what the
        // panel can do, and nothing appears or disappears while filling them.
        const refFields = refKeys.map((key) => h('div', { key },
          imageField(shot, key, refLabels[key])))
        const accent = mode === 'fl' ? '#4f8cff' : '#a855f7'
        const generationSummary = (modelPages[mode] || {}).summary || {}
        const latentActive = generationSummary.kind === 'latent'
        const latentStepTotal = Number(generationSummary.latentSteps)
        const latentSplitChoices = latentActive ? latentSplitOptionsFor(latentStepTotal) : []
        const latentSplitValue = latentActive ? resolveLatentSplit(latentStepTotal, shot.latentSplit) : ''
        const lowSize = sizeFor(shot)
        const latentHigh = latentActive ? latentHighSizeFor(lowSize, shot.latentScale) : ''
        const highMp = latentHigh
          ? (latentHigh.split('x').map(Number).reduce((a, b) => a * b, 1) / 1048576).toFixed(2)
          : ''
        const windowFramesValue = windowFramesTextOf(shot)
        const windowOverlapValue = windowOverlapTextOf(shot)
        const windowModeValue = windowBlendModeOf(shot)
        const windowParamValue = windowBlendParamOf(shot)
        const windowRopeValue = windowRopeOf(shot)
        const windowPage = mode === 'fl' || mode === 'ref'
        const windowUnsupported = windowPage
          && (generationSummary.kind === 'dwd' || generationSummary.kind === 'latent')
        const windowParamVisible = windowModeValue === 'pin' || windowModeValue === 'warmup'
        const windowSelectStyle = {
          width: '100%', padding: '7px 10px', borderRadius: 8, fontSize: 13, color: c.text,
          background: c.layer1, border: '1px solid ' + c.borderStrong, boxSizing: 'border-box',
        }
        const updateWindowBlendMode = (event) => {
          const nextMode = event.target.value
          patchShot(shot.id, {
            windowBlendMode: nextMode,
            windowBlendParam: nextMode === 'warmup' ? WINDOW_DEFAULTS.blendParam : '',
          })
        }
        const windowSection = windowPage ? h('div', {
          className: 'tw-inset',
          style: { display: 'grid', gap: 10, padding: '10px 12px', minWidth: 0 },
        },
          h('label', {
            style: {
              display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
              cursor: windowUnsupported && !shot.windowEnabled ? 'default' : 'pointer',
              fontSize: 12.5, color: c.text,
            },
          },
            h('input', {
              type: 'checkbox',
              checked: Boolean(shot.windowEnabled),
              disabled: windowUnsupported && !shot.windowEnabled,
              accentColor: c.brand,
              style: { margin: 0 },
              onChange: (event) => {
                const enabled = event.target.checked
                patchShot(shot.id, enabled ? {
                  windowEnabled: true,
                  windowFrames: windowFramesValue,
                  windowOverlap: windowOverlapValue,
                  windowBlendMode: windowModeValue,
                  windowBlendParam: windowParamValue,
                  windowRope: windowRopeValue,
                } : { windowEnabled: false })
              },
            }),
            h('span', { style: { fontWeight: 600 } }, '自定义长视频分窗'),
            h('span', {
              style: { fontSize: 11.5, color: windowUnsupported ? c.warn : c.text2 },
            }, windowUnsupported
              ? '当前模型版本（DWD / 二采）不支持自定义长视频分窗'
              : '不开启时使用 Tela 默认长视频处理；开启后使用自定义窗口参数')),
          shot.windowEnabled ? h('div', {
            style: {
              display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 10, alignItems: 'end',
            },
          },
            field('窗口帧数', input({
              type: 'number', step: '1', min: '1', value: windowFramesValue,
              onChange: (event) => patchShot(shot.id, { windowFrames: event.target.value }),
            })),
            field('窗口重叠帧数', input({
              type: 'number', step: '1', min: '0', value: windowOverlapValue,
              onChange: (event) => patchShot(shot.id, { windowOverlap: event.target.value }),
            })),
            field('窗口融合方式', h('select', {
              value: windowModeValue, onChange: updateWindowBlendMode, style: windowSelectStyle,
            }, WINDOW_BLEND_MODES.map((value) => h('option', { key: value, value }, value)))),
            windowParamVisible ? field('融合参数（可选）', input({
              value: windowParamValue,
              placeholder: windowModeValue === 'pin' ? 'full / auto / 9' : '4:5',
              onChange: (event) => patchShot(shot.id, { windowBlendParam: event.target.value }),
            })) : null,
            field('窗口 RoPE', h('select', {
              value: windowRopeValue,
              onChange: (event) => patchShot(shot.id, { windowRope: event.target.value }),
              style: windowSelectStyle,
            }, ['local', 'global'].map((value) => h('option', { key: value, value }, value)))),
          h('div', {
            style: { fontSize: 11, color: c.text2, lineHeight: 1.6, gridColumn: '1 / -1' },
          }, '窗口帧数会由 Tela 吸附到 17n+5（最低 39），过短片段仍可能单次生成；average / warmup 需要无历史采样器。')) : null,
        ) : null
        return h('div', {
          key: shot.id,
          className: 'tw-card',
          style: {
            padding: '14px 16px 14px 18px', display: 'grid', gap: 12,
            '--tw-accent': accent,
          },
        },
        shotHeader,
        h('div', { style: { display: 'flex', gap: 18, alignItems: 'stretch', flexWrap: 'wrap' } },
          // Two separate material columns: keyframes belong to FL2VA, references
          // to Ref2VA. Keeping them apart stops the two pipelines from looking
          // like one pool of ten pictures.
          h('div', {
            style: mode === 'ref'
              ? {
                  display: 'grid', gap: 12, flex: '0 0 auto', alignContent: 'start', minWidth: 0,
                  width: BOX * 3 + 2 * 14 + 20, maxWidth: '100%',
                }
              : { display: 'grid', gap: 12, flex: '0 0 auto', alignContent: 'start', minWidth: 0 },
          },
            h('div', {
              className: 'tw-inset',
              style: { display: 'grid', gap: 8, padding: 10, minWidth: 0 },
            },
            mode === 'fl'
              ? null
              : h('div', { style: { fontSize: 12, color: accent, fontWeight: 600 } },
                  '参考图（Ref2VA） · 已放 ' + refUsed + ' 张'),
            // Nine references read as a 3×3 block; one long row looked wrong.
            h('div', {
              style: mode === 'ref'
                ? { display: 'grid', gridTemplateColumns: 'repeat(3, ' + BOX + 'px)', gap: 14 }
                : { display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' },
            },
              mode === 'fl'
                ? [imageField(shot, 'first', '首帧'), imageField(shot, 'last', '尾帧')]
                : refFields),
            mode === 'ref' && !showAudioPanel ? h('div', {
              style: { display: 'grid', gap: 5 },
            },
            h('button', {
              type: 'button',
              onClick: () => setAudioPanelsOpen((prev) => Object.assign({}, prev, { [shot.id]: true })),
              title: '参考视频自带的声音会自动编号；这里只放你另外上传的音频',
              style: {
                width: '100%', padding: '6px 10px', borderRadius: 8,
                border: '1px solid ' + c.borderStrong, background: c.layer2,
                color: c.text, fontSize: 11.5, cursor: 'pointer', textAlign: 'center',
              },
            }, '＋ 添加额外音频'),
            h('div', { style: { fontSize: 10.5, color: c.text2, lineHeight: 1.55 } },
              '参考视频自带的声音会自动编号；需要另外上传声音时再添加。')) : null),
            mode === 'ref' && showAudioPanel ? h('div', {
              className: 'tw-inset',
              style: { display: 'grid', gap: 8, padding: 10, minWidth: 0 },
            },
            h('div', {
              style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
            },
            h('div', { style: { fontSize: 12, color: accent, fontWeight: 600 } },
              '额外添加的音频 · 已放 ' + audioUsed + ' 个'),
            audioUsed === 0 ? h('button', {
              type: 'button',
              onClick: () => setAudioPanelsOpen((prev) => Object.assign({}, prev, { [shot.id]: false })),
              style: {
                padding: '2px 8px', borderRadius: 6, border: '1px solid ' + c.borderStrong,
                background: c.layer2, color: c.text2, fontSize: 10.5, cursor: 'pointer',
              },
            }, '收起') : null),
            audioNumberingNote ? h('div', {
              style: {
                fontSize: 10.5, lineHeight: 1.55, color: c.text,
                background: c.layer1, border: '1px solid ' + c.borderStrong,
                borderRadius: 8, padding: '6px 8px',
              },
            }, audioNumberingNote) : null,
            h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(200px, 1fr))', gap: 10 } },
              audioKeys.map((key) => h(AudioSlot, {
                key,
                file: shot[key],
                label: audioLabels[key].label,
                tag: audioLabels[key].tag,
                onFile: (picked) => acceptAudio(picked, { shotId: shot.id, field: key }),
                onClear: () => patchShot(shot.id, { [key]: '' }),
                onPlay: () => setPlaying({
                  name: pathName(shot[key]),
                  url: API + '/clip?path=' + encodeURIComponent(shot[key]),
                  audio: true,
                  saved: true,
                  path: shot[key],
                }),
              }))),
            h('div', { style: { fontSize: 10.5, color: c.text2, lineHeight: 1.65 } },
              '每个已填参考槽会显示引用标签；AI 扩写会收到同一份清单。'
              + '最终提示词不要使用“参考视频5 / 槽5”这类界面编号，直接使用引用标签。')) : null),
          h('div', { style: { flex: 1, minWidth: 240, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: c.text2 } },
            promptTools,
            h('textarea', {
              value: shot.prompt,
              onChange: (e) => patchShot(shot.id, { prompt: e.target.value }),
              style: {
                flex: 1, minHeight: 224, padding: '8px 10px', borderRadius: 8, fontSize: 13,
                fontFamily: mono, color: c.text, background: c.layer1,
                border: '1px solid ' + c.borderStrong, resize: 'vertical', boxSizing: 'border-box',
              },
            })),
        ),
        h('div', {
          style: {
            display: 'grid',
            gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
            gap: 12, alignItems: 'end',
          },
        },
          field('画面比例', h('select', {
            value: shot.ratio,
            onChange: (e) => patchShot(shot.id, { ratio: e.target.value }),
            style: {
              padding: '7px 10px', borderRadius: 8, fontSize: 13, color: c.text,
            background: c.layer1, border: '1px solid ' + c.borderStrong, boxSizing: 'border-box',
            },
          }, RATIOS.map(([label]) => h('option', { key: label, value: label }, label)))),
          field(latentActive ? '一采像素量（MP）' : '像素量（MP）', input({
            type: 'number', step: '0.1', min: '0.1', value: shot.mp,
            onChange: (e) => patchShot(shot.id, { mp: e.target.value }),
          })),
          field('时长（秒）', input({
            type: 'number', step: '0.1', min: '0.2', value: shot.seconds,
            onChange: (e) => patchShot(shot.id, { seconds: e.target.value }),
          })),
          field('种子（留空或 -1 = 每次随机；填数字 = 固定可复现）', input({
            value: shot.seed,
            onChange: (e) => patchShot(shot.id, { seed: e.target.value }),
          })),
          field('音频', audioModeSelect),
        ),
        mode === 'ref' ? h('div', {
          style: {
            fontSize: 11, lineHeight: 1.55, color: audioModeWarn ? c.warn : c.text2,
            marginTop: -4, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
          },
        },
        h('span', null, audioModeHint),
        audioChoice === 'generate' && autoWouldForce ? h('button', {
          type: 'button',
          onClick: () => patchShot(shot.id, { audio: 'auto' }),
          style: {
            padding: '2px 8px', borderRadius: 6, border: '1px solid ' + SLOT_BUTTON_BORDER,
            background: c.layer2, color: c.text, fontSize: 10.5, cursor: 'pointer',
          },
        }, '改用自动') : null) : null,
        latentActive ? h('div', {
          style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12, alignItems: 'end' },
        },
        field('二采拆分（总步数 ' + (Number.isInteger(latentStepTotal) && latentStepTotal >= 2 ? latentStepTotal : '?') + '）', h('select', {
            value: latentSplitValue,
            disabled: latentSplitChoices.length === 0,
            onChange: (e) => patchShot(shot.id, { latentSplit: e.target.value }),
            style: {
              padding: '7px 10px', borderRadius: 8, fontSize: 13, color: c.text,
              background: c.layer1, border: '1px solid ' + c.borderStrong, boxSizing: 'border-box',
              opacity: latentSplitChoices.length === 0 ? 0.55 : 1,
            },
          }, latentSplitChoices.length
            ? latentSplitChoices.map((value) => h('option', { key: value, value }, latentSplitLabel(value)))
            : [h('option', { key: 'invalid', value: '' }, '当前模型总步数无效')])),
          field('二采倍率（相对一采）', input({
            type: 'number', step: '0.25', min: '1', max: '4', value: shot.latentScale || '2',
            onChange: (e) => patchShot(shot.id, { latentScale: e.target.value }),
          })),
          h('div', {
            style: { gridColumn: '1 / -1', fontSize: 11, color: c.text2, lineHeight: 1.6 },
          },
          '一采 + 二采 = 总步数；每步 sigma 由 Tela 按当前模型调度自动生成。' +
          '总步数在「修改模型配置 → 二采总步数方案」里改。')) : null,
        h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
            fontSize: 11.5, color: c.text2, background: c.layer1,
            border: '1px solid ' + c.borderStrong, borderRadius: 8, padding: '6px 10px',
          },
        },
          h('span', null, '实际：'),
          h('b', { style: { color: c.text, fontFamily: mono } },
            latentActive && latentHigh
              ? lowSize.replace('x', '×') + ' → ' + latentHigh.replace('x', '×')
                + ' · 一采 ' + mpFor(shot) + ' MP → 二采 ' + highMp + ' MP · '
                + frames + ' 帧 · ' + (frames / FPS).toFixed(1) + ' 秒'
              : sizeFor(shot).replace('x', '×') + ' · ' + mpFor(shot) + ' MP · '
                + frames + ' 帧 · ' + (frames / FPS).toFixed(1) + ' 秒'),
          h('span', { style: { color: c.brand, fontFamily: mono } }, '≈ ' + estimate(shot)),
          h('span', null, '（宽高取最近 32 倍数，同 ComfyUI；帧数取 17n+5，H3 模型要求）'),
          h('div', { style: { flex: 1 } }),
          h('label', { style: { display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' } },
            h('input', {
              type: 'checkbox', checked: shot.manual,
              onChange: (e) => patchShot(shot.id, { manual: e.target.checked }),
            }),
            '手动指定'),
        ),
        shot.manual ? h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 } },
          field('尺寸（写成 宽x高，只能是字母 x）', input({
            value: shot.sizeText, placeholder: sizeFor(shot),
            onChange: (e) => patchShot(shot.id, { sizeText: e.target.value }),
          })),
          field('帧数（17n+5）', input({
            value: shot.framesText, placeholder: String(frames),
            onChange: (e) => patchShot(shot.id, { framesText: e.target.value }),
          })),
        ) : null,
        shot.manual && manualFrameAdjusted ? h('div', {
          style: { fontSize: 11, color: c.warn, lineHeight: 1.6 },
        }, !Number.isFinite(manualTypedFrames)
          ? '帧数输入无法识别，会按 ' + frames + ' 帧提交。'
          : '手动帧数会按 17n+5 对齐为 ' + frames + ' 帧提交。') : null,
        windowSection,
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' } },
          button('提交任务', () => submitShot(shot), { primary: true, disabled: busy }),
          h('span', { style: { fontSize: 11.5, color: c.text2 } }, '只提交本片段任务'),
          h('div', { style: { flex: 1 } }),
          autoSaveToggle(),
          null),
        h(SubmitEngineHint, {
          pageId: mode === 'ref' ? 'ref' : 'fl',
          pages: modelPages,
          engine,
          workRunning: workInProgress,
        }))
      }

      // Tasks belong to the clip that produced them, so each card carries its own
      // list instead of one global table.
      const shotTasks = (shot) => renderTaskPanel(
        (state ? state.jobs || [] : []).filter((job) => job.source === shot.id),
        '本片段的任务',
        shot.name,
      )

      const addBlock = () => h('section', {
        key: 'add',
        className: 'tw-add',
        style: {
          border: '1px dashed ' + c.borderStrong, borderRadius: 12,
          background: c.layer1, padding: 10,
        },
      },
      h('button', {
        type: 'button', onClick: addShot,
        style: {
          width: '100%', padding: '20px 24px', borderRadius: 10, fontSize: 16, fontWeight: 600,
          letterSpacing: 0.3, cursor: 'pointer', border: '1px dashed ' + c.borderStrong,
          background: c.layer2, color: c.text, whiteSpace: 'nowrap',
        },
      }, '+ 添加下一个片段'))

      // 首尾帧 and 参考图 are separate queues: different checkpoint, different
      // material, and a preset that only applies after a restart.
      const tabs = [['fl', '首尾帧'], ['ref', '参考图'], ['image', '文生图'], ['imgedit', '图生图'], ['redraw', '重绘'], ['feature', '分镜·首尾帧'], ['feature_ref', '分镜·参考图'], ['remake', '人物替换'], ['scene', '场景替换'], ['upscale', '超分']]
      const utilityTabs = [['outputs', '视频库'], ['images', '图片库'], ['logs', '引擎日志']]

      // --- super-resolution tab -------------------------------------------------
      // Upscaling is a separate model, so it can only run with the engine stopped.
      const upscaleRuns = () => (state && Array.isArray(state.upscales) ? state.upscales : [])
      const upscaleMediaName = /\.(?:mp4|mov|webm|mkv|avi|m4v|wmv|flv|ts|png|jpe?g|webp)$/i
      const isUpscaleImageName = (value) => /\.(?:png|jpe?g|webp)$/i.test(String(value || ''))
      const isUpscaleVideoName = (value) => /\.(?:mp4|mov|webm|mkv|avi|m4v|wmv|flv|ts)$/i.test(String(value || ''))
      const upscaleVideoFiles = () => {
        const base = state && Array.isArray(state.outputs) ? state.outputs : []
        const rows = base.map((row) => ({ path: row.path, name: row.name, probe: row.probe, kind: 'video' }))
        for (const extra of upscaleExtra) {
          if (!isUpscaleVideoName(extra.path)) continue
          if (!rows.some((row) => row.path === extra.path)) rows.unshift(Object.assign({}, extra, { kind: 'video' }))
        }
        return rows
      }
      const upscaleImageFiles = () => {
        const base = Array.isArray(upscaleLibraryImages) ? upscaleLibraryImages : []
        const rows = base.map((row) => ({
          path: row.path, name: row.name, bytes: row.bytes, at: row.at,
          meta: row.meta || null, probe: null, kind: 'image',
        }))
        for (const extra of upscaleExtra) {
          if (!isUpscaleImageName(extra.path)) continue
          if (!rows.some((row) => row.path === extra.path)) rows.unshift(Object.assign({}, extra, { kind: 'image' }))
        }
        return rows
      }
      const upscaleFiles = () => (upscaleSourceKind === 'image' ? upscaleImageFiles() : upscaleVideoFiles())
      const pickedSources = () => upscaleVideoFiles().concat(upscaleImageFiles())
        .filter((row) => upscaleSel[row.path])
        .map((row) => row.path)

      const submitUpscale = (sources) => run(async () => {
        if (!sources.length) throw new Error('先选择要超分的文件')
        const out = await call('POST', '/upscale', { sources })
        flash('已加入超分队列：' + (out.queued || sources.length) + ' 个', c.ok)
        setUpscaleSel({})
        setUpscaleExtra([])
      })

      const addUpscaleFiles = (rawFiles) => {
        const files = Array.from(rawFiles || [])
          .filter((file) => upscaleMediaName.test(file.name || ''))
        if (!files.length) { flash('只能添加视频或图片文件', c.warn); return }
        run(async () => {
          const added = []
          for (const file of files) {
            const fallbackType = isUpscaleImageName(file.name)
              ? (/\.png$/i.test(file.name) ? 'image/png'
                : (/\.webp$/i.test(file.name) ? 'image/webp' : 'image/jpeg'))
              : 'video/mp4'
            const res = await fetch(API + '/upload?name=' + encodeURIComponent(file.name), {
              method: 'POST',
              headers: { 'Content-Type': file.type || fallbackType },
              body: file,
            })
            const payload = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(payload.error || ('上传失败 HTTP ' + res.status))
            const uploadedPath = payload.path
            added.push({
              path: uploadedPath,
              name: pathName(uploadedPath),
              bytes: payload.bytes,
              probe: payload.probe || null,
              at: Date.now(),
              kind: isUpscaleImageName(uploadedPath) ? 'image' : 'video',
            })
          }
          setUpscaleExtra((prev) => prev.concat(added))
          if (added[0] && added[0].kind) setUpscaleSourceKind(added[0].kind)
          setUpscaleSel((prev) => {
            const next = Object.assign({}, prev)
            for (const row of added) next[row.path] = true
            return next
          })
          flash('已加入 ' + added.length + ' 个文件')
        })
      }

      const dropUpscale = (event) => {
        event.preventDefault()
        event.stopPropagation()
        addUpscaleFiles(event.dataTransfer && event.dataTransfer.files)
      }

      const upscaleView = () => {
        const upscaleModelPage = modelPages && modelPages.upscale
        const upscaleSummary = upscaleModelPage && upscaleModelPage.summary
        const upscaleVersionName = upscaleSummary ? upscaleSummary.versionName : ''
        const upscaleModelField = upscaleSummary && Array.isArray(upscaleSummary.fields)
          ? upscaleSummary.fields.find((field) => field && field.role === 'upscaler')
          : null
        const upscaleModelFile = String(
          (upscaleModelField && (upscaleModelField.title || upscaleModelField.value)) || '',
        )
        const upscaleIsSeedvr = Boolean(
          (upscaleSummary && upscaleSummary.kind === 'seedvr2') || /seedvr/i.test(upscaleModelFile),
        )
        // RelayVSR is a one-step keyframe pass plus a flash decoder, so 0.12s/frame
        // is only a rough guide for that family. SeedVR2 speed varies too much to
        // pretend we can estimate it here.
        const SECONDS_PER_FRAME = 0.12
        const estimate = (file) => {
          if (upscaleIsSeedvr) return 0
          const probe = file.probe || {}
          const frames = probe.frames || (probe.duration && probe.fps ? Math.round(probe.duration * probe.fps) : 0)
          if (!frames) return 0
          return Math.round(frames * SECONDS_PER_FRAME)
        }
        const pace = (seconds) => seconds >= 90
          ? '约 ' + Math.round(seconds / 60) + ' 分钟'
          : '约 ' + Math.max(1, Math.round(seconds)) + ' 秒'
        const busy = engine.status === 'ready' || engine.status === 'starting'
        const videos = upscaleVideoFiles()
        const images = upscaleImageFiles()
        const sourceIsImage = upscaleSourceKind === 'image'
        const files = sourceIsImage ? images : videos
        const picked = pickedSources()
        const runs = upscaleRuns().slice().sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))
        const videoSelected = videos.filter((file) => upscaleSel[file.path]).length
        const imageSelected = images.filter((file) => upscaleSel[file.path]).length
        const chosenVideos = videos.filter((file) => upscaleSel[file.path])
        const chosenImages = images.filter((file) => upscaleSel[file.path])
        const chosenCount = chosenVideos.length + chosenImages.length
        const totalSeconds = chosenVideos.reduce((sum, file) => sum + estimate(file), 0)
        const chosenParts = []
        if (chosenVideos.length) chosenParts.push('视频 ' + chosenVideos.length + ' 个')
        if (chosenImages.length) chosenParts.push('图片 ' + chosenImages.length + ' 张')
        const refreshImages = () => run(async () => {
          setUpscaleLibraryImages(await loadAllImagesForUpscale())
          flash('已刷新图片库', c.ok)
        })
        const startNow = () => submitUpscale(picked)
        // Stop only. Starting the upscale is the user's next, separate action.
        const stopOnly = () => run(async () => {
          await call('POST', '/engine/stop')
          flash('引擎已停止，现在可以开始超分', c.ok)
        })
        const toggle = (file) => setUpscaleSel((prev) => {
          const next = Object.assign({}, prev)
          if (next[file]) delete next[file]
          else next[file] = true
          return next
        })
        const sourceKindButton = (kind, label, count) => {
          const active = upscaleSourceKind === kind
          return h('button', {
            type: 'button',
            onClick: () => setUpscaleSourceKind(kind),
            style: {
              padding: '4px 10px', borderRadius: 6, fontSize: 11.5, cursor: 'pointer',
              border: '1px solid ' + (active ? c.brand : 'transparent'),
              background: active ? 'color-mix(in srgb, ' + c.brand + ' 15%, transparent)' : 'transparent',
              color: active ? c.brand : c.text2,
              whiteSpace: 'nowrap',
            },
          }, label + (count ? ' (' + count + ')' : ''))
        }
        const imageSourceModeLabel = (meta) => meta.mode === 'edit' ? '图生图'
          : (meta.mode === 'redraw' ? '重绘'
            : (meta.mode === 'text' ? '文生图'
              : (meta.mode === 'upscale' ? '超分' + (meta.scale ? ' ×' + meta.scale : '') : '')))
        const imageSourceTile = (file) => {
          const meta = file.meta || {}
          const isSelected = Boolean(upscaleSel[file.path])
          const facts = [
            meta.width && meta.height ? meta.width + '×' + meta.height : '分辨率未知',
            imageSourceModeLabel(meta),
            typeof file.bytes === 'number' && file.bytes
              ? (file.bytes / 1048576).toFixed(1) + ' MB'
              : null,
            file.at
              ? new Date(file.at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
              : null,
          ].filter(Boolean).join(' · ')
          return h('div', {
            key: file.path,
            className: 'tw-row',
            style: {
              position: 'relative', display: 'grid', gap: 5, padding: 6, borderRadius: 10,
              border: '1px solid ' + (isSelected ? c.brand : c.border), background: c.layer2,
              minWidth: 0,
            },
          },
          h('label', {
            title: '选择这张图片',
            onClick: (event) => event.stopPropagation(),
            style: {
              position: 'absolute', top: 8, left: 8, zIndex: 2,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              padding: 3, borderRadius: 6, border: '1px solid rgba(255,255,255,0.32)',
              background: 'rgba(0,0,0,0.58)', cursor: 'pointer',
            },
          }, h('input', {
            type: 'checkbox',
            checked: isSelected,
            'aria-label': '选择图片',
            onChange: () => toggle(file.path),
            style: { width: 14, height: 14, margin: 0, cursor: 'pointer' },
          })),
          h('button', {
            type: 'button', title: file.path,
            onClick: () => setZoom({ path: file.path }),
            style: {
              display: 'block', width: '100%', aspectRatio: '1', padding: 0, border: 'none',
              background: 'transparent', cursor: 'zoom-in', borderRadius: 8, overflow: 'hidden',
            },
          }, h('img', {
            src: API + '/image?path=' + encodeURIComponent(file.path),
            alt: file.name || '图片',
            loading: 'lazy', decoding: 'async',
            style: {
              display: 'block', width: '100%', height: '100%', objectFit: 'cover',
              background: 'var(--dsw-alias-bg-layer-1)',
            },
          })),
          h('div', {
            title: file.path,
            style: {
              minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              fontSize: 11, color: c.text,
            },
          }, file.name),
          h('div', {
            title: facts,
            style: {
              minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              fontSize: 10.5, color: c.text2, fontFamily: mono,
            },
          }, facts))
        }
        const videoSourceRow = (file) => {
          const probe = file.probe || {}
          const meta = file.meta || {}
          const facts = [
            probe.width ? probe.width + '×' + probe.height : '分辨率未知',
            probe.duration ? probe.duration.toFixed(1) + ' 秒' : null,
            estimate(file) ? '预计 ' + pace(estimate(file)) : null,
            typeof file.bytes === 'number' && file.bytes
              ? (file.bytes / 1048576).toFixed(1) + ' MB'
              : null,
            file.at
              ? new Date(file.at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
              : null,
          ].filter(Boolean).join(' · ')
          return h('label', {
            key: file.path,
            className: 'tw-row',
            style: {
              display: 'flex', gap: 10, alignItems: 'center', padding: '7px 8px',
              borderRadius: 8, cursor: 'pointer', fontSize: 12,
            },
          },
          h('input', {
            type: 'checkbox', checked: Boolean(upscaleSel[file.path]),
            onChange: () => toggle(file.path),
          }),
          h('div', { style: { flex: '1 1 auto', minWidth: 0, display: 'grid', gap: 2 } },
            h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 } },
              h('span', {
                style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
                title: file.path,
              }, file.name),
              meta.scale
                ? h('span', {
                    style: {
                      flex: '0 0 auto', fontSize: 10, padding: '0 6px', borderRadius: 999,
                      color: c.ok, background: 'color-mix(in srgb, ' + c.ok + ' 15%, transparent)',
                      border: '1px solid color-mix(in srgb, ' + c.ok + ' 35%, transparent)',
                    },
                  }, '已超分 ×' + meta.scale)
                : null),
            h('div', {
              style: { color: c.text2, fontFamily: mono, fontSize: 10.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
            }, facts)),
          h('button', {
            type: 'button', className: 'tw-btn tw-soft',
            onClick: (event) => {
              event.preventDefault()
              event.stopPropagation()
              setPlaying({
                name: file.name,
                url: API + '/clip?path=' + encodeURIComponent(file.path),
                saved: true,
                path: file.path,
              })
            },
            style: {
              flex: '0 0 auto', padding: '4px 10px', borderRadius: 8, fontSize: 11.5,
              cursor: 'pointer', color: c.text,
            },
          }, '▶ 播放'))
        }
        return h('div', { style: { display: 'grid', gap: 12 } },
          h('section', { className: 'tw-card', style: { padding: 14, display: 'grid', gap: 10 } },
            h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' } },
              h('div', { style: { fontSize: 13, fontWeight: 600 } }, '超分（把已有视频或图片放大）'),
              h('div', { style: { fontSize: 11.5, color: c.text2 } },
                '模型、VAE 和倍率由当前超分版本'
                + (upscaleVersionName ? '「' + upscaleVersionName + '」' : '')
                + '配置决定')),
            busy
              ? h('div', {
                  style: {
                    display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap',
                    padding: '8px 10px', borderRadius: 9,
                    background: 'color-mix(in srgb, ' + c.warn + ' 12%, transparent)',
                    border: '1px solid color-mix(in srgb, ' + c.warn + ' 35%, transparent)',
                  },
                },
                h('span', { style: { fontSize: 12, color: c.warn } },
                  '超分需要先关闭生成模型（引擎正在运行，占着显存）'),
                h('div', { style: { flex: 1 } }),
                button('停止引擎', stopOnly, { primary: true }))
              : null,
            h('div', { style: { display: 'flex', gap: 10, alignItems: 'center' } },
              button(busy ? '开始超分（先停引擎）' : '开始超分', startNow, { primary: true, disabled: busy || !chosenCount }),
              h('span', { style: { fontSize: 11.5, color: c.text2 } },
                chosenCount
                  ? '已选 ' + chosenParts.join('、') + '，按顺序处理'
                    + (totalSeconds ? ' · 视频预计 ' + pace(totalSeconds) : '')
                  : '先在下面选择或拖入视频或图片'))),
          h('section', {
            className: 'tw-card',
            style: { padding: 12, display: 'grid', gap: 8 },
            onDragOver: (event) => event.preventDefault(),
            onDrop: dropUpscale,
          },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('div', { style: { fontSize: 12.5, fontWeight: 600 } }, '源文件'),
              h('div', {
                style: {
                  display: 'inline-flex', gap: 2, padding: 2, borderRadius: 8,
                  border: '1px solid ' + c.border, background: c.layer2,
                },
              },
              sourceKindButton('video', '视频', videoSelected),
              sourceKindButton('image', '图片', imageSelected))),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
              sourceIsImage
                ? h('button', {
                    type: 'button', className: 'tw-btn tw-ghost', onClick: refreshImages,
                    style: { padding: '4px 10px', borderRadius: 8, fontSize: 11.5, cursor: 'pointer', color: c.text },
                  }, '刷新图片')
                : null,
              h('label', {
                title: '选择视频或图片文件',
                style: {
                  padding: '4px 10px', borderRadius: 8, fontSize: 11.5, cursor: 'pointer',
                  border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
                  whiteSpace: 'nowrap',
                },
              }, '添加文件',
              h('input', {
                type: 'file', multiple: true,
                accept: 'image/png,image/jpeg,image/webp,video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v,.png,.jpg,.jpeg,.webp',
                style: { display: 'none' },
                onChange: (event) => {
                  const list = Array.from(event.target.files || [])
                  event.target.value = ''
                  addUpscaleFiles(list)
                },
              })),
              h('div', { style: { fontSize: 11, color: c.text2 } }, '或拖入'))),
          h('div', {
            style: {
              display: 'grid', gap: 4,
              maxHeight: sourceIsImage ? 380 : 260,
              overflowY: 'auto',
            },
          },
          files.length
            ? sourceIsImage
              ? h('div', {
                  style: {
                    display: 'grid', gap: 10,
                    gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
                    alignContent: 'start',
                  },
                }, files.map(imageSourceTile))
              : files.map(videoSourceRow)
            : h('div', { style: { fontSize: 12, color: c.text2 } },
              sourceIsImage && upscaleLibraryImages === null
                ? '读取中…'
                : (sourceIsImage ? '图片库是空的，先出图或拖入图片' : '视频库是空的，先出片或拖入文件'))),
          h('div', {
            onDragOver: (event) => event.preventDefault(),
            onDrop: dropUpscale,
            style: {
              padding: '14px 10px', borderRadius: 10, textAlign: 'center',
              border: '1px dashed ' + c.borderStrong, fontSize: 12, color: c.text2,
            },
          }, '把视频或图片拖到这里加入列表')),
          runs.length
            ? h('section', { className: 'tw-card', style: { padding: 12, display: 'grid', gap: 6 } },
                h('div', { style: { fontSize: 12.5, fontWeight: 600, marginBottom: 2 } }, '超分任务'),
                runs.map((runRow) => {
                  const rowIsImage = runRow.kind === 'image'
                    || (runRow.kind !== 'video' && isUpscaleImageName(runRow.output || runRow.source))
                  const rowDir = rowIsImage ? (state && state.imageDir) : (state && state.videoDir)
                  const outputPath = runRow.path || ((rowDir || '') + '\\' + (runRow.output || ''))
                  return h('div', {
                    key: runRow.id,
                    className: 'tw-row',
                    style: { display: 'grid', gap: 4, padding: '7px 8px', borderRadius: 8 },
                  },
                h('div', { style: { display: 'flex', gap: 10, alignItems: 'center', fontSize: 12 } },
                  h('span', { style: { flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                    runRow.source + (runRow.output ? ' → ' + runRow.output : '')),
                  h('span', {
                    style: {
                      color: runRow.status === 'failed' ? c.error : (runRow.status === 'done' ? c.ok : c.brand),
                      fontSize: 11.5, whiteSpace: 'nowrap',
                    },
                  }, runRow.status === 'done'
                    ? '完成'
                    : (runRow.status === 'failed'
                      ? '失败'
                      : (runRow.status === 'queued'
                        ? '排队中'
                        : (runRow.status === 'orphan' ? '遗留进程' : '超分中'))))),
                h('div', { style: { display: 'flex', gap: 10, alignItems: 'center' } },
                  // tela prints no percentage under a pipe, so a running job shows a
                  // moving stripe plus elapsed time instead of a frozen 0% bar.
                  h('div', { style: { flex: '1 1 auto', minWidth: 60 } },
                    (runRow.status === 'running' || runRow.status === 'orphan') && !runRow.progress
                      ? h('div', { className: 'tw-indet', style: { height: 5 } })
                      : bar(runRow.progress, runRow.status === 'failed' ? c.error : (runRow.status === 'done' ? c.ok : c.brand))),
                  h('span', { style: { fontSize: 10.5, color: c.text2, fontFamily: mono, whiteSpace: 'nowrap' } },
                    runRow.status === 'queued'
                      ? '等待'
                      : (runRow.progress ? Math.round(runRow.progress) + '% · ' : '') + runRow.elapsed + '秒')),
                runRow.stage ? h('div', {
                  style: { fontSize: 10.5, color: c.text2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: 0.85 },
                  title: runRow.stage,
                }, runRow.stage) : null,
                runRow.error ? h('div', {
                  style: { fontSize: 10.5, color: c.error, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
                  title: runRow.error,
                }, runRow.error) : null,
                runRow.status === 'done' ? h('div', { style: { display: 'flex', gap: 6, marginTop: 2 } },
                  rowIsImage
                    ? h('button', {
                        type: 'button', className: 'tw-btn tw-soft',
                        onClick: () => setZoom({ path: outputPath }),
                        style: { padding: '3px 10px', borderRadius: 8, fontSize: 11, cursor: 'pointer', color: c.text },
                      }, '查看')
                    : h('button', {
                        type: 'button', className: 'tw-btn tw-soft',
                        onClick: () => setPlaying({
                          name: runRow.output,
                          url: API + '/clip?path=' + encodeURIComponent(outputPath),
                          saved: true,
                          path: outputPath,
                        }),
                        style: { padding: '3px 10px', borderRadius: 8, fontSize: 11, cursor: 'pointer', color: c.text },
                      }, '播放'),
                  h('button', {
                    type: 'button', className: 'tw-btn tw-soft',
                    onClick: () => run(async () => {
                      await call('POST', '/reveal', { path: outputPath })
                    }),
                    style: { padding: '3px 10px', borderRadius: 8, fontSize: 11, cursor: 'pointer', color: c.text },
                  }, '在文件夹中显示')) : null,
                runRow.status === 'running' ? h('button', {
                  type: 'button',
                  className: 'tw-btn tw-soft',
                  onClick: () => run(async () => {
                    await call('POST', '/upscale/cancel', { id: runRow.id })
                    flash('已取消', c.warn)
                  }),
                  style: { justifySelf: 'start', padding: '3px 10px', borderRadius: 8, fontSize: 11, color: c.error, cursor: 'pointer' },
                }, '取消') : null)}))
            : null)
      }
      // --- H3-Image tab ---------------------------------------------------------
      const imageView = (mode = 'text') => {
        const imageInput = {
          padding: '5px 10px', borderRadius: 8, fontSize: 12, color: c.text,
          background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid ' + c.border,
          outline: 'none', boxSizing: 'border-box',
        }
        const isEdit = mode === 'edit'
        const isRedraw = mode === 'redraw'
        const isText = !isEdit && !isRedraw
        const modePrompt = isRedraw
          ? imageRedrawPrompt
          : (isEdit ? imageEditPrompt : imagePrompt)
        const setModePrompt = isRedraw
          ? setImageRedrawPrompt
          : (isEdit ? setImageEditPrompt : setImagePrompt)
        const promptBusy = isRedraw
          ? imageRedrawPromptBusy
          : (isEdit ? imageEditPromptBusy : imagePromptBusy)
        const setPromptBusy = isRedraw
          ? setImageRedrawPromptBusy
          : (isEdit ? setImageEditPromptBusy : setImagePromptBusy)
        const promptUndo = isRedraw
          ? imageRedrawPromptUndo
          : (isEdit ? imageEditPromptUndo : imagePromptUndo)
        const setPromptUndo = isRedraw
          ? setImageRedrawPromptUndo
          : (isEdit ? setImageEditPromptUndo : setImagePromptUndo)
        const modePromptSettings = isRedraw
          ? imageRedrawPromptSettings
          : (isEdit ? imageEditPromptSettings : imageTextPromptSettings)
        const setModePromptSettings = isRedraw
          ? setImageRedrawPromptSettings
          : (isEdit ? setImageEditPromptSettings : setImageTextPromptSettings)
        const modeTemplates = Array.isArray(modePromptSettings.templates)
          ? modePromptSettings.templates : []
        const promptReady = Boolean(modePrompt.trim())
        const updateModePromptSettings = (patch) => {
          setModePromptSettings((prev) => Object.assign({}, prev, patch))
        }
        const applyImageTemplate = (templateId) => {
          const template = modeTemplates.find((item) => item.id === templateId)
          if (!template || !template.text.trim()) return
          if (modePrompt === template.text) return
          setPromptUndo(modePrompt.trim() ? modePrompt : '')
          setModePrompt(template.text)
        }
        const modeName = isRedraw ? imageRedrawName : (isEdit ? imageEditName : imageName)
        const setModeName = isRedraw ? setImageRedrawName : (isEdit ? setImageEditName : setImageName)
        const modeAspect = isEdit ? imageEditAspect : imageAspect
        const setModeAspect = isEdit ? setImageEditAspect : setImageAspect
        const modeMP = isEdit ? imageEditMP : imageMP
        const setModeMP = isEdit ? setImageEditMP : setImageMP
        const modeSeed = isRedraw ? imageRedrawSeed : (isEdit ? imageEditSeed : imageSeed)
        const setModeSeed = isRedraw ? setImageRedrawSeed : (isEdit ? setImageEditSeed : setImageSeed)
        const modeCount = isRedraw ? imageRedrawCount : (isEdit ? imageEditCount : imageCount)
        const setModeCount = isRedraw ? setImageRedrawCount : (isEdit ? setImageEditCount : setImageCount)
        const modelPageId = isRedraw ? 'repaint' : (isEdit ? 'imgedit' : 'image')
        const imagePageSummary = (modelPages[modelPageId] || {}).summary || {}
        const imageKind = imagePageSummary.kind || (isRedraw ? 'ref2va' : 'image')
        const imageModelLabel = imageKind === 'ideogram'
          ? 'Ideogram 4.6'
          : (imageKind === 'ref2va' ? 'Ref2VA' : 'MiniMax-H3-Image')
        const modeLabel = isText ? '文生图' : (isEdit ? '图生图' : '重绘')
        const editSlots = isEdit ? imageEditSources : []
        const editFilled = isEdit ? imageEditSources.filter((path) => path) : []
        const editSlotLabels = []
        if (isEdit) {
          let order = 0
          for (const path of imageEditSources) {
            if (path) {
              order += 1
              editSlotLabels.push('参考图 ' + order)
            } else {
              editSlotLabels.push('参考图')
            }
          }
        }
        const editSlotLabelNodes = editSlotLabels.map((label, index) => {
          if (index < 2) return label
          return h(React.Fragment, null, label,
            h('button', {
              type: 'button',
              title: '移除这个参考图框',
              'aria-label': '移除参考图框',
              onClick: (event) => { event.stopPropagation(); removeImageEditSlot(index) },
              style: {
                width: 18, height: 18, marginLeft: 2, padding: 0, borderRadius: 999,
                border: '1px solid ' + c.borderStrong, background: c.layer1,
                color: c.text2, fontSize: 14, lineHeight: '16px', cursor: 'pointer',
                flex: '0 0 auto',
              },
            }, '−'))
        })
        const redrawRefLabels = []
        let redrawRefOrder = 0
        for (const path of imageRedrawRefs) {
          if (path) {
            redrawRefOrder += 1
            redrawRefLabels.push('参考图 ' + redrawRefOrder)
          } else {
            redrawRefLabels.push('参考图')
          }
        }
        const redrawRefLabelNodes = redrawRefLabels.map((label, index) => {
          if (index < 2) return label
          return h(React.Fragment, null, label,
            h('button', {
              type: 'button',
              title: '移除这个参考图框',
              'aria-label': '移除参考图框',
              onClick: (event) => { event.stopPropagation(); removeImageRedrawRefSlot(index) },
              style: {
                width: 18, height: 18, marginLeft: 2, padding: 0, borderRadius: 999,
                border: '1px solid ' + c.borderStrong, background: c.layer1,
                color: c.text2, fontSize: 14, lineHeight: '16px', cursor: 'pointer',
                flex: '0 0 auto',
              },
            }, '−'))
        })
        const imageSource = isRedraw ? imageRedrawSource : ''
        const imageSourceDims = isRedraw ? imageRedrawDims : null
        const firstEditDims = isEdit && editFilled.length
          ? (imageEditDims[editFilled[0]] || null)
          : null
        const imageInfo = pageEngineMatch(modelPageId, modelPages, engine)
        const imageConfigured = Boolean(imageInfo && !pageModelNeedsConfig(imageInfo.page))
        const editRatio = isEdit
          ? (modeAspect === 'auto'
              ? (firstEditDims ? [firstEditDims.w, firstEditDims.h] : null)
              : (RATIO_MAP[modeAspect] || RATIO_MAP['1:1']))
          : null
        const solved = isRedraw
          ? null
          : solveSize(isEdit ? (editRatio || RATIO_MAP['1:1']) : (RATIO_MAP[modeAspect] || RATIOS[2][1]), modeMP)
        const sizeValue = solved ? (solved.w + 'x' + solved.h) : ''
        const imageSizePending = isEdit && modeAspect === 'auto'
          && editFilled.length > 0 && !firstEditDims
        const sourceReady = isText
          ? true
          : (isEdit ? editFilled.length > 0 && !imageSizePending : Boolean(imageSource))
        const actionLabel = isText ? '生成图片' : (isEdit ? '开始改图' : '开始重绘')
        const outputEndpoint = isText ? '/image/generate' : (isEdit ? '/image/edit' : '/image/redraw')
        const defaultNameKind = isText ? 'image' : (isEdit ? 'imgedit' : 'redraw')
        const submitImage = () => run(async () => {
          const prompt = modePrompt.trim()
          if (!prompt) throw new Error('请先写提示词')
          if (isEdit) {
            if (!editFilled.length) throw new Error('请先上传参考图')
            if (modeAspect === 'auto' && !firstEditDims) throw new Error('参考图尺寸还没读出来，稍等一下')
          }
          if (isRedraw) {
            if (!imageRedrawSource) throw new Error('请先上传底图')
            const denoise = Number(imageRedrawDenoise)
            if (!Number.isFinite(denoise) || denoise <= 0 || denoise > 1) {
              throw new Error('降噪必须在 0 到 1 之间（不能为 0）')
            }
            if (String(denoise) !== String(imageRedrawDenoise)) setImageRedrawDenoise(String(denoise))
            if (imageRedrawFacefix && !imageRedrawMask) throw new Error('facefix 需要先绘制遮罩')
            if (imageRedrawMask && imageRedrawDims && imageRedrawMaskDims
              && (imageRedrawDims.w !== imageRedrawMaskDims.w || imageRedrawDims.h !== imageRedrawMaskDims.h)) {
              throw new Error('遮罩尺寸必须与底图一致')
            }
          }
          const count = normalizeImageCount(modeCount)
          setModeCount(String(count))
          const outputName = String(modeName || '').trim()
            || (defaultNamePrefix(defaultNameKind) + shortStamp())
          let sessionResults = normalizeImageResults([
            ...(Array.isArray(imageResults) ? imageResults : []),
            ...readImageResults(),
          ])
          await ensureEngineForPage(modelPageId)
          let completed = 0
          let lastName = ''
          setImageProgress({ done: 0, total: count })
          try {
            for (let index = 0; index < count; index += 1) {
              const payload = {
                prompt,
                seed: modeSeed,
                n: 1,
                name: outputName,
              }
              if (isText) payload.size = sizeValue
              if (isEdit) {
                payload.size = sizeValue
                payload.images = editFilled
              }
              if (isRedraw) {
                payload.image = imageRedrawSource
                payload.denoise = String(Number(imageRedrawDenoise))
                if (imageRedrawMask) {
                  payload.mask = imageRedrawMask
                  payload.maskGrow = Number(imageRedrawMaskGrow) || 0
                  payload.maskFeather = Number(imageRedrawMaskFeather) || 0
                  payload.maskInvert = Boolean(imageRedrawMaskInvert)
                }
                if (imageRedrawFacefix) payload.facefix = true
                const redrawRefs = imageRedrawRefs.filter((path) => path)
                if (redrawRefs.length) payload.refs = redrawRefs
              }
              const out = await call('POST', outputEndpoint, payload)
              const generated = Array.isArray(out && out.images) ? out.images : []
              if (generated.length) {
                const last = generated[generated.length - 1]
                lastName = (last && last.name) || lastName
              }
              completed += generated.length
              sessionResults = normalizeImageResults([
                ...generated,
                ...sessionResults,
              ])
              try {
                window.sessionStorage.setItem(IMAGE_RESULTS_KEY, JSON.stringify(sessionResults))
              } catch { /* storage blocked */ }
              setImageResults(sessionResults)
              setImageProgress({ done: completed, total: count })
            }
          } catch (error) {
            if (count > 1) {
              const reason = String((error && error.message) || error)
              throw new Error(completed > 0
                ? '已生成 ' + completed + ' 张；第 ' + (completed + 1) + ' 张失败：' + reason
                : '第 1 张失败：' + reason)
            }
            throw error
          } finally {
            setImageProgress(null)
          }
          flash(new Date().toLocaleTimeString() + ' · ' + (
            count > 1
              ? '已生成 ' + completed + ' 张图片'
              : '已生成：' + (lastName || outputName)
          ))
        })
        const expandImagePrompt = () => run(async () => {
          const idea = modePrompt.trim()
          if (!idea) throw new Error('先在提示词框里写一句话')
          if (isEdit && !editFilled.length) throw new Error('请先上传参考图')
          setPromptBusy(true)
          try {
            const promptInput = buildImageExpandInput({
              mode,
              idea,
              promptLanguage: modePromptSettings.language === 'zh' ? 'zh' : 'en',
              aspectRatio: modeAspect,
              canvas: imageRedrawSource,
              refs: imageRedrawRefs,
              images: editFilled,
              mask: imageRedrawMask,
            })
            const out = await call('POST', '/prompt', promptInput)
            if (!out || typeof out.text !== 'string' || !out.text.trim()) {
              throw new Error('模型没有返回扩写结果')
            }
            setPromptUndo(modePrompt)
            setModePrompt(out.text)
            const note = typeof out.note === 'string' && out.note ? '（' + out.note + '）' : ''
            flash(new Date().toLocaleTimeString() + ' · 已扩写 · ' + (out.model || '模型') + note,
              out.note ? c.warn : c.ok)
          } finally {
            setPromptBusy(false)
          }
        })
        const redrawFieldLabel = { fontSize: 11.5, fontWeight: 600, color: c.text2, lineHeight: 1.2 }
        const redrawFieldHint = { fontSize: 11, color: c.text2, lineHeight: 1.5 }
        const aiExpandTitle = isRedraw
          ? '按官方 H3-Image 重绘提示词要求做 AI 扩写（使用 DSH 默认对话模型）'
          : (isEdit
            ? '按官方 H3-Image 参考图编辑提示词要求做 AI 扩写（使用 DSH 默认对话模型）'
            : '按官方 H3-Image 提示词要求做 AI 扩写（使用 DSH 默认对话模型）')
        const imageExpandDisabled = promptBusy || busy || !modePrompt.trim() || (isEdit && !editFilled.length)
        const imagePromptButton = (disabled) => Object.assign({}, PROMPT_BUTTON_STYLE, {
          cursor: disabled ? 'default' : 'pointer',
          opacity: disabled ? 0.55 : 1,
        })
        const promptLanguageButton = (active) => Object.assign({}, PROMPT_BUTTON_STYLE, {
          border: '1px solid ' + (active ? c.brand : SLOT_BUTTON_BORDER),
          background: active ? c.layer1 : c.layer2, color: active ? c.text : c.text2,
        })
        // Results persist in one sessionStorage list, but each tab renders only
        // rows belonging to its own image mode.
        const latest = (Array.isArray(imageResults) ? imageResults : [])
          .filter((row) => (row && row.mode ? row.mode : 'text') === mode)
        return h('div', { style: { display: 'grid', gap: 16 } },
          h('section', {
            className: 'tw-card',
            style: { padding: 16, display: 'grid', gap: 12 },
          },
          h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' } },
            h('div', { style: { fontSize: 15, fontWeight: 600, color: c.text } }, modeLabel),
            h('div', { style: { fontSize: 11.5, color: c.text2 } },
              isText
                ? imageModelLabel
                : (isEdit
                  ? imageModelLabel
                  : 'Ref2VA · 底图重绘')),
            h('div', { style: { flex: 1 } }),
            h('button', {
              type: 'button',
              onClick: () => setTab('images'),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, '图片库')),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
            h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, '名称'),
            h('input', {
              value: modeName,
              onChange: (event) => setModeName(event.target.value),
              placeholder: isText
                ? '留空自动用「文生图-月日-时分」命名'
                : (isEdit ? '留空自动用「图生图-月日-时分」命名' : '留空自动用「重绘-月日-时分」命名'),
              style: Object.assign({}, imageInput, {
                width: 280, maxWidth: '100%', flex: '0 1 280px', minWidth: 180,
              }),
            })),
          !isText ? h('div', {
            style: {
              display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap',
              padding: '10px 12px', borderRadius: 10, border: '1px solid ' + c.border,
              background: c.layer2,
            },
          },
          isEdit
            ? [
                ...editSlots.map((path, index) => h(ImageSlot, {
                  key: 'edit-ref-' + index,
                  label: editSlotLabelNodes[index] || '参考图',
                  file: path || '',
                  dims: path && imageEditDims[path] ? imageEditDims[path].w + '×' + imageEditDims[path].h : '',
                  active: imageEditActive === index,
                  onSelect: () => setImageEditActive(index),
                  onFile: (file) => replaceImageEditRef(index, file),
                  onOpen: () => { if (path) setZoom({ path }) },
                  onMeta: (width, height) => {
                    if (!path || !(width > 0 && height > 0)) return
                    setImageEditDims((prev) => Object.assign({}, prev, { [path]: { w: width, h: height } }))
                  },
                  onClear: () => clearImageEditRef(index),
                  accept: 'image/png,image/jpeg,image/webp',
                })),
                imageEditSources.length < IMAGE_EDIT_MAX_REFS ? h(ImageAddTile, {
                  key: 'edit-ref-add',
                  label: '添加参考图',
                  onAdd: appendImageEditSlot,
                }) : null,
              ]
            : [
                h(ImageSlot, {
                  key: 'redraw-base',
                  label: '底图',
                  file: imageSource,
                  dims: imageSourceDims ? imageSourceDims.w + '×' + imageSourceDims.h : '',
                    active: imageRedrawFocus === 'base',
                    onSelect: () => setImageRedrawFocus('base'),
                    onFile: (file) => {
                      setImageRedrawFocus('base')
                      acceptRedrawBase(file)
                    },
                  onOpen: () => { if (imageSource) setZoom({ path: imageSource }) },
                  onMeta: (width, height) => {
                    if (width > 0 && height > 0) setImageRedrawDims({ w: width, h: height })
                  },
                    onClear: () => {
                      setImageRedrawSource('')
                      setImageRedrawDims(null)
                      setImageRedrawMask('')
                      setImageRedrawMaskDims(null)
                      setImageRedrawFacefix(false)
                      setImageRedrawMaskGrow('0')
                      setImageRedrawMaskFeather('0')
                      setImageRedrawMaskInvert(false)
                    },
                    accept: 'image/png,image/jpeg,image/webp',
                  }),
                  h(MaskSlot, {
                    key: 'redraw-mask',
                    label: '遮罩',
                    file: imageRedrawMask,
                    dims: imageRedrawMaskDims ? imageRedrawMaskDims.w + '×' + imageRedrawMaskDims.h : '',
                    disabled: !imageSource,
                    onEdit: openRedrawMaskEditor,
                  }),
                ...imageRedrawRefs.map((path, index) => h(ImageSlot, {
                  key: 'redraw-ref-' + index,
                  label: redrawRefLabelNodes[index] || '参考图',
                  file: path || '',
                  active: imageRedrawFocus === 'ref:' + index,
                  onSelect: () => setImageRedrawFocus('ref:' + index),
                  onFile: (file) => replaceImageRedrawRef(index, file),
                  onOpen: () => { if (path) setZoom({ path }) },
                  onClear: () => clearImageRedrawRef(index),
                  accept: 'image/png,image/jpeg,image/webp',
                })),
                imageRedrawRefs.length < IMAGE_EDIT_MAX_REFS ? h(ImageAddTile, {
                  key: 'redraw-ref-add',
                  label: '添加参考图',
                  onAdd: appendImageRedrawRefSlot,
                }) : null,
              ])
          : null,
          h('div', { style: { display: 'grid', gap: 8 } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, '提示词'),
              h('select', {
                value: '',
                disabled: !modeTemplates.length,
                'aria-label': '套用模板',
                title: modeTemplates.length ? '把当前模式的模板填入提示词框' : '当前模式还没有模板',
                onChange: (event) => {
                  const templateId = event.target.value
                  event.target.value = ''
                  if (templateId) applyImageTemplate(templateId)
                },
                style: Object.assign({}, imageInput, { width: 152 }),
              }, [
                h('option', { value: '' }, modeTemplates.length ? '套用模板…' : '还没有模板'),
                ...modeTemplates.map((item) => h('option', { key: item.id, value: item.id },
                  item.name || '未命名模板')),
              ]),
              h('button', {
                type: 'button', className: 'tw-btn',
                onClick: () => openImageTemplateManager(mode, modeLabel, {
                  startNew: true, initialText: modePrompt,
                }),
                disabled: !modePrompt.trim(),
                title: modePrompt.trim() ? '把当前提示词保存为模板' : '先在提示词框里写内容',
                style: imagePromptButton(!modePrompt.trim()),
              }, '存为模板'),
              h('button', {
                type: 'button', className: 'tw-btn',
                onClick: () => openImageTemplateManager(mode, modeLabel, {}),
                title: '管理当前模式的模板库',
                style: imagePromptButton(false),
              }, '管理模板')),
            h('textarea', {
              value: modePrompt,
              onChange: (event) => setModePrompt(event.target.value),
              spellCheck: false,
              placeholder: isText
                ? '描述你想要的画面，例如：阳光下的咖啡馆人像，35mm 镜头，纪实光感'
                : (isEdit
                  ? '描述要改什么，例如：把参考图里的外套换成红色，背景保持不变；可用 <Picture 1> 指代参考图'
                  : '描述目标画面，例如：把这张照片重绘成更清晰的 35mm 纪实摄影风格'),
              style: {
                width: '100%', minHeight: 170, padding: '10px 12px', borderRadius: 10, outline: 'none',
                fontSize: 12.5, lineHeight: 1.7, color: c.text,
                background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid ' + c.border,
                fontFamily: mono, boxSizing: 'border-box', resize: 'vertical',
              },
            }),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
              h('button', {
                type: 'button', className: 'tw-btn',
                onClick: expandImagePrompt,
                disabled: imageExpandDisabled,
                title: aiExpandTitle
                  + (!modePrompt.trim() ? '；先在提示词框里写一句话' : '')
                  + (isEdit && !editFilled.length ? '；先上传参考图' : ''),
                style: imagePromptButton(imageExpandDisabled),
              }, promptBusy ? '扩写中…' : 'AI 扩写'),
              h('span', { style: { fontSize: 11, color: c.text2 } }, '扩写语言'),
              h('button', {
                type: 'button',
                'aria-pressed': modePromptSettings.language === 'zh',
                title: 'AI 扩写结果使用中文',
                onClick: () => updateModePromptSettings({ language: 'zh' }),
                style: promptLanguageButton(modePromptSettings.language === 'zh'),
              }, '中文'),
              h('button', {
                type: 'button',
                'aria-pressed': modePromptSettings.language !== 'zh',
                title: 'AI 扩写结果使用英文',
                onClick: () => updateModePromptSettings({ language: 'en' }),
                style: promptLanguageButton(modePromptSettings.language !== 'zh'),
              }, 'English'),
              promptUndo ? h('button', {
                type: 'button', className: 'tw-btn',
                onClick: () => {
                  setModePrompt(promptUndo)
                  setPromptUndo('')
                },
                title: '撤销上一次提示词修改',
                style: PROMPT_BUTTON_STYLE,
              }, '撤销') : null)),
          isRedraw
            ? h('div', {
                className: 'tw-inset',
                style: { display: 'grid', gap: 12, padding: '12px 14px', border: '1px solid ' + c.border },
              },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } }, '重绘参数'),
                h('span', {
                  style: {
                    padding: '2px 8px', borderRadius: 999, border: '1px solid ' + c.border,
                    background: 'var(--dsw-alias-bg-layer-1)', fontSize: 11, color: c.text2,
                  },
                }, '底图 ' + (imageSourceDims
                  ? imageSourceDims.w + '×' + imageSourceDims.h
                  : (imageSource ? '读取中…' : '未上传')))),
              h('div', {
                style: {
                  display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                  gap: '12px 18px', alignItems: 'start',
                },
              },
                h('div', { style: { display: 'grid', gap: 6, minWidth: 0 } },
                  h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                    h('span', { style: redrawFieldLabel }, '降噪'),
                    h('span', { style: { flex: 1 } }),
                    h('span', { style: { fontFamily: mono, fontSize: 12, color: c.text } }, imageRedrawDenoise)),
                  h('input', {
                    type: 'range', min: '0.05', max: '1', step: '0.05',
                    value: imageRedrawDenoise,
                    'aria-label': '降噪',
                    onChange: (event) => setImageRedrawDenoise(event.target.value),
                    style: { width: '100%', margin: 0, accentColor: c.brand },
                  }),
                  h('span', { style: redrawFieldHint }, '越低越接近底图，越高改动越大')),
                h('label', { style: { display: 'grid', gap: 6, minWidth: 0 } },
                  h('span', { style: redrawFieldLabel }, '种子'),
                h('input', {
                  value: modeSeed, inputMode: 'numeric', placeholder: '-1',
                  'aria-label': '种子',
                  onChange: (event) => setModeSeed(event.target.value),
                    style: Object.assign({}, imageInput, { width: '100%', boxSizing: 'border-box' }),
                  }),
                  h('span', { style: redrawFieldHint }, '留空或 -1 每次随机；填数字固定可复现')),
                h('div', { style: { display: 'grid', gap: 6, minWidth: 0 } },
                  h('span', { style: redrawFieldLabel }, 'facefix'),
                  h('label', {
                    title: '只重画遮罩圈出的人脸区域，再把结果贴回底图（需要先绘制遮罩）',
                    style: {
                      display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 34,
                      color: imageRedrawMask ? c.text : c.text2,
                      cursor: imageRedrawMask ? 'pointer' : 'not-allowed',
                    },
                  },
                    h('input', {
                      type: 'checkbox',
                      checked: imageRedrawFacefix,
                      disabled: !imageRedrawMask,
                      onChange: (event) => setImageRedrawFacefix(event.target.checked),
                    }),
                    h('span', null, imageRedrawMask ? '只精修遮罩内的人脸区域' : '需要先绘制遮罩')),
                  h('span', { style: redrawFieldHint },
                    imageRedrawMask ? '关闭时重绘整个遮罩区域' : '绘制遮罩后可用'))))
            : h('div', {
                style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 12 },
              },
              h('span', { style: { color: c.text2 } }, '比例'),
              h('select', {
                value: modeAspect,
                onChange: (event) => {
                  setModeAspect(event.target.value)
                },
                style: Object.assign({}, imageInput, { width: isEdit ? 128 : 78 }),
              }, [
                ...(isEdit ? [h('option', { key: 'auto', value: 'auto' }, '自动（参考图）')] : []),
                ...RATIOS.map(([label]) => h('option', { key: label, value: label }, label)),
              ]),
              h('span', { style: { color: c.text2 } }, '像素'),
              h('input', {
                value: modeMP, inputMode: 'decimal', placeholder: '4',
                onChange: (event) => setModeMP(event.target.value),
                style: Object.assign({}, imageInput, { width: 66 }),
              }),
              h('span', { style: { color: c.text2 } }, 'MP'),
              h('span', { style: { color: c.text2, fontFamily: mono } },
                imageSizePending ? '读取参考图尺寸…' : sizeValue),
              h('span', { style: { color: c.text2 } },
                '种子（留空或 -1 = 每次随机；填数字 = 固定可复现）'),
              h('input', {
                value: modeSeed, inputMode: 'numeric', placeholder: '-1',
                onChange: (event) => setModeSeed(event.target.value),
                style: Object.assign({}, imageInput, { width: 130 }),
              })),
          h('div', {
            style: {
              display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap',
              paddingTop: 12, borderTop: '1px solid ' + c.border,
            },
          },
            button(actionLabel, submitImage, {
              primary: true,
              disabled: busy || !imageConfigured || !promptReady || !sourceReady,
            }),
            h('div', {
              title: '连续出图可用于抽卡，建议种子随机',
              style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: c.text2 },
            },
            h('span', null, '张数'),
            h('input', {
              type: 'number', min: 1, max: 8, step: 1,
              value: modeCount, disabled: busy,
              'aria-label': '生成张数',
              onChange: (event) => setModeCount(event.target.value),
              onBlur: () => setModeCount(String(normalizeImageCount(modeCount))),
              style: Object.assign({}, imageInput, { width: 62, textAlign: 'center' }),
            }),
            h('span', null, '张')),
            h('span', { style: { fontSize: 11.5, color: c.text2 } },
              !imageConfigured
                ? (isRedraw
                  ? '请先在右侧「修改模型配置」里配置重绘模型（Ref2VA 主模型、文本编码器和图片 VAE）'
                  : '请先在右侧「修改模型配置」里配置图片模型（H3-Image 或 Ideogram 4.6 主模型、文本编码器和图片 VAE）')
                : (busy
                  ? (imageProgress && imageProgress.total > 1
                    ? '正在生成 ' + Math.min(imageProgress.total, imageProgress.done + 1)
                      + ' / ' + imageProgress.total + '…'
                    : '正在生成图片，请稍候…')
                  : (!sourceReady
                    ? (isEdit
                      ? (imageSizePending ? '正在读取参考图尺寸…' : '请先上传参考图')
                      : '请先上传底图')
                    : (!promptReady ? '请先写提示词' : '')))),
            h('div', { style: { flex: 1 } }),
            h('span', { style: { fontSize: 11, color: c.text2 } }, 'PNG')),
          h(SubmitEngineHint, {
            pageId: modelPageId, taskLabel: modeLabel, pages: modelPages,
            engine, workRunning: workInProgress,
          })),
          latest.length ? h('section', {
            className: 'tw-card',
            style: { padding: 16, display: 'grid', gap: 12 },
          },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
            h('div', { style: { fontSize: 13, fontWeight: 600, color: c.text } },
              '生成结果（' + latest.length + '）')),
          h('div', {
            style: {
              display: 'grid', gap: 12,
              gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            },
          }, latest.map((row) => h('div', {
              key: row.path,
              style: {
                position: 'relative',
                display: 'grid', gap: 6, padding: 8, borderRadius: 10,
                border: '1px solid ' + c.border, background: c.layer2,
              },
            },
            h('button', {
              type: 'button',
              title: '复制图片',
              onClick: (event) => {
                event.stopPropagation()
                run(async () => {
                  await copyImageToClipboard(row.path)
                  flash('已复制图片', c.ok)
                })
              },
              style: {
                position: 'absolute', top: 12, right: 12, zIndex: 2,
                padding: '4px 8px', borderRadius: 7, fontSize: 11, lineHeight: 1.2,
                border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(0,0,0,0.58)',
                color: '#fff', cursor: 'pointer', backdropFilter: 'blur(4px)',
              },
            }, '复制'),
            h('button', {
              type: 'button', title: row.path,
              onClick: () => setZoom({ path: row.path }),
              style: {
                display: 'block', width: '100%', padding: 0, border: 'none',
                background: 'transparent', cursor: 'zoom-in', borderRadius: 8, overflow: 'hidden',
              },
            }, h('img', {
              src: API + '/image?path=' + encodeURIComponent(row.path),
              alt: row.name || '生成的图片',
              loading: 'lazy', decoding: 'async',
              style: {
                display: 'block', width: '100%', height: 200, objectFit: 'contain',
                background: 'var(--dsw-alias-bg-layer-1)',
              },
            })),
            h('div', {
              style: {
                display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: c.text2,
              },
            },
            h('span', {
              title: row.name || '',
              style: {
                flex: '1 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis',
                whiteSpace: 'nowrap', fontFamily: mono, color: c.text,
              },
            }, row.name || 'image'),
            ),
            h('div', {
              style: {
                fontSize: 10.5, color: c.text2, whiteSpace: 'nowrap',
                overflow: 'hidden', textOverflow: 'ellipsis',
              },
            }, [
              (row.mode || 'text') === 'edit'
                ? '图生图'
                : ((row.mode || 'text') === 'redraw' ? '重绘' : '文生图'),
              row.width && row.height ? row.width + '×' + row.height : row.size,
              row.seed !== undefined && row.seed !== null && row.seed !== '' ? '种子 ' + row.seed : '',
              row.bytes ? (Math.round(row.bytes / 1024) + ' KB') : '',
            ].filter(Boolean).join(' · ')))))
          ) : null
        )
      }
      const imageLibraryView = () => {
        const images = imageClips || []
        const imageDir = state && state.imageDir ? state.imageDir : ''
        const imagePageSelected = images.filter((row) => imageSelected[row.path]).length
        const actionStyle = {
          padding: '4px 8px', borderRadius: 7, fontSize: 11, cursor: 'pointer',
          border: '1px solid ' + c.border, background: 'transparent', color: c.text2,
        }
        const imagePager = h('div', {
          style: {
            display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'center',
            marginTop: 12, fontSize: 12, color: c.text2, flexWrap: 'wrap',
          },
        },
        h('button', {
          type: 'button', disabled: imagePageInfo.page <= 1,
          onClick: () => setImagePage(Math.max(1, imagePageInfo.page - 1)),
          style: {
            padding: '5px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap',
            cursor: imagePageInfo.page <= 1 ? 'default' : 'pointer',
            opacity: imagePageInfo.page <= 1 ? 0.55 : 1,
            border: '1px solid ' + c.border, background: 'transparent', color: c.text2,
          },
        }, '‹ 上一页'),
        h('span', null, '第 ' + imagePageInfo.page + ' / ' + imagePageInfo.pages + ' 页 · 共 ' + imagePageInfo.total + ' 条'),
        h('button', {
          type: 'button', disabled: imagePageInfo.page >= imagePageInfo.pages,
          onClick: () => setImagePage(Math.min(imagePageInfo.pages, imagePageInfo.page + 1)),
          style: {
            padding: '5px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap',
            cursor: imagePageInfo.page >= imagePageInfo.pages ? 'default' : 'pointer',
            opacity: imagePageInfo.page >= imagePageInfo.pages ? 0.55 : 1,
            border: '1px solid ' + c.border, background: 'transparent', color: c.text2,
          },
        }, '下一页 ›'))
        const imageCard = (file) => {
          const meta = file.meta || {}
          const isSelected = Boolean(imageSelected[file.path])
          const facts = [
            meta.mode === 'edit' ? '图生图'
              : (meta.mode === 'redraw' ? '重绘'
                : (meta.mode === 'text' ? '文生图'
                  : (meta.mode === 'upscale' ? '超分' + (meta.scale ? ' ×' + meta.scale : '') : ''))),
            meta.width && meta.height ? meta.width + '×' + meta.height : (meta.size || ''),
            meta.seed !== undefined && meta.seed !== null ? '种子 ' + meta.seed : '',
            file.bytes ? (Math.round(file.bytes / 1024) + ' KB') : '',
          ].filter(Boolean).join(' · ')
          const cardAction = (label, onClick, danger) => h('button', {
            type: 'button', onClick,
            style: Object.assign({}, actionStyle, danger
              ? { border: '1px solid ' + c.error, color: c.error }
              : {}),
          }, label)
          return h('div', {
            key: file.path,
            style: {
              position: 'relative',
              display: 'grid', gap: 6, padding: 8, borderRadius: 10,
              border: '1px solid ' + (isSelected ? c.brand : c.border), background: c.layer2,
            },
          },
          h('label', {
            key: 'select',
            title: '选择图片',
            onClick: (event) => event.stopPropagation(),
            style: {
              position: 'absolute', top: 12, left: 12, zIndex: 3,
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              padding: 4, borderRadius: 7, border: '1px solid rgba(255,255,255,0.32)',
              background: 'rgba(0,0,0,0.58)', cursor: 'pointer', backdropFilter: 'blur(4px)',
            },
          }, h('input', {
            type: 'checkbox',
            checked: isSelected,
            'aria-label': '选择图片',
            onChange: () => toggleImageSelected(file.path),
            style: { width: 14, height: 14, margin: 0, cursor: 'pointer' },
          })),
          h('button', {
            key: 'copy',
            type: 'button', title: '复制图片',
            onClick: (event) => {
              event.stopPropagation()
              run(async () => {
                await copyImageToClipboard(file.path)
                flash('已复制图片', c.ok)
              })
            },
            style: {
              position: 'absolute', top: 12, right: 12, zIndex: 3,
              padding: '4px 8px', borderRadius: 7, fontSize: 11, lineHeight: 1.2,
              border: '1px solid rgba(255,255,255,0.28)', background: 'rgba(0,0,0,0.58)',
              color: '#fff', cursor: 'pointer', backdropFilter: 'blur(4px)',
            },
          }, '复制'),
          h('button', {
            type: 'button', title: file.path,
            onClick: () => setZoom({ path: file.path }),
            style: {
              display: 'block', width: '100%', padding: 0, border: 'none',
              background: 'transparent', cursor: 'zoom-in', borderRadius: 8, overflow: 'hidden',
            },
          }, h('img', {
            src: API + '/image?path=' + encodeURIComponent(file.path),
            alt: file.name || '图片',
            loading: 'lazy', decoding: 'async',
            style: {
              display: 'block', width: '100%', height: 200, objectFit: 'contain',
              background: 'var(--dsw-alias-bg-layer-1)',
            },
          })),
          h('div', {
            title: meta.promptHead || file.path,
            style: {
              minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              fontFamily: mono, fontSize: 11.5, color: c.text,
            },
          }, file.name || 'image'),
          h('div', {
            style: {
              fontSize: 10.5, color: c.text2, whiteSpace: 'nowrap',
              overflow: 'hidden', textOverflow: 'ellipsis',
            },
          }, facts),
          h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
            cardAction('查看', () => setZoom({ path: file.path })),
            cardAction('文件夹', () => run(async () => {
              await call('POST', '/reveal', { path: file.path })
            })),
            cardAction('删除', () => setPendingImageDelete([file.path]), true)))
        }
        return h('section', {
          style: {
            border: '1px solid ' + c.borderStrong, borderRadius: 12, background: c.layer1,
            boxShadow: '0 1px 3px rgba(0,0,0,0.07)', padding: 16,
          },
        },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 } },
          h('div', { style: { fontSize: 13, fontWeight: 600, color: c.text } },
            '图片库（' + imagePageInfo.total + '）'),
          h('div', { style: { flex: 1 } }),
          h('button', {
            type: 'button', disabled: !imageDir,
            onClick: () => run(async () => {
              if (!imageDir) throw new Error('图片文件夹还没有创建')
              await call('POST', '/reveal', { path: imageDir })
            }),
            style: {
              padding: '5px 12px', borderRadius: 8, fontSize: 12,
              cursor: imageDir ? 'pointer' : 'default', opacity: imageDir ? 1 : 0.55,
              border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
            },
          }, '打开文件夹')),
        h('div', { style: { fontSize: 11.5, color: c.text2, marginBottom: 10, fontFamily: mono, wordBreak: 'break-all' } },
          imageDir ? '保存位置：' + imageDir : ''),
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 } },
          h('label', {
            title: '全选本页',
            style: {
              display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12,
              color: c.text2, whiteSpace: 'nowrap', cursor: images.length ? 'pointer' : 'default',
            },
          }, h('input', {
            type: 'checkbox',
            checked: images.length > 0 && imagePageSelected === images.length,
            disabled: !images.length,
            onChange: (event) => {
              if (!event.target.checked) { setImageSelected({}); return }
              const next = {}
              for (const row of images) next[row.path] = true
              setImageSelected(next)
            },
            style: { margin: 0, cursor: images.length ? 'pointer' : 'default' },
          }), '全选本页'),
          h('button', {
            type: 'button', disabled: imagePageSelected === 0,
            onClick: () => setPendingImageDelete(
              images.filter((row) => imageSelected[row.path]).map((row) => row.path),
            ),
            style: {
              padding: '5px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap',
              cursor: imagePageSelected === 0 ? 'default' : 'pointer',
              opacity: imagePageSelected === 0 ? 0.55 : 1,
              border: '1px solid ' + c.error, background: 'transparent', color: c.error,
            },
          }, '删除本页选中'),
          h('button', {
            type: 'button', disabled: imagePageSelected === 0,
            onClick: () => setImageSelected({}),
            style: {
              padding: '5px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap',
              cursor: imagePageSelected === 0 ? 'default' : 'pointer',
              opacity: imagePageSelected === 0 ? 0.55 : 1,
              border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
            },
          }, '取消选中'),
          h('div', { style: { marginLeft: 6, fontSize: 11.5, color: c.text2, whiteSpace: 'nowrap' } },
            '本页选中 ' + imagePageSelected + ' 条')),
        imageClips === null
          ? h('div', { style: { fontSize: 12, color: c.text2 } }, '读取中…')
          : images.length
            ? h('div', null,
              h('div', {
                style: {
                  display: 'grid', gap: 12,
                  gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                },
              }, images.map(imageCard)),
              imagePager)
            : h('div', { style: { fontSize: 12, color: c.text2 } }, '还没有图片。生成后会自动保存到这里。'))
      }
      // --- Viggle Remake tab ----------------------------------------------------
      // Recasting an existing clip: 1 guide video + up to 4 painted reference frames.
      // The frame count MUST equal the guide's, so it is read from the file.
      const remakeView = () => {
        const smallBtn = (text, onClick, opts) => button(text, onClick, opts)
        const inputStyle = {
          width: 78, padding: '5px 10px', borderRadius: 8, fontSize: 12,
          color: c.text, background: 'var(--dsw-alias-bg-layer-1)',
          border: '1px solid ' + c.border, outline: 'none', boxSizing: 'border-box',
        }
        const clips = (state && Array.isArray(state.outputs)) ? state.outputs : []
        const guideRow = clips.find((row) => row.path === remakeGuide)
        const guideFrames = remakeGuideFrames || (guideRow && guideRow.probe ? guideRow.probe.frames : 0) || 0
        // Uploaded files live in the input folder, so the tracked values are the only
        // source for fps/duration; the library lookup is just a fallback.
        const guideFps = remakeGuideFps || (guideRow && guideRow.probe && guideRow.probe.fps ? guideRow.probe.fps : 0)
        const guideSeconds = remakeGuideSeconds || (guideRow && guideRow.probe && guideRow.probe.duration ? guideRow.probe.duration : 0)
        // Duration comes from the probe; dividing frames by 24 only matches clips
        // that are already 24 fps (a 30 fps clip would look 25% longer).
        const seconds = (guideSeconds > 0
          ? guideSeconds
          : (guideFrames && guideFps > 0 ? guideFrames / guideFps : (guideFrames ? guideFrames / FPS : 0))
        ).toFixed(2)
        // Output size = aspect ratio x megapixels, aligned to multiples of 32.
        // uto takes the guide's own ratio; the MP default (0.38) matches the
        // viggle-remake preset, but the user can pick any value.
        const aspectRatio = (() => {
          if (remakeAspect !== 'auto') {
            const parts = String(remakeAspect).split(':').map(Number)
            if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) return parts[0] / parts[1]
          }
          if (remakeGuideW > 0 && remakeGuideH > 0) return remakeGuideW / remakeGuideH
          return 9 / 16
        })()
        const aspectLabel = remakeAspect === 'auto'
          ? '跟随引导视频' + (remakeGuideW > 0 && remakeGuideH > 0
              ? '（' + remakeGuideW + ':' + remakeGuideH + '）'
              : '（未选视频，按 9:16）')
          : remakeAspect
        const mpValue = Math.min(4, Math.max(0.05, Number(remakeMP) || 0.38))
        const sizeValue = (() => {
          const area = mpValue * 1e6
          const align = (value) => Math.max(32, Math.round(value / 32) * 32)
          const width = align(Math.sqrt(area * aspectRatio))
          const height = align(Math.sqrt(area / aspectRatio))
          return width + 'x' + height
        })()
        const fpsOk = guideFps > 0 && Math.abs(guideFps - 24) < 0.02
        const durationOk = guideSeconds > 0 && guideSeconds >= 3 && guideSeconds <= 12
        const remakeJobs = (state && Array.isArray(state.jobs) ? state.jobs : [])
          .filter((job) => /^(?:人物替换|换人|person-replacement-|person-swap-)/i.test(job.name || ''))
        const remakeRunningJobs = remakeJobs.filter((job) => job.status !== 'completed' && job.status !== 'failed')
        const remakeResultJobs = remakeJobs.filter((job) => job.status === 'completed' || job.status === 'failed')
        const remakeRows = normalizeRefSlots(remakeRefs, 4)
        const remakeFilled = remakeRows
          .map((row, index) => ({ row, index }))
          .filter((item) => item.row.path)
        const refsDone = remakeFilled.length > 0
        const pinnedRefs = remakeFilled.filter((item) => String(item.row.pin || '').trim()).length
        const promptDone = Boolean(remakePrompt.trim())
        // Viggle only accepts 17n+5 frame counts and wants the guide to match exactly.
        const legalFrames = (value) => (value >= 5 ? 5 + 17 * Math.floor((value - 5) / 17) : 0)
        const framesLegal = Boolean(guideFrames && legalFrames(guideFrames) === guideFrames)
        const ready = Boolean(remakeGuide && fpsOk && framesLegal && refsDone && promptDone)
        const blockReason = ready
          ? (uiLang === 'en' ? 'Ready to submit' : '可以提交了')
          : (!remakeGuide
            ? (uiLang === 'en' ? 'Start with step ①' : '先做第 ① 步')
            : (!fpsOk
              ? (uiLang === 'en' ? 'The guide video must be 24 fps; convert it in step ②' : '引导视频必须是 24 fps，去第 ② 步转成 24fps')
              : (!framesLegal
                ? (uiLang === 'en' ? 'The frame count must be 17n+5; crop it in step ②' : '帧数必须是 17n+5，去第 ② 步裁一下')
                : (!refsDone
                  ? (uiLang === 'en'
                    ? 'Add at least one reference image'
                    : '至少放 1 张参考图')
                  : (uiLang === 'en' ? 'Write or generate the prompt in step ④' : '先做第 ④ 步的提示词')))))
        const submitHint = remakePromptBusy
          ? (uiLang === 'en' ? 'AI is reading and writing the prompt; wait for it to finish' : 'AI 正在读图写提示词，请等它完成')
          : blockReason
        const upload = (file, done) => run(async () => {
          if (!file) throw new Error('没有读到文件')
          setRemakeUpload({ name: file.name, pct: 0 })
          try {
            const payload = await uploadWithProgress(file, (pct) => {
              setRemakeUpload({ name: file.name, pct })
            })
            await done(payload)
          } finally {
            setRemakeUpload(null)
          }
        })
        const applyClip = (payload) => {
          setRemakeGuide(payload.path)
          setRemakeGuideFrames(payload.probe && payload.probe.frames ? payload.probe.frames : 0)
          setRemakeGuideFps(payload.probe && payload.probe.fps ? payload.probe.fps : 0)
          setRemakeGuideSeconds(payload.probe && payload.probe.duration ? payload.probe.duration : 0)
          setRemakeGuideW(payload.probe && payload.probe.width ? payload.probe.width : 0)
          setRemakeGuideH(payload.probe && payload.probe.height ? payload.probe.height : 0)
          // Container metadata can be off; ask the Host for the decoded count.
          call('GET', '/frame-count?path=' + encodeURIComponent(payload.path))
            .then((info) => { if (info && info.frames) setRemakeGuideFrames(info.frames) })
            .catch(() => undefined)
        }
        // Any container is accepted: non-mp4 files are re-encoded once so the
        // engine and the browser player always see a plain mp4.
        const ingestGuide = (file) => {
          if (!file) return
          upload(file, async (payload) => {
            if (/\.mp4$/i.test(payload.path)) { applyClip(payload); return }
            const out = await call('POST', '/video-tool', { path: payload.path, action: 'normalize' })
            applyClip({ path: out.path, probe: out.probe })
            flash('已转成 mp4：' + out.name)
          })
        }
        const pickGuide = (event) => {
          const file = event.target.files && event.target.files[0]
          event.target.value = ''
          ingestGuide(file)
        }
        const putRemakeRef = (file, index) => run(async () => {
          if (!file) return
          if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|webp)$/i.test(file.name || '')) {
            throw new Error('参考图只支持图片')
          }
          const payload = await uploadWithProgress(file, () => undefined)
          setRemakeRefs((prev) => {
            const next = normalizeRefSlots(prev, 4)
            next[index] = { path: payload.path, pin: next[index] ? next[index].pin : '' }
            return next
          })
          setRemakeActiveRef(index)
        })
        const clearRemakeRef = (index) => setRemakeRefs((prev) => {
          const next = normalizeRefSlots(prev, 4)
          next[index] = { path: '', pin: '' }
          return next
        })
        const remakePasteTarget = () => {
          if (remakeActiveRef !== null && remakeActiveRef >= 0 && remakeActiveRef < 4) return remakeActiveRef
          const empty = normalizeRefSlots(remakeRefs, 4).findIndex((row) => !row.path)
          return empty >= 0 ? empty : 3
        }
        const onRemakePaste = (event) => {
          const items = event.clipboardData && event.clipboardData.items
            ? Array.from(event.clipboardData.items)
            : []
          for (const item of items) {
            if (item.kind !== 'file') continue
            const file = item.getAsFile()
            if (!file) continue
            const isImage = /^image\//.test(file.type || '') || /\.(jpe?g|png|webp)$/i.test(file.name || '')
            if (!isImage) continue
            event.preventDefault()
            putRemakeRef(file, remakePasteTarget())
            return
          }
        }
        const onRemakeRefDrop = (event) => {
          event.preventDefault()
          const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
          if (file) putRemakeRef(file, remakePasteTarget())
        }
        const runTool = (payload) => run(async () => {
          if (!remakeGuide) throw new Error('先选引导视频')
          const out = await call('POST', '/video-tool', Object.assign({ path: remakeGuide }, payload))
          applyClip(out)
          setRemakeTool(null)
          setRemakeToolResult({ name: out.name, path: out.path, action: payload.action })
          flash((payload.action === 'fps' ? '已转成 24fps：' : (payload.action === 'trim' ? '已截取：' : '已压缩：')) + out.name)
        })
        const extractBase = () => run(async () => {
          if (!remakeGuide) throw new Error('先选引导视频')
          const out = await call('POST', '/extract-frame', {
            path: remakeGuide, frame: Number(remakeBaseAt) || 0,
          })
          setRemakeBase(out.path)
          setRemakeBaseFrame(out.frame || 0)
          flash('底图已生成（第 ' + (out.frame || 0) + ' 帧）：' + out.name)
        })
        const aiRemakePrompt = () => {
          const en = uiLang === 'en'
          if (!remakeGuide) {
            flash(en ? 'Select a guide video first.' : '先选引导视频', c.warn)
            return
          }
          if (!refsDone) {
            flash(en
              ? 'Add at least one reference image.'
              : '至少放 1 张参考图。', c.warn)
            return
          }
          const idea = remakeIdea.trim()
          if (!idea) {
            flash(en
              ? 'Write the target/reference mapping first (e.g. "picture 1 -> the person on the right"), then click AI image prompt.'
              : '先在「目标与参考图映射」里写清哪张参考图换谁（如：图1 → 右边的人），再点「AI 读图生成」。', c.warn)
            return
          }
          return run(async () => {
            setRemakePromptBusy(true)
            try {
              const out = await call('POST', '/remake/prompt', {
                idea,
                guide: remakeGuide,
                refs: remakeFilled.map((item) => item.row.path),
                language: en ? 'en' : 'zh',
                seconds: Number(seconds) || 0,
                skillNotes: remakeSkillNotes.trim(),
              })
              if (!out || !out.text) throw new Error(en ? 'The model returned no prompt.' : '模型没有返回提示词')
              setRemakePrompt(out.text)
              const parts = [en ? 'Generated official six-section person-replacement prompt' : '已生成官方六段式人物替换提示词']
              if (Number(out.targets) > 0) {
                parts.push((en ? 'targets: ' : '替换目标：') + Number(out.targets) + (en ? '' : ' 人'))
              }
              if (Number(out.preservedMain) > 0) {
                parts.push((en ? 'main people preserved: ' : '保留主人物：') + Number(out.preservedMain) + (en ? '' : ' 人'))
              }
              if (Number(out.retries) > 0) {
                parts.push(en ? 'auto-repaired once' : '自动修复 1 次')
              }
              if (Number(out.images) > 0) {
                parts.push((en ? 'read ' : '读取 ') + out.images + (en ? ' images/frames' : ' 张图/帧'))
              }
              if (out.note) parts.push(out.note)
              flash(parts.join(' · '), out.note || Number(out.retries) > 0 ? c.warn : c.ok)
            } finally {
              setRemakePromptBusy(false)
            }
          })
        }
        const submit = () => run(async () => {
          if (remakePromptBusy) throw new Error('AI 正在生成提示词，请等它完成后再提交')
          if (!remakeGuide) throw new Error('先选引导视频')
          if (!fpsOk) throw new Error('引导视频必须是 24 fps，请先在第 ② 步点「转成 24fps」')
          if (!refsDone) throw new Error('至少放 1 张参考图')
          if (!remakePrompt.trim()) throw new Error('提示词是空的')
          if (!guideFrames) throw new Error('读不到引导视频的帧数')
          // Re-read the decoded frame count right before submitting: the engine
          // rejects the job when this number does not match the clip exactly.
          let exact = guideFrames
          try {
            const info = await call('GET', '/frame-count?path=' + encodeURIComponent(remakeGuide))
            if (info && info.frames) exact = info.frames
          } catch { /* fall back to the probed count */ }
          // All-blank means "no pins at all": tela rejects `--pins none,none...`,
          // the option has to be omitted instead.
          const rawPins = remakeFilled.map((item) => String(item.row.pin || '').trim())
          const pinned = rawPins.filter(Boolean).length > 0
          const pins = pinned
            ? rawPins.map((raw) => {
                if (!raw) return 'none'
                const frame = Number(raw)
                if (!Number.isInteger(frame) || frame < 0) throw new Error('钉帧必须是整数帧号：' + raw)
                if (frame >= exact) throw new Error('钉帧 ' + frame + ' 超出范围（总帧数 ' + exact + '）')
                return String(frame)
              }).join(',')
            : ''
          const post = (frames) => call('POST', '/jobs', {
            name: defaultNamePrefix('remake') + shortStamp(),
            prompt: remakePrompt,
            size: sizeValue,
            frames,
            seed: '-1',
            audio: 'forced',
            pins: pins || undefined,
            refs: remakeFilled.map((item) => item.row.path).concat([remakeGuide]),
          })
          if (legalFrames(exact) !== exact) {
            throw new Error('引导视频 ' + exact + ' 帧，Viggle 只接受 17n+5（如 '
              + legalFrames(exact) + ' 帧），请在第 ② 步点「裁到 ' + legalFrames(exact) + ' 帧」')
          }
          await ensureEngineForPage('remake')
          await post(exact)
          setRemakeGuideFrames(exact)
          flash('已提交人物替换任务：' + exact + ' 帧')
        })
        // Numbered step header: the flow is linear, so say where you are.
        const stepHead = (number, title, done, hint) => h('div', {
          style: { display: 'flex', alignItems: 'center', gap: 10 },
        },
        h('span', {
          style: {
            width: 22, height: 22, borderRadius: 999, display: 'grid', placeItems: 'center',
            fontSize: 11.5, fontWeight: 600, flex: '0 0 auto',
            color: done ? 'var(--dsw-alias-bg-base)' : c.text2,
            background: done ? c.ok : 'var(--dsw-alias-bg-layer-2)',
            border: '1px solid ' + (done ? 'transparent' : c.border),
          },
        }, done ? '✓' : String(number)),
        h('span', { style: { fontSize: 12.5, fontWeight: 600 } }, title),
        h('div', { style: { flex: 1 } }),
        hint ? h('span', { style: { fontSize: 11, color: c.text2 } }, hint) : null)
        const remakeRefSlot = (index) => {
          const row = remakeRows[index]
          const filledBefore = remakeRows.slice(0, index).filter((item) => item.path).length
          const pictureNumber = filledBefore + 1
          const label = row.path
            ? h(React.Fragment, null,
                uiLang === 'en' ? 'Reference' : '参考图',
                h('span', { style: { fontFamily: mono, fontSize: 11, opacity: 0.75 } },
                  ' <Picture ' + pictureNumber + '>'))
            : (uiLang === 'en'
              ? 'Add reference'
              : '添加参考图')
          const pin = row.path && remakePinsOpen
            ? h('div', {
                style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, color: c.text2, marginTop: 2 },
              },
              h('span', null, '钉帧'),
              h('input', {
                value: row.pin, inputMode: 'numeric', placeholder: '留空',
                onChange: (event) => {
                  const value = event.target.value
                  setRemakeRefs((prev) => {
                    const next = normalizeRefSlots(prev, 4)
                    next[index] = Object.assign({}, next[index], { pin: value })
                    return next
                  })
                },
                style: {
                  width: 52, padding: '2px 6px', borderRadius: 6, fontSize: 10.5, color: c.text,
                  background: c.layer1, border: '1px solid ' + c.border, outline: 'none',
                },
              })) : null
          return h('div', { key: 'remake-ref-' + index, style: { display: 'grid', gap: 6, width: '100%' } },
            h(ImageSlot, {
              label,
              file: row.path,
              active: remakeActiveRef === index,
              onSelect: () => setRemakeActiveRef(index),
              onFile: (file) => putRemakeRef(file, index),
              onOpen: () => { if (row.path) setZoom({ path: row.path }) },
              onClear: () => clearRemakeRef(index),
              accept: 'image/png,image/jpeg,image/webp',
              fill: true,
            }),
            pin)
        }
        const stepOne = h('section', { className: 'tw-card', style: { padding: 14, display: 'flex', flexDirection: 'column', gap: 10 } },
          stepHead(1, '上传引导视频', Boolean(remakeGuide), remakeGuide ? pathName(remakeGuide) : '要替换人物的那段，3–12 秒'),
          // Large clips take a while: show real byte progress instead of a silent wait.
          remakeUpload
            ? h('div', { style: { display: 'grid', gap: 6 } },
                h('div', {
                  style: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 11.5, color: c.text2 },
                },
                h('span', {
                  style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
                }, '正在上传 ' + remakeUpload.name),
                h('div', { style: { flex: 1 } }),
                h('span', { style: { fontFamily: mono, color: c.text } }, remakeUpload.pct + '%')),
                h('div', {
                  style: {
                    height: 4, borderRadius: 999, overflow: 'hidden',
                    background: 'var(--dsw-alias-bg-layer-2)',
                  },
                },
                h('div', {
                  style: {
                    width: remakeUpload.pct + '%', height: '100%', background: c.brand,
                    transition: 'width .2s ease',
                  },
                })))
            : null,
          h('div', {
            onDragOver: (event) => event.preventDefault(),
            onDrop: (event) => {
              event.preventDefault()
              event.stopPropagation()
              const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
              ingestGuide(file)
            },
            style: {
              flex: '1 1 auto', minHeight: remakeGuide ? 150 : 190, display: 'grid', placeItems: 'center', borderRadius: 12,
              background: 'var(--dsw-alias-bg-layer-2)',
              border: '1px ' + (remakeGuide ? 'solid' : 'dashed') + ' ' + (remakeGuide ? c.borderStrong : c.border),
            },
          },
          remakeGuide
            ? h('div', { style: { display: 'grid', gap: 8, justifyItems: 'center', padding: 12 } },
                h('div', { style: { fontSize: 12.5, fontFamily: mono } }, pathName(remakeGuide)),
                h('div', { style: { fontSize: 11.5, color: c.text2, fontFamily: mono } },
                  guideFrames + ' 帧 · ' + seconds + ' 秒' + (guideFps ? ' · ' + guideFps.toFixed(2) + ' fps' : '')),
                h('div', { style: { display: 'flex', gap: 8 } },
                  smallBtn('播放', () => setPlaying({
                    name: pathName(remakeGuide),
                    url: API + '/clip?path=' + encodeURIComponent(remakeGuide),
                    saved: true,
                    path: remakeGuide,
                  })),
                  h('label', {
                    className: 'tw-btn tw-ghost',
                    style: { padding: '6px 14px', borderRadius: 8, fontSize: 13, cursor: 'pointer', color: c.text },
                  },
                  h('input', { type: 'file', accept: 'video/*,.mp4,.mov,.mkv,.webm,.avi,.m4v', style: { display: 'none' }, onChange: pickGuide }),
                  '更换'),
                  smallBtn('清除', () => {
                    setRemakeGuide('')
                    setRemakeGuideFrames(0)
                  })))
            : h('label', { style: { display: 'grid', gap: 8, justifyItems: 'center', cursor: 'pointer', padding: 30 } },
                h('input', { type: 'file', accept: 'video/*,.mp4,.mov,.mkv,.webm,.avi,.m4v', style: { display: 'none' }, onChange: pickGuide }),
                h('span', { style: { fontSize: 26, color: c.text2, lineHeight: 1 } }, '＋'),
                h('span', { style: { fontSize: 13, color: c.text2 } }, '点击上传，或把 mp4 拖到这里'))))
        const stepTwo = h('section', { className: 'tw-card', style: { padding: 14, display: 'flex', flexDirection: 'column', gap: 10 } },
          stepHead(2, '检查规格', Boolean(remakeGuide && fpsOk && framesLegal), '硬性要求：24 fps、17n+5 帧；3–12 秒只是建议'),
          h('div', { style: { display: 'grid', gap: 6, fontSize: 12 } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
              h('span', { style: { width: 64, color: c.text2 } }, '帧率'),
              h('span', { style: { fontFamily: mono, color: guideFps ? (fpsOk ? c.ok : c.warn) : c.text2 } },
                guideFps ? guideFps.toFixed(2) + ' fps' : '未选择视频'),
              fpsOk ? h('span', { style: { color: c.ok } }, '✔') : null,
              fpsOk || !remakeGuide ? null : h('span', { style: { color: c.warn } }, '需要转成 24 fps'),
              h('div', { style: { flex: 1 } }),
              remakeGuide && !fpsOk ? smallBtn('转成 24fps', () => runTool({ action: 'fps', fps: 24 }), { primary: true }) : null),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
              h('span', { style: { width: 64, color: c.text2 } }, '时长'),
              h('span', { style: { fontFamily: mono, color: guideSeconds ? (durationOk ? c.ok : c.warn) : c.text2 } },
                guideSeconds ? guideSeconds.toFixed(2) + ' 秒' : '未选择视频'),
              durationOk ? h('span', { style: { color: c.ok } }, '✔') : null,
              guideSeconds && !durationOk ? h('span', { style: { color: c.warn } }, '建议 3–12 秒，当前偏短或偏长（不影响提交）') : null,
              h('div', { style: { flex: 1 } }),
              remakeGuide ? smallBtn('截取片段', () => setRemakeTool({ type: 'trim', start: '0', end: seconds })) : null),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
              h('span', { style: { width: 64, color: c.text2 } }, '体积'),
              h('span', { style: { color: c.text2 } }, '太大可以重新压缩'),
              h('div', { style: { flex: 1 } }),
              remakeGuide ? smallBtn('压缩 / 转码', () => setRemakeTool({ type: 'transcode', crf: '20', height: '' })) : null)),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
              h('span', { style: { width: 64, color: c.text2 } }, '帧数'),
              h('span', {
                style: { fontFamily: mono, color: guideFrames ? (framesLegal ? c.ok : c.warn) : c.text2 },
              }, guideFrames ? guideFrames + ' 帧' : '未选择视频'),
              framesLegal ? h('span', { style: { color: c.ok } }, '✔ 17n+5') : null,
              guideFrames && !framesLegal
                ? h('span', { style: { color: c.warn } },
                    '必须是 17n+5（最接近 ' + legalFrames(guideFrames) + '）')
                : null,
              h('div', { style: { flex: 1 } }),
              remakeGuide && !framesLegal
                ? smallBtn('裁到 ' + legalFrames(guideFrames) + ' 帧',
                    () => runTool({ action: 'frames', frames: legalFrames(guideFrames) }), { primary: true })
                : null),
          // Tool output stays visible: where it is, and a way to open the folder.
          remakeToolResult
            ? h('div', {
                style: {
                  display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 11.5,
                  padding: '6px 10px', borderRadius: 9, color: c.text2,
                  background: 'color-mix(in srgb, ' + c.ok + ' 10%, transparent)',
                  border: '1px solid color-mix(in srgb, ' + c.ok + ' 32%, transparent)',
                },
              },
              h('span', { style: { color: c.ok } },
                remakeToolResult.action === 'fps' ? '已转成 24fps' : (remakeToolResult.action === 'trim' ? '已截取片段' : '已压缩')),
              h('span', { style: { fontFamily: mono, color: c.text, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                remakeToolResult.name),
              h('div', { style: { flex: 1 } }),
              smallBtn('打开文件夹', () => run(async () => {
                await call('POST', '/reveal', { path: remakeToolResult.path })
              })))
            : null,
          h('div', {
            style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', fontSize: 11.5, color: c.text2, borderTop: '1px solid ' + c.border, paddingTop: 8 },
          },
          h('span', { style: { width: 120, color: c.text2 } }, '抽帧当底图（可选）'),
          h('input', {
            value: remakeBaseAt, inputMode: 'numeric', placeholder: '0',
            onChange: (event) => setRemakeBaseAt(event.target.value),
            style: Object.assign({}, inputStyle, { width: 62 }),
          }),
          h('span', null, '帧号'),
          smallBtn('抽帧', extractBase, { disabled: !remakeGuide })),
          // Result lives on its own row: a changing filename must not resize the
          // row above it.
          remakeBase
            ? h('div', {
                style: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 11.5, color: c.text2 },
              },
              h('span', { style: { width: 96, color: c.text2 } }, '底图'),
              h('span', {
                title: remakeBase,
                style: {
                  flex: '1 1 auto', minWidth: 0, fontFamily: mono, color: c.text,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                },
              }, pathName(remakeBase) + '（第 ' + remakeBaseFrame + ' 帧）'),
              smallBtn('打开文件夹', () => run(async () => {
                await call('POST', '/reveal', { path: remakeBase })
              })))
            : null,
          remakeBase
            ? h('div', { style: { fontSize: 10.5, color: c.warn } },
                uiLang === 'en'
                  ? 'The base image is only a helper; upload it in step ③ after drawing.'
                  : '底图只是辅助：画好后上传到第 ③ 步。')
            : null)
        const stepThree = h('section', { className: 'tw-card', style: { padding: 14, display: 'flex', flexDirection: 'column', gap: 14 } },
          stepHead(3,
            uiLang === 'en' ? 'Reference images (1–4)' : '放参考图（1–4 张）',
            refsDone,
            refsDone
              ? (uiLang === 'en' ? remakeFilled.length + ' images uploaded' : '已放 ' + remakeFilled.length + ' 张')
              : (uiLang === 'en'
                ? 'Add 1–4 images; the filled order defines <Picture N>'
                : '可放 1–4 张，按填写顺序编号')),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 } },
            [0, 1, 2, 3].map(remakeRefSlot)),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 10.5, color: c.text2 } },
            h('button', {
              type: 'button', className: 'tw-prompt-quiet',
              'aria-expanded': remakePinsOpen,
              onClick: () => setRemakePinsOpen((open) => !open),
            }, uiLang === 'en'
              ? (remakePinsOpen ? 'Hide frame lock' : 'Frame lock') + (pinnedRefs ? ' · ' + pinnedRefs + ' set' : '')
              : (remakePinsOpen ? '收起帧锁定' : '帧锁定') + (pinnedRefs ? ' · 已设置 ' + pinnedRefs + ' 个' : ''))),
          )
        const stepFour = h('section', { className: 'tw-card', style: { padding: 14, display: 'flex', flexDirection: 'column', gap: 10 } },
          stepHead(4, '提示词与提交', Boolean(promptDone && ready)),
          h('div', { style: { display: 'grid', gap: 6 } },
            h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text } },
              uiLang === 'en' ? 'Target and reference mapping (required for AI; 1 image for close-ups, 2 for medium/long shots)' : '目标与参考图映射（AI 读图必填，近景建议用一张，中远景建议用两张）'),
            h('textarea', {
              value: remakeIdea,
              onChange: (event) => setRemakeIdea(event.target.value),
              spellCheck: false,
              'aria-required': 'true',
              disabled: remakePromptBusy,
              placeholder: uiLang === 'en'
                ? 'e.g. "picture 1 -> the person on the right; picture 2 -> the person on the left."'
                : '例如：图1 → 换视频右边的人；图2 → 换视频左边的人。',
              style: {
                width: '100%', minHeight: 88, padding: '10px 12px', borderRadius: 10, outline: 'none',
                fontSize: 12.5, lineHeight: 1.7, color: c.text,
                background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid ' + c.border,
                boxSizing: 'border-box', resize: 'vertical',
              },
            })),
          h('details', {
            key: 'remake-skill-details',
            style: {
              border: '1px solid ' + c.border, borderRadius: 10, padding: '8px 10px',
              background: 'var(--dsw-alias-bg-base)',
            },
          },
          h('summary', { style: { cursor: 'pointer', fontSize: 11.5, color: c.text2 } },
            uiLang === 'en' ? 'Editable experience (optional)' : '可编辑经验（可选）'),
          h('div', { style: { display: 'grid', gap: 6, marginTop: 8 } },
            h('textarea', {
              value: remakeSkillNotes,
              onChange: (event) => setRemakeSkillNotes(event.target.value),
              spellCheck: false,
              maxLength: 4000,
              disabled: remakePromptBusy,
              placeholder: uiLang === 'en'
                ? 'Extra preferences or domain notes for this replacement, e.g. "keep the author-like wording", "mention the outfit texture in detail".'
                : '补充你的偏好或场景经验，例如“保留作者的措辞风格”“多写服装纹理”。',
              style: {
                width: '100%', minHeight: 80, padding: '10px 12px', borderRadius: 10, outline: 'none',
                fontSize: 12.5, lineHeight: 1.7, color: c.text,
                background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid ' + c.border,
                boxSizing: 'border-box', resize: 'vertical',
              },
            }),
            h('div', { style: { display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap', fontSize: 10.5, color: c.text2 } },
              h('span', { style: { flex: '1 1 auto' } }, uiLang === 'en'
                ? 'Loaded after the fixed skills. It cannot override the MiniMax format, reference assignments, or target mapping.'
                : '会在固定 skill 之后加载，不能覆盖 MiniMax 格式、参考图分配和目标映射。'),
              h('span', { style: { flex: '0 0 auto', fontFamily: mono } }, remakeSkillNotes.length + '/4000')))),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 12 } },
            h('span', { style: { color: c.text2 } }, '比例'),
            h('select', {
              value: remakeAspect,
              onChange: (event) => setRemakeAspect(event.target.value),
              style: {
                padding: '5px 10px', borderRadius: 8, fontSize: 12, color: c.text,
                background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid ' + c.border, outline: 'none',
              },
            }, [
              ['auto', '跟随引导视频'],
              ['9:16', '9:16'],
              ['16:9', '16:9'],
              ['1:1', '1:1'],
              ['3:4', '3:4'],
              ['4:3', '4:3'],
              ['3:2', '3:2'],
              ['2:3', '2:3'],
            ].map(([value, text]) => h('option', { key: value, value }, text))),
            h('span', { style: { color: c.text2 } }, '像素'),
            h('input', {
              value: remakeMP, inputMode: 'decimal', placeholder: '0.38',
              onChange: (event) => setRemakeMP(event.target.value),
              style: Object.assign({}, inputStyle, { width: 66 }),
            }),
            h('span', { style: { color: c.text2 } }, 'MP'),
            h('span', { style: { color: c.text2, fontFamily: mono } }, sizeValue),
            h('span', { style: { color: c.text2, fontFamily: mono } },
              guideFrames ? guideFrames + ' 帧 · ' + seconds + ' 秒（跟随引导视频）' : '帧数跟随引导视频')),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
            h('div', { style: { fontSize: 12, fontWeight: 600, color: c.text, flex: '1 1 auto' } },
              uiLang === 'en' ? 'Person-replacement prompt (editable)' : '人物替换提示词（生成后可编辑）'),
            smallBtn(uiLang === 'en'
              ? (remakePromptBusy ? 'Analyzing and writing…' : 'AI image prompt')
              : (remakePromptBusy ? '分析生成中…' : 'AI 读图生成'),
              aiRemakePrompt,
              {
                disabled: remakePromptBusy,
                title: uiLang === 'en'
                  ? 'The harness validates your reference assignments and explicit mapping, has the current DSH chat model load the selected person-replacement skill and write the six MiniMax-H3 sections, validates them, and repairs at most once. This replaces the prompt below. No tools are used; a vision-capable DSH model is required.'
                  : 'harness 先检查参考图分配和你的明确对应关系，再让当前 DSH 对话模型读取对应人物替换 skill 写官方 MiniMax-H3 六段式，然后校验，必要时最多自动修复一次。会覆盖下方提示词，不调用工具；需要支持读图的 DSH 对话模型。',
              })),
          h('textarea', {
            value: remakePrompt,
            onChange: (event) => setRemakePrompt(event.target.value),
            spellCheck: false,
            disabled: remakePromptBusy,
            placeholder: uiLang === 'en'
              ? 'The model-written six-section prompt appears here and can be edited. For manual use, write the complete prompt yourself.'
              : 'AI 按 skill 写好的六段式会出现在这里，可继续修改；也可以直接手写完整提示词。',
            style: {
              width: '100%', flex: '1 1 auto', minHeight: 200, padding: '10px 12px', borderRadius: 10, outline: 'none',
              fontSize: 12.5, lineHeight: 1.7, color: c.text,
              background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid ' + c.border,
              fontFamily: mono, boxSizing: 'border-box', resize: 'vertical',
            },
          }),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' } },
            smallBtn('提交人物替换任务', submit, { primary: true, disabled: !ready || remakePromptBusy }),
            h('span', {
              style: { fontSize: 11.5, color: ready && !remakePromptBusy ? c.ok : c.text2 },
            }, submitHint),
            h('div', { style: { flex: 1 } }),
            autoSaveToggle()),
          h(SubmitEngineHint, {
            pageId: 'remake', pages: modelPages, engine, workRunning: workInProgress,
          }))
        const toolModal = remakeTool
          ? h('div', {
              key: 'tool-modal',
              className: 'tw-panel-overlay',
              style: {
                background: 'rgba(0,0,0,0.55)', zIndex: 10000,
                display: 'grid', placeItems: 'center', padding: 18,
              },
            },
            h('section', {
              className: 'tw-card',
              style: {
                padding: 16, display: 'grid', gap: 12, width: 'min(400px, 100%)',
                maxHeight: '100%', overflowY: 'auto', boxSizing: 'border-box',
              },
            },
            h('div', { style: { fontSize: 13, fontWeight: 600 } },
              remakeTool.type === 'trim' ? '截取片段' : '压缩 / 转码'),
            h('div', { style: { fontSize: 11.5, color: c.text2 } },
              remakeTool.type === 'trim'
                ? '取一段做新的引导视频（Viggle 建议 3–12 秒）'
                : '重新编码成更小的文件；高度留空则保持原分辨率'),
            remakeTool.type === 'trim'
              ? h('div', { style: { display: 'flex', gap: 10, alignItems: 'center', fontSize: 12 } },
                  h('span', { style: { color: c.text2 } }, '从'),
                  h('input', {
                    value: remakeTool.start, inputMode: 'decimal',
                    onChange: (event) => setRemakeTool((prev) => Object.assign({}, prev, { start: event.target.value })),
                    style: inputStyle,
                  }),
                  h('span', { style: { color: c.text2 } }, '秒 到'),
                  h('input', {
                    value: remakeTool.end, inputMode: 'decimal',
                    onChange: (event) => setRemakeTool((prev) => Object.assign({}, prev, { end: event.target.value })),
                    style: inputStyle,
                  }),
                  h('span', { style: { color: c.text2 } }, '秒'))
              : h('div', { style: { display: 'flex', gap: 10, alignItems: 'center', fontSize: 12 } },
                  h('span', { style: { color: c.text2 } }, 'CRF'),
                  h('input', {
                    value: remakeTool.crf, inputMode: 'numeric',
                    onChange: (event) => setRemakeTool((prev) => Object.assign({}, prev, { crf: event.target.value })),
                    style: inputStyle,
                  }),
                  h('span', { style: { color: c.text2 } }, '高度'),
                  h('input', {
                    value: remakeTool.height, inputMode: 'numeric', placeholder: '保持',
                    onChange: (event) => setRemakeTool((prev) => Object.assign({}, prev, { height: event.target.value })),
                    style: inputStyle,
                  })),
            h('div', { style: { display: 'flex', gap: 10, justifyContent: 'flex-end' } },
              smallBtn('取消', () => setRemakeTool(null)),
              smallBtn('开始', () => {
                if (remakeTool.type === 'trim') {
                  runTool({ action: 'trim', start: Number(remakeTool.start) || 0, end: Number(remakeTool.end) || 0 })
                } else {
                  runTool({ action: 'transcode', crf: Number(remakeTool.crf) || 20, height: Number(remakeTool.height) || 0 })
                }
              }, { primary: true }))))
          : null
        const main = h('div', {
          key: 'remake-main', onPaste: onRemakePaste, onDrop: onRemakeRefDrop,
          onDragOver: (event) => event.preventDefault(), style: { display: 'grid', gap: 12 },
        },
          // 2×2 steps: ① ② on the first row, ③ ④ on the second, result below.
          h('div', {
            style: { display: 'grid', gap: 12, gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', alignItems: 'stretch' },
          }, stepOne, stepTwo, stepThree, stepFour),
          renderTaskPanel(remakeRunningJobs, uiLang === 'en' ? 'Running' : '正在执行'),
          renderTaskPanel(remakeResultJobs, '生成结果', undefined, false))
        return toolModal ? [main, toolModal] : main
      }
      // --- Viggle Edit tab (场景/背景替换) ------------------------------------
      // Same engine family as 人物替换, but the edit LoRA: the prompt plus painted
      // frames describe what changes, while motion, camera and audio stay.
      const sceneView = () => {
        const tiny = (text, onClick, opts) => button(text, onClick, opts)
        const inputStyle = {
          width: 78, padding: '5px 10px', borderRadius: 8, fontSize: 12,
          color: c.text, background: 'var(--dsw-alias-bg-layer-1)',
          border: '1px solid ' + c.border, outline: 'none', boxSizing: 'border-box',
        }
        const legalFrames = (value) => (value >= 5 ? 5 + 17 * Math.floor((value - 5) / 17) : 0)
        const fpsOk = sceneFps > 0 && Math.abs(sceneFps - 24) < 0.02
        const framesLegal = Boolean(sceneFrames && legalFrames(sceneFrames) === sceneFrames)
        const secondsText = (sceneSeconds > 0
          ? sceneSeconds
          : (sceneFrames && sceneFps > 0 ? sceneFrames / sceneFps : 0)).toFixed(2)
        const aspectRatio = (() => {
          if (sceneAspect !== 'auto') {
            const parts = String(sceneAspect).split(':').map(Number)
            if (parts.length === 2 && parts[0] > 0 && parts[1] > 0) return parts[0] / parts[1]
          }
          if (scenePxW > 0 && scenePxH > 0) return scenePxW / scenePxH
          return 9 / 16
        })()
        const mpValue = Math.min(4, Math.max(0.05, Number(sceneMP) || 0.38))
        const sizeValue = (() => {
          const area = mpValue * 1e6
          const align = (value) => Math.max(32, Math.round(value / 32) * 32)
          return align(Math.sqrt(area * aspectRatio)) + 'x' + align(Math.sqrt(area / aspectRatio))
        })()
        const sceneRows = normalizeRefSlots(sceneRefs, 2)
        const sceneFilled = sceneRows
          .map((row, index) => ({ row, index }))
          .filter((item) => item.row.path)
        const sceneOrder = new Map(sceneFilled.map((item, order) => [item.index, order + 1]))
        const refsDone = sceneFilled.length > 0
        const promptDone = Boolean(scenePrompt.trim())
        const ready = Boolean(sceneGuide && fpsOk && framesLegal && refsDone && promptDone)
        const blockReason = ready
          ? '可以提交了'
          : (!sceneGuide
            ? '先做第 ① 步'
            : (!fpsOk
              ? '引导视频必须是 24 fps，去第 ② 步转成 24fps'
              : (!framesLegal
                ? '帧数必须是 17n+5（当前 ' + sceneFrames + '，最接近 ' + legalFrames(sceneFrames) + '）'
                : (!refsDone ? '先做第 ③ 步（放一张目标帧）' : '先写第 ④ 步的提示词'))))
        const applyClip = (payload) => {
          setSceneGuide(payload.path)
          setSceneFrames(payload.probe && payload.probe.frames ? payload.probe.frames : 0)
          setSceneFps(payload.probe && payload.probe.fps ? payload.probe.fps : 0)
          setSceneSeconds(payload.probe && payload.probe.duration ? payload.probe.duration : 0)
          setScenePxW(payload.probe && payload.probe.width ? payload.probe.width : 0)
          setScenePxH(payload.probe && payload.probe.height ? payload.probe.height : 0)
          call('GET', '/frame-count?path=' + encodeURIComponent(payload.path))
            .then((info) => { if (info && info.frames) setSceneFrames(info.frames) })
            .catch(() => undefined)
        }
        const ingest = (file) => {
          if (!file) return
          run(async () => {
            setSceneUpload({ name: file.name, pct: 0 })
            try {
              const payload = await uploadWithProgress(file, (pct) => setSceneUpload({ name: file.name, pct }))
              if (/\.mp4$/i.test(payload.path)) {
                applyClip(payload)
              } else {
                const out = await call('POST', '/video-tool', { path: payload.path, action: 'normalize' })
                applyClip({ path: out.path, probe: out.probe })
                flash('已转成 mp4：' + out.name)
              }
            } finally {
              setSceneUpload(null)
            }
          })
        }
        const pickScene = (event) => {
          const file = event.target.files && event.target.files[0]
          event.target.value = ''
          ingest(file)
        }
        const dropScene = (event) => {
          event.preventDefault()
          event.stopPropagation()
          const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
          ingest(file)
        }
        const runTool = (payload) => run(async () => {
          if (!sceneGuide) throw new Error('先选视频')
          const out = await call('POST', '/video-tool', Object.assign({ path: sceneGuide }, payload))
          applyClip({ path: out.path, probe: out.probe })
          flash('已生成：' + out.name)
        })
        const putSceneRef = (file, index) => run(async () => {
          if (!file) return
          if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|webp)$/i.test(file.name || '')) {
            throw new Error('目标帧只支持图片')
          }
          const payload = await uploadWithProgress(file, () => undefined)
          setSceneRefs((prev) => {
            const next = normalizeRefSlots(prev, 2)
            next[index] = { path: payload.path, pin: next[index] ? next[index].pin : '' }
            return next
          })
          setSceneActiveRef(index)
        })
        const clearSceneRef = (index) => setSceneRefs((prev) => {
          const next = normalizeRefSlots(prev, 2)
          next[index] = { path: '', pin: '' }
          return next
        })
        const scenePasteTarget = () => {
          if (sceneActiveRef !== null && sceneActiveRef >= 0 && sceneActiveRef < 2) return sceneActiveRef
          const empty = normalizeRefSlots(sceneRefs, 2).findIndex((row) => !row.path)
          return empty >= 0 ? empty : 1
        }
        const onScenePaste = (event) => {
          const items = event.clipboardData && event.clipboardData.items
            ? Array.from(event.clipboardData.items)
            : []
          for (const item of items) {
            if (item.kind !== 'file') continue
            const file = item.getAsFile()
            if (!file) continue
            const isImage = /^image\//.test(file.type || '') || /\.(jpe?g|png|webp)$/i.test(file.name || '')
            if (!isImage) continue
            event.preventDefault()
            putSceneRef(file, scenePasteTarget())
            return
          }
        }
        const onSceneRefDrop = (event) => {
          event.preventDefault()
          const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0]
          if (file) putSceneRef(file, scenePasteTarget())
        }
        const sceneRefSlot = (index) => {
          const row = sceneRows[index]
          const order = sceneOrder.get(index)
          const label = row.path
            ? h(React.Fragment, null,
                '目标帧 ' + order,
                h('span', { style: { fontFamily: mono, fontSize: 11, opacity: 0.75 } },
                  ' <Picture ' + order + '>'))
            : '添加目标帧'
          const pin = row.path
            ? h('div', {
                style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, color: c.text2, marginTop: 2 },
              },
              h('span', null, '钉帧'),
              h('input', {
                value: row.pin, inputMode: 'numeric', placeholder: '留空',
                onChange: (event) => {
                  const value = event.target.value
                  setSceneRefs((prev) => {
                    const next = normalizeRefSlots(prev, 2)
                    next[index] = Object.assign({}, next[index], { pin: value })
                    return next
                  })
                },
                style: {
                  width: 56, padding: '2px 6px', borderRadius: 6, fontSize: 10.5, color: c.text,
                  background: c.layer1, border: '1px solid ' + c.border, outline: 'none',
                },
              })) : null
          return h('div', { key: 'scene-ref-' + index, style: { display: 'grid', gap: 6, width: '100%' } },
            h(ImageSlot, {
              label,
              file: row.path,
              active: sceneActiveRef === index,
              onSelect: () => setSceneActiveRef(index),
              onFile: (file) => putSceneRef(file, index),
              onOpen: () => { if (row.path) setZoom({ path: row.path }) },
              onClear: () => clearSceneRef(index),
              accept: 'image/png,image/jpeg,image/webp',
              fill: true,
            }),
            pin)
        }
        const template = () => setScenePrompt([
          'subject_definitions:',
          '<Subject 1>: 你在 <Picture 1> 里画的人物（保持长相、发型、服装不变）。',
          '',
          'summary:',
          '[reference generation] 把 <Video 1> 的背景和场景替换成 <Picture 1> 里的样子，人物、动作、镜头和原声保持不变。',
          '',
          'retention_analysis:',
          '<Video 1> (throughout [Shot 1]): 表演、运镜、剪辑与音轨逐帧保留。',
          '<Picture 1> (throughout [Shot 1]): 背景结构、家具、光线方向和色调来自这张目标帧。',
          '',
          'detailed_description:',
          '[Shot 1] One continuous shot, 0.00–' + secondsText + ' s: 背景换成 <Picture 1> 的场景，人物与动作照 <Video 1> 保持不变。',
          '',
          'overall_soundscape:',
          '沿用 <Video 1> 的原声。',
          '',
          'non_diegetic_music: N/A',
        ].join('\n'))
        const submit = () => run(async () => {
          if (!sceneGuide) throw new Error('先上传视频')
          if (!fpsOk) throw new Error('引导视频必须是 24 fps，请先在第 ② 步点「转成 24fps」')
          if (!framesLegal) throw new Error('帧数必须是 17n+5，先点「裁到 ' + legalFrames(sceneFrames) + ' 帧」')
          if (!sceneFilled.length) throw new Error('至少放一张目标帧')
          if (!scenePrompt.trim()) throw new Error('提示词是空的')
          const rawPins = sceneFilled.map((item) => String(item.row.pin || '').trim())
          const pinned = rawPins.filter(Boolean).length > 0
          const pins = pinned
            ? rawPins.map((raw) => {
                if (!raw) return 'none'
                const frame = Number(raw)
                if (!Number.isInteger(frame) || frame < 0) throw new Error('钉帧必须是整数帧号：' + raw)
                if (frame >= sceneFrames) throw new Error('钉帧 ' + frame + ' 超出范围（总帧数 ' + sceneFrames + '）')
                return String(frame)
              }).join(',')
            : ''
          await ensureEngineForPage('scene')
          await call('POST', '/jobs', {
            name: defaultNamePrefix('scene') + shortStamp(),
            prompt: scenePrompt,
            size: sizeValue,
            frames: sceneFrames,
            seed: '-1',
            audio: 'forced',
            pins: pins || undefined,
            refs: sceneFilled.map((item) => item.row.path).concat([sceneGuide]),
          })
          flash('已提交场景替换任务：' + sceneFrames + ' 帧')
        })
        const sceneJobs = (state && Array.isArray(state.jobs) ? state.jobs : []).filter((job) => /^(?:场景替换|换场景|scene-replacement-|scene-change-)/i.test(job.name || ''))
        const stepHead = (number, title, done, hint) => h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
          h('span', {
            style: {
              width: 22, height: 22, borderRadius: 999, display: 'grid', placeItems: 'center',
              fontSize: 11.5, fontWeight: 600, flex: '0 0 auto',
              color: done ? 'var(--dsw-alias-bg-base)' : c.text2,
              background: done ? c.ok : 'var(--dsw-alias-bg-layer-2)',
              border: '1px solid ' + (done ? 'transparent' : c.border),
            },
          }, done ? '✓' : String(number)),
          h('span', { style: { fontSize: 12.5, fontWeight: 600 } }, title),
          h('div', { style: { flex: 1 } }),
          hint ? h('span', { style: { fontSize: 11, color: c.text2 } }, hint) : null)
        const stepOne = h('section', { className: 'tw-card', style: { padding: 14, display: 'grid', gap: 12 } },
          stepHead(1, '上传要改的视频', Boolean(sceneGuide), sceneGuide ? pathName(sceneGuide) : '换好人的成片，或原始视频'),
          sceneUpload
            ? h('div', { style: { display: 'grid', gap: 6 } },
                h('div', { style: { display: 'flex', gap: 10, fontSize: 11.5, color: c.text2 } },
                  h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, '正在上传 ' + sceneUpload.name),
                  h('div', { style: { flex: 1 } }),
                  h('span', { style: { fontFamily: mono, color: c.text } }, sceneUpload.pct + '%')),
                h('div', { style: { height: 4, borderRadius: 999, overflow: 'hidden', background: 'var(--dsw-alias-bg-layer-2)' } },
                  h('div', { style: { width: sceneUpload.pct + '%', height: '100%', background: c.brand, transition: 'width .2s ease' } })))
            : null,
          h('div', {
            onDragOver: (event) => event.preventDefault(),
            onDrop: dropScene,
            style: {
              display: 'grid', placeItems: 'center', gap: 8, minHeight: 120, padding: 16,
              borderRadius: 12, border: '1px dashed ' + c.border, background: 'var(--dsw-alias-bg-layer-1)',
            },
          },
          h('input', { type: 'file', accept: 'video/*,.mp4,.mov,.mkv,.webm,.avi,.m4v', style: { display: 'none' }, onChange: pickScene }),
          h('label', {
            style: {
              display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 9,
              fontSize: 12, cursor: 'pointer', color: c.text, border: '1px solid ' + c.borderStrong,
              background: 'var(--dsw-alias-bg-layer-2)',
            },
          }, '选择视频', h('input', { type: 'file', accept: 'video/*,.mp4,.mov,.mkv,.webm,.avi,.m4v', style: { display: 'none' }, onChange: pickScene })),
          h('span', { style: { fontSize: 12, color: c.text2 } }, sceneGuide ? pathName(sceneGuide) : '或把视频拖到这里'),
          sceneGuide
            ? h('div', { style: { display: 'flex', gap: 8 } },
                tiny('播放', () => setPlaying({
                  name: pathName(sceneGuide),
                  url: API + '/clip?path=' + encodeURIComponent(sceneGuide),
                  saved: true,
                  path: sceneGuide,
                })),
                tiny('清除', () => { setSceneGuide(''); setSceneFrames(0); setSceneFps(0); setSceneSeconds(0); setScenePxW(0); setScenePxH(0) }))
            : null))
        const stepTwo = h('section', { className: 'tw-card', style: { padding: 14, display: 'grid', gap: 8 } },
          stepHead(2, '检查规格', Boolean(sceneGuide && fpsOk && framesLegal), '硬性要求：24 fps、17n+5 帧'),
          h('div', { style: { display: 'grid', gap: 6, fontSize: 12 } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
              h('span', { style: { width: 56, color: c.text2 } }, '帧率'),
              h('span', { style: { fontFamily: mono, color: sceneFps ? (fpsOk ? c.ok : c.warn) : c.text2 } },
                sceneFps ? sceneFps.toFixed(2) + ' fps' : '未选择视频'),
              fpsOk ? h('span', { style: { color: c.ok } }, '✓') : null,
              h('div', { style: { flex: 1 } }),
              sceneGuide && !fpsOk ? tiny('转成 24fps', () => runTool({ action: 'fps', fps: 24 }), { primary: true }) : null),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
              h('span', { style: { width: 56, color: c.text2 } }, '时长'),
              h('span', { style: { fontFamily: mono, color: c.text } }, sceneGuide ? secondsText + ' 秒' : '未选择视频')),
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
              h('span', { style: { width: 56, color: c.text2 } }, '帧数'),
              h('span', { style: { fontFamily: mono, color: sceneFrames ? (framesLegal ? c.ok : c.warn) : c.text2 } },
                sceneFrames ? sceneFrames + ' 帧' : '未选择视频'),
              framesLegal ? h('span', { style: { color: c.ok } }, '✓ 17n+5') : null,
              h('div', { style: { flex: 1 } }),
              sceneGuide && !framesLegal
                ? tiny('裁到 ' + legalFrames(sceneFrames) + ' 帧', () => runTool({ action: 'frames', frames: legalFrames(sceneFrames) }), { primary: true })
                : null)))
        const stepThree = h('section', { className: 'tw-card', style: { padding: 14, display: 'grid', gap: 12 } },
          stepHead(3, '放目标帧（1–2 张）', refsDone, '源视频某帧，背景已换成你要的样子'),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 } },
            [0, 1].map(sceneRefSlot)),
          h('div', { style: { fontSize: 10.5, color: c.text2 } },
            '做法：从视频里抽一帧 → 把背景 PS 成目标场景（人保持原样）→ 上传；「钉帧」填这张图取自第几帧，留空也行。'))
        const stepFour = h('section', { className: 'tw-card', style: { padding: 14, display: 'grid', gap: 10 } },
          stepHead(4, '提示词与提交', Boolean(promptDone && ready), '六段式，用 <Picture 1> / <Video 1>'),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 12 } },
            h('span', { style: { color: c.text2 } }, '比例'),
            h('select', {
              value: sceneAspect,
              onChange: (event) => setSceneAspect(event.target.value),
              style: {
                padding: '5px 10px', borderRadius: 8, fontSize: 12, color: c.text,
                background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid ' + c.border, outline: 'none',
              },
            }, [
              ['auto', '跟随视频'],
              ['9:16', '9:16'],
              ['16:9', '16:9'],
              ['1:1', '1:1'],
              ['3:4', '3:4'],
              ['4:3', '4:3'],
            ].map(([value, text]) => h('option', { key: value, value }, text))),
            h('span', { style: { color: c.text2 } }, '像素'),
            h('input', {
              value: sceneMP, inputMode: 'decimal', placeholder: '0.38',
              onChange: (event) => setSceneMP(event.target.value),
              style: Object.assign({}, inputStyle, { width: 66 }),
            }),
            h('span', { style: { color: c.text2 } }, 'MP'),
            h('span', { style: { fontFamily: mono } }, sizeValue),
            h('div', { style: { flex: 1 } }),
            tiny('生成模板', template)),
          h('textarea', {
            value: scenePrompt,
            placeholder: '六段式提示词：说明人物保留、背景按 <Picture 1> 替换',
            onChange: (event) => setScenePrompt(event.target.value),
            style: {
              width: '100%', minHeight: 150, padding: 10, borderRadius: 10, fontSize: 12, lineHeight: 1.5,
              color: c.text, background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid ' + c.border,
              fontFamily: mono, boxSizing: 'border-box', resize: 'vertical',
            },
          }),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' } },
            tiny('提交场景替换任务', submit, { primary: true, disabled: !ready }),
            h('span', { style: { fontSize: 11.5, color: ready ? c.ok : c.text2 } }, blockReason),
            h('div', { style: { flex: 1 } }),
            autoSaveToggle()),
          h(SubmitEngineHint, {
            pageId: 'scene', pages: modelPages, engine, workRunning: workInProgress,
          }))
        return h('div', {
          key: 'scene-main', onPaste: onScenePaste, onDrop: onSceneRefDrop,
          onDragOver: (event) => event.preventDefault(), style: { display: 'grid', gap: 12 },
        },
          h('div', { style: { display: 'grid', gap: 12, gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', alignItems: 'stretch' } },
            stepOne, stepTwo, stepThree, stepFour),
          renderTaskPanel(sceneJobs, '生成结果'))
      }
      // Selection is page-local, like a mail list: turning the page forgets it,
      // so an accidental tick on page 3 can never delete something on page 1.
      const pageSelected = (clips || []).filter((row) => selected[row.path]).length
      const pager = h('div', {
        style: {
          display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'center',
          marginTop: 12, fontSize: 12, color: c.text2, flexWrap: 'wrap',
        },
      },
      h('button', {
        type: 'button', disabled: pageInfo.page <= 1,
        onClick: () => setPage(Math.max(1, pageInfo.page - 1)),
        style: {
          padding: '5px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap',
          cursor: pageInfo.page <= 1 ? 'default' : 'pointer', opacity: pageInfo.page <= 1 ? 0.55 : 1,
          border: '1px solid ' + c.border, background: 'transparent', color: c.text2,
        },
      }, '‹ 上一页'),
      h('span', null, '第 ' + pageInfo.page + ' / ' + pageInfo.pages + ' 页 · 共 ' + pageInfo.total + ' 条'),
      h('button', {
        type: 'button', disabled: pageInfo.page >= pageInfo.pages,
        onClick: () => setPage(Math.min(pageInfo.pages, pageInfo.page + 1)),
        style: {
          padding: '5px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap',
          cursor: pageInfo.page >= pageInfo.pages ? 'default' : 'pointer',
          opacity: pageInfo.page >= pageInfo.pages ? 0.55 : 1,
          border: '1px solid ' + c.border, background: 'transparent', color: c.text2,
        },
      }, '下一页 ›'))
      // Deletion always goes through one dialog, whether it is one clip or many.
      const askDelete = (paths) => { if (paths && paths.length) setPendingDelete(paths) }

      const confirmDeleteNow = () => run(async () => {
        const paths = pendingDelete || []
        setPendingDelete(null)
        if (!paths.length) return
        const result = await call('POST', '/delete-files', { paths })
        setSelected({})
        const info = await call('GET', '/outputs?page=' + page + '&size=50')
        setClips(info.outputs || [])
        setPageInfo({ page: info.page || 1, pages: info.pages || 1, total: info.total || 0 })
        setPage(info.page || 1)
        const failed = (result.failed || []).length
        flash('已删除 ' + (result.deleted || []).length + ' 条' + (failed ? '，失败 ' + failed + ' 条' : ''))
      })

      const confirmImageDeleteNow = () => run(async () => {
        const paths = pendingImageDelete || []
        setPendingImageDelete(null)
        if (!paths.length) return
        const result = await call('POST', '/delete-files', { paths })
        await loadImageLibrary(imagePage)
        setImageSelected({})
        setImageResults((prev) => (prev || []).filter((row) => !paths.includes(row.path)))
        const failed = (result.failed || []).length
        flash('已删除 ' + (result.deleted || []).length + ' 张图片' + (failed ? '，失败 ' + failed + ' 张' : ''))
      })

      const toggleSelected = (target) => setSelected((prev) => {
        const next = Object.assign({}, prev)
        if (next[target]) delete next[target]
        else next[target] = true
        return next
      })

      React.useEffect(() => {
        setSelected({})
      }, [page])

      // Auto-save changes job.savedTo over SSE; refetch the library right away
      // instead of waiting for the 5 s poll, so a freshly generated clip is
      // already the first row when the user reaches for Play.
      const savedJobsKey = state && Array.isArray(state.jobs)
        ? state.jobs.map((job) => String(job.id) + ':' + String(job.savedTo || '')).join('|')
        : ''
      React.useEffect(() => {
        if (tab !== 'outputs') return undefined
        let alive = true
        const load = async () => {
          try {
            const info = await call('GET', '/outputs?page=' + page + '&size=50')
            if (!alive) return
            setClips(info.outputs || [])
            setPageInfo({ page: info.page || 1, pages: info.pages || 1, total: info.total || 0 })
            if (info.page !== page) setPage(info.page)
          } catch { /* keep the previous list */ }
        }
        load()
        const timer = setInterval(load, 5000)
        return () => { alive = false; clearInterval(timer) }
      }, [tab, page, savedJobsKey])
      React.useEffect(() => {
        if (tab !== 'images') return undefined
        loadImageLibrary(imagePage).catch(() => undefined)
        return undefined
      }, [tab, imagePage])
      // Like the video library, selection is page-local: turning the page or
      // leaving the tab forgets it, so a tick on one page cannot delete items
      // the user is no longer looking at.
      React.useEffect(() => {
        setImageSelected({})
      }, [tab, imagePage])
      const currentModelPageId = MODEL_PAGE_FOR_TAB[tab] || null
      const currentFunction = FUNCTION_BY_TAB[tab] || null
      const currentEnginePageId = currentModelPageId && currentModelPageId !== 'upscale'
        ? currentModelPageId : null
      const configTargetPage = currentModelPageId || 'fl'
      const configPageInfo = modelPages[configTargetPage] || null
      const currentPageInfo = currentModelPageId ? (modelPages[currentModelPageId] || null) : null
      const currentPageNeedsConfig = pageModelNeedsConfig(currentPageInfo)
      const navHint = currentPageNeedsConfig
        ? (currentPageInfo.summary.migrationPending
          ? '旧配置待确认：请在右侧「修改模型配置」里核对并勾选确认。'
          : '先完成模型配置：点右侧「修改模型配置」填写模型文件。')
        : (TAB_HINTS[tab] || '')
      const startEngineAtPage = (targetPage, displayLabel) => run(async () => {
        await ensureEngineForPage(targetPage)
        const targetInfo = modelPages[targetPage]
        const targetLabel = displayLabel
          || (targetInfo && targetInfo.label) || MODEL_PAGE_LABELS[targetPage] || targetPage
        const targetVersion = targetInfo && targetInfo.summary && targetInfo.summary.versionName
        flash('引擎启动成功：' + targetLabel + (targetVersion ? ' · ' + targetVersion : ''), c.ok)
      })
      const startEngineFromControl = (targetPage, switchTab) => {
        if (switchTab) setTab(targetPage)
        const targetFunction = currentFunction && currentFunction.pageId === targetPage
          ? currentFunction : null
        startEngineAtPage(targetPage, targetFunction && targetFunction.label)
      }
      const chooseStartFunctionVersion = (functionId, versionId) => run(async () => {
        const targetFunction = FUNCTION_BY_ID[functionId]
        if (!targetFunction) throw new Error('找不到这个功能')
        const targetPage = targetFunction.pageId
        const targetInfo = modelPages[targetPage]
        if (!targetInfo) throw new Error('找不到这个功能的模型配置')
        const targetVersion = Array.isArray(targetInfo.versions)
          ? targetInfo.versions.find((item) => item.id === versionId)
          : null
        if (!targetVersion) throw new Error('找不到这个模型版本')
        const activeChanged = targetInfo.activeVersionId !== versionId
        if (activeChanged) {
          await call('POST', '/model-config/active', { page: targetPage, versionId })
        }
        if (activeChanged) await refresh()
        setTab(targetFunction.tab)
        if (targetFunction.id === 'upscale') {
          flash('已选择超分模型版本：' + targetVersion.name + '；超分不需要启动生成引擎', c.ok)
          return
        }
        flash('已选择 ' + targetFunction.label + ' · ' + targetVersion.name
          + '；请点击「启动当前功能引擎」', c.ok)
      })
      const configureEnginePage = (targetPage, switchTab) => {
        if (switchTab) setTab(targetPage)
        const info = modelPages[targetPage]
        openModelEditor(targetPage, (info && info.activeVersionId) || '')
      }
      return h('div', {
        ref: panelRootRef,
        style: {
          height: '100%', overflow: 'auto', scrollbarGutter: 'stable',
          background: c.base, color: c.text, padding: '20px 24px 40px',
        },
      },
        // One fixed stack for every message, so nothing ever pushes the page.
        toast || engine.status === 'starting' ? h('div', {
          style: {
            position: 'fixed', top: 'calc(var(--tw-panel-top, 0px) + 20px)',
            left: columnCenter === null ? '50%' : columnCenter,
            transform: 'translateX(-50%)', zIndex: 9998,
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
            pointerEvents: 'none', maxWidth: 'min(760px, calc(var(--tw-panel-width, 100vw) - 32px))',
          },
        },
        engine.status === 'starting' ? h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 10, padding: '14px 26px', borderRadius: 12,
            fontSize: 14, color: c.warn, background: c.layer1, border: '1px solid ' + c.warn,
            boxShadow: '0 12px 36px rgba(0,0,0,0.22)',
          },
        },
        h('span', { style: { width: 8, height: 8, borderRadius: 999, background: c.warn, flex: '0 0 auto' } }),
        h('span', null, '引擎正在启动或切换模型，加载约 19 GB 权重，通常 20–30 秒，请勿重复点击')) : null,
        toast ? h('div', {
          style: {
            display: 'flex', alignItems: 'center', gap: 10, padding: '14px 26px',
            borderRadius: toast.tone === c.error ? 12 : 999,
            fontSize: 14, color: toast.tone, background: c.layer1, border: '1px solid ' + toast.tone,
            boxShadow: '0 12px 36px rgba(0,0,0,0.22)',
            maxWidth: 'min(760px, calc(var(--tw-panel-width, 100vw) - 32px))',
            pointerEvents: 'auto', userSelect: 'text', cursor: 'text',
          },
        },
        h('span', {
          style: { width: 8, height: 8, borderRadius: 999, background: toast.tone, flex: '0 0 auto' },
        }),
        h('span', {
          style: {
            overflow: 'hidden', whiteSpace: toast.tone === c.error ? 'normal' : 'nowrap',
            textOverflow: 'ellipsis', wordBreak: 'break-word',
          },
        }, toast.text)) : null,
        ) : null,
        // The player floats above the page so scrolling the queue never hides it.
        playing ? h(VideoModal, {
          key: playing.url,
          playing,
          onClose: () => setPlaying(null),
          onReveal: (target) => run(async () => { await call('POST', '/reveal', { path: target }) }),
        }) : null,
        h('div', { ref: columnRef, className: 'tw-panel', style: { maxWidth: 1080, margin: '0 auto', display: 'grid', gap: 16 } },
          h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' } },
            h('h1', { style: { margin: 0, fontSize: 18, fontWeight: 600 } }, 'Tela 工作台'),
            h('div', { style: { flex: 1 } }),
            h('button', {
              type: 'button',
              title: uiLang === 'en'
                ? 'Read-only: compare the local Tela engine version with the latest GitHub release'
                : '只读检查：读取本地 Tela 引擎版本，并与 GitHub 最新发布比较',
              onClick: checkUpdate,
              disabled: checkingUpdate || checkingPluginUpdate,
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12,
                cursor: checkingUpdate || checkingPluginUpdate ? 'default' : 'pointer',
                opacity: checkingUpdate || checkingPluginUpdate ? 0.55 : 1,
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, checkingUpdate
              ? (uiLang === 'en' ? 'Checking…' : '检查中…')
              : (uiLang === 'en' ? 'Check Tela update' : '检查 Tela 更新')),
            h('button', {
              type: 'button',
              title: uiLang === 'en'
                ? 'Read-only: compare the installed plugin version with the latest npm release'
                : '只读检查：读取本地插件版本，并与 npm 最新发布比较',
              onClick: checkPluginUpdate,
              disabled: checkingUpdate || checkingPluginUpdate,
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12,
                cursor: checkingUpdate || checkingPluginUpdate ? 'default' : 'pointer',
                opacity: checkingUpdate || checkingPluginUpdate ? 0.55 : 1,
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, checkingPluginUpdate
              ? (uiLang === 'en' ? 'Checking…' : '检查中…')
              : (uiLang === 'en' ? 'Check plugin update' : '检查插件更新')),
            h('button', {
              type: 'button',
              title: uiLang === 'zh' ? '切换到英文 / Switch to English' : '切换到中文 / Switch to Chinese',
              onClick: () => setUiLang(uiLang === 'zh' ? 'en' : 'zh'),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, uiLang === 'zh' ? 'English' : '中文'),
            h('button', {
              type: 'button',
              title: '查看 Tela 工作台的说明',
              onClick: () => setHelpModal('guide'),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, '说明文档'),
            h('button', {
              type: 'button',
              title: '模型下载地址：国内 HF 镜像 / 国外 Hugging Face；含 H3-Image 兼容说明',
              onClick: () => setHelpModal('models'),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, '模型下载'),
            h('button', {
              type: 'button',
              title: '感谢 tela 团队',
              onClick: () => setHelpModal('thanks'),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, '致谢'),
            h('button', {
              type: 'button',
              title: '重新读取引擎状态、视频库、图片库和超分列表（不会离开当前页签）',
              onClick: softRefresh,
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                border: '1px solid transparent',
                background: c.accent,
                color: 'var(--dsw-alias-label-primary-foreground)',
              },
            }, '刷新'),
            h('button', {
              type: 'button',
              title: uiLang === 'en'
                ? 'Clear the workbench drafts, Person replacement results, and completed/failed Storyboard and upscale records; configuration and generated files are untouched'
                : '清空工作台里填写的草稿、人物替换结果和已完成/已失败的分镜与超分记录（不会动配置和已生成的文件）',
              onClick: () => setClearOpen(true),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                border: '1px solid transparent',
                background: c.accent,
                color: 'var(--dsw-alias-label-primary-foreground)',
              },
            }, '清空草稿'),
          ),
          // Machine telemetry, the way ComfyUI shows it: one compact line.
          (() => {
            const sys = state && state.sys
            if (!sys) return null
            const gb = (mb) => (mb === null || mb === undefined ? '—' : (mb / 1024).toFixed(1) + 'G')
            const vramRatio = sys.vramUsedMB && sys.vramTotalMB ? sys.vramUsedMB / sys.vramTotalMB : 0
            const ramRatio = sys.ramTotalMB ? (sys.ramTotalMB - sys.ramFreeMB) / sys.ramTotalMB : 0
            const vramTone = vramRatio >= 0.9 ? c.error : vramRatio >= 0.7 ? c.warn : (vramRatio >= 0.15 ? c.brand : c.text)
            const gpuTone = sys.gpuUtil === null ? c.text : sys.gpuUtil >= 90 ? c.error : sys.gpuUtil >= 60 ? c.warn : sys.gpuUtil >= 10 ? c.brand : c.text
            const tempTone = sys.gpuTempC === null ? c.text : sys.gpuTempC >= 85 ? c.error : sys.gpuTempC >= 72 ? c.warn : c.text
            const ramTone = ramRatio >= 0.9 ? c.error : ramRatio >= 0.75 ? c.warn : c.text
            const cell = (label, value, tone) => h('span', { style: { whiteSpace: 'nowrap' } },
              h('span', { style: { color: c.text2 } }, label + ' '),
              h('span', { style: { color: tone || c.text, fontFamily: mono, fontWeight: 600 } }, value))
            return h('div', {
              className: 'tw-strip',
              style: {
                display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap',
                fontSize: 11.5, padding: '6px 10px',
              },
            },
            cell('显存', gb(sys.vramUsedMB) + ' / ' + gb(sys.vramTotalMB), vramTone),
            cell('GPU', sys.gpuUtil === null ? '—' : sys.gpuUtil + '%', gpuTone),
            cell('温度', sys.gpuTempC === null ? '—' : sys.gpuTempC + '°C', tempTone),
            cell('内存', gb(sys.ramTotalMB - sys.ramFreeMB) + ' / ' + gb(sys.ramTotalMB), ramTone),
            h('span', {
              style: {
                color: c.text2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                flex: '0 1 auto', minWidth: 0,
              },
            }, sys.gpuName || ''),
            (() => {
              const info = state && state.imageTools ? state.imageTools : null
              const enabled = Boolean(info && info.enabled)
              const checking = Boolean(info && info.checking)
              const error = info && info.error ? String(info.error) : ''
              const detail = info && info.errorDetail ? String(info.errorDetail) : error
              const disabled = busy || checking || !info
              const label = uiLang === 'en'
                ? 'DSH local image generation / editing capability'
                : 'DSH 本地生图 / 改图能力'
              const switchLabel = uiLang === 'en'
                ? 'DSH local image generation / editing capability switch'
                : 'DSH 本地生图 / 改图能力开关'
              const title = error
                ? (uiLang === 'en'
                    ? 'Chat image capability unavailable: ' + detail
                    : '聊天生图 / 改图能力当前不可用：' + detail)
                : (enabled
                    ? (uiLang === 'en'
                        ? 'Chat image capability is on. Click to turn it off; the engine is not stopped.'
                        : '聊天生图 / 改图能力当前已开启。点击关闭；不会停止引擎。')
                    : (uiLang === 'en'
                        ? 'Chat image capability is off. Click to turn it on; the engine is not started.'
                        : '聊天生图 / 改图能力当前已关闭。点击开启；不会启动引擎。'))
              const segmentStyle = {
                position: 'relative', zIndex: 1, width: 46, padding: '3px 0',
                textAlign: 'center', fontSize: 12, fontWeight: 600, lineHeight: 1.4, whiteSpace: 'nowrap',
              }
              return h('div', {
                title,
                style: {
                  display: 'inline-flex', alignItems: 'center', gap: 8,
                  marginLeft: 'auto', paddingLeft: 12, borderLeft: '1px solid ' + c.border,
                  flex: '0 0 auto',
                },
              },
              h('span', {
                style: {
                  fontSize: 14, fontWeight: 600, color: error ? c.warn : c.text,
                  whiteSpace: 'nowrap',
                },
              }, label),
              h('button', {
                type: 'button',
                role: 'switch',
                'aria-checked': enabled,
                'aria-label': switchLabel + (uiLang === 'en'
                  ? (enabled ? ', currently on' : ', currently off')
                  : (enabled ? '，当前已开启' : '，当前已关闭')),
                onClick: toggleImageTools,
                disabled,
                title,
                style: {
                  position: 'relative', display: 'inline-flex', alignItems: 'center',
                  padding: 3, borderRadius: 999, border: '1px solid ' + c.borderStrong,
                  background: c.layer2, cursor: disabled ? 'default' : 'pointer',
                  opacity: disabled ? 0.55 : 1, font: 'inherit', boxSizing: 'border-box',
                },
              },
              h('span', {
                'aria-hidden': true,
                style: {
                  position: 'absolute', top: 3, bottom: 3, left: 3,
                  width: 'calc(50% - 3px)', borderRadius: 999,
                  background: enabled ? c.ok : c.error,
                  transition: 'transform .18s ease',
                  transform: enabled ? 'translateX(0)' : 'translateX(100%)',
                },
              }),
              h('span', {
                style: Object.assign({}, segmentStyle, {
                  color: enabled ? 'var(--dsw-alias-bg-base)' : c.text2,
                }),
              }, uiLang === 'en' ? 'On' : (enabled ? '已开启' : '开启')),
              h('span', {
                style: Object.assign({}, segmentStyle, {
                  color: enabled ? c.text2 : 'var(--dsw-alias-bg-base)',
                }),
              }, uiLang === 'en' ? 'Off' : (enabled ? '关闭' : '已关闭'))))
            })())
          })(),
          h(EngineCard, {
            engine, busy,
            onSettings: openSettings,
            onInstallTela: installTela,
            installingTela,
            onPickTela: pickTela,
            onCancelInstall: cancelInstall,
            onInstallFfmpeg: installFfmpeg,
            onCancelFfmpeg: cancelFfmpeg,
            modelStatus: h(EngineModelBar, {
              tab, pages: modelPages, engine, busy, workRunning: workInProgress,
              onSwitch: switchCurrentEngine,
            }),
            startControl: currentEnginePageId ? h(EngineStartControl, {
              key: 'start-' + tab,
              pageId: currentEnginePageId,
              functionId: currentFunction ? currentFunction.id : null,
              pages: modelPages,
              engine,
              busy,
              workRunning: workInProgress,
              onStart: startEngineFromControl,
              onChooseVersion: chooseStartFunctionVersion,
              onConfigure: configureEnginePage,
              panelRef: panelRootRef,
            }) : null,
            startDisabled: !currentEnginePageId,
            startTitle: tab === 'upscale'
        ? '超分不需要启动生成引擎；直接选择超分模型版本和源视频或图片即可开始超分'
              : '当前页签没有可启动的模型；请切到首尾帧 / 参考图 / 分镜剧本 / 人物替换 / 场景替换等功能',
            utilityTabs,
            activeTab: tab,
            onSetTab: (id) => {
              if (id === tab) return
              setTab(id)
            },
            onStart: () => {
              if (currentEnginePageId) startEngineAtPage(currentEnginePageId)
            },
            onStop: () => run(() => call('POST', '/engine/stop')),
            onScan: scanTela, scanning,
            onFree: () => run(async () => {
              await call('POST', '/free')
              flash('显存已释放，进程保留；下次出片约 0.5 秒恢复')
            }),
            resources: engine.resources || { vramBudget: 'auto', gpuLimit: 100 },
            vramTotalMB: state && state.sys ? state.sys.vramTotalMB : null,
            onResources: (patch) => run(async () => {
              await call('POST', '/resources', patch)
              flash('已保存，重启引擎后生效', c.warn)
            }),
          }),
          // Tabs and their hint live on ONE card, so the caption belongs to the
          // navigation instead of floating on the page background below it.
          h('div', {
            className: 'tw-card',
            // Pulled up so the navigation hugs the queue below it (6px instead of
            // the 16px column rhythm), which reads as "tab bar + its panel".
            style: { padding: '10px 12px', display: 'grid', gap: 8 },
          },
          h('div', { className: 'tw-nav' },
            h('div', { ref: navScrollRef, className: 'tw-nav-scroll' },
              tabs.map(([id, label]) => h(ModelNavTab, {
              key: id, id, label,
              active: tab === id,
              pageId: NAV_PAGE_FOR_TAB[id] || null,
              pageInfo: NAV_PAGE_FOR_TAB[id] ? (modelPages[NAV_PAGE_FOR_TAB[id]] || null) : null,
              busy, workRunning: workInProgress,
              onSetTab: (id) => {
                if (id === tab) return
                skipNavScrollRef.current = id
                setTab(id)
              },
              onActivate: activateModelVersion,
              onOpenConfig: () => openModelHome(),
              onNewVersion: (pageId) => openModelEditor(pageId, '', { startNew: true }),
              panelRef: panelRootRef,
              }))),
            h('button', {
              type: 'button',
              className: 'tw-nav-config' + (currentPageNeedsConfig ? ' needs-config' : ''),
              title: '修改模型配置：模型文件、版本和采样参数',
              onClick: openModelHome,
            },
            h('span', { className: 'tw-nav-config-icon', 'aria-hidden': 'true' },
              h('svg', {
                viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none',
                stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round',
              },
              h('path', { d: 'M4 7h8M17 7h3M4 17h3M12 17h8' }),
              h('circle', { cx: 15, cy: 7, r: 2.4 }),
              h('circle', { cx: 9, cy: 17, r: 2.4 }))),
            h('span', { className: 'tw-nav-config-title' }, '修改模型配置'),
            h('span', { className: 'tw-nav-config-sub' }, '模型文件 · 版本 · 参数'))),
          h('div', { className: 'tw-nav-hint', title: navHint }, navHint)),
          tab === 'fl' || tab === 'ref' ? h('div', { style: { display: 'grid', gap: 16 } },
            currentPageInfo && currentPageInfo.summary && currentPageInfo.summary.kind === 'latent'
              ? h('div', {
                  style: {
                    padding: '10px 12px', borderRadius: 10, border: '1px solid ' + c.borderStrong,
                    background: c.layer2, display: 'grid', gap: 4, fontSize: 11.5, lineHeight: 1.7,
                  },
                },
                h('div', { style: { color: currentPageInfo.summary.ok ? c.text : c.warn, fontWeight: 600 } },
        currentPageInfo.summary.ok ? '二采已启用' : '二采尚未配置完整'),
                !currentPageInfo.summary.ok
                  ? h('div', { style: { color: c.warn } },
                      '请先在「修改模型配置」里补全或修正模型文件和采样参数；当前还不能生成。')
                  : null,
                h('div', null,
                  h('span', { style: { color: c.ok, fontWeight: 600, marginRight: 6 } }, '可用'),
                  '标准 H3 的首尾帧（含文生、首帧、尾帧）和参考图（Ref2VA，含参考图/视频/音频），可搭配 Pika 或其它兼容 LoRA；按模型总步数自由拆分（一采 + 二采 = 总步数）；普通音频生成。'),
                h('div', null,
                  h('span', { style: { color: c.error, fontWeight: 600, marginRight: 6 } }, '不可用'),
        'Pi-H3 1.5（DWD）、人物替换、场景替换、重绘/局部重绘、分窗长视频、文生图/改图、成品超分。'))
              : null,
            h('div', {
              onPaste, onDrop,
              onDragOver: (event) => event.preventDefault(),
              style: { display: 'grid', gap: 12 },
            },
              form.shots.map((shot, index) => h('div', {
                key: shot.id + '-block',
                style: { display: 'grid', gap: 10 },
              },
              shotCard(shot, index, tab),
              shotTasks(shot))),
              // One add button, at the bottom of the queue: repeating it under
              // every clip made the list look like it grew another one each time.
              addBlock(),
            ),
          ) : null,
          tab === 'outputs' ? h('section', {
            style: {
              border: '1px solid ' + c.borderStrong, borderRadius: 12, background: c.layer1,
              boxShadow: '0 1px 3px rgba(0,0,0,0.07)', padding: 16,
            },
          },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 } },
            h('div', { style: { fontSize: 13, fontWeight: 600, color: c.text } },
              '视频库（' + pageInfo.total + '）'),
            h('div', { style: { flex: 1 } }),
            h('button', {
              type: 'button',
              onClick: () => run(async () => {
                await call('POST', '/reveal', { path: (state && state.videoDir) || engine.output })
              }),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, '打开文件夹')),
          h('div', { style: { fontSize: 11.5, color: c.text2, marginBottom: 10, fontFamily: mono, wordBreak: 'break-all' } },
            state && state.videoDir ? '保存位置：' + state.videoDir : ''),
          h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'nowrap', marginBottom: 10 } },
            h('button', {
              type: 'button', disabled: pageSelected < 2,
              onClick: () => setMergeList(clips.filter((row) => selected[row.path]).map((row) => row.path)),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap', flex: '0 0 auto',
                cursor: pageSelected < 2 ? 'default' : 'pointer',
                opacity: pageSelected < 2 ? 0.55 : 1,
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, '合并所选'),
            h('button', {
              type: 'button', disabled: pageSelected === 0,
              onClick: () => askDelete(Object.keys(selected)),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap', flex: '0 0 auto',
                cursor: pageSelected === 0 ? 'default' : 'pointer',
                opacity: pageSelected === 0 ? 0.55 : 1,
                border: '1px solid ' + c.error, background: 'transparent', color: c.error,
              },
            }, '删除本页选中'),
            h('button', {
              type: 'button', disabled: pageSelected === 0,
              onClick: () => setSelected({}),
              style: {
                padding: '5px 12px', borderRadius: 8, fontSize: 12, whiteSpace: 'nowrap', flex: '0 0 auto',
                cursor: pageSelected ? 'pointer' : 'default',
                opacity: pageSelected ? 1 : 0.55,
                border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
              },
            }, '取消选中'),
            h('div', {
              style: { marginLeft: 6, fontSize: 11.5, color: c.text2, whiteSpace: 'nowrap', flex: '0 0 auto' },
            }, '本页选中 ' + pageSelected + ' 条')),
          clips === null
            ? h('div', { style: { fontSize: 12, color: c.text2 } }, '读取中…')
            : clips.length
              ? h('div', null,
                h('div', { style: { overflowX: 'auto' } },
                  h('div', {
                    style: {
                      minWidth: 1030, display: 'grid', gridTemplateColumns: '26px 1fr 60px 92px 86px 72px 104px 470px',
                      gap: 10, padding: '6px 0', borderBottom: '1px solid ' + c.borderStrong,
                      fontSize: 11, color: c.text2, fontWeight: 600,
                    },
                  },
                  h('input', {
                    type: 'checkbox',
                    checked: clips.length > 0 && clips.every((row) => selected[row.path]),
                    onChange: (event) => {
                      if (!event.target.checked) { setSelected({}); return }
                      const next = {}
                      for (const row of clips) next[row.path] = true
                      setSelected(next)
                    },
                  }),
                  h('span', null, '文件名'),
                  h('span', { style: { textAlign: 'right' } }, '时长'),
                  h('span', { style: { textAlign: 'right' } }, '分辨率'),
                  h('span', { style: { textAlign: 'right' } }, '种子'),
                  h('span', { style: { textAlign: 'right' } }, '大小'),
                  h('span', { style: { textAlign: 'right' } }, '保存时间'),
                  h('span', { style: { textAlign: 'right' } }, '操作')),
                  clips.map((file) => h('div', {
                    key: file.path,
                    style: {
                      minWidth: 1030, display: 'grid', gridTemplateColumns: '26px 1fr 60px 92px 86px 72px 104px 470px',
                      gap: 10, alignItems: 'center', padding: '5px 0',
                      borderTop: '1px solid ' + c.border, fontSize: 12, color: c.text2,
                    },
                  },
                  h('input', {
                    type: 'checkbox',
                    checked: Boolean(selected[file.path]),
                    onChange: () => toggleSelected(file.path),
                  }),
                  h('span', {
                    title: file.path,
                    style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: mono, color: c.text },
                  }, file.name),
                  h('span', { style: { textAlign: 'right', whiteSpace: 'nowrap', fontFamily: mono } },
                    file.probe && file.probe.duration ? file.probe.duration.toFixed(1) + 's' : '—'),
                  h('span', { style: { textAlign: 'right', whiteSpace: 'nowrap', fontFamily: mono } },
                    file.probe && file.probe.width ? file.probe.width + '×' + file.probe.height : '—'),
                  // Seed comes from the library index: it is what makes a clip
                  // reproducible, so it belongs in the table.
                  h('span', {
                    title: file.meta && file.meta.seed ? '种子 ' + file.meta.seed : '没有种子记录',
                    style: { textAlign: 'right', whiteSpace: 'nowrap', fontFamily: mono },
                  }, file.meta && file.meta.seed ? file.meta.seed : '—'),
                  h('span', { style: { textAlign: 'right', whiteSpace: 'nowrap' } },
                    (Math.round(file.bytes / 1024 / 102.4) / 10) + ' MB'),
                  h('span', { style: { textAlign: 'right', whiteSpace: 'nowrap', fontSize: 11 } },
                    new Date(file.at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })),
                  h('div', { style: { display: 'flex', gap: 6, justifyContent: 'flex-end' } },
                    h('button', {
                      type: 'button',
                      onClick: () => setPlaying({
                        name: file.name,
                        url: API + '/clip?path=' + encodeURIComponent(file.path),
                        saved: true,
                        path: file.path,
                      }),
                      style: {
                        padding: '6px 10px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                        border: '1px solid ' + c.borderStrong, background: c.layer1, color: c.text,
                      },
                    }, '播放'),
                    h('button', {
                      type: 'button',
                      onClick: () => run(async () => { await call('POST', '/reveal', { path: file.path }) }),
                      style: {
                        padding: '6px 10px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                        border: '1px solid ' + c.border, background: 'transparent', color: c.text2,
                        whiteSpace: 'nowrap',
                      },
                    }, '在文件夹中打开'),
                    h('button', {
                      type: 'button',
                      onClick: () => continueFromFrame(file.path, 'fl'),
                      title: '提取这条视频的最后一帧，在首尾帧功能新建一个镜头并填成首帧',
                      style: {
                        padding: '5px 8px', borderRadius: 8, fontSize: 11.5, cursor: 'pointer',
                        border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
                        whiteSpace: 'nowrap',
                      },
                    }, '续首尾帧'),
                    h('button', {
                      type: 'button',
                      onClick: () => continueFromFrame(file.path, 'ref'),
                      title: '提取这条视频的最后一帧，在参考图页新建一个镜头并填成参考图 1',
                      style: {
                        padding: '5px 8px', borderRadius: 8, fontSize: 11.5, cursor: 'pointer',
                        border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text,
                        whiteSpace: 'nowrap',
                      },
                    }, '续参考图'),
                    h('button', {
                      type: 'button',
                      onClick: () => askDelete([file.path]),
                      style: {
                        padding: '6px 10px', borderRadius: 8, fontSize: 12, cursor: 'pointer',
                        border: '1px solid ' + c.error, background: 'transparent', color: c.error,
                        whiteSpace: 'nowrap',
                      },
                    }, '删除'))))),
                pager)
              : h('div', { style: { fontSize: 12, color: c.text2 } },
                '还没有保存的视频。生成完成后点击「保存」，即可在这里查看。')) : null,
      tab === 'images' ? imageLibraryView() : null,
        tab === 'feature' || tab === 'feature_ref' ? storyboardView() : null,
      tab === 'image' ? imageView('text') : null,
      tab === 'imgedit' ? imageView('edit') : null,
      tab === 'redraw' ? imageView('redraw') : null,
      tab === 'upscale' ? upscaleView() : null,
      tab === 'scene' ? sceneView() : null,
          tab === 'remake' ? remakeView() : null,
          tab === 'logs' ? h('pre', {
            style: {
              margin: 0, padding: 16, borderRadius: 12, fontSize: 11.5, lineHeight: 1.5,
              background: c.layer1, border: '1px solid ' + c.border, color: c.text2,
              fontFamily: mono, whiteSpace: 'pre-wrap', wordBreak: 'break-all', maxHeight: 520, overflow: 'auto',
            },
          }, log.length ? log.join('\n') : '（引擎未启动）') : null,
        ),
        presetForm ? h('div', {
          key: 'preset-modal',
          className: 'tw-panel-overlay',
          style: { background: 'rgba(0,0,0,0.55)', zIndex: 10000, display: 'grid', placeItems: 'center', padding: 18 },
          onClick: (event) => { if (event.target === event.currentTarget) closePresetForm() },
        },
        h('section', {
          className: 'tw-card tw-form',
          style: { padding: 18, display: 'grid', gap: 12, width: 'min(720px, 100%)', maxWidth: '100%', maxHeight: '100%', overflowY: 'auto', overflowX: 'hidden', boxSizing: 'border-box', alignContent: 'start', wordBreak: 'break-word' },
        },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
          h('div', { style: { fontSize: 14, fontWeight: 600 } }, '配置模型'),
          h('span', { style: { fontSize: 11.5, color: c.text2, fontFamily: mono } },
            String(presetForm.file || '').split(/[\\/]/).pop()),
          h('div', { style: { flex: 1 } }),
          h('button', {
            type: 'button', onClick: closePresetForm, title: '关闭',
            style: { border: 'none', background: 'transparent', color: c.text2, fontSize: 15, cursor: 'pointer', padding: 4, lineHeight: 1 },
          }, '✕')),
        h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
          [['fl', '首尾帧'], ['ref', '参考图'], ['remake', '人物替换'], ['scene', '场景替换']].map(([id, label]) =>
            h('button', {
              key: id, type: 'button', onClick: () => openPresetForm(id),
              style: {
                padding: '6px 14px', borderRadius: 8, fontSize: 12.5, cursor: 'pointer',
                border: '1px solid ' + (presetForm.target === id ? c.brand : c.border),
                background: presetForm.target === id ? c.layer2 : 'transparent',
                fontWeight: presetForm.target === id ? 600 : 400,
                color: c.text,
              },
            }, label))),
        (() => {
          const det = state && state.engine && state.engine.detected
          const eff = det && det.effective
          if (!det || !det.exe || !eff || eff.mainModels !== 0) return null
          return h('div', {
            style: {
              padding: '8px 10px', borderRadius: 8, fontSize: 11.5, lineHeight: 1.7, color: c.text2,
              border: '1px solid color-mix(in srgb, ' + c.warn + ' 40%, transparent)',
              background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)',
            },
          },
          h('div', { style: { color: c.warn, fontWeight: 600 } }, '还没有模型'),
          h('div', null, 'tela 本身不带模型。至少需要：'),
          h('div', null, '· 主模型（首尾帧或参考图）'),
          h('div', null, '· 文本编码器'),
          h('div', null, '· 视频 / 音频 VAE'),
          h('div', null, '下载后放到 tela 安装文件夹下的 model 里；或填好 ComfyUI 模型目录后自动使用那边的模型。'),
          h('div', null, '放好以后关闭这个窗口，点「重新扫描」。'))
        })(),
        (() => {
          const det = state && state.engine && state.engine.detected
          const missing2 = det && det.effective && Array.isArray(det.effective.missing) ? det.effective.missing : []
          if (!missing2.includes('vae')) return null
          return h('div', {
            style: {
              padding: '8px 10px', borderRadius: 8, fontSize: 11.5, lineHeight: 1.7, color: c.text2,
              border: '1px solid color-mix(in srgb, ' + c.warn + ' 40%, transparent)',
              background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)',
            },
          },
          h('div', null,
            '需要 MiniMax H3 的视频 VAE 和音频 VAE：',
            h('br', null),
            '· 视频 VAE：如 minimax_h3_video_vae_int8_convrot.safetensors（或 minimax_h3_video_vae_fp16.safetensors）',
            h('br', null),
            '· 音频 VAE：如 minimax_h3_audio_vae_fp32.safetensors',
            h('br', null),
            '放到当前模型目录下的 vae 里（默认是 tela 安装文件夹下的 model\\vae；直接放进去，不要放子文件夹）。',
            h('br', null),
            'ComfyUI 用户：打开 ComfyUI 的 vae 文件夹，把里面的 minimax_h3_video_vae_*.safetensors 和 minimax_h3_audio_vae_fp32.safetensors 复制到当前模型目录下的 vae 里（默认是 tela 安装文件夹下的 model\\vae）。',
            h('br', null),
            '注意：不要设置错了路径——ComfyUI 的 models 文件夹请填到「ComfyUI 模型目录」，「模型目录」留空（只有模型放在别处才填）；VAE 要平铺放在当前模型目录的 vae 里。',
            h('br', null),
            '放完以后关闭这个窗口，点「重新扫描」。'))
        })(),
        (() => {
          const det = state && state.engine && state.engine.detected
          const enc = det && det.textEncoder
          const miss = det && det.effective && Array.isArray(det.effective.missing)
            && det.effective.missing.includes('text_encoders')
          if (!miss || (enc && enc.exists)) return null
          return h('div', {
            style: {
              padding: '8px 10px', borderRadius: 8, fontSize: 11.5, lineHeight: 1.7, color: c.text2,
              border: '1px solid color-mix(in srgb, ' + c.warn + ' 40%, transparent)',
              background: 'color-mix(in srgb, ' + c.warn + ' 8%, transparent)',
            },
          },
          h('div', { style: { color: c.warn, fontWeight: 600 } }, '还缺少文本编码器'),
          h('div', null, '需要 MiniMax H3 的文本编码器：'),
          h('div', null, '· INT8 主模型：qwen3vl_32b_minimax_h3_int8_convrot.safetensors（约 27 GB）'),
          h('div', null, '· INT4 主模型：qwen3vl_32b_minimax_h3_int4.safetensors（约 14.7 GB）'),
          h('div', null, '放到 tela 安装文件夹下的 model\\text_encoders 里。'),
          h('div', null, 'ComfyUI 用户填好 ComfyUI 模型目录后会自动使用那边的，不用下载；找不到的话，也可以把文本编码器文件复制到 tela 安装文件夹下的 model\\text_encoders 里。'),
          h('div', null, '放好以后关闭这个窗口，点「重新扫描」。'))
        })(),
        field('模型文件',
          h('select', {
            className: 'tw-select',
            value: presetForm.checkpoint,
            onChange: (event) => setPresetForm(Object.assign({}, presetForm, { checkpoint: event.target.value, dirty: true })),
            style: { padding: '0 30px 0 12px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
              border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text },
          },
          (() => {
            const rows = presetForm.models.slice()
            if (presetForm.checkpoint && !rows.some((row) => row.path.toLowerCase() === String(presetForm.checkpoint).toLowerCase() || row.name.toLowerCase() === String(presetForm.checkpoint).toLowerCase())) {
              rows.unshift({ name: String(presetForm.checkpoint), path: presetForm.checkpoint, root: 'x', missing: true })
            }
            return rows.map((row) => h('option', { key: row.path, value: row.path },
              row.name + (row.looksLike === false ? '（可能不是这个功能的模型）' : '') + (row.missing ? '（当前正在用）' : '')))
          })())),
        h('div', { style: { fontSize: 11, color: c.text2 } },
          '模型来自 tela 的模型目录和（设置了的话）ComfyUI 的模型目录；找不到就手动填路径。'),
        field('手动选择模型文件',
          h('div', { style: { display: 'flex', gap: 8 } },
            h('input', {
              value: presetForm.manualPath || '', readOnly: true, placeholder: '还没选择（列表里能找到就不用选）',
              title: presetForm.manualPath || '',
              style: { flex: 1, minWidth: 0, padding: '7px 10px', borderRadius: 8, fontSize: 12, color: c.text, fontFamily: mono,
                background: c.layer1, border: '1px solid ' + c.borderStrong, outline: 'none' },
            }),
            h('button', {
              type: 'button', className: 'tw-btn tw-ghost',
              onClick: () => run(async () => {
                const out = await call('POST', '/pick-file', { kind: 'safetensors' })
                if (out && out.path) {
                  setPresetForm((prev) => prev && Object.assign({}, prev, { manualPath: out.path, dirty: true }))
                } else if (out && out.error) {
                  flash(out.error, c.error)
                }
              }),
              style: { padding: '7px 14px', borderRadius: 8, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap', color: c.text },
            }, '选择文件…'))),
        presetForm.fixed
          ? h('div', { style: { fontSize: 11.5, color: c.text2, lineHeight: 1.7, padding: '8px 10px', borderRadius: 8, background: c.layer2 } },
              '人物替换 / 场景替换只需要选模型，其他参数（采样、步数、音频等）都是官方固定值，不需要改。')
          : h('div', { style: { display: 'grid', gap: 10 } },
              h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 130px', gap: 10 } },
                field('LoRA',
                  h('select', {
                    className: 'tw-select',
                    value: presetForm.lora,
                    onChange: (event) => setPresetForm(Object.assign({}, presetForm, { lora: event.target.value, dirty: true })),
                    style: { padding: '0 30px 0 12px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                      border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text },
                  }, [h('option', { key: 'none', value: 'none' }, '暂不配置（速度会很慢）')].concat(
                    presetForm.loras.map((row) => h('option', { key: row.path, value: row.path }, row.name))))),
                field('强度', h('input', {
                  value: presetForm.loraStrength, inputMode: 'decimal',
                  onChange: (event) => setPresetForm(Object.assign({}, presetForm, { loraStrength: event.target.value, dirty: true })),
                  style: { width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 8, fontSize: 12, color: c.text,
                    background: c.layer1, border: '1px solid ' + c.borderStrong, outline: 'none' },
                }))),
              h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 130px', gap: 10 } },
                field('采样方式',
                  h('select', {
                    className: 'tw-select',
                    value: presetForm.sampler,
                    onChange: (event) => setPresetForm(Object.assign({}, presetForm, { sampler: event.target.value, dirty: true })),
                    style: { padding: '0 30px 0 12px', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                      border: '1px solid ' + c.borderStrong, background: c.layer2, color: c.text },
                  }, ['', 'euler', 'lcm', 'piflow', 'res_multistep', 'res_2s', 'er_sde', 'dpmpp_2m'].map((name) =>
                    h('option', { key: name, value: name }, name || '默认')))),
                field('cfg（一般不用改）', h('input', {
                  value: presetForm.cfg, inputMode: 'decimal', placeholder: '默认',
                  onChange: (event) => setPresetForm(Object.assign({}, presetForm, { cfg: event.target.value, dirty: true })),
                  style: { width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 8, fontSize: 12, color: c.text,
                    background: c.layer1, border: '1px solid ' + c.borderStrong, outline: 'none' },
                }))),
              field('采样步数表（默认用 pika 版 H3 的 6 步采样，留空用默认；要改必须递减并以 0 结尾）', h('input', {
                value: presetForm.knots, placeholder: '1.0,0.972...,0.0',
                onChange: (event) => setPresetForm(Object.assign({}, presetForm, { knots: event.target.value, dirty: true })),
                style: { padding: '7px 10px', borderRadius: 8, fontSize: 12, color: c.text,
                  background: c.layer1, border: '1px solid ' + c.borderStrong, outline: 'none' },
              })),
              h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12, color: c.text2, cursor: 'pointer' } },
                h('input', {
                  type: 'checkbox', checked: Boolean(presetForm.spark),
                  onChange: (event) => setPresetForm(Object.assign({}, presetForm, { spark: event.target.checked, dirty: true })),
                }),
                '加速开关（spark）')),
        h('div', { style: { display: 'grid', gap: 5, fontSize: 12, color: c.text2 } },
          h('span', { style: { color: c.text, fontWeight: 600 } }, '文本编码器'),
          h('div', { style: { display: 'flex', gap: 8 } },
            h('input', {
              value: presetTextEncoder,
              placeholder: '留空 = 自动在模型目录和 ComfyUI 的 text_encoders 里查找',
              onChange: (event) => setPresetTextEncoder(event.target.value),
              style: {
                flex: 1, minWidth: 0, padding: '7px 10px', borderRadius: 8, fontSize: 12, color: c.text,
                fontFamily: mono, background: c.layer1, border: '1px solid ' + c.borderStrong, outline: 'none',
              },
            }),
            h('button', {
              type: 'button', className: 'tw-btn tw-ghost',
              onClick: () => run(async () => {
                const out = await call('POST', '/pick-file', { kind: 'safetensors' })
                if (out && out.path) setPresetTextEncoder(out.path)
                else if (out && out.error) flash(out.error, c.error)
              }),
              style: { padding: '7px 14px', borderRadius: 8, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap', color: c.text },
            }, '选择文件…')),
          h('span', { style: { fontSize: 11, color: c.text2 } },
            '整个工作台共用。保存后会自动重新扫描；启动或重启引擎后生效。')),
        presetForm.error ? h('div', { style: { fontSize: 11.5, color: c.error } }, presetForm.error) : null,
        h('div', { style: { display: 'flex', gap: 10, justifyContent: 'flex-end', borderTop: '1px solid ' + c.border, paddingTop: 12, paddingBottom: 2, position: 'sticky', bottom: 0, background: c.layer1, zIndex: 2, marginTop: 2 } },
          button('取消', closePresetForm, { disabled: presetForm.saving }),
          button('保存', savePresetForm, { primary: true, disabled: presetForm.saving || !(Boolean(presetForm.checkpoint || String(presetForm.manualPath || '').trim()) || Object.values(presetDrafts.current).some((d) => d && d.dirty && d.target !== presetForm.target && (d.checkpoint || String(d.manualPath || '').trim()))) })))) : null,
        settingsForm ? h('div', {
          key: 'settings-modal',
          className: 'tw-panel-overlay',
          style: { background: 'rgba(0,0,0,0.55)', zIndex: 10000, display: 'grid', placeItems: 'center', padding: 18 },
          onClick: (event) => { if (event.target === event.currentTarget) setSettingsForm(null) },
        },
        h('section', {
          className: 'tw-card tw-form',
          style: { padding: 18, display: 'grid', gap: 12, width: 'min(720px, 100%)', maxWidth: '100%', maxHeight: '100%', overflowY: 'auto', overflowX: 'hidden', boxSizing: 'border-box', alignContent: 'start', wordBreak: 'break-word' },
        },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
          h('div', { style: { fontSize: 14, fontWeight: 600 } }, '引擎设置'),
          h('div', { style: { flex: 1 } }),
          h('button', {
            type: 'button', onClick: () => setSettingsForm(null), title: '关闭',
            style: { border: 'none', background: 'transparent', color: c.text2, fontSize: 15, cursor: 'pointer', padding: 4, lineHeight: 1 },
          }, '✕')),
        h('div', {
          style: { padding: '8px 10px', borderRadius: 8, background: c.layer2, fontSize: 12, color: c.text2, lineHeight: 1.7 },
        },
        h('div', { style: { color: c.text, fontWeight: 600 } }, '这里只保存 tela.exe'),
        h('div', null, '模型文件、模型目录和扫描都在页签栏右侧的「修改模型配置」里设置。')),
        h('div', { style: { display: 'grid', gap: 5, fontSize: 12, color: c.text2 } },
          h('span', { style: { color: c.text, fontWeight: 600 } }, 'tela.exe'),
          h('div', { style: { display: 'flex', gap: 8 } },
            h('input', {
              value: settingsForm.exe || '',
              placeholder: '留空 = 自动查找 tela.exe',
              onChange: (event) => setSettingsForm(Object.assign({}, settingsForm, { exe: event.target.value })),
              style: {
                flex: 1, minWidth: 0, padding: '7px 10px', borderRadius: 8, fontSize: 12, color: c.text,
                fontFamily: mono, background: c.layer1, border: '1px solid ' + c.borderStrong, outline: 'none',
              },
            }),
            h('button', {
              type: 'button', className: 'tw-btn tw-ghost',
              onClick: () => run(async () => {
                const out = await call('POST', '/pick-file', { kind: 'all' })
                if (out && out.path) {
                  setSettingsForm((prev) => prev && Object.assign({}, prev, { exe: out.path }))
                }
              }),
              style: { padding: '7px 14px', borderRadius: 8, fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap', color: c.text },
            }, '选择文件…')),
        ),
        settingsForm.error ? h('div', { style: { fontSize: 11.5, color: c.error } }, settingsForm.error) : null,
        h('div', { style: { display: 'flex', gap: 10, justifyContent: 'flex-end', borderTop: '1px solid ' + c.border, paddingTop: 12, paddingBottom: 2, position: 'sticky', bottom: 0, background: c.layer1, zIndex: 2, marginTop: 2 } },
          button('取消', () => setSettingsForm(null), { disabled: settingsForm.saving }),
          button('保存', saveSettings, { primary: true, disabled: settingsForm.saving })))) : null,
        comfyDirHint ? h(ConfirmDialog, {
          title: '模型目录看起来是 ComfyUI 的文件夹',
          detail: '「模型目录」填的是 ComfyUI 的 models 文件夹。\n\n如果要用 ComfyUI 的模型，请把它填到「ComfyUI 模型目录」，并清空「模型目录」；否则 tela 只会识别这个目录 vae 根文件夹里的 VAE，不会识别 ComfyUI 子文件夹里的 VAE，可能会一直提示缺 vae。\n\n你可以让插件自动改填并保存，也可以按当前设置继续保存。',
          extraLabel: '自动改填并保存',
          onExtra: () => {
            const form = comfyDirHint
            setComfyDirHint(null)
            persistSettings(Object.assign({}, form, {
              comfyDir: form.modelsDir,
              modelsDir: '',
              saving: false,
              error: '',
            }))
          },
          confirmLabel: '仍然保存',
          onConfirm: () => {
            const form = comfyDirHint
            setComfyDirHint(null)
            persistSettings(Object.assign({}, form, { saving: false, error: '' }))
          },
          onCancel: () => setComfyDirHint(null),
        }) : null,
        zoom ? h(Lightbox, { file: zoom.path, onClose: () => setZoom(null) }) : null,
        redrawMaskOpen && imageRedrawSource ? h(MaskEditorModal, {
          basePath: imageRedrawSource,
          maskPath: imageRedrawMask,
          maskGrow: imageRedrawMaskGrow,
          maskFeather: imageRedrawMaskFeather,
          maskInvert: imageRedrawMaskInvert,
          onClose: () => setRedrawMaskOpen(false),
          onSave: saveRedrawMask,
          onRemove: removeRedrawMask,
        }) : null,
        helpModal ? h(DocModal, {
          title: helpModal === 'guide' ? '说明文档' : (helpModal === 'models' ? '模型下载' : '致谢'),
          onClose: () => setHelpModal(''),
          anchorRef: panelRootRef,
        }, helpModal === 'guide'
          ? h(GuideDoc, { onModels: () => setHelpModal('models') })
          : (helpModal === 'models' ? h(ModelDownloadDoc) : h(ThanksDoc))) : null,
        mergeList ? h(MergeDialog, {
          paths: mergeList,
          onMove: moveMerge,
          onRemove: removeMerge,
          onConfirm: confirmMerge,
          onCancel: () => setMergeList(null),
        }) : null,
        presetCloseOpen ? h(ConfirmDialog, {
          title: '还有没保存的模型配置',
          detail: '关闭之后这些修改（包括文本编码器）会丢掉。',
          confirmLabel: '不保存，关闭',
          onConfirm: () => {
            presetDrafts.current = {}
            setPresetCloseOpen(false)
            setPresetForm(null)
          },
          onCancel: () => setPresetCloseOpen(false),
        }) : null,
        modelConfigHome ? h(ModelConfigHomeModal, {
          pages: modelPages,
          workRunning: workInProgress,
          busy,
          onClose: () => setModelConfigHome(false),
          onAdd: (pageId) => openModelEditor(pageId, '', { startNew: true, returnHome: true }),
          onEdit: (pageId, versionId) => openModelEditor(pageId, versionId, { returnHome: true }),
          onActivate: activateModelVersion,
          onDuplicate: duplicateModelVersion,
          onDelete: deleteModelVersion,
        }) : null,
        modelEditor ? h(ModelConfigModal, {
          key: [
            modelEditor.pageId, modelEditor.versionId || 'new', modelEditor.startNew ? 'new' : 'edit',
            modelEditor.newKind || '', modelEditor.stamp,
          ].join(':'),
          initialPageId: modelEditor.pageId,
          initialVersionId: modelEditor.versionId,
          startNew: Boolean(modelEditor.startNew),
          startKind: modelEditor.newKind || '',
          workRunning: workInProgress,
          fromHome: Boolean(modelEditor.returnHome),
          onClose: () => {
            const returnHome = Boolean(modelEditor.returnHome)
            setModelEditor(null)
            if (returnHome) setModelConfigHome(true)
          },
          onChanged: refresh,
          onSaved: (text, tone) => flash(text, tone || c.ok),
        }) : null,
        promptManager ? h(PromptManagerModal, {
          key: String(promptManager.stamp),
          initialGroup: promptManager.group,
          profiles: promptProfilesView,
          prefs: promptPrefs,
          onSave: savePromptProfileEdits,
          onClose: () => setPromptManager(null),
        }) : null,
        imageTemplateManager ? (() => {
          const managerSettings = imagePromptSettingsForMode(imageTemplateManager.mode)
          return h(ImagePromptTemplateModal, {
            key: String(imageTemplateManager.stamp),
            modeLabel: imageTemplateManager.modeLabel,
            templates: managerSettings.templates,
            startNew: imageTemplateManager.startNew,
            initialName: imageTemplateManager.initialName,
            initialText: imageTemplateManager.initialText,
            onClose: () => setImageTemplateManager(null),
            onChange: (templates) => updateImagePromptTemplates(imageTemplateManager.mode, templates),
          })
        })() : null,
        preflight ? h(PreflightModal, {
          preflight,
          onClose: () => setPreflight(null),
          onOpenConfig: (pageId, versionId) => {
            setPreflight(null)
            openModelEditor(pageId, versionId)
          },
        }) : null,
        clearOpen ? h(ConfirmDialog, {
          title: '清空工作台里的草稿？',
          detail: '会清掉：\n· 首尾帧 / 参考图：镜头、图片/视频、音频、提示词\n'
            + '· 文生图 / 图生图 / 重绘：名称、提示词、参考图/底图、比例/MP、种子、张数\n'
            + (uiLang === 'en'
              ? '· Person replacement: guide video, reference images, optional base image/frame pins, prompt, completed/failed results\n'
              : '· 人物替换：引导视频、参考图、可选底图/钉帧、提示词、已完成/已失败的生成结果\n')
            + '· 场景替换：源视频、目标帧、提示词\n'
            + (uiLang === 'en'
              ? '· Storyboards: idea, AI-generated shots, per-shot prompts, frames, references, seeds, CFG, negative prompts, RefMod, completed/failed generation records\n'
              : '· 分镜剧本：想法、AI 分镜、每镜提示词、首尾帧、参考素材、种子、CFG、负面提示词、RefMod、已完成/已失败的生成记录\n')
            + '· 超分：勾选和拖入的源文件、已完成/已失败的任务记录\n'
            + '· 视频库：勾选状态\n\n'
            + '不会动：\n· 模型配置 / 路径设置\n'
            + '· 自动保存、显存设置\n'
            + '· 图片提示词模板库、AI 扩写语言\n'
            + '· 已经生成的视频、图片和上传到 input 的素材\n'
            + '· 正在运行或排队中的超分任务\n'
            + (uiLang === 'en'
              ? '· Person replacement jobs that are running or queued\n'
              : '· 正在运行或排队中的人物替换任务\n')
            + (uiLang === 'en'
              ? '· Storyboard jobs that are running or queued\n'
              : '· 正在运行或排队中的分镜任务\n')
            + '· 已安装的 tela 和模型',
          confirmLabel: '清空草稿',
          onConfirm: clearDraftsNow,
          onCancel: () => setClearOpen(false),
        }) : null,
        pendingDelete ? h(ConfirmDialog, {
          title: '删除 ' + pendingDelete.length + ' 条成片？',
          detail: pendingDelete.slice(0, 6).map((target) => '· ' + target.split(/[\\/]/).pop()).join('\n')
            + (pendingDelete.length > 6 ? '\n…还有 ' + (pendingDelete.length - 6) + ' 条' : '')
            + '\n\n文件会从磁盘删除，不能撤销。',
          confirmLabel: '删除 ' + pendingDelete.length + ' 条',
          onConfirm: confirmDeleteNow,
          onCancel: () => setPendingDelete(null),
        }) : null,
        pendingImageDelete ? h(ConfirmDialog, {
          title: '删除 ' + pendingImageDelete.length + ' 张图片？',
          detail: pendingImageDelete.slice(0, 6).map((target) => '· ' + target.split(/[\\/]/).pop()).join('\n')
            + (pendingImageDelete.length > 6 ? '\n…还有 ' + (pendingImageDelete.length - 6) + ' 张' : '')
            + '\n\n文件会从磁盘删除，不能撤销。',
          confirmLabel: '删除 ' + pendingImageDelete.length + ' 张',
          onConfirm: confirmImageDeleteNow,
          onCancel: () => setPendingImageDelete(null),
        }) : null,
      )
    }

    function telaToolImageUrl(filePath) {
      return API + '/image?path=' + encodeURIComponent(String(filePath || ''))
    }

    function TelaToolImage(props) {
      const attachment = props && props.attachment
      const fallbackSrc = props && props.fallbackSrc ? props.fallbackSrc : ''
      const loadImage = props && props.loadImage
      const alt = props && props.alt ? props.alt : ''
      const [src, setSrc] = React.useState(() => {
        if (attachment && loadImage && typeof loadImage.peek === 'function') {
          try { return loadImage.peek(attachment) || '' } catch { return '' }
        }
        return ''
      })
      const [failed, setFailed] = React.useState(false)

      React.useEffect(() => {
        let alive = true
        if (src) return () => { alive = false }
        if (!attachment || !loadImage) {
          if (fallbackSrc) setSrc(fallbackSrc)
          else setFailed(true)
          return () => { alive = false }
        }
        Promise.resolve().then(() => loadImage(attachment)).then((loaded) => {
          if (!alive) return
          if (loaded) setSrc(loaded)
          else if (fallbackSrc) setSrc(fallbackSrc)
          else setFailed(true)
        }).catch(() => {
          if (!alive) return
          if (fallbackSrc) setSrc(fallbackSrc)
          else setFailed(true)
        })
        return () => { alive = false }
      }, [src, attachment, loadImage, fallbackSrc])

      const emptyStyle = {
        marginTop: '8px', padding: '28px 12px', borderRadius: '10px',
        background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-secondary)',
        fontSize: '12px', textAlign: 'center',
      }
      if (failed) {
        return h('div', { style: emptyStyle }, uiLang === 'en' ? 'Image unavailable' : '图片无法显示')
      }
      if (!src) {
        return h('div', { style: emptyStyle }, uiLang === 'en' ? 'Loading image…' : '正在加载图片…')
      }
      return h('a', {
        href: src, target: '_blank', rel: 'noreferrer',
        style: { display: 'block', marginTop: '8px', lineHeight: 0 },
      }, h('img', {
        src,
        alt: alt || (uiLang === 'en' ? 'Tela generated image' : 'Tela 生成的图片'),
        style: {
          display: 'block', maxWidth: '100%', height: 'auto', maxHeight: '560px',
          borderRadius: '10px', background: 'var(--dsw-alias-bg-base)',
        },
        onError: () => {
          if (fallbackSrc && src !== fallbackSrc) setSrc(fallbackSrc)
          else setFailed(true)
        },
      }))
    }

    function TelaImageToolView(props) {
      useUiLang()
      const phase = props && props.phase
      const block = props && props.block
      const isEdit = props && props.toolName === 'tela_edit_image'
      const title = uiLang === 'en'
        ? (isEdit ? 'Tela image edit' : 'Tela image generation')
        : (isEdit ? 'Tela 改图' : 'Tela 生图')
      const result = phase === 'result' ? block : null
      const content = result && Array.isArray(result.content) ? result.content : []
      const imageParts = []
      const textParts = []
      for (const part of content) {
        if (!part) continue
        if (part.type === 'image' && part.attachment) imageParts.push(part.attachment)
        else if (part.type === 'text' && typeof part.text === 'string') textParts.push(part.text)
      }
      const meta = result && result.meta && typeof result.meta === 'object' ? result.meta : null
      const metaImages = meta && Array.isArray(meta.images)
        ? meta.images.filter((item) => item && typeof item.path === 'string')
        : []
      const summary = textParts.join('\n')
        || (meta && typeof meta.summary === 'string' ? meta.summary : '')
        || (result && typeof result.error === 'string' ? result.error : '')
      const isError = phase === 'result' && Boolean(result && result.isError)
      const body = []

      if (phase === 'result') {
        if (isError) {
          body.push(h('div', {
            key: 'error',
            style: {
              padding: '10px 0 0', color: 'var(--dsw-alias-state-error-primary)',
              fontSize: '12px', lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
            },
          }, summary || (uiLang === 'en' ? 'Image tool failed' : '图片工具执行失败')))
        } else {
          const count = Math.max(imageParts.length, metaImages.length)
          if (count > 0) {
            const tiles = []
            for (let index = 0; index < count; index += 1) {
              const attachment = imageParts[index]
              const metaImage = metaImages[index] || null
              tiles.push(h(TelaToolImage, {
                key: 'tela-image-' + index,
                attachment,
                fallbackSrc: metaImage && metaImage.path ? telaToolImageUrl(metaImage.path) : '',
                loadImage: props.loadImage,
                alt: (metaImage && metaImage.name) || '',
              }))
            }
            body.push(h('div', { key: 'images', style: { display: 'flex', flexDirection: 'column' } }, tiles))
          }
          if (summary) {
            body.push(h('div', {
              key: 'summary',
              style: {
                marginTop: '8px', color: 'var(--dsw-alias-label-secondary)',
                fontSize: '12px', lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere',
              },
            }, summary))
          }
          if (!body.length) {
            body.push(h('div', {
              key: 'empty',
              style: { paddingTop: '8px', color: 'var(--dsw-alias-label-secondary)', fontSize: '12px' },
            }, uiLang === 'en' ? 'No result returned' : '没有返回结果'))
          }
        }
      }

      const statusText = phase !== 'result'
        ? (uiLang === 'en' ? 'Generating…' : '正在生成…')
        : (isError ? (uiLang === 'en' ? 'Failed' : '失败') : '')
      const dotColor = phase !== 'result'
        ? 'var(--dsw-alias-state-idle-primary)'
        : (isError ? 'var(--dsw-alias-state-error-primary)' : 'var(--dsw-alias-state-success-primary)')
      return h('div', {
        role: 'group',
        'aria-label': title,
        style: {
          margin: '10px 0', maxWidth: '820px', overflow: 'hidden',
          border: '1px solid var(--dsw-alias-border-l1)', borderRadius: '14px',
          background: 'var(--dsw-alias-bg-layer-1)',
        },
      },
      h('div', {
        style: {
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '10px 12px', color: 'var(--dsw-alias-label-primary)',
          fontSize: '13px', lineHeight: 1.4,
        },
      },
      h('span', { 'aria-hidden': true, style: { width: '7px', height: '7px', borderRadius: '50%', background: dotColor, flex: '0 0 auto' } }),
      h('span', { style: { fontWeight: 600 } }, title),
      statusText ? h('span', { style: { color: dotColor, fontSize: '12px' } }, statusText) : null),
      body.length ? h('div', { style: { padding: '0 12px 12px' } }, body) : null)
    }

    function TelaImageToolsMarker() {
      useUiLang()
      const [info, setInfo] = React.useState(null)
      React.useEffect(() => {
        let alive = true
        const load = () => {
          Promise.resolve().then(() => call('GET', '/image-tools')).then((out) => {
            if (alive) setInfo(out && out.imageTools ? out.imageTools : null)
          }).catch(() => { /* keep the last known state */ })
        }
        load()
        const timer = setInterval(load, 15000)
        window.addEventListener('focus', load)
        window.addEventListener(TELA_IMAGE_TOOLS_EVENT, load)
        return () => {
          alive = false
          clearInterval(timer)
          window.removeEventListener('focus', load)
          window.removeEventListener(TELA_IMAGE_TOOLS_EVENT, load)
        }
      }, [])
      if (!info || !info.anomaly) return null
      const error = info.error || (uiLang === 'en' ? 'configuration error' : '配置异常')
      const open = () => {
        try {
          const right = clientCtx && (clientCtx.sidebarRight || clientCtx.get('sidebarRight'))
          if (right && typeof right.openTab === 'function') right.openTab(WORKBENCH_KIND)
        } catch (error) {
          console.error('[tela-workbench] open failed:', error && error.message)
        }
      }
      const prefix = uiLang === 'en'
        ? 'DSH local image generation / editing capability: '
        : 'DSH 本地生图 / 改图能力：'
      const suffix = uiLang === 'en' ? ' · Open' : ' · 查看'
      const title = uiLang === 'en'
        ? 'Tela Workbench image tools: ' + (info.errorDetail || error) + ' Click to open Tela Workbench; the switch is at the right of the hardware status row.'
        : 'Tela 工作台生图 / 改图能力：' + (info.errorDetail || error) + '点击打开 Tela 工作台；开关在顶部显存 / GPU 状态行右侧。'
      return h('div', {
        style: { display: 'flex', justifyContent: 'flex-start', padding: '4px 2px 0' },
      }, h('button', {
        type: 'button',
        onClick: open,
        title,
        style: {
          display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: '100%',
          padding: '3px 10px', borderRadius: 999, cursor: 'pointer',
          border: '1px solid color-mix(in srgb, ' + c.warn + ' 55%, transparent)',
          background: 'color-mix(in srgb, ' + c.warn + ' 12%, transparent)',
          color: c.warn, fontSize: 11.5, lineHeight: 1.5, textAlign: 'left',
          whiteSpace: 'normal',
        },
      },
      h('span', {
        'aria-hidden': true,
        style: { width: 6, height: 6, borderRadius: '50%', background: c.warn, flex: '0 0 auto' },
      }),
      h('span', null, prefix + error + suffix)))
    }

    return {
      inject: ['slots', 'sidebarRight', 'sidebarRightTabs'],
      apply(ctx) {
        clientCtx = ctx
        ensureStyles()

        // The workbench also lives in the right sidebar, so it can sit beside the
        // conversation where the script is being written. A page tab needs a
        // mounted Session, which is exactly what this arrangement provides.
        const rightTabs = ctx.sidebarRightTabs || ctx.get('sidebarRightTabs')
        if (rightTabs && typeof rightTabs.register === 'function') {
          ctx.effect(() => {
            const offs = []
            try {
              offs.push(rightTabs.register({
                id: WORKBENCH_TAB_ID,
                kind: WORKBENCH_KIND,
                title: brandTitle,
                keepMounted: true,
                guide: [{
                  order: 30,
                  title: brandTitle,
                  description: brandDescription,
                }],
              }))
            } catch (error) {
              console.error('[tela-workbench] sidebar type failed:', error && error.message)
            }
            try {
              offs.push(ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
                name: 'sidebar.right.pane.tab', key: WORKBENCH_TAB_ID,
              }, PanelSafe)))
            } catch (error) {
              console.error('[tela-workbench] sidebar body failed:', error && error.message)
            }
            return () => {
              for (const off of offs) {
                try { off() } catch { /* already disposed */ }
              }
            }
          }, 'tela-workbench: sidebar workbench tab')
        }

        // A one-click entry in the conversation header, so the workbench can be
        // opened beside the script without hunting through the guide.
        try {
          ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
            name: 'conversation.session.header.utilities',
            id: 'tela-workbench-open',
            order: 60,
            label: brandTitle,
          }, OpenInSidebar))
        } catch (error) {
          console.error('[tela-workbench] header entry failed:', error && error.message)
        }


        // `main` and `sidebar.panellist` are declared lazily by the layout
        // owner, so a bare register() at apply time is silently dropped;
        // ctx.slots.inject(name, () => register(...)) is the supported form.
        ctx.effect(() => {
          const offs = []
          try {
            offs.push(ctx.slots.inject('main', () => ctx.slots.register({
              name: 'main', key: PANEL_ID,
            }, PanelSafe)))
          } catch (error) {
            console.error('[tela-workbench] main panel registration failed:', error && error.message)
          }
          try {
            offs.push(ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
              name: 'sidebar.panellist', id: PANEL_ID, order: 6, label: 'Tela',
            }, Icon)))
          } catch (error) {
            console.error('[tela-workbench] sidebar row registration failed:', error && error.message)
          }
          return () => {
            for (const off of offs) {
              if (typeof off !== 'function') continue
              try { off() } catch { /* already disposed */ }
            }
          }
        }, 'tela-workbench: panel + sidebar row')

        // The abnormal-capability marker sits below the composer. It is
        // intentionally silent for the normal defaults (off or ready).
        ctx.effect(() => {
          const offs = []
          try {
            offs.push(ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
              name: 'conversation.composer.dock',
              id: 'tela-image-tools-status',
              order: 2,
            }, TelaImageToolsMarker)))
          } catch (error) {
            console.error('[tela-workbench] composer image tool status failed:', error && error.message)
          }
          return () => {
            for (const off of offs) {
              if (typeof off !== 'function') continue
              try { off() } catch { /* already disposed */ }
            }
          }
        }, 'tela-workbench: composer image tool status')

        // Show images returned by the two chat tools. The keyed view replaces
        // the generic tool card for these tool names only.
        ctx.effect(() => {
          const offs = []
          for (const key of ['tela_generate_image', 'tela_edit_image']) {
            try {
              offs.push(ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
                name: 'tool.call.toolview', key,
              }, TelaImageToolView)))
            } catch (error) {
              console.error('[tela-workbench] image tool view failed:', error && error.message)
            }
          }
          return () => {
            for (const off of offs) {
              if (typeof off !== 'function') continue
              try { off() } catch { /* already disposed */ }
            }
          }
        }, 'tela-workbench: image tool views')
      },
    }
  },
})
