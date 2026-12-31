/**
 * dsh-tela — Host half.
 *
 * Owns exactly three things, because the engine already owns the rest:
 *   1. the `tela serve` process (weights stay warm between jobs),
 *   2. the keyframe job queue (tela serializes GPU work itself),
 *   3. the local output folder.
 *
 * Node builtins only. The panel talks to these routes under /api/tela-workbench.
 */
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFile, createReadStream, createWriteStream, existsSync, promises as fsp } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import {
  parseRemakeJson,
  readRemakeSkills,
  remakePlanSystem,
  validateRemakePlan,
  remakeWriterSystem,
  remakeWriterTaskText,
  validateRemakeSections,
  renderRemakeSections,
} from './remake-harness.js'
import { formatFl2vaTimeline } from './prompt-format.js'
import { buildWindowOptionList } from './window-options.js'
import {
  earlyStopPageSupported,
  earlyStopPlanFor,
  earlyStopUsesReferenceAudio,
} from './early-stop.js'
import {
  COMPOSE2VA_TURBO_PARAMS,
  compose2vaKeyframeLabelPlan,
  compose2vaPromptSystem,
  compose2vaPromptPipeline,
  compose2vaTelaVersionMessage,
} from './compose2va.js'
import {
  parseStoryboardJson,
  validateStoryboardPlan,
  validateStoryboardPromptFormats,
  sanitizeStoryboardStyleExtra,
} from './storyboard-harness.js'

const runOnce = promisify(execFile)
const IS_WIN = process.platform === 'win32'
const TELA_BIN_NAME = IS_WIN ? 'tela.exe' : 'tela'
const FFMPEG_BIN_NAME = IS_WIN ? 'ffmpeg.exe' : 'ffmpeg'
const FFPROBE_BIN_NAME = IS_WIN ? 'ffprobe.exe' : 'ffprobe'

export const name = 'dsh-tela'

const TELA_EXE = process.env.TELA_WORKBENCH_EXE || ''
const MODEL_ROOT = process.env.TELA_WORKBENCH_MODELS || path.join(os.homedir(), '.tela', 'models')
const PRESET_FILE = process.env.TELA_WORKBENCH_PRESET || ''
const TEXT_ENCODER = process.env.TELA_WORKBENCH_TEXT_ENCODER || ''
let SPILL_DIR = process.env.TELA_WORKBENCH_SPILL || ''
let CACHE_DIR = process.env.TELA_WORKBENCH_CACHE || ''
let OUTPUT_DIR = process.env.TELA_WORKBENCH_OUTPUT || ''
let INPUT_DIR = process.env.TELA_WORKBENCH_INPUT || ''
const PORT = Number(process.env.TELA_WORKBENCH_PORT || 8765)
const BASE = `http://127.0.0.1:${PORT}`
const ROUTE = '/api/tela-workbench'
const LOG_LIMIT = 600
let DIAG_FILE = process.env.TELA_WORKBENCH_LOG || ''
const RELEASE_API = 'https://api.github.com/repos/sfumato-ai/tela/releases/latest'
const NPM_REGISTRY = 'https://registry.npmjs.org'
// Tried before the official GitHub asset when the release API supplies a
// SHA-256 digest. Some networks get only a few KB/s from GitHub's asset CDN;
// every mirror still has to match the official digest before unpacking.
const TELA_DOWNLOAD_MIRRORS = [
  'https://gh-proxy.com/',
  'https://ghproxy.net/',
]
const TELA_DOWNLOAD_CHUNKS = 24
let FFPROBE = process.env.TELA_FFPROBE || FFPROBE_BIN_NAME
let FFMPEG = process.env.TELA_FFMPEG || FFMPEG_BIN_NAME
let INDEX_FILE = process.env.TELA_WORKBENCH_INDEX || ''
const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))

// Tela treats blank, "0", "-1", and "random" as fresh random seeds; only a
// positive integer is deterministic. Draw a concrete seed for random requests
// so job records and the two early-stop passes stay linked.
function resolveTelaSeed(value) {
  const raw = value === undefined || value === null ? '' : String(value).trim()
  if (!raw || raw === '0' || raw === '-1' || raw.toLowerCase() === 'random') {
    return { random: true, seed: String(Math.floor(Math.random() * 2147483646) + 1) }
  }
  if (!/^[1-9]\d*$/.test(raw)) return null
  return { random: false, seed: raw }
}

// Resolved paths: user settings (profile config) override env, then discovery.
// `childEnv()` and the preset scanner read this instead of the raw constants.
const paths = { models: '', comfy: '', text: '' }


// Keep working files next to the chosen tela install (the same drive the user
// picked), falling back to the profile only when tela has not been located.
function applyProfileDirs() {
  const exe = detection.exe || TELA_EXE
  const installBase = exe ? path.dirname(path.dirname(exe)) : ''
  const dir = profileDir()
  // On Windows the working folders live beside the chosen install (same drive).
  // On Linux installs usually sit in /usr/local, so keep mutable state in the
  // profile directory instead of trying to write next to a system binary.
  const base = IS_WIN
    ? (installBase || (dir ? path.join(dir, 'tela-workbench') : ''))
    : (dir ? path.join(dir, 'tela-workbench') : (installBase || ''))
  if (!base) return
  if (!process.env.TELA_WORKBENCH_CACHE) CACHE_DIR = path.join(base, 'cache')
  if (!process.env.TELA_WORKBENCH_SPILL) SPILL_DIR = path.join(CACHE_DIR, 'spill')
  if (!process.env.TELA_WORKBENCH_OUTPUT) OUTPUT_DIR = path.join(base, 'output')
  if (!process.env.TELA_WORKBENCH_INPUT) INPUT_DIR = path.join(base, 'input')
  if (!process.env.TELA_WORKBENCH_LOG) DIAG_FILE = path.join(base, 'tela-workbench.log')
  if (!process.env.TELA_WORKBENCH_INDEX) INDEX_FILE = path.join(base, 'library.json')
}
function firstExisting(candidates) {
  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate
  }
  return ''
}

function whichSync(name) {
  if (!name) return ''
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue
    const candidate = path.join(dir, name)
    if (existsSync(candidate)) return candidate
  }
  return ''
}


// Find an H3 text encoder inside model roots (ComfyUI keeps them in nested
// folders, which tela does not scan itself).
async function findTextEncoderFile() {
  const roots = [paths.models, paths.comfy].filter(Boolean)
  for (const root of roots) {
    const files = []
    for (const sub of ['text_encoders', 'clip']) {
      await walkSafetensors(path.join(root, sub), files)
    }
    for (const file of files) {
      const name = path.basename(file).toLowerCase()
      if (!/qwen3vl_32b/i.test(name)) continue
      if (/gemma|qwen3\.5|qwen35/i.test(name)) continue
      return file
    }
  }
  return ''
}
async function refreshPaths() {
  applyProfileDirs()
  try { await fsp.mkdir(path.dirname(DIAG_FILE), { recursive: true }) } catch { /* best effort */ }
  // Create the working folders up front: the first thing a fresh panel does is
  // "open output folder", and that must work before the first render.
  const workingDirs = [OUTPUT_DIR, INPUT_DIR, SPILL_DIR, CACHE_DIR]
  if (OUTPUT_DIR) workingDirs.push(videoOutputDir(), imageOutputDir())
  for (const dir of workingDirs) {
    if (!dir) continue
    try { await fsp.mkdir(dir, { recursive: true }) } catch { /* best effort */ }
  }
  const config = await readConfig()
  // Default model dir: next to the tela install so it stays on the same drive
  // the user picked (e.g. D:\Tela\model). ~/.tela/models is only the fallback
  // when tela itself has not been located yet.
  const installRoot = detection.exe ? path.dirname(path.dirname(detection.exe)) : ''
  const defaultModelDir = IS_WIN && installRoot
    ? path.join(installRoot, 'model')
    : path.join(os.homedir(), '.tela', 'models')
  paths.models = detection.exe
    ? (config.modelsDir
      || (process.env.TELA_MODELS && existsSync(process.env.TELA_MODELS) ? process.env.TELA_MODELS : '')
      || firstExisting([
        installRoot ? path.join(installRoot, 'model') : '',
        installRoot ? path.join(installRoot, 'models') : '',
        path.join(os.homedir(), '.tela', 'models'),
        MODEL_ROOT,
      ])
      || defaultModelDir)
    : ''
  paths.comfy = config.comfyDir
    || (process.env.COMFYUI_MODELS && process.env.COMFYUI_MODELS !== 'none' ? process.env.COMFYUI_MODELS : '')
    || firstExisting([
      path.join(os.homedir(), 'ComfyUI', 'models'),
    ])
  paths.text = config.textEncoder
    || process.env.TELA_WORKBENCH_TEXT_ENCODER
    || (TEXT_ENCODER && existsSync(TEXT_ENCODER) ? TEXT_ENCODER : '')
    || await findTextEncoderFile().catch(() => '')
  // Fresh users should see the folders the warnings tell them to use.
  if (detection.exe && paths.models) {
    for (const sub of ['vae', 'text_encoders', 'upscale_models']) {
      try { await fsp.mkdir(path.join(paths.models, sub), { recursive: true }) } catch { /* best effort */ }
    }
  }
}

// The profile directory is not exported as an env var to the Host process; it is
// recovered from `profileContext.overlayPaths` at apply time. Everything below
// resolves lazily so ordering never matters.
let profileDirCache = ''
function profileDir() {
  return process.env.DSH_PROFILE_DIR || profileDirCache || ''
}

// Discovery order: the env var (tools and tests have it), then the profile whose
// overlay actually references this plugin, then the most recently written one.
// The Host process exports none of this, which is why a probe is not enough.
let profileDirProbe = null
async function ensureProfileDir() {
  if (process.env.DSH_PROFILE_DIR) return process.env.DSH_PROFILE_DIR
  if (profileDirCache) return profileDirCache
  if (profileDirProbe) return profileDirProbe
  profileDirProbe = (async () => {
    const root = path.join(os.homedir(), '.dsh', 'profiles')
    let entries = []
    try { entries = await fsp.readdir(root, { withFileTypes: true }) } catch { return '' }
    let fallback = ''
    let fallbackMtime = 0
    for (const entry of entries) {
      if (!entry.isDirectory()) continue
      const patch = path.join(root, entry.name, 'cordis.patch.yml')
      let text = ''
      try { text = await fsp.readFile(patch, 'utf8') } catch { continue }
      const stats = await fsp.stat(patch).catch(() => null)
      const mtime = stats ? stats.mtimeMs : 0
      if (/tela-workbench/.test(text)) {
        profileDirCache = path.dirname(patch)
        diag(`profile dir from overlay: ${profileDirCache}`)
        return profileDirCache
      }
      if (mtime > fallbackMtime) { fallbackMtime = mtime; fallback = path.dirname(patch) }
    }
    profileDirCache = fallback
    if (fallback) diag(`profile dir fallback: ${fallback}`)
    return fallback
  })()
  return profileDirProbe
}
function configPath() {
  const dir = profileDir()
  return dir ? path.join(dir, 'tela-workbench.json') : ''
}
function promptProfilesPath() {
  const dir = profileDir()
  return dir ? path.join(dir, 'tela-prompt-profiles.json') : ''
}
// User presets live next to the plugin config so a plugin update never touches
// them. Anything dropped here shows up in the picker on the next load.
function userPresetsDir() {
  const dir = profileDir()
  return dir ? path.join(dir, 'tela-presets') : ''
}

const engine = {
  child: null, status: 'stopped', startedAt: 0, readyAt: 0, log: [], error: null,
  // `parked` means the process is alive but its VRAM was returned to the system
  // through POST /free; the next render restores it in under a second.
  parked: false,
  // `adopted` means the process was found already running (left by a previous
  // DSH) instead of spawned here, so it has no child handle.
  adopted: false,
  // What the running process was actually started with.
  session: {
    preset: '', checkpoint: '', pipeline: 'unknown', pageId: '', versionId: '',
    versionName: '', kind: '', fingerprint: '', startedAt: 0, served: '',
  },
}

// Idle policy: heartbeats do not count as activity, jobs always win.
const IDLE_FREE_MIN = Number(process.env.TELA_WORKBENCH_IDLE_FREE_MIN ?? 10)
const IDLE_STOP_MIN = Number(process.env.TELA_WORKBENCH_IDLE_STOP_MIN ?? 60)
let lastAction = Date.now()

// --- live state stream -----------------------------------------------------
// The panel subscribes once and receives pushes; it never polls. Frames carry
// only what changes often (engine status + job progress); the heavier lists still
// come from /state when something actually happens.
const sseClients = new Set()
let lastPushed = ''

// Machine telemetry for the strip at the top of the panel. nvidia-smi is a
// process spawn, so it is throttled and only sampled while someone is watching.
let sysCache = { at: 0, value: null }

async function sampleSystem() {
  if (Date.now() - sysCache.at < 3000 && sysCache.value) return sysCache.value
  const value = {
    ramTotalMB: Math.round(os.totalmem() / 1048576),
    ramFreeMB: Math.round(os.freemem() / 1048576),
    vramTotalMB: null, vramUsedMB: null, gpuUtil: null, gpuTempC: null, gpuName: '',
  }
  const readNvidia = async (command) => {
    const { stdout } = await runOnce(command, [
      '--query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total,name',
      '--format=csv,noheader,nounits',
    ], { timeout: 5000 })
    const first = String(stdout).trim().split(/\r?\n/)[0] || ''
    const parts = first.split(',').map((part) => part.trim())
    if (parts.length < 4) return false
    value.gpuUtil = Number(parts[0])
    value.gpuTempC = Number(parts[1])
    value.vramUsedMB = Number(parts[2])
    value.vramTotalMB = Number(parts[3])
    value.gpuName = parts.slice(4).join(', ')
    return true
  }
  if (IS_WIN) {
    try { await readNvidia('nvidia-smi.exe') } catch { /* no NVIDIA driver: RAM only */ }
  } else {
    let sampled = false
    try { sampled = await readNvidia('nvidia-smi') } catch { /* no NVIDIA tool */ }
    if (!sampled) {
      for (const command of ['/opt/rocm/bin/amd-smi', 'amd-smi']) {
        try {
          const { stdout } = await runOnce(command, ['metric', '--json'], { timeout: 5000 })
          const data = JSON.parse(stdout)
          const gpu = Array.isArray(data.gpu_data) ? data.gpu_data[0] : null
          if (!gpu) continue
          const metric = (item) => {
            const raw = item && typeof item === 'object' ? item.value : item
            const number = Number(raw)
            return Number.isFinite(number) ? number : null
          }
          value.gpuUtil = metric(gpu.usage && gpu.usage.gfx_activity)
          value.gpuTempC = metric(gpu.temperature && gpu.temperature.edge)
          value.vramUsedMB = metric(gpu.mem_usage && gpu.mem_usage.used_vram)
          value.vramTotalMB = metric(gpu.mem_usage && gpu.mem_usage.total_vram)
          value.gpuName = 'AMD GPU ' + (gpu.gpu ?? 0)
          break
        } catch { /* try the next telemetry tool */ }
      }
    }
  }
  sysCache = { at: Date.now(), value }
  return value
}

function quickState() {
  return {
    engine: {
      status: engine.status,
      parked: Boolean(engine.parked),
      running: Boolean(engine.child || engine.adopted),
      readyAt: engine.readyAt,
      // The page's event handler only merges this frame, so anything it must
      // redraw live (installer progress, exe detection) has to be in here.
      install: {
        running: telaInstall.running, stage: telaInstall.stage, percent: telaInstall.percent,
        received: telaInstall.received, total: telaInstall.total, asset: telaInstall.asset,
        version: telaInstall.version, error: telaInstall.error, finishedAt: telaInstall.finishedAt,
      },
      ffmpegInstall: {
        running: ffmpegInstall.running, stage: ffmpegInstall.stage, percent: ffmpegInstall.percent,
        received: ffmpegInstall.received, total: ffmpegInstall.total, error: ffmpegInstall.error,
        finishedAt: ffmpegInstall.finishedAt,
      },
      detected: detectionSummary(),
    },
    jobs: [...jobs.values()].filter((job) => !job.hidden).map((job) => ({
      id: job.id,
      status: (job.snapshot && job.snapshot.status) || 'queued',
      progress: (job.snapshot && job.snapshot.progress) ?? 0,
      elapsed: (job.snapshot && job.snapshot.elapsed_s) ?? 0,
      error: (job.snapshot && job.snapshot.error) || null,
      savedTo: job.savedTo,
      kind: job.kind || '',
      earlyStop: job.earlyStop || null,
      pass: job.pass || 0,
      previewReady: Boolean(job.previewReady),
      shotsCount: job.shotsCount || 0,
      storyboardPipeline: job.storyboardPipeline || '',
    })),
    imageBusy: imageWork > 0,
    imageTools: imageToolsSnapshot(),
    at: Date.now(),
    sys: sysCache.value,
    upscales: upscaleSnapshot(),
  }
}

function pushState(force) {
  if (!sseClients.size) return
  const payload = quickState()
  const text = JSON.stringify(payload)
  if (!force && text === lastPushed) return
  lastPushed = text
  const frame = `data: ${text}\n\n`
  for (const client of sseClients) {
    try { client.write(frame) } catch { sseClients.delete(client) }
  }
}

async function idleTick() {
  if (!engine.child) return
  const unfinished = [...jobs.values()].some((job) => {
    const state = job.snapshot && job.snapshot.status
    return state !== 'completed' && state !== 'failed'
  })
  if (unfinished) return
  const idleMinutes = (Date.now() - lastAction) / 60000
  if (!engine.parked && IDLE_FREE_MIN > 0 && idleMinutes >= IDLE_FREE_MIN) {
    try {
      await fetch(`${BASE}/free`, { method: 'POST', signal: AbortSignal.timeout(20000) })
      engine.parked = true
      pushState(true)
      diag(`idle ${IDLE_FREE_MIN}m: freed VRAM (process kept)`)
    } catch (error) {
      diag(`idle free failed: ${String((error && error.message) || error)}`)
    }
  }
  if (IDLE_STOP_MIN > 0 && idleMinutes >= IDLE_STOP_MIN) {
    diag(`idle ${IDLE_STOP_MIN}m: stopping engine`)
    await stopEngine().catch(() => undefined)
  }
}
  const jobs = new Map()
  // Synchronous image requests do not create a video job, but they still own
  // the engine: keep model switching and shutdown blocked until they finish.
  let imageWork = 0
let installedVersionCache = null

// Written next to the engine, so a failure survives the page that produced it.
function diag(line) {
  try {
    appendFile(DIAG_FILE, `${new Date().toISOString()} ${line}\n`, () => undefined)
  } catch { /* diagnostics never break the request */ }
}

function pushLog(text) {
  for (const line of String(text).split(/\r?\n/)) {
    if (line.trim()) engine.log.push(line)
  }
  if (engine.log.length > LOG_LIMIT) engine.log.splice(0, engine.log.length - LOG_LIMIT)
}

function childEnv(extraEnv) {
  const env = {
    ...process.env,
    TELA_MODELS: paths.models || MODEL_ROOT,
    // Only point tela at ComfyUI when we actually know a directory; otherwise
    // leave tela's own fallback alone instead of forcing it off.
    ...(paths.comfy ? { COMFYUI_MODELS: paths.comfy } : {}),
    // Keep tela's own prompt/quant/spill cache on the same drive as the install
    // instead of defaulting to ~/.cache/tela on C.
    ...(CACHE_DIR ? { TELA_CACHE: CACHE_DIR } : {}),
    TELA_SPILL_DIR: SPILL_DIR,
    NO_COLOR: '1',
  }
  // tela 0.5.x finds ffmpeg/ffprobe through PATH on Windows (even its own bin
  // folder is not enough). Put the tela bin folder first so the binaries our
  // installer drops there are visible to `serve` and `render`.
  const exe = detection.exe || TELA_EXE
  const binDir = exe ? path.dirname(exe) : ''
  if (binDir) {
    const current = env.PATH || env.Path || ''
    delete env.Path
    env.PATH = current ? binDir + path.delimiter + current : binDir
  }
  // One process may need a different ComfyUI root than the one found during
  // startup (currently the latent upscaler lives under a ComfyUI models tree).
  Object.assign(env, extraEnv || {})
  return env
}

// Kill whatever is listening on our port. Windows has no parent-child kill here:
// an engine left behind by a previous DSH process has no handle to call.
async function linuxListenerPids(port) {
  const hexPort = Number(port).toString(16).toUpperCase().padStart(4, '0')
  const inodes = new Set()
  for (const file of ['/proc/net/tcp', '/proc/net/tcp6']) {
    let text = ''
    try { text = await fsp.readFile(file, 'utf8') } catch { continue }
    for (const line of text.split('\n').slice(1)) {
      const cols = line.trim().split(/\s+/)
      if (cols.length < 10) continue
      const local = cols[1] || ''
      const state = cols[3] || ''
      const inode = cols[9]
      if (state !== '0A') continue
      if (local.split(':')[1] !== hexPort) continue
      if (inode && inode !== '0') inodes.add(inode)
    }
  }
  if (!inodes.size) return []
  let entries = []
  try { entries = await fsp.readdir('/proc') } catch { return null }
  const pids = new Set()
  for (const name of entries) {
    if (!/^\d+$/.test(name)) continue
    const fdDir = '/proc/' + name + '/fd'
    let fds = []
    try { fds = await fsp.readdir(fdDir) } catch { continue }
    for (const fd of fds) {
      let target = ''
      try { target = await fsp.readlink(path.join(fdDir, fd)) } catch { continue }
      const match = /^socket:\[(\d+)\]$/.exec(target)
      if (match && inodes.has(match[1])) {
        pids.add(name)
        break
      }
    }
  }
  return [...pids]
}

async function listenerPids(port) {
  if (!IS_WIN) return await linuxListenerPids(port)
  try {
    const { stdout } = await runOnce('netstat.exe', ['-ano', '-p', 'TCP'], { timeout: 15000 })
    const pids = new Set()
    for (const line of String(stdout).split(/\r?\n/)) {
      if (!/LISTENING/i.test(line)) continue
      if (!new RegExp('[:.]' + port + '\\s').test(line)) continue
      const pid = line.trim().split(/\s+/).pop()
      if (/^\d+$/.test(pid) && pid !== '0') pids.add(pid)
    }
    return [...pids]
  } catch {
    return null
  }
}

async function killByPort(port) {
  const pids = (await listenerPids(port)) || []
  for (const pid of pids) {
    if (IS_WIN) {
      await runOnce('taskkill.exe', ['/PID', pid, '/F'], { timeout: 10000 }).catch(() => undefined)
    } else {
      try { process.kill(Number(pid), 'SIGKILL') } catch { /* already gone */ }
    }
  }
  return pids
}

async function waitForPortFree(port, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const pids = await listenerPids(port)
    if (!pids || pids.length === 0) return true
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  return false
}

function waitForChildExit(child, timeoutMs = 15000) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true)
  return new Promise((resolve) => {
    let done = false
    let timer = null
    const finish = (ok) => {
      if (done) return
      done = true
      if (timer) clearTimeout(timer)
      child.removeListener('exit', onExit)
      resolve(ok)
    }
    const onExit = () => finish(true)
    child.once('exit', onExit)
    timer = setTimeout(() => finish(child.exitCode !== null || child.signalCode !== null), timeoutMs)
  })
}

function isTelaHealth(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value)
    && typeof value.ready === 'boolean'
    && typeof value.version === 'string'
    && typeof value.abi_version === 'number')
}

async function health() {
  try {
    const res = await fetch(`${BASE}/health`, { signal: AbortSignal.timeout(2500) })
    if (!res.ok) return null
    const data = await res.json()
    // Another local service may also answer /health. Treat the Tela-specific
    // shape as the identity check before ever adopting or killing a port owner.
    return isTelaHealth(data) ? data : null
  } catch {
    return null
  }
}

async function waitReady(expectedChild = null, timeoutMs = 180000) {
  const started = Date.now()
  const assertChild = () => {
    if (!engine.child || (expectedChild && engine.child !== expectedChild)
      || (expectedChild && (expectedChild.exitCode !== null || expectedChild.signalCode !== null))) {
      throw new Error(engine.error || 'engine process exited before it became ready')
    }
  }
  while (Date.now() - started < timeoutMs) {
    assertChild()
    const snapshot = await health()
    // A slow /health response must not make a process that died meanwhile look ready.
    assertChild()
    if (snapshot && snapshot.ready) {
      if (expectedChild && expectedChild.pid) {
        const pids = await listenerPids(PORT)
        // netstat can be unavailable in a stripped environment; only enforce a
        // positive mismatch. This catches a different tela process owning the port.
        if (pids && pids.length && !pids.includes(String(expectedChild.pid))) {
          throw new Error('the port is served by another tela process (pid ' + pids.join(',') + ')')
        }
        assertChild()
      }
      engine.status = 'ready'
      engine.readyAt = Date.now()
      pushLog(`[engine] ready (${snapshot.version}) in ${Math.round((engine.readyAt - engine.startedAt) / 1000)}s`)
      return { status: 'ready', health: snapshot }
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  engine.status = 'error'
  engine.error = 'engine did not become ready'
  throw new Error(engine.error)
}

// Tela 0.6.2/0.6.3 serve has a host-RAM ledger bug (upstream tela#635): the
// first request that reads an image or frame reports "0.00 GiB headroom" until
// one text-only video job refreshes the ledger. Compose2VA always reads
// keyframes/references, so run a tiny text-only warm-up once per serve process.
let serveWarmupPromise = null

async function warmServeHostMemory(expectedChild = null) {
  const form = new FormData()
  form.set('prompt', 'A quiet empty room.')
  form.set('size', '256x256')
  form.set('frames', '5')
  form.set('seed', '7')
  form.set('options', JSON.stringify(['audio=none']))
  const res = await fetch(`${BASE}/v1/videos`, { method: 'POST', body: form })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(payload?.error?.message || `HTTP ${res.status}`)
  const id = payload && payload.id
  if (!id) throw new Error('warm-up job id missing')
  const deadline = Date.now() + 120000
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    if (expectedChild && (expectedChild.exitCode !== null || expectedChild.signalCode !== null)) {
      throw new Error('engine exited during warm-up')
    }
    const poll = await fetch(`${BASE}/v1/videos/${encodeURIComponent(id)}`, {
      signal: AbortSignal.timeout(10000),
    })
    const job = await poll.json().catch(() => ({}))
    if (job.status === 'completed') {
      await fetch(`${BASE}/v1/videos/${encodeURIComponent(id)}`, { method: 'DELETE' })
        .catch(() => undefined)
      return true
    }
    if (job.status === 'failed' || job.status === 'cancelled') {
      throw new Error((job.error && job.error.message) || ('warm-up ' + job.status))
    }
  }
  throw new Error('warm-up did not finish within 120s')
}

// Presets: the plugin ships quickstart (official INT4) and a ComfyUI example;
// tela's own preset folder is listed too. The picked one is remembered.
// A filename alone says nothing. Read the preset and summarise what it will
// actually load: pipeline, precision, and whether a distillation LoRA is used.
async function describePreset(file) {
  try {
    const text = (await fsp.readFile(file, 'utf8')).replace(/^\uFEFF/, '')
    const map = {}
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const index = trimmed.indexOf('=')
      if (index < 0) continue
      map[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim()
    }
    const checkpoint = map.checkpoint || ''
    const lora = map.lora || ''
    // A preset may name itself in Chinese via a leading `# 名称: ...` comment, so
    // the picker can stay readable while the filename stays ASCII.
    const titleLine = text.split(/\r?\n/).find((line) => /^#\s*(名称|名字|title|name)\s*[:：=]/.test(line.trim()))
    const title = titleLine ? titleLine.replace(/^#\s*(名称|名字|title|name)\s*[:：=]\s*/i, '').trim() : ''
    // Absolute paths only work on the machine that wrote them.
    const localPath = /^[A-Za-z]:[\\/]/.test(checkpoint) || /^[A-Za-z]:[\\/]/.test(lora)
    const pipeline = /ref2va/i.test(checkpoint) ? 'Ref2VA' : (/fl2va/i.test(checkpoint) ? 'FL2VA' : 'Unknown')
    const precision = /int4|w4a8/i.test(checkpoint)
      ? 'INT4'
      : (/int8/i.test(checkpoint) ? 'INT8' : (/nvfp4/i.test(checkpoint) ? 'NVFP4' : '?'))
    // Step count: the filename wins when it says so, then the knots ladder, then
    // the known distillation families (pika ships 6-step, AnyFlow2 ships 4-step).
    let steps = '25 steps (base)'
    if (lora && !/^(none|off)$/i.test(lora)) {
      const named = /(\d+)step/i.exec(lora)
      const knots = String(map.knots || '').split(',').map((part) => part.trim()).filter(Boolean)
      if (named) steps = named[1] + ' steps'
      else if (knots.length > 1) steps = (knots.length - 1) + ' steps'
      else if (/pika/i.test(lora)) steps = '6 steps'
      else if (/anyflow2/i.test(lora)) steps = '4 steps'
      else steps = 'LoRA'
    }
    return {
      pipeline, precision, steps, title, localPath,
      summary: (title ? '' : pipeline + ' ' + precision + ' · ' + steps),
    }
  } catch {
    return {}
  }
}

async function listPresets() {
  const rows = []
  const scan = async (dir, source, prefix) => {
    let names = []
    try { names = await fsp.readdir(dir) } catch { return }
    for (const name of names) {
      if (!name.toLowerCase().endsWith('.txt')) continue
      if (prefix && !name.toLowerCase().startsWith(prefix)) {
        const known = Object.values(TARGET_PRESET_NAMES).some((names) => names.includes(name.toLowerCase()))
        if (!known) continue
      }
      const full = path.join(dir, name)
      rows.push({ name, path: full, source, ...(await describePreset(full)) })
    }
  }
  const userDir = userPresetsDir()
  if (userDir) await scan(userDir, 'custom')
  // Presets that live next to tela itself are picked up only when they carry our
  // dsh- names, so tela's own shipped presets never pollute the picker.
  const telaDir = telaPresetsDir()
  if (telaDir) await scan(telaDir, 'custom', 'dsh-')
  // tela's own presets are deliberately not listed: they are tuned for other
  // pipelines (Viggle, AnyFlow) and only made the picker look wrong. A preset
  // chosen from outside is still shown, because the select must match the value.
  const current = await resolvePreset()
  if (current && !rows.some((row) => row.path === current) && existsSync(current)) {
    rows.push({ name: path.basename(current), path: current, source: 'custom', ...(await describePreset(current)) })
  }
  // The same file can arrive twice (scan used backslashes, the stored config used
  // forward slashes); collapse those so the picker never lists one preset twice.
  const seen = new Set()
  return rows.filter((row) => {
    const key = String(row.path).toLowerCase().replace(/\//g, '\\')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// One fixed preset file per feature tab, so a page and its weights cannot drift
// apart. Order matters: tela's own folder first, then the profile folder.
const TARGET_PRESET_NAMES = {
  fl: ['dsh-fl2va.txt'],
  ref: ['dsh-ref2va.txt'],
  remake: ['dsh-viggle-swap.txt'],
  scene: ['dsh-viggle-edit.txt'],
}
const TARGET_LABELS = { fl: '首尾帧', ref: '参考图', remake: '人物替换', scene: '场景替换' }

function telaPresetsDir() {
  const exe = detection.exe || TELA_EXE
  return exe ? path.join(path.dirname(exe), '..', 'presets') : ''
}

async function resolveTargets() {
  const dirs = []
  const telaDir = telaPresetsDir()
  if (existsSync(telaDir)) dirs.push(telaDir)
  const userDir = userPresetsDir()
  if (userDir) dirs.push(userDir)
  const rows = []
  for (const id of ['fl', 'ref', 'remake', 'scene']) {
    let found = ''
    for (const name of TARGET_PRESET_NAMES[id]) {
      for (const dir of dirs) {
        const candidate = path.join(dir, name)
        if (existsSync(candidate)) { found = candidate; break }
      }
      if (found) break
    }
    rows.push({ id, label: TARGET_LABELS[id], preset: found, exists: Boolean(found) })
  }
  return rows
}
async function resolvePreset() {
  const config = await readConfig()
  // A saved preset must belong to the current tela install or the profile
  // folder; an old install path surviving on disk must not shadow a new one.
  const inside = (value, dir) => {
    if (!value || !dir) return false
    const full = path.resolve(value).toLowerCase()
    const base = path.resolve(dir).toLowerCase().replace(/[\\/]+$/, '')
    return full.startsWith(base + path.sep)
  }
  const allowed = (value) => Boolean(value) && existsSync(value)
    && (inside(value, telaPresetsDir()) || inside(value, userPresetsDir()))
  if (allowed(config.preset)) return config.preset
  const fromEnv = process.env.TELA_WORKBENCH_PRESET
  if (fromEnv && existsSync(fromEnv)) return fromEnv
  if (existsSync(PRESET_FILE)) return PRESET_FILE
  // No bundled presets any more: fall back to the first fixed target that
  // actually exists on disk.
  const targets = await resolveTargets()
  const first = targets.find((item) => item.exists)
  return first && first.preset ? first.preset : ''
}

// Finished jobs are downloaded automatically unless the user turns this off.
let autoSaveEnabled = true

// Resource caps are start-up flags, so they live in the profile config and take
// effect on the next engine start. `auto`/`100` mean "no cap".
// Tela accepts any `<N>gb`/`<N>mb` up to 1024 GiB, and GPU limits from 10% to 100%.
const MAX_VRAM_BUDGET_BYTES = 1024 * 1024 * 1024 * 1024

function normaliseVramBudget(value) {
  const text = String(value === undefined || value === null ? '' : value).trim().toLowerCase()
  if (!text || text === 'auto' || text === '0' || text === 'off' || text === 'none') return 'auto'
  const match = /^(\d+(?:\.\d+)?)(gib|gb|mib|mb)$/.exec(text)
  if (!match) return ''
  const amount = Number(match[1])
  if (!(Number.isFinite(amount) && amount > 0)) return ''
  const isMb = /(?:mib|mb)$/.test(match[2])
  const bytes = amount * (isMb ? 1024 * 1024 : 1024 * 1024 * 1024)
  if (!(bytes > 0 && bytes <= MAX_VRAM_BUDGET_BYTES)) return ''
  let numericText = match[1]
  if (numericText.includes('.')) numericText = numericText.replace(/0+$/, '').replace(/\.$/, '')
  numericText = numericText.replace(/^0+(?=\d)/, '')
  return numericText + (isMb ? 'mb' : 'gb')
}

function normaliseGpuLimit(value) {
  const text = String(value === undefined || value === null ? '' : value).trim().toLowerCase()
  if (text === 'off' || text === 'auto') return 100
  const numeric = text.replace(/%$/, '')
  const limit = Number(numeric)
  return Number.isInteger(limit) && limit >= 10 && limit <= 100 ? limit : null
}

async function resolveResources() {
  const config = await readConfig()
  const vramBudget = normaliseVramBudget(config.vramBudget) || 'auto'
  const gpuLimit = normaliseGpuLimit(config.gpuLimit)
  return { vramBudget, gpuLimit: gpuLimit === null ? 100 : gpuLimit }
}

async function writeRuntimePreset(pageId, version) {
  const dir = path.join(profileDir() ? path.join(profileDir(), 'tela-runtime') : path.join(os.tmpdir(), 'dsh-tela-runtime'))
  await fsp.mkdir(dir, { recursive: true })
  const safeId = String(version.id || 'version').replace(/[^A-Za-z0-9_.-]/g, '_')
  const file = path.join(dir, `${pageId}-${safeId}.txt`)
  const lines = [
    '# generated by dsh-tela; page=' + pageId + ' version=' + version.name,
    '# model paths are passed explicitly on the command line',
    'checkpoint=' + String(version.files.checkpoint || '').replace(/\r?\n/g, ' '),
  ]
  const latentKnots = (pageId === 'fl' || pageId === 'ref') && version.kind === 'latent'
    ? latentKnotsText(version)
    : ''
  const latent = (pageId === 'fl' || pageId === 'ref') && version.kind === 'latent'
  const latentPlan = latent ? normaliseLatentPlan(version.latentPlan) : ''
  const latentPlanSteps = latent ? latentPlanTotal(version) : 0
  const latentRecipe = latent ? normaliseLatentRecipe(version.latentRecipe) : ''
  const latentPika = latent && latentRecipe === 'pika'
  const dwd = pageId === 'fl' && version.kind === 'dwd'
  const pikaH3 = (pageId === 'fl' || pageId === 'ref') && version.kind === 'pika'
  const ordinaryH3 = ((pageId === 'fl' || pageId === 'ref') && version.kind === 'standard')
    || pageId === 'omni'
  const ordinaryScheduleMode = ordinaryH3 ? normaliseScheduleMode(version.scheduleMode) : ''
  let hasStepSetting = false
  for (const [key, value] of Object.entries(version.params || {})) {
    if (MODEL_PATH_KEYS.includes(key)) continue
      let text = String(value === undefined || value === null ? '' : value).replace(/\r?\n/g, ' ').trim()
      if (text) {
        // The two-stage total is controlled by latentPlan, not by a raw steps
        // parameter left in an old config or hidden from the form.
        if ((latent || dwd) && key === 'steps') continue
        // Pi-H3 DWD always runs the fixed pi-H3 1.5 recipe. Sampling
        // parameters left in older configs are deliberately ignored.
        if (dwd && (key === 'knots' || key === 'sampler' || key === 'cfg' || key === 'shift')) continue
        // Pika H3 deliberately uses Tela's built-in Pika default. Ignore any
        // sampling parameters left over from an old ordinary-H3 version.
        if (pikaH3 && (key === 'steps' || key === 'knots' || key === 'sampler' || key === 'cfg' || key === 'shift')) continue
        // Pika 二采 uses the same fixed Tela Pika default. Ignore stale
        // sampling parameters from old generic two-stage versions.
        if (latentPika && (key === 'knots' || key === 'sampler' || key === 'cfg' || key === 'shift')) continue
        if (ordinaryH3 && key === 'steps' && ordinaryScheduleMode === 'sigma') continue
        if (ordinaryH3 && key === 'knots' && ordinaryScheduleMode === 'steps') continue
        // Tela parses each knot with std::from_chars, which rejects the spaces
        // many users put after commas. The host accepts those, so normalize.
        if ((latentKnots || (ordinaryH3 && ordinaryScheduleMode === 'sigma')) && key === 'knots') {
          text = normalizeKnotText(text) || text.replace(/\s+/g, '')
        }
        lines.push(key + '=' + text)
      if (key === 'steps' || key === 'knots') hasStepSetting = true
    }
  }
  if (latent && !latentPika && !hasStepSetting && latentPlanSteps >= 2) {
    // Other-H3 二采 must not fall back to Tela's Pika default, so write an
    // explicit step schedule for 6, 8, and custom totals when no Sigma list was
    // supplied. Pika 二采 deliberately leaves the scheduling fields absent.
    lines.push('steps=' + String(latentPlanSteps))
  }
  if (dwd) {
    // Pi-H3 1.5 DWD has a fixed recipe: piflow, CFG 1.0, shift 12/3, a Sigma
    // schedule generated by piflow, and the step count belonging to the 2step /
    // 4step adapter. The user-facing form only chooses the adapter/step; these
    // values must still be sent to Tela explicitly.
    lines.push('sampler=piflow')
    lines.push('cfg=1.0')
    lines.push('shift=12/3')
    const dwdSteps = dwdAdapterStepCount(version)
    if (dwdSteps >= 1) lines.push('steps=' + String(dwdSteps))
  }
  await fsp.writeFile(file, lines.join('\r\n') + '\r\n', 'utf8')
  return file
}

function loraSpecValue(item) {
  const strength = Number(item.strength)
  const apply = ['fold', 'branch', 'ref'].includes(String(item.apply || '').toLowerCase())
    ? String(item.apply).toLowerCase()
    : 'fold'
  return `${item.path}:${Number.isFinite(strength) && strength > 0 ? strength : 1}:${apply}`
}

function videoDecodeQuant(version) {
  const name = path.basename(String(version.files.videoVae || '')).toLowerCase()
  if (/fp16|f16|float16/.test(name)) return 'fp16'
  return /int4|w4a4/.test(name) ? 'int4' : 'int8'
}

function latentUpscalerInfo(version) {
  if (!version || version.kind !== 'latent') return null
  const file = String((version.files && version.files.latentUpscaler) || '').trim()
  if (!file) return null
  const parent = path.dirname(file)
  const folderOk = path.basename(parent).toLowerCase() === LATENT_UPSCALER_FOLDER
  return {
    file,
    id: path.basename(file),
    root: folderOk ? path.dirname(parent) : '',
    folderOk,
    exists: existsSync(file),
  }
}

function latentKnotsText(version) {
  const params = (version && version.params) || {}
  return String(params.knots === undefined || params.knots === null ? '' : params.knots).trim()
}

function normaliseLatentPlan(value) {
  const text = String(value === undefined || value === null ? '' : value).trim()
  return text === '6' || text === '8' || text === 'custom' ? text : ''
}

function normaliseLatentRecipe(value) {
  const text = String(value === undefined || value === null ? '' : value).trim()
  return text === 'pika' || text === 'h3' ? text : ''
}

function legacyLatentStepCountFromParams(params) {
  const source = params && typeof params === 'object' ? params : {}
  const knots = String(source.knots === undefined || source.knots === null ? '' : source.knots).trim()
  if (knots) {
    const normalized = normalizeKnotText(knots)
    if (!normalized) return 0
    const parts = normalized.split(',')
    return parts.length > 1 ? parts.length - 1 : 0
  }
  if (source.steps !== undefined) {
    const raw = String(source.steps === undefined || source.steps === null ? '' : source.steps).trim()
    if (!raw) return LATENT_DEFAULT_STEPS
    if (!/^\d+$/.test(raw)) return 0
    const steps = Number(raw)
    return Number.isInteger(steps) && steps > 0 && steps <= 2147483647 ? steps : 0
  }
  return LATENT_DEFAULT_STEPS
}

function latentPlanTotal(version) {
  const plan = normaliseLatentPlan(version && version.latentPlan)
  if (plan === '6') return 6
  if (plan === '8') return 8
  if (plan === 'custom') {
    const raw = String(version && version.latentCustomSteps !== undefined
      && version.latentCustomSteps !== null ? version.latentCustomSteps : '').trim()
    if (!/^\d+$/.test(raw)) return 0
    const steps = Number(raw)
    return Number.isInteger(steps) && steps >= 2 && steps <= 2147483647 ? steps : 0
  }
  return 0
}

function dwdAdapterStepCount(version) {
  const file = String(version && version.files && version.files.dwdAdapter || '').trim()
  if (!file) return 0
  const name = path.basename(file).toLowerCase()
  const matches = [...name.matchAll(/(\d+)[\s_-]*step/gi)]
  if (!matches.length) return 0
  const steps = Number(matches[matches.length - 1][1])
  return Number.isInteger(steps) && steps >= 1 && steps <= 64 ? steps : 0
}

function normaliseScheduleMode(value) {
  const text = String(value === undefined || value === null ? '' : value).trim()
  return text === 'steps' || text === 'sigma' ? text : ''
}

function versionHasPikaLora(version) {
  return ((version && version.loras) || [])
    .some((item) => /pika/i.test(path.basename(String((item && item.path) || ''))))
}

function scheduleModeFromLegacy(params) {
  const source = params && typeof params === 'object' ? params : {}
  const knots = String(source.knots === undefined || source.knots === null ? '' : source.knots).trim()
  if (knots) return 'sigma'
  const steps = String(source.steps === undefined || source.steps === null ? '' : source.steps).trim()
  if (steps) return 'steps'
  return ''
}

function prequantizedCheckpointLabel(file) {
  const name = path.basename(String(file || '')).toLowerCase()
  if (/(?:^|[^a-z0-9])(?:int4|w4a8)(?:[^a-z0-9]|$)/.test(name)) return 'INT4/W4A8'
  if (/(?:^|[^a-z0-9])nvfp4(?:[^a-z0-9]|$)/.test(name)) return 'NVFP4'
  return ''
}

function latentStepCount(version) {
  if (version && Object.prototype.hasOwnProperty.call(version, 'latentPlan')) {
    return latentPlanTotal(version)
  }
  // Old configs without the plan field used the old steps/knots fallback.
  return legacyLatentStepCountFromParams((version && version.params) || {})
}

function parseLatentSplit(value) {
  const match = /^(\d+)\+(\d+)$/.exec(String(value || '').trim())
  if (!match) return null
  const s1 = Number(match[1])
  const s2 = Number(match[2])
  if (!Number.isInteger(s1) || !Number.isInteger(s2) || s1 < 1 || s2 < 1) return null
  return { s1, s2 }
}

function latentDefaultSplit(total) {
  if (!Number.isInteger(total) || total < 2) return null
  const s2 = Math.max(1, Math.floor(total / 3))
  return { s1: total - s2, s2 }
}

function latentScaleValue(value) {
  const scale = Number(value)
  if (!Number.isFinite(scale)) return 2
  return Math.min(4, Math.max(1, scale))
}

function latentHighSize(lowSize, scale) {
  const match = /^(\d+)x(\d+)$/i.exec(String(lowSize || '').trim())
  if (!match) return ''
  const snap = (value) => Math.max(32, Math.round(value / 32) * 32)
  return snap(Number(match[1]) * scale) + 'x' + snap(Number(match[2]) * scale)
}

async function buildLatentJobSpec(session, size, input) {
  if (!session || !session.pageId) return ''
  const config = await readConfig()
  const version = pageVersionFor(config, session.pageId, session.versionId)
  if (!version || version.kind !== 'latent') return ''
  const totalSteps = latentStepCount(version)
  if (!Number.isInteger(totalSteps) || totalSteps < 2) {
    throw new Error('二采的步数方案无效；请在模型配置的「二采步数方案」里选择 6步、8步或自定义步数')
  }
  const info = latentUpscalerInfo(version)
  if (!info || !info.folderOk) {
    throw new Error('潜空间放大器必须放在 ' + LATENT_UPSCALER_FOLDER + ' 目录下')
  }
  if (!info.exists) throw new Error('潜空间放大器文件不存在：' + info.file)
  const provided = input && input.latentSplit
  let split = parseLatentSplit(provided)
  if (!split && provided !== undefined && provided !== null && String(provided).trim() !== '') {
    throw new Error('二采拆分格式应为“一采步数+二采步数”，例如 6+2')
  }
  if (!split) split = latentDefaultSplit(totalSteps)
  if (!split || split.s1 + split.s2 !== totalSteps) {
    throw new Error('二采拆分 ' + (split ? split.s1 + '+' + split.s2 : String(provided || ''))
      + ' 与当前模型总步数 ' + totalSteps + ' 不一致，请重新选择拆分')
  }
  const scale = latentScaleValue(input && input.latentScale)
  const high = latentHighSize(size, scale)
  return info.id + ':' + split.s1 + '+' + split.s2 + (high ? ':size=' + high : ':x' + scale)
}

function versionFingerprint(pageId, version) {
  const files = {}
  for (const role of (PAGE_DEFS[pageId] && PAGE_DEFS[pageId].roles) || []) {
    files[role] = String((version.files && version.files[role]) || '').toLowerCase()
  }
  const loras = (version.loras || [])
    .filter((item) => item && item.path)
    .map((item) => [
      String(item.path).toLowerCase(),
      Number.isFinite(Number(item.strength)) ? Number(item.strength) : 1,
      String(item.apply || 'fold').toLowerCase(),
    ])
  const params = {}
  for (const key of Object.keys(version.params || {}).sort()) {
    params[key] = String(version.params[key])
  }
  return JSON.stringify({
    pageId, kind: version.kind || '',
    scheduleMode: normaliseScheduleMode(version.scheduleMode),
    latentRecipe: normaliseLatentRecipe(version.latentRecipe),
    latentPlan: normaliseLatentPlan(version.latentPlan),
    latentCustomSteps: String(version.latentCustomSteps === undefined || version.latentCustomSteps === null
      ? '' : version.latentCustomSteps).trim(),
    files, loras, params,
  })
}

function buildServeArgs(pageId, version, runtimePreset, resources) {
  const args = [
    'serve',
    '--preset', runtimePreset,
    '--quant', 'text=auto',
  ]
  const imagePage = PAGE_DEFS[pageId] && PAGE_DEFS[pageId].pipeline === 'image'
  if (imagePage) {
    if ((pageId === 'image' || pageId === 'imgedit') && version.kind === 'ideogram') {
      // Ideogram 4.6 uses a Flux.2 32-channel VAE, passed as the family's --vae.
      args.push('--vae', version.files.imageVae)
    } else {
      // H3-Image uses the 2D image VAE instead of the video/audio pair.
      args.push('--image-vae', version.files.imageVae)
      // Reference images (image-to-image / redraw) are still encoded through the
      // H3 video VAE encoder. Pass it explicitly so nested ComfyUI folders work.
      if (version.files.videoVae) args.push('--video-vae', version.files.videoVae)
    }
  } else {
    if (version.kind !== 'dwd') {
      args.push('--quant', 'vae-video-dec=' + videoDecodeQuant(version))
      args.push('--video-vae', version.files.videoVae)
      // The decoder is a separate path inside Tela. Passing the selected VAE
      // explicitly avoids Tela falling back to a bare filename under its own
      // model root, which fails for models kept in nested ComfyUI folders.
      args.push('--video-vae-decode', version.files.videoVae)
    }
    args.push('--audio-vae', version.files.audioVae)
  }
  args.push('--text-encoder', version.files.textEncoder)
  args.push('--listen', `127.0.0.1:${PORT}`)
  // Tela 0.6.2 serve defaults to --preload-codecs on, which keeps large
  // text encoders (~15 GiB for the 32B Qwen3-VL) resident in host RAM.
  // On 32 GB machines the reference-loading host-RAM gate then reports
  // zero headroom even for a 10 MB image and refuses image-to-image jobs
  // (upstream tela#512 addresses the same pressure). Image-edit engines
  // must read their reference image, so start them with on-demand codec
  // loading instead of preloading; this is a 0.6.2 workaround.
  if (pageId === 'imgedit' || pageId === 'repaint' || pageId === 'omni') {
    args.push('--preload-codecs', 'off')
  }
  if (version.kind === 'dwd') args.push('--dwd-adapter', version.files.dwdAdapter)
  if (pageId === 'omni') args.push('--lora', 'none')
  for (const lora of version.loras || []) {
    if (lora && lora.path) args.push('--lora', loraSpecValue(lora))
  }
  if (resources.vramBudget !== 'auto') args.push('--vram-budget', resources.vramBudget)
  if (resources.gpuLimit < 100) args.push('--gpu-limit', String(resources.gpuLimit) + '%')
  return args
}

async function assertCompose2vaTelaVersion() {
  if (!detection.version) await detectTela().catch(() => undefined)
  const issue = compose2vaTelaVersionMessage(detection.version)
  if (issue) throw Object.assign(new Error(issue), { status: 400 })
}

async function resolveEngineTarget(pageId, versionId) {
  const config = await readConfig()
  const page = pageConfigFor(config, pageId)
  if (!page) {
    const pageWithoutVersions = config && config.pageConfigs && config.pageConfigs[pageId]
    const message = pageWithoutVersions && Array.isArray(pageWithoutVersions.versions)
      ? '这个功能还没有模型版本，请先在「模型配置」中新增版本'
      : '未知功能：' + pageId
    throw Object.assign(new Error(message), { status: 400 })
  }
  const version = pageVersionFor(config, pageId, versionId)
  if (!version) throw Object.assign(new Error('这个功能还没有模型版本'), { status: 400 })
  if (pageId === 'upscale') {
    throw Object.assign(new Error('超分使用独立的渲染进程，不需要启动生成引擎'), { status: 400 })
  }
  const validation = await validateVersion(pageId, version)
  if (!validation.ok) throw makeConfigPreflightError(pageId, version, validation)
  if (pageId === 'omni') await assertCompose2vaTelaVersion()
  const runtimePreset = await writeRuntimePreset(pageId, version)
  const latent = latentUpscalerInfo(version)
  return {
    pageId,
    versionId: version.id,
    versionName: version.name,
    kind: version.kind,
    version,
    validation,
    runtimePreset,
    pipeline: PAGE_DEFS[pageId].pipeline,
    checkpoint: path.basename(version.files.checkpoint || ''),
    latentRoot: latent && latent.folderOk ? latent.root : '',
    fingerprint: versionFingerprint(pageId, version),
  }
}

let engineStartChain = Promise.resolve()
let engineStartPending = 0

function failUnfinishedJobs(message) {
  let changed = false
  for (const job of jobs.values()) {
    // CLI jobs are independent of the serve process; stopping the engine must
    // not fail an early-stop handoff that is still running.
    if (job.cli) continue
    const state = job.snapshot && job.snapshot.status
    if (state === 'completed' || state === 'failed') continue
    job.snapshot = Object.assign({}, job.snapshot || {}, {
      status: 'failed',
      error: message,
      progress: (job.snapshot && job.snapshot.progress) || 0,
    })
    changed = true
  }
  return changed
}

async function spawnEngineForTarget(target) {
  await fsp.mkdir(OUTPUT_DIR, { recursive: true })
  await fsp.mkdir(SPILL_DIR, { recursive: true })
  const exe = detection.exe || TELA_EXE
  if (!exe) {
    const error = new Error('还没有安装 tela：先点「一键下载并安装」')
    error.status = 400
    throw error
  }
  const resources = await resolveResources()
  // A start may have been queued or validated while an upscale was admitted.
  // Re-check immediately before spawning so the two GPU clients cannot overlap.
  if (hasActiveWork()) {
    const error = new Error('当前还有任务、超分或早停接力在使用显卡，等完成后再启动引擎')
    error.status = 409
    throw error
  }
  const args = buildServeArgs(target.pageId, target.version, target.runtimePreset, resources)
  const session = {
    preset: target.runtimePreset,
    checkpoint: target.checkpoint,
    pipeline: target.pipeline,
    pageId: target.pageId,
    versionId: target.versionId,
    versionName: target.versionName,
    kind: target.kind,
    fingerprint: target.fingerprint,
    startedAt: Date.now(),
    served: '',
  }
  engine.session = session
  pushLog(`[engine] ${exe} ${args.join(' ')}`)
  diag(`engine start page=${target.pageId} version=${target.versionId} kind=${target.kind} resources vram=${resources.vramBudget} gpu=${resources.gpuLimit}%`)
  const child = spawn(exe, args, {
    env: childEnv(target.latentRoot ? { COMFYUI_MODELS: target.latentRoot } : undefined),
    windowsHide: true,
  })
  engine.child = child
  engine.parked = false
  engine.adopted = false
  pushState(true)
  engine.status = 'starting'
  engine.startedAt = Date.now()
  engine.readyAt = 0
  engine.error = null
  child.stdout.setEncoding('utf8')
  child.stderr.setEncoding('utf8')
  child.stdout.on('data', pushLog)
  child.stderr.on('data', pushLog)
  child.on('error', (error) => {
    const message = String((error && error.message) || error || 'unknown error')
    pushLog(`[engine] error: ${message}`)
    diag(`engine error: ${message}`)
    if (engine.child !== child) return
    engine.child = null
    engine.readyAt = 0
    engine.status = 'error'
    engine.error = 'engine failed: ' + message
    failUnfinishedJobs('引擎进程错误：' + message)
    pushState(true)
  })
  child.on('exit', (code) => {
    pushLog(`[engine] exited with code ${code}`)
    if (engine.child === child) {
      engine.child = null
      engine.readyAt = 0
      if (engine.status !== 'stopped') engine.status = 'stopped'
      failUnfinishedJobs('引擎进程意外退出（退出码 ' + code + '）')
      pushState(true)
    }
  })
  const ready = await waitReady(child)
  if (target.pageId === 'omni') {
    engine.status = 'starting'
    pushState(true)
    serveWarmupPromise = warmServeHostMemory(child)
      .catch((error) => {
        const message = String((error && error.message) || error)
        pushLog(`[engine] Compose2VA host-RAM warm-up failed: ${message}`)
        diag(`omni warmup failed: ${message}`)
      })
      .finally(() => { serveWarmupPromise = null })
    await serveWarmupPromise
    if (engine.child === child) {
      engine.status = 'ready'
      engine.readyAt = Date.now()
      pushState(true)
    }
  }
  return ready
}

async function startEngineLocked(pageId = 'fl', versionId = '') {
  await refreshPaths().catch(() => undefined)
  await ensureConfigMigrated()
  const target = await resolveEngineTarget(pageId, versionId)
  const live = Boolean(engine.child || engine.adopted)
  if (live) {
    const sameTarget = engine.session && engine.session.pageId === target.pageId
      && engine.session.versionId === target.versionId
      && engine.session.fingerprint === target.fingerprint
    if (sameTarget) {
      const snapshot = await health()
      if ((snapshot && snapshot.ready) || engine.status === 'ready' || engine.readyAt) {
        engine.status = 'ready'
        if (!engine.readyAt) engine.readyAt = Date.now()
        return { status: 'ready', session: engine.session, health: snapshot }
      }
      if (engine.status === 'starting') {
        await waitReady(engine.child)
        return { status: 'ready', session: engine.session }
      }
    }
    if (hasActiveWork()) {
      const error = new Error('当前有生成任务正在运行，完成后再切换引擎模型')
      error.status = 409
      throw error
    }
    await stopEngine().catch(() => undefined)
  } else {
    if (hasActiveWork()) {
      const error = new Error('当前还有生成任务、超分或早停接力在使用显卡，等完成后再启动引擎')
      error.status = 409
      throw error
    }
    // A crash of the previous Host can leave a tela process on the port. Adopt
    // it only long enough to stop it, so the page's explicit version is what
    // this Host actually runs. If tracked work exists, never replace it.
    const orphan = await health()
    // A health response means something is already listening on our port, even
    // if that tela is still loading. It is not tracked by this Host, so replace
    // it; otherwise the new child would race it for the port and health checks
    // could be answered by the wrong process.
    if (orphan) {
      engine.adopted = true
      engine.status = orphan.ready ? 'ready' : 'starting'
      engine.readyAt = Date.now()
      engine.parked = false
      engine.session = { preset: '', checkpoint: '', pipeline: 'unknown', pageId: '', versionId: '', versionName: '', kind: '', fingerprint: '', startedAt: 0, served: '' }
      diag(`found orphan engine ready=${Boolean(orphan.ready)}; replacing with explicit page version`)
      pushState(true)
      if (hasActiveWork()) {
        const error = new Error('检测到已有 tela 引擎在运行，且当前有任务进行中；完成后再切换模型')
        error.status = 409
        throw error
      }
      await stopEngine().catch(() => undefined)
    } else {
      // health() returning null may mean "nothing listening" or "something that
      // is not Tela". Never kill a foreign service on our port; report it instead.
      const portPids = await listenerPids(PORT)
      if (portPids && portPids.length) {
        const error = new Error(`端口 ${PORT} 正被其他程序占用（PID ${portPids.join(', ')}）；关闭该程序后再启动引擎`)
        error.status = 409
        throw error
      }
    }
  }
  const result = await spawnEngineForTarget(target)
  return Object.assign({ pageId: target.pageId, versionId: target.versionId }, result)
}

function startEngine(pageId = 'fl', versionId = '') {
  engineStartPending += 1
  const run = async () => {
    try { return await startEngineLocked(pageId, versionId) }
    finally { engineStartPending = Math.max(0, engineStartPending - 1) }
  }
  const next = engineStartChain.then(run, run)
  engineStartChain = next.catch(() => undefined)
  return next
}

async function stopEngine() {
  const child = engine.child
  engine.status = 'stopped'
  engine.readyAt = 0
  failUnfinishedJobs('引擎已停止')
  // An adopted engine was not spawned here, so there is no child handle to kill:
  // find whatever owns the port and terminate that.
  if (engine.adopted) {
    engine.adopted = false
    const pids = await killByPort(PORT)
    const portFree = await waitForPortFree(PORT)
    diag(`stopped adopted engine pids=${pids.join(',') || 'none'} portFree=${portFree}`)
    pushState(true)
    return { status: 'stopped', pids, portFree }
  }
  if (!child) {
    pushState(true)
    return { status: 'stopped' }
  }
  engine.child = null
  const exitedAfter = waitForChildExit(child)
  try { child.kill() } catch { /* already gone */ }
  pushLog('[engine] stop requested')
  const exited = await exitedAfter
  if (exited) {
    // Let the driver finish releasing the process's VRAM before a new engine
    // can be spawned (stopping and immediately starting used to race here).
    await new Promise((resolve) => setTimeout(resolve, 350))
    pushLog('[engine] stopped')
  } else {
    diag(`engine stop timed out pid=${child.pid || '?'}`)
  }
  pushState(true)
  return { status: 'stopped', exited }
}

async function submitJob(input) {
  engine.parked = false
  const form = new FormData()
  form.set('prompt', String(input.prompt || ''))
  // Accept the multiplication sign people actually type: tela only parses "x".
  const size = String(input.size || '736x1312').replace(/[×✕✖＊*]/g, 'x').replace(/\s+/g, '')
  form.set('size', size)
  const latentSpec = await buildLatentJobSpec(engine.session, size, input)
  if (latentSpec) form.set('latent_upscaler', latentSpec)
  form.set('frames', String(input.frames || 362))
  const seedChoice = resolveTelaSeed(input.seed)
  if (!seedChoice) {
    throw Object.assign(new Error('种子必须是正整数，或留空、0、-1 或 random 表示随机'), { statusCode: 400 })
  }
  const randomSeed = seedChoice.random
  const seed = seedChoice.seed
  form.set('seed', seed)
  for (const [field, file] of [['first_frame', input.first], ['last_frame', input.last]]) {
    if (!file) continue
    const bytes = await fsp.readFile(file)
    form.append(field, new Blob([bytes]), path.basename(file))
  }
  // Reference images (Ref2VA). The engine refuses local paths over HTTP, so each
  // one is uploaded as a repeatable `ref` part.
  const refs = Array.isArray(input.refs) ? input.refs.filter(Boolean).slice(0, 9) : []
  // Reference audio is a `ref` too, but it is a voice guide: without audio
  // generation it would be treated as a soundtrack to copy.
  const audios = Array.isArray(input.audios) ? input.audios.filter(Boolean).slice(0, 4) : []
  let audioMode = String(input.audio || 'generate').trim().toLowerCase()
  if (String(input.page || '') === 'ref' || String(input.page || '') === 'omni') {
    // Auto/forced are resolved for the Ref2VA and Compose2VA pages (both carry
    // reference audio). Other callers keep their historical explicit values.
    const referenceMap = await buildReferenceMap(refs, audios)
    try {
      audioMode = resolveReferenceAudioMode(audioMode, referenceMap)
    } catch (error) {
      if (error && typeof error === 'object') error.statusCode = 400
      throw error
    }
  } else {
    if (audioMode === 'auto') audioMode = 'generate'
    if (audios.length) audioMode = 'generate'
  }
  if (!['forced', 'generate', 'none'].includes(audioMode)) audioMode = 'generate'
  // Tela's multipart parser treats a form field named "audio" as an audio ref
  // file, not as the audio mode. Pass the mode through its options list instead.
  const telaOptions = ['audio=' + audioMode]
  if (input.windowEnabled) {
    const windowOptions = buildWindowOptionList(input)
    if (engine.session && (engine.session.kind === 'dwd' || engine.session.kind === 'latent')) {
      throw Object.assign(new Error('当前模型版本（DWD / 二采）不支持自定义长视频分窗，请关闭该选项或切换其他 H3 版本'), { statusCode: 400 })
    }
    telaOptions.push(...windowOptions)
  }
  form.set('options', JSON.stringify(telaOptions))
  // `pins` pins each reference image to an output frame; one entry per image,
  // `none` leaves that image unpinned (tela rejects a mismatch).
  const pinsValue = String(input.pins || '').trim()
  if (pinsValue) form.set('pins', pinsValue)
  const uploadedRefs = []
  for (const file of refs.concat(audios)) {
    const ext = path.extname(file).toLowerCase()
    const isVideo = ['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v', '.wmv', '.flv', '.ts'].includes(ext)
    const isAudio = ['.wav', '.mp3', '.flac', '.ogg', '.m4a'].includes(ext)
    if (!isVideo && !isAudio && !['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
      throw new Error('参考素材只支持图片 / 视频 / 音频（wav、mp3、flac、ogg、m4a）：' + path.basename(file))
    }
    const bytes = await fsp.readFile(file)
    const AUDIO_TYPES = {
      '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac',
      '.ogg': 'audio/ogg', '.m4a': 'audio/mp4',
    }
    const type = AUDIO_TYPES[ext]
      || (isVideo
        ? (ext === '.webm' ? 'video/webm' : 'video/mp4')
        : (ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg')))
    form.append('ref', new Blob([bytes], { type }), path.basename(file))
    uploadedRefs.push(path.basename(file))
  }
  const res = await fetch(`${BASE}/v1/videos`, { method: 'POST', body: form })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(payload?.error?.message || `HTTP ${res.status}`)
  const record = {
    id: payload.id,
    source: String(input.source || ''),
    name: String(input.name || '').trim() || String(input.prompt || '').replace(/\s+/g, ' ').slice(0, 60),
    size: payload.size,
    frames: payload.frames,
    seconds: payload.seconds,
    seed,
    seedRandom: randomSeed,
    promptHead: String(input.prompt || '').slice(0, 90),
    first: input.first || '',
    last: input.last || '',
    refs: uploadedRefs,
    createdAt: Date.now(),
    savedTo: null,
    snapshot: payload,
  }
  jobs.set(payload.id, record)
  pushState(true)
  return record
}

const STORYBOARD_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp'])
const STORYBOARD_VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm'])
const STORYBOARD_AUDIO_EXTS = new Set(['.wav', '.mp3', '.flac', '.ogg'])

function storyboardMimeType(file) {
  const ext = path.extname(String(file || '')).toLowerCase()
  if (ext === '.png') return 'image/png'
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg'
  if (ext === '.webp') return 'image/webp'
  if (ext === '.mp4') return 'video/mp4'
  if (ext === '.mov') return 'video/quicktime'
  if (ext === '.webm') return 'video/webm'
  if (ext === '.wav') return 'audio/wav'
  if (ext === '.mp3') return 'audio/mpeg'
  if (ext === '.flac') return 'audio/flac'
  if (ext === '.ogg') return 'audio/ogg'
  return 'application/octet-stream'
}

function snapStoryboardFrames(seconds) {
  const target = Math.max(5, Math.round(Number(seconds) * 24))
  const n = Math.max(0, Math.round((target - 5) / 17))
  return 17 * n + 5
}

async function storyboardDataUri(file, label) {
  if (!file) return ''
  if (!existsSync(file)) throw Object.assign(new Error(label + '文件不存在：' + file), { statusCode: 400 })
  const bytes = await fsp.readFile(file)
  return 'data:' + storyboardMimeType(file) + ';base64,' + bytes.toString('base64')
}

function storyboardMediaKind(file) {
  const ext = path.extname(String(file || '')).toLowerCase()
  if (STORYBOARD_IMAGE_EXTS.has(ext)) return 'image'
  if (STORYBOARD_VIDEO_EXTS.has(ext)) return 'video'
  if (STORYBOARD_AUDIO_EXTS.has(ext)) return 'audio'
  return ''
}

async function buildStoryboardTelaShots(inputShots) {
  if (!Array.isArray(inputShots) || !inputShots.length) {
    throw Object.assign(new Error('分镜剧本至少需要 1 个镜头'), { statusCode: 400 })
  }
  if (inputShots.length > 64) {
    throw Object.assign(new Error('分镜剧本最多支持 64 个镜头'), { statusCode: 400 })
  }
  const shots = []
  for (let index = 0; index < inputShots.length; index += 1) {
    const source = inputShots[index] || {}
    const label = '第 ' + (index + 1) + ' 镜'
    const prompt = String(source.prompt || '').trim()
    if (!prompt) throw Object.assign(new Error(label + '没有提示词'), { statusCode: 400 })
    const seconds = Number(source.seconds)
    if (!Number.isFinite(seconds) || seconds <= 0) {
      throw Object.assign(new Error(label + '的时长必须是大于 0 的数字'), { statusCode: 400 })
    }
    const shot = {
      prompt,
      frames: snapStoryboardFrames(seconds),
      chain: source.chain !== false,
    }
    if (source.seed !== undefined && source.seed !== null && String(source.seed).trim() !== '') {
      const seed = Number(String(source.seed).trim())
      if (!Number.isInteger(seed)) throw Object.assign(new Error(label + '的种子必须是整数'), { statusCode: 400 })
      shot.seed = seed
    }
    if (source.cfg !== undefined && source.cfg !== null && String(source.cfg).trim() !== '') {
      const cfg = Number(String(source.cfg).trim())
      if (!Number.isFinite(cfg) || cfg <= 0) {
        throw Object.assign(new Error(label + '的 CFG 必须是大于 0 的数字'), { statusCode: 400 })
      }
      shot.cfg = cfg
    }
    const negative = String(source.promptNeg || source.prompt_neg || '').trim()
    if (negative) shot.prompt_neg = negative
    const refmods = (Array.isArray(source.refmod) ? source.refmod : String(source.refmod || '').split(/[\n,]/))
      .map((item) => String(item || '').trim())
      .filter(Boolean)
    if (refmods.length) shot.refmod = refmods.length === 1 ? refmods[0] : refmods
    if (shot.cfg !== undefined && shot.cfg > 1 && !negative) {
      throw Object.assign(new Error(label + '的 CFG 大于 1 时必须填写负面提示词'), { statusCode: 400 })
    }
    const first = String(source.first || '').trim()
    if (first) {
      const ext = path.extname(first).toLowerCase()
      if (!STORYBOARD_IMAGE_EXTS.has(ext)) {
        throw Object.assign(new Error(label + '的首帧只支持 PNG / JPEG / WebP'), { statusCode: 400 })
      }
      shot.first_frame = await storyboardDataUri(first, label + '首帧')
    }
    const last = String(source.last || '').trim()
    if (last) {
      const ext = path.extname(last).toLowerCase()
      if (!STORYBOARD_IMAGE_EXTS.has(ext)) {
        throw Object.assign(new Error(label + '的尾帧只支持 PNG / JPEG / WebP'), { statusCode: 400 })
      }
      shot.last_frame = await storyboardDataUri(last, label + '尾帧')
    }
    const refs = Array.isArray(source.refs) ? source.refs.filter(Boolean) : []
    if (refs.length) {
      const items = []
      for (const file of refs) {
        if (!storyboardMediaKind(file)) {
          throw Object.assign(new Error(label + '的参考素材类型不支持：' + path.basename(String(file))), { statusCode: 400 })
        }
        items.push(await storyboardDataUri(file, label + '参考素材'))
      }
      shot.ref = items
    }
    shots.push(shot)
  }
  return shots
}

async function submitStoryboardJob(input) {
  engine.parked = false
  const page = String(input.page || '')
  if (page !== 'fl' && page !== 'ref') {
    throw Object.assign(new Error('分镜剧本只支持首尾帧或参考图模型'), { statusCode: 400 })
  }
  if (engine.session && engine.session.kind === 'latent') {
    throw Object.assign(new Error('二采版本不支持分镜剧本'), { statusCode: 400 })
  }
  if (engine.session && engine.session.pageId && engine.session.pageId !== page) {
    throw Object.assign(new Error('当前引擎与这个分镜模式的模型不一致，请先点工具栏的「启动引擎」'), { statusCode: 409 })
  }
  const shots = await buildStoryboardTelaShots(input.shots)
  const size = String(input.size || '736x1312').replace(/[×✕✖＊*]/g, 'x').replace(/\s+/g, '')
  const seedChoice = resolveTelaSeed(input.seed)
  if (!seedChoice) {
    throw Object.assign(new Error('基础种子必须是正整数，或留空、0、-1 或 random 表示随机'), { statusCode: 400 })
  }
  const randomSeed = seedChoice.random
  const seedValue = seedChoice.seed
  let audioMode = String(input.audio || 'generate').trim().toLowerCase()
  if (!['generate', 'none', 'forced'].includes(audioMode)) audioMode = 'generate'
  const form = new FormData()
  form.set('size', size)
  form.set('frames', '73')
  form.set('seed', seedValue)
  form.set('shots', JSON.stringify(shots))
  form.set('options', JSON.stringify(['audio=' + audioMode]))
  const res = await fetch(`${BASE}/v1/videos`, { method: 'POST', body: form })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) {
    const message = payload?.error?.message || payload?.error || ('HTTP ' + res.status)
    throw Object.assign(new Error(String(message)), { statusCode: 400 })
  }
  const record = {
    id: payload.id,
    source: String(input.source || 'storyboard'),
    name: String(input.name || '').trim() || '分镜剧本',
    size: payload.size,
    frames: payload.frames,
    seconds: payload.seconds,
    seed: seedValue,
    seedRandom: randomSeed,
    promptHead: String(shots[0].prompt || '').replace(/\s+/g, ' ').slice(0, 90),
    first: '',
    last: '',
    refs: [],
    kind: 'storyboard',
    storyboardPipeline: page,
    shotsCount: payload.shots_count || shots.length,
    createdAt: Date.now(),
    savedTo: null,
    snapshot: payload,
  }
  jobs.set(payload.id, record)
  pushState(true)
  return record
}

async function pollJob(id) {
  const res = await fetch(`${BASE}/v1/videos/${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(10000) })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(payload?.error?.message || `HTTP ${res.status}`)
  // The engine reports errors as an object; flatten it so the panel can show text.
  if (payload && payload.error && typeof payload.error === 'object') {
    payload.error = String(payload.error.message || payload.error.code || JSON.stringify(payload.error))
  }
  const record = jobs.get(id)
  if (record) record.snapshot = payload
  return payload
}

// Windows-safe file stem: no reserved characters, no trailing dots or spaces,
// and short enough to stay usable in Explorer.
function safeStem(text) {
  const cleaned = String(text || '')
    .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
  return cleaned.slice(0, 60) || ''
}

// Uploaded files carry `<epoch>-<original>` chains; strip those prefixes so tool
// output stays readable instead of compounding timestamps.
function cleanStem(name) {
  const base = path.basename(String(name || ''), path.extname(String(name || '')))
  return safeStem(base.replace(/^(\d+-)+/, '')) || 'clip'
}

// Append `_2`, `_3` … until the target name is free.
async function uniqueFile(dir, stem, ext) {
  await fsp.mkdir(dir, { recursive: true })
  let target = path.join(dir, stem + ext)
  let counter = 2
  for (;;) {
    try {
      await fsp.access(target)
      target = path.join(dir, `${stem}_${counter}${ext}`)
      counter += 1
    } catch {
      return target
    }
  }
}

// Generated media is separated by kind inside the output root. These folders
// are created as soon as the plugin resolves the tela install (see
// refreshPaths), so both libraries work before the first render.
function videoOutputDir() {
  return OUTPUT_DIR ? path.join(OUTPUT_DIR, 'video') : ''
}

function imageOutputDir() {
  return OUTPUT_DIR ? path.join(OUTPUT_DIR, 'image') : ''
}

async function listImages(limit = 200) {
  const dir = imageOutputDir()
  if (!dir) return []
  try {
    const names = await fsp.readdir(dir)
    const rows = []
    for (const entry of names) {
      if (!/\.(?:png|jpe?g|webp)$/i.test(entry)) continue
      const full = path.join(dir, entry)
      const info = await fsp.stat(full)
      if (info.isFile()) rows.push({ name: entry, path: full, bytes: info.size, at: info.mtimeMs })
    }
    rows.sort((a, b) => b.at - a.at)
    const index = await readIndex()
    const withMeta = rows.map((row) => Object.assign({}, row, { meta: index[row.name] || null }))
    return Number.isFinite(Number(limit)) ? withMeta.slice(0, Number(limit)) : withMeta
  } catch {
    return []
  }
}

async function listImagesPage(page, size) {
  const rows = await listImages(Infinity)
  const total = rows.length
  const pages = Math.max(1, Math.ceil(total / size))
  const current = Math.min(Math.max(1, page), pages)
  return {
    images: rows.slice((current - 1) * size, current * size),
    total,
    page: current,
    pages,
    size,
    dir: imageOutputDir(),
  }
}

function imageBytesFromDataUrl(value) {
  const match = /^data:image\/[a-z0-9.+-]+;base64,(.+)$/i.exec(String(value || ''))
  if (!match) return null
  return Buffer.from(match[1], 'base64')
}

async function decodeImageResult(payload) {
  const items = Array.isArray(payload && payload.data) ? payload.data : []
  const outputs = []
  for (const item of items) {
    if (!item) continue
    if (item.b64_json) {
      outputs.push(Buffer.from(String(item.b64_json), 'base64'))
      continue
    }
    if (item.url) {
      const embedded = imageBytesFromDataUrl(item.url)
      if (embedded) {
        outputs.push(embedded)
        continue
      }
      if (/^https?:\/\//i.test(String(item.url))) {
        const response = await fetch(item.url, { signal: AbortSignal.timeout(120000) })
        if (!response.ok) throw new Error('下载生成的图片失败：HTTP ' + response.status)
        outputs.push(Buffer.from(await response.arrayBuffer()))
      }
    }
  }
  return outputs
}

function imageUploadType(filePath) {
  const ext = path.extname(String(filePath || '')).toLowerCase()
  if (ext === '.png') return 'image/png'
  if (ext === '.webp') return 'image/webp'
  return 'image/jpeg'
}

function pngImageDimensions(buffer) {
  if (!buffer || buffer.length < 24) return null
  if (buffer.readUInt32BE(0) !== 0x89504e47 || buffer.readUInt32BE(4) !== 0x0d0a1a0a) return null
  if (buffer.toString('ascii', 12, 16) !== 'IHDR') return null
  const width = buffer.readUInt32BE(16)
  const height = buffer.readUInt32BE(20)
  return width > 0 && height > 0 ? { width, height } : null
}

async function pngFileDimensions(file) {
  let handle = null
  try {
    handle = await fsp.open(file, 'r')
    const buffer = Buffer.alloc(24)
    const { bytesRead } = await handle.read(buffer, 0, 24, 0)
    return bytesRead === 24 ? pngImageDimensions(buffer) : null
  } catch {
    return null
  } finally {
    if (handle) await handle.close().catch(() => undefined)
  }
}

async function readSourceImage(filePath, label) {
  const supplied = String(filePath || '').trim()
  if (!supplied) {
    throw Object.assign(new Error('请先上传' + (label || '图片')), { status: 400 })
  }
  const resolved = path.resolve(supplied)
  if (!['.png', '.jpg', '.jpeg', '.webp'].includes(path.extname(resolved).toLowerCase())) {
    throw Object.assign(new Error((label || '输入') + '只支持 PNG / JPG / JPEG / WebP'), { status: 400 })
  }
  let bytes
  try {
    bytes = await fsp.readFile(resolved)
  } catch {
    throw Object.assign(new Error('找不到' + (label || '图片') + '：' + path.basename(resolved)), { status: 400 })
  }
  if (!bytes.length) throw Object.assign(new Error((label || '图片') + '是空文件'), { status: 400 })
  return {
    path: resolved,
    name: path.basename(resolved),
    type: imageUploadType(resolved),
    bytes,
  }
}

const IMAGE_EDIT_MAX_REFS = 16

// Tela's image endpoints are synchronous, so the panel saves the returned
// bytes immediately and gives the user file paths it can show and reopen.
async function generateImage(input) {
  const mode = input.mode === 'edit' || input.mode === 'redraw' ? input.mode : 'text'
  const prompt = String(input.prompt || '').trim()
  if (!prompt) throw Object.assign(new Error('请先写图片提示词'), { status: 400 })
  // Tela 0.5.21 supports exactly one image per synchronous request.
  if (Number(input.n === undefined || input.n === null ? 1 : input.n) !== 1) {
    throw Object.assign(new Error('当前引擎一次只支持生成 1 张图片'), { status: 400 })
  }
  const rawSize = String(input.size || '').trim().replace(/[×✕✖＊*]/g, 'x').replace(/\s+/g, '')
  const size = mode === 'redraw' ? '' : (rawSize || (mode === 'text' ? '1024x1024' : ''))
  if (size && !/^\d{2,5}x\d{2,5}$/i.test(size)) {
    throw Object.assign(new Error('图片尺寸格式不对，应为 宽x高'), { status: 400 })
  }
  const outputFormat = ['png', 'jpeg', 'webp'].includes(String(input.outputFormat || '').toLowerCase())
    ? String(input.outputFormat).toLowerCase()
    : 'png'
  const seedChoice = resolveTelaSeed(input.seed)
  if (!seedChoice) {
    throw Object.assign(new Error('种子必须是正整数，或留空、0、-1 或 random 表示随机'), { statusCode: 400 })
  }
  const randomSeed = seedChoice.random
  const seed = seedChoice.seed
  const fields = {
    prompt,
    n: 1,
    seed: Number(seed),
    output_format: outputFormat,
    response_format: 'b64_json',
  }
  if (size) fields.size = size
  let response
  let sources = []
  let denoise = null
  let mask = null
  let maskGrow = 0
  let maskFeather = 0
  let maskInvert = false
  let extraRefs = []
  let facefix = false
  if (mode === 'text') {
    response = await fetch(`${BASE}/v1/images/generations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
      signal: AbortSignal.timeout(600000),
    })
  } else {
    if (mode === 'edit') {
      const rawPaths = Array.isArray(input.images)
        ? input.images
        : (Array.isArray(input.refs) ? input.refs : [input.image || input.ref || input.canvas || ''])
      const paths = rawPaths.filter((item) => typeof item === 'string' && item.trim())
      if (!paths.length) throw Object.assign(new Error('请先上传参考图'), { status: 400 })
      if (paths.length > IMAGE_EDIT_MAX_REFS) {
        throw Object.assign(new Error('最多支持 ' + IMAGE_EDIT_MAX_REFS + ' 张参考图'), { status: 400 })
      }
      for (const file of paths) sources.push(await readSourceImage(file, '参考图'))
    } else {
      sources = [await readSourceImage(
        input.image || input.ref || input.canvas || '',
        '底图',
      )]
    }
    if (mode === 'redraw') {
      const rawDenoise = input.denoise === undefined || input.denoise === null || String(input.denoise).trim() === ''
        ? '0.65' : String(input.denoise).trim()
      denoise = Number(rawDenoise)
      if (!Number.isFinite(denoise) || denoise <= 0 || denoise > 1) {
        throw Object.assign(new Error('降噪必须在 0 到 1 之间（不能为 0）'), { status: 400 })
      }
      if (input.mask) mask = await readSourceImage(input.mask, '遮罩')
      const maskPx = (value, label) => {
        if (value === undefined || value === null || String(value).trim() === '') return 0
        const number = Number(value)
        if (!Number.isInteger(number) || number < 0 || number > 256) {
          throw Object.assign(new Error(label + '必须是 0 到 256 的整数'), { status: 400 })
        }
        return number
      }
      maskGrow = maskPx(input.maskGrow, '遮罩扩张')
      maskFeather = maskPx(input.maskFeather, '遮罩羽化')
      maskInvert = input.maskInvert === true || input.maskInvert === 'on'
        || input.maskInvert === 'true' || input.maskInvert === 1
      if (!mask && (maskGrow > 0 || maskFeather > 0 || maskInvert)) {
        throw Object.assign(new Error('遮罩修饰需要先绘制遮罩'), { status: 400 })
      }
      facefix = input.facefix === true || input.facefix === 'on'
        || input.facefix === 'true' || input.facefix === 1
      if (facefix && !mask) {
        throw Object.assign(new Error('facefix 需要先绘制遮罩'), { status: 400 })
      }
      const rawRefs = Array.isArray(input.refs) ? input.refs : []
      const refPaths = rawRefs.filter((item) => typeof item === 'string' && item.trim())
      if (refPaths.length > IMAGE_EDIT_MAX_REFS) {
        throw Object.assign(new Error('最多支持 ' + IMAGE_EDIT_MAX_REFS + ' 张额外参考图'), { status: 400 })
      }
      for (const file of refPaths) extraRefs.push(await readSourceImage(file, '参考图'))
    }
    if (mode === 'redraw') {
      // Tela's multipart /v1/images/edits requires at least one image/ref
      // upload. A redraw can legitimately have no extra reference images, so
      // use the JSON form, where a canvas-only edit is accepted.
      const imageDataUri = (image) => 'data:' + (image.type || 'image/png') + ';base64,'
        + Buffer.from(image.bytes).toString('base64')
      const body = { ...fields, canvas: imageDataUri(sources[0]) }
      if (denoise !== null) body.denoise = denoise
      if (facefix) body.facefix = true
      if (mask) {
        body.mask = imageDataUri(mask)
        body.mask_grow = maskGrow
        body.mask_feather = maskFeather
        body.mask_invert = maskInvert
      }
      if (extraRefs.length) body.refs = extraRefs.map(imageDataUri)
      response = await fetch(`${BASE}/v1/images/edits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(600000),
      })
    } else {
      const form = new FormData()
      for (const [key, value] of Object.entries(fields)) {
        if (Array.isArray(value)) {
          for (const item of value) form.append(key, String(item))
        } else {
          form.set(key, String(value))
        }
      }
      for (const source of sources) {
        form.append('image', new Blob([source.bytes], { type: source.type }), source.name)
      }
      response = await fetch(`${BASE}/v1/images/edits`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(600000),
      })
    }
  }
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    const message = payload && (payload.error?.message || payload.error || payload.message)
    throw new Error(message ? String(message) : `图片生成失败 HTTP ${response.status}`)
  }
  const buffers = await decodeImageResult(payload)
  if (!buffers.length) throw new Error('引擎没有返回图片')
  const dir = imageOutputDir()
  if (!dir) throw new Error('还没有输出目录')
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
  const fallbackPrefix = mode === 'edit' ? 'image-edit' : (mode === 'redraw' ? 'redraw' : 'image')
  const stemBase = safeStem(input.name) || `${fallbackPrefix}-${stamp}`
  const requestedDimensions = size ? size.split('x').map(Number) : [0, 0]
  const saved = []
  for (let index = 0; index < buffers.length; index += 1) {
    const suffix = buffers.length > 1 ? '-' + String(index + 1).padStart(2, '0') : ''
    const target = await uniqueFile(dir, stemBase + suffix, '.' + outputFormat)
    await fsp.writeFile(target, buffers[index])
    const info = await fsp.stat(target)
    const fileName = path.basename(target)
    const actual = pngImageDimensions(buffers[index])
    const imageWidth = actual ? actual.width : requestedDimensions[0]
    const imageHeight = actual ? actual.height : requestedDimensions[1]
    const imageSize = imageWidth && imageHeight ? `${imageWidth}x${imageHeight}` : size
    const indexEntry = {
      file: fileName,
      kind: 'image',
      name: stemBase,
      job: '',
      source: sources.map((item) => item.name).join(', '),
      promptHead: prompt.slice(0, 160),
      seed: Number(seed),
      seedRandom: randomSeed,
      size: imageSize || '',
      width: imageWidth,
      height: imageHeight,
      format: outputFormat,
      model: engine.session && engine.session.versionName ? engine.session.versionName : '',
      savedAt: Date.now(),
      mode,
    }
    if (denoise !== null) indexEntry.denoise = denoise
    await writeIndexEntry(indexEntry).catch((error) => diag(`image index write failed: ${String((error && error.message) || error)}`))
    const resultRow = {
      name: fileName,
      path: target,
      bytes: info.size,
      at: info.mtimeMs,
      seed: Number(seed),
      seedRandom: randomSeed,
      promptHead: prompt.slice(0, 160),
      size: imageSize || '',
      width: imageWidth,
      height: imageHeight,
      format: outputFormat,
      mode,
    }
    if (denoise !== null) resultRow.denoise = denoise
    saved.push(resultRow)
  }
  const resultSize = saved.length ? saved[0].size : (size || '')
  diag(`image generated mode=${mode} n=${saved.length} size=${resultSize} seed=${seed} format=${outputFormat}`)
  return { images: saved, seed: Number(seed), seedRandom: randomSeed, size: resultSize, n: saved.length, format: outputFormat, mode }
}

function imagePageIdForMode(mode) {
  if (mode === 'redraw') return 'repaint'
  if (mode === 'edit') return 'imgedit'
  return 'image'
}

// One image operation shared by the image page routes and the chat tools. The
// page route requires the engine to be ready already; the tools ask for it to
// be started/switched first, but only when there is no other active work.
async function executeImageWork(mode, input, options = {}) {
  const pageId = imagePageIdForMode(mode)
  if (options.ensure) {
    if (hasActiveWork()) {
      throw Object.assign(new Error('当前有生成任务正在运行，完成后再生成图片'), { status: 409 })
    }
    await startEngine(pageId)
  }
  if (imageWork > 0) {
    throw Object.assign(new Error('已有一张图片正在生成，完成后再试'), { status: 409 })
  }
  imageWork += 1
  try {
    pushState(true)
    const live = Boolean(engine.child || engine.adopted)
    const snapshot = live ? await health() : null
    if (!snapshot || !snapshot.ready) {
      throw Object.assign(new Error(live
        ? '引擎还在加载' + (mode === 'redraw' ? '重绘模型' : '图片模型') + '，稍等它就绪'
        : (mode === 'redraw'
          ? '引擎没有在运行，请先在「重绘」页启动 Ref2VA 模型'
          : '引擎没有在运行，请先在「文生图」或「图生图」页启动图片模型')), { status: 409 })
    }
    if (!engine.session || engine.session.pageId !== pageId) {
      throw Object.assign(new Error(mode === 'redraw'
        ? '当前引擎不是重绘模型；请先在「重绘」页启动对应 Ref2VA 模型版本'
        : '当前引擎不是图片模型；请先在图片页启动对应模型版本'), { status: 409 })
    }
    return await generateImage({ ...(input || {}), mode })
  } finally {
    imageWork = Math.max(0, imageWork - 1)
    pushState(true)
  }
}

// Grab the last frame of a clip (same trick tela-studio uses: the first frame
// of the final 0.12 s) so it can be fed back as the next clip's first frame.
async function extractLastFrameFile(source, lang) {
  if (!source || !existsSync(source)) throw new Error('找不到视频文件')
  if (!existsSync(FFMPEG)) throw new Error('没有找到 ffmpeg：' + FFMPEG)
  await fsp.mkdir(INPUT_DIR, { recursive: true })
  const now = new Date()
  const pad = (value) => String(value).padStart(2, '0')
  const stamp = pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes())
  const stem = cleanStem(source).slice(0, 18)
  const prefix = /^en/i.test(String(lang || '')) ? 'last-frame' : '尾帧'
  const target = await uniqueFile(INPUT_DIR, `${prefix}-${stamp}-${stem}`, '.png')
  try {
    // `-sseof -0.12` selects the first frame inside the last 0.12 s, which at
    // 24 fps is usually one or two frames BEFORE the true last frame; chaining
    // from that frame makes the join jump backwards and stutter. Seek a short
    // tail and reverse it so the first output frame really is the final frame.
    try {
      await runOnce(FFMPEG, [
        '-y', '-sseof', '-0.5', '-i', source, '-vf', 'reverse', '-frames:v', '1', target,
      ], { timeout: 60000 })
    } catch {
      // Very short clips may reject the -0.5 s tail seek; fall back to the old
      // method rather than failing the whole long-video run.
      await runOnce(FFMPEG, [
        '-y', '-sseof', '-0.12', '-i', source, '-frames:v', '1', target,
      ], { timeout: 60000 })
    }
    if (!existsSync(target)) throw new Error('没有生成图片')
    return { path: target, name: path.basename(target) }
  } catch (error) {
    try { await fsp.rm(target, { force: true }) } catch { /* ignore */ }
    throw error
  }
}

// Merge clips in the order given. Stream copy first; if codecs/resolutions/audio
// differ, fall back to a regular H.264/AAC encode.
async function concatVideos(files, stem, source) {
  if (!existsSync(FFMPEG)) throw new Error('没有找到 ffmpeg：' + FFMPEG)
  if (!Array.isArray(files) || files.length < 2) throw new Error('至少需要 2 个视频')
  const target = await uniqueOutput(stem)
  const listFile = path.join(os.tmpdir(), `tela_concat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.txt`)
  const lines = files.map((file) => `file '${String(file).replace(/'/g, "'\\''")}'`)
  try {
    await fsp.writeFile(listFile, lines.join('\n') + '\n', 'utf8')
    let mode = 'copy'
    try {
      await runOnce(FFMPEG, [
        '-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', target,
      ], { timeout: 10 * 60 * 1000 })
      if (!existsSync(target)) throw new Error('没有生成文件')
    } catch {
      mode = 'reencode'
      try { await fsp.rm(target, { force: true }) } catch { /* ignore */ }
      await runOnce(FFMPEG, [
        '-y', '-f', 'concat', '-safe', '0', '-i', listFile,
        '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', target,
      ], { timeout: 20 * 60 * 1000 })
      if (!existsSync(target)) throw new Error('没有生成文件')
    }
    diag(`concat ${files.length} clips (${mode}) -> ${path.basename(target)}`)
    await writeIndexEntry({
      file: path.basename(target), job: '', name: stem, source: source || '',
      promptHead: '', size: '', frames: null, seconds: null, seed: null, savedAt: Date.now(),
    }).catch((error) => diag(`concat index write failed: ${String((error && error.message) || error)}`))
    return { path: target, name: path.basename(target), mode }
  } catch (error) {
    try { await fsp.rm(target, { force: true }) } catch { /* ignore */ }
    throw new Error('合并失败：' + String((error && error.message) || error))
  } finally {
    try { await fsp.rm(listFile, { force: true }) } catch { /* ignore */ }
  }
}

async function readIndex() {
  try {
    return JSON.parse(await fsp.readFile(INDEX_FILE, 'utf8'))
  } catch {
    return {}
  }
}

async function writeIndexEntry(entry) {
  const index = await readIndex()
  index[entry.file] = entry
  await fsp.mkdir(path.dirname(INDEX_FILE), { recursive: true })
  await fsp.writeFile(INDEX_FILE, JSON.stringify(index, null, 2), 'utf8')
}

// --- super-resolution ------------------------------------------------------
// Upscaling is a different model on the same GPU, so it is a standalone
// `tela render -i <clip> --upscaler ...` run, never a `serve` request.
const upscales = new Map()
// Survives a plugin reload: without it a running render becomes an untracked
// orphan and the panel silently forgets it was ever started.
const UPSCALE_STATE_FILE = process.env.TELA_WORKBENCH_UPSCALE_STATE
  || path.join(path.dirname(DIAG_FILE), 'tela-upscale-run.json')

function upscaleStem(base, factor, kind = 'video', tag = 'upscale') {
  // Keep generated names readable even when the source came from a long upload
  // name or a previous output.
  const clean = safeStem(base) || (kind === 'image' ? 'image' : 'clip')
  const short = clean.length > 28 ? clean.slice(0, 28).trim() : clean
  return short + '_' + tag + factor + 'x'
}

const UPSCALE_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp'])

function upscaleSourceKind(file) {
  return UPSCALE_IMAGE_EXTS.has(path.extname(String(file || '')).toLowerCase()) ? 'image' : 'video'
}

function upscaleScaleDetected(...values) {
  const text = values.filter(Boolean).join(' ').toLowerCase()
  if (/x4|_4x/.test(text)) return 4
  if (/x2|_2x/.test(text)) return 2
  return 0
}

function upscaleFamilyOf(...values) {
  const text = values.filter(Boolean).join(' ').toLowerCase()
  if (/seedvr/.test(text)) return 'seedvr2'
  if (/relay/.test(text)) return 'relayvsr'
  return 'custom'
}

function upscaleFamilyLabel(family, fallback, file) {
  if (family === 'relayvsr') return 'RelayVSR'
  if (family === 'seedvr2') {
    const name = path.basename(String(file || '')).toLowerCase()
    if (/7b/.test(name)) return 'SeedVR2 7B'
    if (/3b/.test(name)) return 'SeedVR2 3B'
    return 'SeedVR2'
  }
  return String(fallback || '').trim() || path.basename(String(file || '')) || 'Upscaler'
}

function upscaleModelInfo(version) {
  const modelFile = (version && version.files && version.files.upscaler) || ''
  const vaeFile = (version && version.files && version.files.upscalerVae) || ''
  const family = upscaleFamilyOf(version && version.kind, version && version.name, modelFile, vaeFile)
  return {
    family,
    label: upscaleFamilyLabel(family, version && version.name, modelFile),
    file: modelFile,
    vae: vaeFile,
    scale: upscaleScaleDetected(modelFile, vaeFile) || 2,
  }
}

function upscaleLaunchArgs(file, output, version, factor) {
  const vae = version && version.files ? version.files.upscalerVae : ''
  const spec = version.files.upscaler + ':x' + factor + (vae ? ':vae=' + vae : '')
  return ['render', '-i', file, '--upscaler', spec, '-o', output]
}

function pushCliResourceArgs(args, resources) {
  if (resources.vramBudget !== 'auto') args.push('--vram-budget', resources.vramBudget)
  if (resources.gpuLimit < 100) args.push('--gpu-limit', String(resources.gpuLimit) + '%')
  return args
}

function normaliseUpscalePrompt(value, label = 'TaoMate-RefVSR') {
  const prompt = String(value === undefined || value === null ? '' : value).trim()
  if (!prompt) {
    const error = new Error(label + ' 需要填写提示词')
    error.status = 400
    throw error
  }
  return prompt
}

function normaliseUpscaleRefs(values, label = 'TaoMate-RefVSR', limit = 9) {
  const input = Array.isArray(values) ? values : []
  const files = []
  for (const raw of input) {
    const value = String(raw || '').trim()
    if (!value) continue
    const file = path.resolve(value)
    if (!existsSync(file)) {
      const error = new Error('找不到参考图：' + path.basename(value))
      error.status = 400
      throw error
    }
    if (!UPSCALE_IMAGE_EXTS.has(path.extname(file).toLowerCase())) {
      const error = new Error(label + ' 的参考图只支持 PNG / JPEG / WebP：' + path.basename(file))
      error.status = 400
      throw error
    }
    files.push(file)
  }
  if (files.length > limit) {
    const error = new Error(label + ' 最多使用 ' + limit + ' 张参考图')
    error.status = 400
    throw error
  }
  return files
}

// TaoMate-RefVSR reuses the H3 Ref2VA stack, a paired adapter LoRA, and the
// spatial-residual latent upsampler. Tela detects RefVSR from the upsampler
// tensors and locks the source audio; only the prompt, references, seed and
// x2 upscale scale are supplied here.
function taomateLaunchArgs(file, output, version, { promptFile, refs, seed, resources }) {
  const args = [
    'render',
    '--checkpoint', version.files.checkpoint,
    '--quant', 'text=auto',
    '--quant', 'vae-video-dec=' + videoDecodeQuant(version),
    '--video-vae', version.files.videoVae,
    '--video-vae-decode', version.files.videoVae,
    '--audio-vae', version.files.audioVae,
    '--text-encoder', version.files.textEncoder,
    '--lora', 'none',
  ]
  for (const lora of version.loras || []) {
    if (lora && lora.path) args.push('--lora', loraSpecValue(lora))
  }
  args.push(
    '--latent-upscaler', version.files.latentUpscaler + ':x2',
    '--spark', String(version.params && version.params.spark || 'on').toLowerCase() === 'off' ? 'off' : 'on',
    '--canvas', file,
  )
  for (const ref of refs || []) args.push('--ref', ref)
  args.push(
    '--prompt', '@' + promptFile,
    '--seed', String(seed),
  )
  pushCliResourceArgs(args, resources)
  args.push('-o', output)
  return args
}

async function rememberUpscaleRun(state) {
  try {
    await fsp.mkdir(path.dirname(UPSCALE_STATE_FILE), { recursive: true })
    if (!state) await fsp.rm(UPSCALE_STATE_FILE, { force: true })
    else await fsp.writeFile(UPSCALE_STATE_FILE, JSON.stringify(state, null, 2), 'utf8')
  } catch { /* best effort */ }
}

async function telaPidStatus(pid) {
  if (!pid) return false
  if (!IS_WIN) {
    try {
      const comm = (await fsp.readFile('/proc/' + pid + '/comm', 'utf8')).trim()
      if (/^tela\b/i.test(comm)) return true
      const exe = await fsp.readlink('/proc/' + pid + '/exe').catch(() => '')
      return path.basename(exe).toLowerCase() === 'tela'
    } catch {
      return existsSync('/proc/' + pid) ? null : false
    }
  }
  try {
    const { stdout } = await runOnce('tasklist.exe', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { timeout: 10000 })
    return /^"tela\.exe"/im.test(String(stdout).trim())
  } catch {
    return null
  }
}

async function pidIsTela(pid) {
  return (await telaPidStatus(pid)) === true
}

// Called once on load: adopt the record of a render that outlived the last Host.
async function recoverUpscaleRun() {
  let saved = null
  try {
    saved = JSON.parse(await fsp.readFile(UPSCALE_STATE_FILE, 'utf8'))
  } catch {
    return
  }
  if (!saved || !saved.pid) return
  const alive = await telaPidStatus(saved.pid)
  if (alive === false) {
    await rememberUpscaleRun(null)
    return
  }
  if (alive === null) diag(`could not verify orphan upscale pid=${saved.pid}; keeping it tracked`)
  upscales.set(saved.id || ('up_orphan_' + saved.pid), {
    id: saved.id || ('up_orphan_' + saved.pid),
    source: saved.source || '',
    output: saved.output || '',
    model: saved.model || '',
    scale: saved.scale || 2,
    kind: saved.kind || upscaleSourceKind(saved.source || saved.output || ''),
    status: 'orphan',
    progress: 0,
    elapsed: Math.round((Date.now() - (saved.startedAt || Date.now())) / 1000),
    error: null,
    stage: '上次会话遗留的超分进程，仍在运行（结束后文件会出现在视频库或图片库）',
    createdAt: saved.createdAt || saved.startedAt || Date.now(),
    startedAt: saved.startedAt || Date.now(),
    pid: saved.pid || 0,
    log: [],
  })
  diag(`recovered orphan upscale pid=${saved.pid}`)
}

let orphanCheckBusy = false
let lastOrphanCheckAt = 0

async function pngTailHasIend(file) {
  const handle = await fsp.open(file, 'r')
  try {
    const stats = await handle.stat()
    const length = Math.min(65536, stats.size)
    if (length < 12) return false
    const buffer = Buffer.alloc(length)
    await handle.read(buffer, 0, length, stats.size - length)
    const marker = Buffer.from([0, 0, 0, 0, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82])
    return buffer.indexOf(marker) >= 0
  } finally {
    await handle.close().catch(() => undefined)
  }
}

async function verifyRecoveredImage(file) {
  if (path.extname(file).toLowerCase() !== '.png') return { state: 'unknown' }
  const dims = await pngFileDimensions(file)
  if (!dims || !dims.width || !dims.height) return { state: 'invalid' }
  try {
    return { state: (await pngTailHasIend(file)) ? 'ok' : 'invalid' }
  } catch {
    return { state: 'unknown' }
  }
}

async function verifyRecoveredVideo(file) {
  const args = [
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height,nb_frames,avg_frame_rate',
    '-show_entries', 'format=duration',
    '-of', 'json', file,
  ]
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { stdout } = await runOnce(FFPROBE, args, { timeout: 20000 })
      let parsed = null
      try { parsed = JSON.parse(stdout) } catch { return { state: 'unknown' } }
      const stream = (parsed.streams && parsed.streams[0]) || {}
      const duration = Number((parsed.format && parsed.format.duration) || 0)
      const ok = Number(stream.width) > 0 && Number(stream.height) > 0 && duration > 0
      // A successful ffprobe that finds no usable video/length is evidence of a
      // bad render. If ffprobe itself cannot run, do not delete the file.
      return { state: ok ? 'ok' : 'invalid' }
    } catch {
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 300))
    }
  }
  return { state: 'unknown' }
}

// A render adopted from a previous Host is not our child, so there is no close
// event to wait for. Poll its PID until it finishes, then release the GPU slot.
async function refreshOrphanUpscales() {
  const orphans = [...upscales.values()].filter((record) => record && record.status === 'orphan')
  if (!orphans.length) return false
  let changed = false
  for (const record of orphans) {
    if (!record.pid) continue
    const alive = await telaPidStatus(record.pid)
    if (alive !== false) continue
    const outputPresent = Boolean(record.output && existsSync(record.output))
    let outcome = 'missing'
    if (outputPresent) {
      // A crashed render can leave a truncated file. Only call it done when it
      // is actually readable (the normal child-close path can trust exit code 0).
      const outputKind = record.kind || upscaleSourceKind(record.output || record.source || '')
      const verification = outputKind === 'image'
        ? await verifyRecoveredImage(record.output)
        : await verifyRecoveredVideo(record.output)
      outcome = verification.state
      // Only delete when we have positive evidence the output is unusable.
      // An unavailable ffprobe must not destroy a valid render.
      if (outcome === 'invalid') await fsp.rm(record.output, { force: true }).catch(() => undefined)
    }
    const done = outcome === 'ok'
    const message = done
      ? '上次会话遗留的超分已完成，文件在视频库或图片库'
      : (outcome === 'missing'
        ? '上次会话遗留的超分进程已结束，但没有生成输出文件'
        : (outcome === 'invalid'
          ? '上次会话遗留的超分进程已结束，但输出文件不完整，已删除'
          : '上次会话遗留的超分进程已结束，但无法验证输出完整性，文件已保留（请确认 ffprobe 或人工检查）'))
    record.child = null
    record.status = done ? 'done' : 'failed'
    record.progress = done ? 100 : 0
    record.elapsed = Math.round((Date.now() - (record.startedAt || Date.now())) / 1000)
    record.stage = message
    record.error = done ? null : message
    changed = true
    diag(`orphan upscale finished pid=${record.pid} status=${record.status}`)
  }
  if (!changed) return false
  const stillActive = [...upscales.values()].some((record) => record
    && (record.status === 'running' || record.status === 'orphan'))
  if (!stillActive) await rememberUpscaleRun(null)
  pushState(true)
  return true
}

function upscaleRoots() {
  const roots = []
  const extra = process.env.TELA_WORKBENCH_UPSCALERS
  if (extra) {
    for (const dir of extra.split(path.delimiter)) {
      if (dir.trim()) roots.push(dir.trim())
    }
  }
  roots.push(path.join(paths.models || MODEL_ROOT, 'upscale_models'))
  const comfyBases = [paths.comfy].filter(Boolean)
  for (const base of comfyBases) {
    roots.push(path.join(base, 'upscale_models'))
    roots.push(path.join(base, 'diffusion_models', 'seedvr2'))
    roots.push(path.join(base, 'diffusion_models', 'upscale_models'))
  }
  return [...new Set(roots)]
}

function findVaeFor(file) {
  // VAEs live only in tela's own model root: whether they were downloaded or
  // copied over from ComfyUI, the panel never links back into ComfyUI's tree.
  const candidates = [
    path.join(paths.models || MODEL_ROOT, 'vae', 'seedvr2_ema_vae_fp16.safetensors'),
    path.join(path.dirname(file), 'seedvr2_ema_vae_fp16.safetensors'),
    path.join(path.dirname(path.dirname(file)), 'vae', 'seedvr2', 'seedvr2_ema_vae_fp16.safetensors'),
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return null
}

function findRelayVae(scale) {
  // VAEs always live in tela's own model root so generation and upscaling see
  // the same layout.
  const candidate = path.join(paths.models || MODEL_ROOT, 'vae', `relayvsr_flash_vae_x${scale}_fp32.safetensors`)
  return existsSync(candidate) ? candidate : null
}

// Only report upscalers that are actually on disk: a greyed-out entry beats a
// button that fails at runtime.
async function findUpscalers() {
  const found = []
  const seen = new Set()
  for (const root of upscaleRoots()) {
    let names = []
    try { names = await fsp.readdir(root) } catch { continue }
    for (const name of names) {
      if (!/\.safetensors$/i.test(name)) continue
      if (!/seedvr|relay|esrgan|upscal/i.test(name)) continue
      if (/vae/i.test(name)) continue
      const full = path.join(root, name)
      if (seen.has(full.toLowerCase())) continue
      seen.add(full.toLowerCase())
      let bytes = 0
      try { bytes = (await fsp.stat(full)).size } catch { /* unreadable */ }
      const family = upscaleFamilyOf(name)
      const scale = upscaleScaleDetected(name) || 2
      found.push({
        id: full.toLowerCase(),
        path: full,
        name,
        label: upscaleFamilyLabel(family, name, full),
        kind: family === 'seedvr2' ? 'seedvr2' : (family === 'relayvsr' ? 'relayvsr' : 'custom'),
        scale,
        vae: family === 'relayvsr' ? findRelayVae(scale) : findVaeFor(full),
        bytes,
        // Rough VRAM need, used to warn before a small card tries something big.
        needMB: Math.round(bytes / 1048576 * 1.25) + 1500,
      })
    }
  }
  // A model picked explicitly on the upscale page may live outside the usual
  // folders; still offer it.
  const config = await readConfig().catch(() => ({}))
  const picked = String(config.upscaleModel || '').trim()
  if (picked && existsSync(picked) && !seen.has(picked.toLowerCase())) {
    let bytes = 0
    try { bytes = (await fsp.stat(picked)).size } catch { /* unreadable */ }
    const name = path.basename(picked)
    const family = upscaleFamilyOf(name)
    const scale = upscaleScaleDetected(name) || 2
    found.push({
      id: picked.toLowerCase(),
      path: picked,
      name,
      label: upscaleFamilyLabel(family, name, picked),
      kind: family === 'seedvr2' ? 'seedvr2' : (family === 'relayvsr' ? 'relayvsr' : 'custom'),
      scale,
      vae: family === 'relayvsr' ? findRelayVae(scale) : findVaeFor(picked),
      bytes,
      needMB: Math.round(bytes / 1048576 * 1.25) + 1500,
    })
  }
  found.sort((a, b) => a.needMB - b.needMB)
  return found
}

async function uniqueOutput(stem, kind = 'video') {
  const dir = kind === 'image' ? imageOutputDir() : videoOutputDir()
  if (!dir) throw new Error('还没有输出目录')
  await fsp.mkdir(dir, { recursive: true })
  const extension = kind === 'image' ? '.png' : '.mp4'
  let target = path.join(dir, stem + extension)
  let counter = 2
  for (;;) {
    // Legacy clips may still live in the output root; never create a second
    // file with the same name across the two locations.
    if (!existsSync(target) && !existsSync(path.join(OUTPUT_DIR, path.basename(target)))) {
      return target
    }
    target = path.join(dir, `${stem}_${counter}${extension}`)
    counter += 1
  }
}

// `tela render -i <clip> --upscaler <file>:x2[:vae=...]` — pure super-resolution.
let upscaleLaunchPending = 0

async function startUpscale(input) {
  if (engineStartPending > 0) {
    const error = new Error('生成引擎正在启动或切换，等它完成后再开始超分')
    error.status = 409
    throw error
  }
  upscaleLaunchPending += 1
  try { return await startUpscaleUnlocked(input) }
  finally { upscaleLaunchPending = Math.max(0, upscaleLaunchPending - 1) }
}

async function startUpscaleUnlocked({ source, versionId, prompt, refs, createdAt }) {
  if (engine.child || engine.adopted) {
    const error = new Error('引擎正在运行，超分需要独占显存：请先停止引擎')
    error.status = 409
    throw error
  }
  const file = path.resolve(String(source || ''))
  if (!existsSync(file)) {
    const error = new Error('找不到源文件：' + (source || ''))
    error.status = 400
    throw error
  }
  const config = await readConfig()
  const upscalePage = pageConfigFor(config, 'upscale')
  const version = pageVersionFor(config, 'upscale', versionId || (upscalePage && upscalePage.activeVersionId))
  if (!version) {
    const error = new Error('超分功能还没有模型版本')
    error.status = 400
    throw error
  }
  const validation = await validateVersion('upscale', version)
  if (!validation.ok) throw makeConfigPreflightError('upscale', version, validation)
  const isTaoMate = version.kind === 'taomate'
  const kind = upscaleSourceKind(file)
  if (isTaoMate && kind !== 'video') {
    const error = new Error('TaoMate-RefVSR 只能放大视频')
    error.status = 400
    throw error
  }
  let promptText = ''
  let refFiles = []
  let taomateSeed = 0
  let info
  if (isTaoMate) {
    promptText = normaliseUpscalePrompt(prompt)
    refFiles = normaliseUpscaleRefs(refs)
    taomateSeed = Math.floor(Math.random() * 2147483646) + 1
    info = {
      label: version.name || 'TaoMate-RefVSR 2K',
      file: version.files.checkpoint,
      vae: '',
      family: 'taomate',
      scale: 2,
    }
  } else {
    info = upscaleModelInfo(version)
  }
  // The selected version is the source of truth.  Its filename can carry an
  // explicit x4 marker; otherwise both RelayVSR and SeedVR2 default to x2.
  const factor = info.scale
  const model = {
    label: info.label,
    path: info.file,
    vae: info.vae,
    family: info.family,
    needMB: 0,
  }
  const stem = upscaleStem(path.basename(file, path.extname(file)), factor, kind, isTaoMate ? 'refvsr' : 'upscale')
  const output = await uniqueOutput(stem, kind)
  const resources = await resolveResources()
  const id = 'up_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  let workDir = ''
  let args
  if (isTaoMate) {
    workDir = path.join(CACHE_DIR || os.tmpdir(), 'taomate-jobs', id)
    await fsp.mkdir(workDir, { recursive: true })
    const promptFile = path.join(workDir, 'prompt.txt')
    await fsp.writeFile(promptFile, promptText, 'utf8')
    args = taomateLaunchArgs(file, output, version, { promptFile, refs: refFiles, seed: taomateSeed, resources })
  } else {
    args = upscaleLaunchArgs(file, output, version, factor)
    pushCliResourceArgs(args, resources)
  }
  const created = Number(createdAt) > 0 ? Number(createdAt) : Date.now()
  const record = {
    id, source: file, output, model: model.label, modelPath: model.path,
    kind, scale: factor, status: 'running', progress: 0, elapsed: 0, error: null,
    createdAt: created, startedAt: Date.now(), log: [],
  }
  if (isTaoMate) {
    record.mode = 'taomate'
    record.promptHead = promptText.slice(0, 90)
    record.seed = taomateSeed
  }
  const cleanupWorkDir = async () => {
    if (!workDir) return
    const target = workDir
    workDir = ''
    await fsp.rm(target, { recursive: true, force: true }).catch(() => undefined)
  }
  upscales.set(id, record)
  pushLog(`[upscale] ${model.label} x${factor} <- ${path.basename(file)}`)
  diag(`upscale start id=${id} kind=${kind} model=${model.label} x${factor} src=${file}`)
  pushState(true)
  await rememberUpscaleRun({
    id, pid: null, kind, source: file, output, model: model.label, scale: factor, createdAt: record.createdAt, startedAt: record.startedAt,
  })

  const child = spawn(detection.exe || TELA_EXE, args, { env: childEnv(), windowsHide: true })
  record.child = child
  await rememberUpscaleRun({
    id, pid: child.pid, kind, source: file, output, model: model.label, scale: factor, createdAt: record.createdAt, startedAt: record.startedAt,
  })
  const feed = (chunk) => {
    const text = String(chunk)
    record.log.push(text)
    if (record.log.length > 200) record.log.splice(0, record.log.length - 200)
    // Without a TTY tela prints no percentage, so keep the latest meaningful line
    // as a stage hint instead of pretending a bar knows where it is.
    const line = text.split(/\r?\n/).map((row) => row.trim()).filter(Boolean).pop()
    if (line) record.stage = line.replace(/\s+/g, ' ').slice(0, 160)
    const percent = text.match(/(\d{1,3})\s*%/)
    const frames = text.match(/(\d+)\s*\/\s*(\d+)\s*(?:帧|frames?)/i)
    if (frames && Number(frames[2]) > 0) {
      record.progress = Math.min(99, Math.round((Number(frames[1]) / Number(frames[2])) * 100))
    } else if (percent && Number(percent[1]) <= 100) {
      record.progress = Math.max(record.progress, Number(percent[1]))
    }
  }
  child.stdout.on('data', feed)
  child.stderr.on('data', feed)
  const timer = setInterval(() => {
    record.elapsed = Math.round((Date.now() - record.startedAt) / 1000)
  }, 1000)
  timer.unref?.()
  child.on('close', async (code) => {
    clearInterval(timer)
    record.child = null
    record.elapsed = Math.round((Date.now() - record.startedAt) / 1000)
    if (code === 0 && existsSync(output)) {
      record.status = 'done'
      record.progress = 100
      try {
        const now = Date.now()
        const entry = {
          file: path.basename(output),
          kind,
          source: path.basename(file),
          model: model.label,
          scale: factor,
          at: now,
          savedAt: now,
        }
        if (isTaoMate) {
          entry.mode = 'taomate'
          entry.promptHead = record.promptHead || ''
          entry.seed = record.seed || 0
        }
        if (kind === 'image') {
          const dimensions = await pngFileDimensions(output).catch(() => null)
          entry.name = path.basename(output, path.extname(output))
          entry.mode = 'upscale'
          entry.width = dimensions ? dimensions.width : 0
          entry.height = dimensions ? dimensions.height : 0
          entry.size = dimensions ? dimensions.width + 'x' + dimensions.height : ''
          entry.format = path.extname(output).slice(1).toLowerCase()
        }
        await writeIndexEntry(entry)
      } catch { /* index is best effort */ }
      diag(`upscale done id=${id} kind=${kind} out=${path.basename(output)} ${record.elapsed}s`)
    } else {
      record.status = 'failed'
      const tail = record.log.join('').split(/\r?\n/).filter(Boolean).slice(-3).join(' ')
      // A user cancel is not a crash: keep the reason the user actually caused.
      record.error = record.cancelled ? '已取消' : (tail.slice(-300) || ('退出码 ' + code))
      diag(`upscale failed id=${id} code=${code}`)
      // A killed or crashed render leaves a truncated file behind; drop it so the
      // library never shows an unplayable clip or image.
      await fsp.rm(output, { force: true }).catch(() => undefined)
    }
    await cleanupWorkDir()
    await rememberUpscaleRun(null)
    pushState(true)
    pumpUpscale()
    pumpEarlyStop()
  })
  child.on('error', (error) => {
    clearInterval(timer)
    record.status = 'failed'
    record.error = String((error && error.message) || error)
    record.child = null
    fsp.rm(output, { force: true }).catch(() => undefined)
    cleanupWorkDir().catch(() => undefined)
    rememberUpscaleRun(null)
    pushState(true)
    pumpUpscale()
    pumpEarlyStop()
  })
  return { id, output: path.basename(output), model: model.label, scale: factor, kind, needMB: model.needMB }
}

function upscaleSnapshot() {
  const rows = [...upscales.values()].map((record) => ({
    id: record.id, source: path.basename(record.source), output: path.basename(record.output),
    model: record.model, kind: record.kind || upscaleSourceKind(record.source), scale: record.scale, status: record.status,
    path: record.output,
    createdAt: record.createdAt || record.startedAt || 0,
    progress: record.progress,
    // An adopted orphan has no timer of its own: derive its age from startedAt.
    elapsed: record.status === 'orphan'
      ? Math.round((Date.now() - (record.startedAt || Date.now())) / 1000)
      : record.elapsed,
    error: record.error,
    stage: record.stage || '',
  }))
  // Queued sources are visible too: a list that only shows the running item made
  // a five-file queue look like a single file.
  upscaleQueue.forEach((item, index) => {
    rows.push({
      // Index keeps two queued copies of the same file from sharing a React key.
      id: 'q_' + index + '_' + path.basename(item.source),
      source: path.basename(item.source), output: '',
      model: item.model || '', kind: item.kind || upscaleSourceKind(item.source), scale: item.scale, status: 'queued',
      createdAt: item.createdAt || 0,
      progress: 0, elapsed: 0, error: null, stage: '等待前面的任务',
    })
  })
  return rows
}

function clearFinishedUpscales() {
  let removed = 0
  for (const [id, record] of upscales) {
    if (!record) continue
    // A just-cancelled process can still be alive briefly; keep its row until
    // the close handler releases the child so it can still be seen as active.
    if (record.status === 'done' || (record.status === 'failed' && !record.child)) {
      upscales.delete(id)
      removed += 1
    }
  }
  return removed
}

// One GPU, one upscale at a time: extra sources wait in this queue and start as
// the previous process exits.
const upscaleQueue = []
// Draft video mode jobs also own the GPU exclusively. They
// live in the normal `jobs` map so the FL/Ref task panels keep working, while
// this queue serialises their two CLI passes.
const earlyStopQueue = []
let earlyStopLaunchPending = 0

async function enqueueUpscales(input) {
  if (engineStartPending > 0) {
    const error = new Error('生成引擎正在启动或切换，等它完成后再开始超分')
    error.status = 409
    throw error
  }
  upscaleLaunchPending += 1
  try { return await enqueueUpscalesUnlocked(input) }
  finally { upscaleLaunchPending = Math.max(0, upscaleLaunchPending - 1) }
}

async function enqueueUpscalesUnlocked({ sources, prompt, refs }) {
  if (engine.child || engine.adopted) {
    const error = new Error('引擎正在运行，超分需要独占显存：请先停止引擎')
    error.status = 409
    throw error
  }
  if (earlyStopWork()) {
    const error = new Error('早停接力正在运行或等待确认，等它完成后再开始超分')
    error.status = 409
    throw error
  }
  // A render adopted from the previous Host still owns the GPU.
  const orphan = [...upscales.values()].find((record) => record.status === 'orphan')
  if (orphan) {
    const error = new Error('上次会话的超分进程仍在运行，等它结束再开始（或手动结束 ' + TELA_BIN_NAME + '）')
    error.status = 409
    throw error
  }
  const list = (Array.isArray(sources) ? sources : [sources]).filter(Boolean)
  if (!list.length) {
    const error = new Error('没有选择要超分的文件')
    error.status = 400
    throw error
  }
  const config = await readConfig()
  const upscalePage = pageConfigFor(config, 'upscale')
  const version = pageVersionFor(config, 'upscale', upscalePage && upscalePage.activeVersionId)
  if (!version) {
    const error = new Error('超分功能还没有模型版本')
    error.status = 400
    throw error
  }
  const validation = await validateVersion('upscale', version)
  if (!validation.ok) throw makeConfigPreflightError('upscale', version, validation)
  if (earlyStopWork()) {
    const error = new Error('早停接力正在运行或等待确认，等它完成后再开始超分')
    error.status = 409
    throw error
  }
  const isTaoMate = version.kind === 'taomate'
  const promptText = isTaoMate ? normaliseUpscalePrompt(prompt) : ''
  const refFiles = isTaoMate ? normaliseUpscaleRefs(refs) : []
  const modelLabel = upscaleModelInfo(version).label
  const queuedAt = Date.now()
  for (const source of list) {
    const file = path.resolve(String(source))
    if (!existsSync(file)) {
      const error = new Error('找不到源文件：' + path.basename(String(source)))
      error.status = 400
      throw error
    }
    const kind = upscaleSourceKind(file)
    if (isTaoMate && kind !== 'video') {
      const error = new Error('TaoMate-RefVSR 只能放大视频')
      error.status = 400
      throw error
    }
    upscaleQueue.push({
      source: file,
      kind,
      createdAt: queuedAt,
      versionId: version.id,
      model: modelLabel,
      ...(isTaoMate ? { prompt: promptText, refs: refFiles } : {}),
    })
  }
  pumpUpscale()
  return { queued: list.length, running: upscaleQueue.length }
}

function pumpUpscale() {
  const running = [...upscales.values()].some((record) => record.status === 'running')
  if (running || !upscaleQueue.length) return
  const earlyStopRunning = [...jobs.values()].some((job) => job && job.cli === 'early-stop'
    && job.snapshot && (job.snapshot.status === 'in_progress' || job.snapshot.status === 'waiting'))
  if (earlyStopRunning) return
  const next = upscaleQueue.shift()
  startUpscale(next).catch((error) => {
    diag(`upscale start failed: ${String((error && error.message) || error)}`)
    pushState(true)
    pumpUpscale()
  })
}

// --- draft video mode ------------------------------------
// Tela's HTTP server denies --stop-after-step, so a handoff is a pair of CLI
// renders: pass 1 dumps the step-k x0 + audio state, pass 2 resumes the same
// sigma tail. Both passes repeat every conditioning input so the continuation
// matches a single-pass render.
const EARLY_STOP_IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp'])
const EARLY_STOP_VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v', '.wmv', '.flv', '.ts'])
const EARLY_STOP_AUDIO_EXTS = new Set(['.wav', '.mp3', '.flac', '.ogg', '.m4a'])
const EARLY_STOP_MEDIA_EXTS = new Set([
  ...EARLY_STOP_IMAGE_EXTS, ...EARLY_STOP_VIDEO_EXTS, ...EARLY_STOP_AUDIO_EXTS,
])

function upscalesBusy() {
  return upscaleQueue.length > 0 || upscaleLaunchPending > 0
    || [...upscales.values()].some((record) => record && (record.status === 'running'
      || record.status === 'queued' || record.status === 'orphan'))
}

function earlyStopWork() {
  if (earlyStopQueue.length > 0 || earlyStopLaunchPending > 0) return true
  return [...jobs.values()].some((job) => job && job.cli === 'early-stop'
    && job.snapshot && job.snapshot.status !== 'completed' && job.snapshot.status !== 'failed')
}

const EARLY_STOP_PREVIEW_DIR = 'early-stop-previews'
const EARLY_STOP_PREVIEW_MAX_AGE_MS = 24 * 60 * 60 * 1000

function earlyStopPreviewPath(id) {
  return path.join(CACHE_DIR || os.tmpdir(), EARLY_STOP_PREVIEW_DIR, String(id) + '.mp4')
}

// The stage-1 preview is a temporary sanity check, not a library item. Drop
// files that no longer have a job record after a Host restart, but leave recent
// files alone in case another Host instance is still serving them.
async function pruneEarlyStopPreviews() {
  if (!CACHE_DIR) return
  const dir = path.join(CACHE_DIR, EARLY_STOP_PREVIEW_DIR)
  let names = []
  try { names = await fsp.readdir(dir) } catch { return }
  const cutoff = Date.now() - EARLY_STOP_PREVIEW_MAX_AGE_MS
  for (const name of names) {
    if (!name.toLowerCase().endsWith('.mp4')) continue
    const file = path.join(dir, name)
    try {
      const info = await fsp.stat(file)
      if (info.mtimeMs < cutoff) await fsp.rm(file, { force: true })
    } catch { /* a racing cleanup or vanished file is fine */ }
  }
}

async function discardEarlyStopPreview(record) {
  if (!record || !record.previewFile) return
  const previewFile = record.previewFile
  record.previewFile = ''
  record.previewReady = false
  await fsp.rm(previewFile, { force: true }).catch(() => undefined)
}

function resolveEarlyStopInputPath(value, label, allowedExts) {
  const raw = String(value === undefined || value === null ? '' : value).trim()
  if (!raw) return ''
  const file = path.resolve(raw)
  if (!existsSync(file)) {
    const error = new Error('找不到' + label + '：' + path.basename(raw))
    error.status = 400
    throw error
  }
  if (!allowedExts.has(path.extname(file).toLowerCase())) {
    const error = new Error(label + '格式不支持：' + path.basename(file))
    error.status = 400
    throw error
  }
  return file
}

async function resolveEarlyStopAudioMode(pageId, refs, audios, requested) {
  let audioMode = String(requested === undefined || requested === null ? 'generate' : requested)
    .trim().toLowerCase() || 'generate'
  if (earlyStopUsesReferenceAudio(pageId)) {
    const referenceMap = await buildReferenceMap(refs, audios)
    try {
      audioMode = resolveReferenceAudioMode(audioMode, referenceMap)
    } catch (error) {
      if (error && typeof error === 'object') error.statusCode = 400
      throw error
    }
  } else {
    if (audioMode === 'auto') audioMode = 'generate'
    if (audios.length) audioMode = 'generate'
  }
  if (!['forced', 'generate', 'none'].includes(audioMode)) audioMode = 'generate'
  return audioMode
}

function earlyStopCliArgs(version, presetFile, resources, promptFile, input) {
  const args = [
    'render',
    '--preset', presetFile,
    '--checkpoint', version.files.checkpoint,
    '--quant', 'text=auto',
    '--quant', 'vae-video-dec=' + videoDecodeQuant(version),
    '--video-vae', version.files.videoVae,
    '--video-vae-decode', version.files.videoVae,
    '--audio-vae', version.files.audioVae,
    '--text-encoder', version.files.textEncoder,
    '--lora', 'none',
  ]
  for (const lora of version.loras || []) {
    if (lora && lora.path) args.push('--lora', loraSpecValue(lora))
  }
  args.push('--prompt', '@' + promptFile)
  if (input.first) args.push('--first-frame', input.first)
  if (input.last) args.push('--last-frame', input.last)
  for (const file of input.refFiles) args.push('--ref', file)
  if (input.pins) args.push('--pins', input.pins)
  args.push(
    '--size', input.size,
    '--frames', String(input.frames),
    '--seed', String(input.seed),
    '--audio', input.audioMode,
  )
  pushCliResourceArgs(args, resources)
  return args
}

function spawnEarlyStopPass(record, args) {
  return new Promise((resolve, reject) => {
    const exe = detection.exe || TELA_EXE
    if (!exe) {
      reject(new Error('还没有安装 tela'))
      return
    }
    pushLog(`[early-stop] ${args.join(' ')}`)
    const child = spawn(exe, args, { env: childEnv(), windowsHide: true })
    record.child = child
    let settled = false
    const finish = (error) => {
      if (settled) return
      settled = true
      record.child = null
      if (error) reject(error)
      else resolve()
    }
    const feed = (chunk) => {
      try {
        const text = String(chunk)
        if (!Array.isArray(record.log)) record.log = []
        record.log.push(text)
        if (record.log.length > 240) record.log.splice(0, record.log.length - 240)
        const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
        if (lines.length) {
          record.stage = lines[lines.length - 1].replace(/\s+/g, ' ').slice(0, 180)
        }
        // Tela only renders step progress in its terminal HUD, which is off
        // when stderr is a pipe. The UI shows an indeterminate bar instead.
      } catch (error) {
        // A logging failure must never take the whole Host down.
        diag(`early-stop feed failed: ${String((error && error.message) || error)}`)
      }
    }
    child.stdout.on('data', feed)
    child.stderr.on('data', feed)
    child.on('error', (error) => finish(error))
    child.on('close', (code) => {
      if (record.cancelled) {
        finish(new Error('已取消'))
        return
      }
      if (code === 0) {
        finish()
        return
      }
      const tail = (Array.isArray(record.log) ? record.log : []).join('')
        .split(/\r?\n/).filter(Boolean).slice(-3).join(' ')
      finish(new Error(tail.slice(-400) || ('退出码 ' + code)))
    })
  })
}

async function runEarlyStopJob(record) {
  const timer = setInterval(() => {
    if (record.snapshot.status === 'waiting') return
    record.snapshot.elapsed_s = Math.round((Date.now() - record.startedAt) / 1000)
  }, 1000)
  timer.unref?.()
  let workDir = ''
  let output = ''
  let previewFile = ''
  try {
    record.snapshot.status = 'in_progress'
    record.snapshot.progress = Math.max(Number(record.snapshot.progress) || 0, 1)
    record.snapshot.error = null
    record.startedAt = Date.now()
    pushState(true)
    if (record.cancelled) throw new Error('已取消')

    const version = record.version
    const promptFile = path.join(CACHE_DIR || os.tmpdir(), 'render-jobs', record.id, 'prompt.txt')
    workDir = path.dirname(promptFile)
    const latentFile = path.join(workDir, 'early-stop.safetensors')
    previewFile = record.previewFile || earlyStopPreviewPath(record.id)
    record.previewFile = previewFile
    const presetFile = await writeRuntimePreset(record.pageId, version)
    const resources = await resolveResources()
    output = await uniqueOutput(safeStem(record.name) || 'clip', 'video')
    await fsp.mkdir(workDir, { recursive: true })
    await fsp.mkdir(path.dirname(previewFile), { recursive: true })
    await fsp.writeFile(promptFile, record.input.prompt, 'utf8')
    if (record.cancelled) throw new Error('已取消')

    const base = earlyStopCliArgs(version, presetFile, resources, promptFile, record.input)
    const pass1 = base.concat([
      '--stop-after-step', String(record.input.stopStep),
      '--stop-preview', previewFile,
      '-o', latentFile,
    ])
    const pass2 = base.concat([
      '--canvas', latentFile,
      '--resume-step', String(record.input.stopStep),
      '-o', output,
    ])

    record.pass = 1
    try {
      await spawnEarlyStopPass(record, pass1)
    } catch (error) {
      throw new Error('第 1 段失败：' + String((error && error.message) || error))
    }
    if (record.cancelled) throw new Error('已取消')
    // --stop-preview decodes the step-k x0 into a small confirmation video.
    // It is optional: a missing preview must not fail the handoff itself.
    record.previewReady = existsSync(previewFile)
    if (!record.previewReady) diag(`early-stop preview missing id=${record.id}`)
    if (!existsSync(latentFile)) throw new Error('第 1 段没有生成早停 latent')
    record.snapshot.progress = Math.max(Number(record.snapshot.progress) || 0, 50)
    record.pass = 2
    // Hand off control to the user: keep the exclusive GPU slot, the latent
    // and the preview until "Continue pass 2" or Cancel arrives.
    record.snapshot.status = 'waiting'
    record.waitStartedAt = Date.now()
    const confirmed = new Promise((resolve) => { record.confirmResolve = resolve })
    pushState(true)
    await confirmed
    record.confirmResolve = null
    if (record.waitStartedAt) {
      record.startedAt += Date.now() - record.waitStartedAt
      record.waitStartedAt = 0
    }
    if (record.cancelled) throw new Error('已取消')
    record.snapshot.status = 'in_progress'
    try {
      await spawnEarlyStopPass(record, pass2)
    } catch (error) {
      throw new Error('第 2 段失败：' + String((error && error.message) || error))
    }
    if (record.cancelled) throw new Error('已取消')
    if (!existsSync(output)) throw new Error('第 2 段没有生成接力视频')
    const now = Date.now()
    record.snapshot.elapsed_s = Math.round((now - record.startedAt) / 1000)
    try {
      await writeIndexEntry({
        file: path.basename(output),
        job: record.id,
        name: record.name,
        source: record.source,
        promptHead: record.promptHead,
        size: record.size,
        frames: record.frames,
        seconds: record.seconds,
        seed: record.seed,
        earlyStopStep: record.earlyStop.step,
        earlyStopTotal: record.earlyStop.totalSteps,
        savedAt: now,
      })
    } catch { /* index is best effort */ }
    if (record.cancelled) throw new Error('已取消')
    record.savedTo = output
    record.snapshot.status = 'completed'
    record.snapshot.progress = 100
    record.snapshot.completed_at = now / 1000
    record.completedAt = now
    pushLog(`[early-stop] done ${path.basename(output)} (${record.snapshot.elapsed_s}s)`)
    diag(`early-stop done id=${record.id} page=${record.pageId} step=${record.earlyStop.step}/${record.earlyStop.totalSteps} out=${path.basename(output)} ${record.snapshot.elapsed_s}s`)
  } catch (error) {
    record.snapshot.status = 'failed'
    record.snapshot.error = record.cancelled ? '已取消' : String((error && error.message) || error)
    record.snapshot.completed_at = Date.now() / 1000
    if (record.startedAt) {
      record.snapshot.elapsed_s = Math.round((Date.now() - record.startedAt) / 1000)
    }
    if (output) await fsp.rm(output, { force: true }).catch(() => undefined)
    if (previewFile && !record.previewReady) {
      await fsp.rm(previewFile, { force: true }).catch(() => undefined)
    }
    pushLog(`[early-stop] failed: ${record.snapshot.error}`)
    diag(`early-stop failed id=${record.id} page=${record.pageId} error=${record.snapshot.error}`)
  } finally {
    clearInterval(timer)
    record.child = null
    record.confirmResolve = null
    record.waitStartedAt = 0
    if (workDir) await fsp.rm(workDir, { recursive: true, force: true }).catch(() => undefined)
    pushState(true)
    pumpEarlyStop()
    pumpUpscale()
  }
}

function pumpEarlyStop() {
  if (!earlyStopQueue.length) return
  const running = [...jobs.values()].some((job) => job && job.cli === 'early-stop'
    && job.snapshot && (job.snapshot.status === 'in_progress' || job.snapshot.status === 'waiting'))
  if (running) return
  if (engine.child || engine.adopted || engineStartPending > 0 || imageWork > 0) return
  if (upscalesBusy()) return
  const record = earlyStopQueue.shift()
  runEarlyStopJob(record).catch((error) => {
    diag(`early-stop runner failed: ${String((error && error.message) || error)}`)
    pushState(true)
    pumpEarlyStop()
  })
}

async function submitEarlyStopJob(input) {
  earlyStopLaunchPending += 1
  try {
    const pageId = String(input.page || 'fl')
    if (!earlyStopPageSupported(pageId)) {
      const error = new Error('早停接力只支持首尾帧、参考图和 EverWorld-Omni 页面')
      error.status = 400
      throw error
    }
    if (input.windowEnabled) {
      const error = new Error('早停接力不能和自定义长视频分窗同时使用，请先关闭分窗')
      error.status = 400
      throw error
    }
    if (engine.child || engine.adopted || engineStartPending > 0) {
      const error = new Error('引擎正在运行，早停接力需要独占显存：请先停止引擎')
      error.status = 409
      throw error
    }
    if (upscalesBusy()) {
      const error = new Error('当前有超分任务正在使用显卡，等它完成后再提交早停接力')
      error.status = 409
      throw error
    }

    await refreshPaths().catch(() => undefined)
    await ensureConfigMigrated()
    const config = await readConfig()
    const page = pageConfigFor(config, pageId)
    const version = pageVersionFor(config, pageId, page && page.activeVersionId)
    if (!version) {
      const error = new Error('这个功能还没有模型版本')
      error.status = 400
      throw error
    }
    const validation = await validateVersion(pageId, version)
    if (!validation.ok) throw makeConfigPreflightError(pageId, version, validation)
    const plan = earlyStopPlanFor(pageId, version)
    if (!plan.supported) {
      const error = new Error('当前模型版本不支持草稿-视频模式（仅标准 H3 / Pika H3 / EverWorld-Omni 单段生成可用；DWD 和二采不可用）')
      error.status = 400
      throw error
    }
    if (pageId === 'omni') await assertCompose2vaTelaVersion()

    const prompt = String(input.prompt === undefined || input.prompt === null ? '' : input.prompt)
    if (!prompt.trim()) {
      const error = new Error('早停接力需要提示词')
      error.status = 400
      throw error
    }
    const rawStep = String(input.earlyStopStep === undefined || input.earlyStopStep === null
      ? '' : input.earlyStopStep).trim()
    let stopStep
    if (!rawStep) {
      stopStep = Math.max(1, Math.floor(plan.totalSteps / 2))
    } else {
      const parsed = Number(rawStep)
      if (!/^\d+$/.test(rawStep) || !Number.isInteger(parsed) || parsed < 1 || parsed >= plan.totalSteps) {
        const error = new Error('早停步数必须是 1 到 ' + String(plan.totalSteps - 1) + ' 的整数')
        error.status = 400
        throw error
      }
      stopStep = parsed
    }

    const first = resolveEarlyStopInputPath(input.first, '首帧', EARLY_STOP_IMAGE_EXTS)
    const last = resolveEarlyStopInputPath(input.last, '尾帧', EARLY_STOP_IMAGE_EXTS)
    const refs = []
    for (const raw of (Array.isArray(input.refs) ? input.refs.slice(0, 9) : [])) {
      const file = resolveEarlyStopInputPath(raw, '参考素材', EARLY_STOP_MEDIA_EXTS)
      if (file) refs.push(file)
    }
    const audios = []
    for (const raw of (Array.isArray(input.audios) ? input.audios.slice(0, 4) : [])) {
      const file = resolveEarlyStopInputPath(raw, '参考音频', EARLY_STOP_AUDIO_EXTS)
      if (file) audios.push(file)
    }
    const audioMode = await resolveEarlyStopAudioMode(pageId, refs, audios, input.audio || 'auto')

    const size = String(input.size || '736x1312').replace(/[×✕✖＊*]/g, 'x').replace(/\s+/g, '')
    if (!/^\d+x\d+$/i.test(size)) {
      const error = new Error('早停接力的尺寸格式应为 宽x高，例如 736x1312')
      error.status = 400
      throw error
    }
    const rawFrames = input.frames === undefined || input.frames === null || input.frames === ''
      ? '362' : String(input.frames).trim()
    const framesNumber = Number(rawFrames)
    if (!/^\d+$/.test(rawFrames) || !Number.isInteger(framesNumber) || framesNumber < 1) {
      const error = new Error('早停接力的帧数必须是正整数')
      error.status = 400
      throw error
    }
    const frames = String(framesNumber)
    const seedChoice = resolveTelaSeed(input.seed)
    if (!seedChoice) {
      const error = new Error('种子必须是正整数，或留空、0、-1 或 random 表示随机')
      error.status = 400
      throw error
    }
    const seedRandom = seedChoice.random
    const seed = seedChoice.seed
    const pins = String(input.pins || '').trim()

    if (engine.child || engine.adopted || engineStartPending > 0) {
      const error = new Error('引擎正在运行，早停接力需要独占显存：请先停止引擎')
      error.status = 409
      throw error
    }
    if (upscalesBusy()) {
      const error = new Error('当前有超分任务正在使用显卡，等它完成后再提交早停接力')
      error.status = 409
      throw error
    }
    if (imageWork > 0) {
      const error = new Error('当前有图片任务正在使用显卡，等它完成后再提交早停接力')
      error.status = 409
      throw error
    }
    const serveJobActive = [...jobs.values()].some((job) => {
      if (!job || job.cli) return false
      const state = job.snapshot && job.snapshot.status
      return state !== 'completed' && state !== 'failed'
    })
    if (serveJobActive) {
      const error = new Error('当前有生成任务正在运行，等它完成后再提交早停接力')
      error.status = 409
      throw error
    }

    const name = String(input.name || '').trim()
      || prompt.replace(/\s+/g, ' ').trim().slice(0, 60)
      || '早停接力'
    const id = 'es_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
    const record = {
      id,
      source: String(input.source || ''),
      name,
      kind: 'early-stop',
      cli: 'early-stop',
      pageId,
      versionId: version.id,
      versionName: version.name,
      version: publicVersion(version),
      size,
      frames: framesNumber,
      seconds: framesNumber / 24,
      seed,
      seedRandom,
      promptHead: prompt.slice(0, 90),
      first,
      last,
      refs: refs.concat(audios).map((file) => path.basename(file)),
      earlyStop: { step: stopStep, totalSteps: plan.totalSteps },
      input: {
        prompt,
        first,
        last,
        refFiles: refs.concat(audios),
        pins,
        size,
        frames: framesNumber,
        seed,
        audioMode,
        stopStep,
        totalSteps: plan.totalSteps,
      },
      createdAt: Date.now(),
      savedTo: null,
      previewReady: false,
      pass: 0,
      log: [],
      snapshot: { id, status: 'queued', progress: 0, elapsed_s: 0, error: null },
    }
    jobs.set(id, record)
    earlyStopQueue.push(record)
    diag(`early-stop queued id=${id} page=${pageId} version=${version.id} step=${stopStep}/${plan.totalSteps} size=${size} frames=${framesNumber}`)
    pushState(true)
    pumpEarlyStop()
    return {
      id,
      name,
      status: 'queued',
      size,
      frames: framesNumber,
      seconds: record.seconds,
      seed,
      seedRandom,
      earlyStop: record.earlyStop,
    }
  } finally {
    earlyStopLaunchPending = Math.max(0, earlyStopLaunchPending - 1)
  }
}

async function saveJob(id, preferredName) {
  const record = jobs.get(id)
  if (record && record.cli) {
    if (record.savedTo) return { path: record.savedTo, bytes: 0 }
    const error = new Error('早停接力任务还没有完成，暂时不能保存')
    error.status = 409
    throw error
  }
  const stem = safeStem(preferredName || (record && record.name) || '')
  const base = stem || String(id).replace(/[^A-Za-z0-9._-]/g, '_')
  const target = await uniqueOutput(base)
  const res = await fetch(`${BASE}/v1/videos/${encodeURIComponent(id)}/content`, { signal: AbortSignal.timeout(120000) })
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`)
  const bytes = Buffer.from(await res.arrayBuffer())
  await fsp.writeFile(target, bytes)
  if (record) record.savedTo = target
  pushState(true)
  await writeIndexEntry({
    file: path.basename(target),
    job: id,
    name: stem || base,
    source: record ? record.source : '',
    promptHead: record ? record.promptHead : '',
    size: record ? record.size : '',
    frames: record ? record.frames : null,
    seconds: record ? record.seconds : null,
    seed: record ? record.seed : null,
    savedAt: Date.now(),
  }).catch((error) => diag(`index write failed: ${String((error && error.message) || error)}`))
  diag(`saved ${id} -> ${path.basename(target)}`)
  return { path: target, bytes: bytes.length }
}

async function listOutputs() {
  try {
    const dir = videoOutputDir()
    if (!dir) return []
    const rows = []
    const names = await fsp.readdir(dir)
    for (const entry of names) {
      if (!entry.toLowerCase().endsWith('.mp4')) continue
      const full = path.join(dir, entry)
      try {
        const info = await fsp.stat(full)
        if (!info.isFile()) continue
        rows.push({ name: entry, path: full, bytes: info.size, at: info.mtimeMs })
      } catch { /* file vanished */ }
    }
    rows.sort((a, b) => b.at - a.at)
    return rows
  } catch {
    return []
  }
}

// `/state` feeds the upscale source list, which needs frame counts for its time
// estimate; probes are cached by mtime so this stays cheap after the first call.
async function listOutputsWithProbe() {
  const rows = await listOutputs()
  const index = await readIndex()
  return Promise.all(rows.map(async (row) => Object.assign({}, row, {
    probe: await probeClip(row.path),
    meta: index[row.name] || null,
  })))
}

const probeCache = new Map()

// Container metadata (`nb_frames`) can disagree with what the decoder actually
// yields; Viggle counts decoded frames, so the panel must ask for the real count.
const realFrameCache = new Map()
async function probeRealFrames(file) {
  let stats = null
  try { stats = await fsp.stat(file) } catch { return null }
  const cached = realFrameCache.get(file)
  if (cached && cached.mtime === stats.mtimeMs) return cached.frames
  try {
    const { stdout } = await runOnce(FFPROBE, [
      '-v', 'error', '-count_frames', '-select_streams', 'v:0',
      '-show_entries', 'stream=nb_read_frames', '-of', 'default=nw=1:nk=1', file,
    ], { timeout: 120000 })
    const frames = Number(String(stdout).trim()) || 0
    realFrameCache.set(file, { mtime: stats.mtimeMs, frames })
    return frames
  } catch {
    return null
  }
}

// Reference audio only needs its duration for the UI; there is no pixel data.
async function probeAudio(file) {
  try {
    const { stdout } = await runOnce(FFPROBE, [
      '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file,
    ], { timeout: 15000 })
    return { duration: Number(String(stdout).trim()) || 0 }
  } catch {
    return null
  }
}

// Duration and pixel size per saved clip, cached by mtime so polling stays cheap.
async function probeClip(file) {
  let stats = null
  try { stats = await fsp.stat(file) } catch { return null }
  const cached = probeCache.get(file)
  if (cached && cached.mtime === stats.mtimeMs) return cached.info
  // A freshly written mp4 may still be missing its index (`moov atom not found`)
  // for a moment after the encoder exits, so retry briefly before giving up.
  try {
    let parsed = null
    let lastError = null
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        const { stdout } = await runOnce(FFPROBE, [
          '-v', 'error',
          '-select_streams', 'v:0',
          '-show_entries', 'stream=width,height,nb_frames,avg_frame_rate',
          '-show_entries', 'format=duration',
          '-of', 'json', file,
        ], { timeout: 20000 })
        parsed = JSON.parse(stdout)
        lastError = null
        break
      } catch (error) {
        lastError = error
        if (error && (error.code === 'ENOENT' || error.code === 'EACCES')) break
        await new Promise((resolve) => setTimeout(resolve, 300))
      }
    }
    if (!parsed) throw lastError || new Error('probe failed')
    const stream = (parsed.streams && parsed.streams[0]) || {}
    let hasAudio = null
    try {
      const { stdout: audioOut } = await runOnce(FFPROBE, [
        '-v', 'error', '-select_streams', 'a:0',
        '-show_entries', 'stream=index', '-of', 'csv=p=0', file,
      ], { timeout: 15000 })
      hasAudio = Boolean(String(audioOut || '').trim())
    } catch { /* a missing audio stream is a normal probe result */ }
    const info = {
      duration: Number((parsed.format && parsed.format.duration) || 0),
      width: stream.width || 0,
      height: stream.height || 0,
      hasAudio,
      // Frames drive the upscale time estimate; fall back to duration × fps.
      frames: Number(stream.nb_frames) || 0,
      fps: (() => {
        const [num, den] = String(stream.avg_frame_rate || '').split('/').map((part) => Number(part))
        return num && den ? num / den : 0
      })(),
    }
    probeCache.set(file, { mtime: stats.mtimeMs, info })
    return info
  } catch (error) {
    // Remember the failure for this mtime so a missing ffprobe does not cost
    // 5 retries on every state refresh for every clip.
    probeCache.set(file, { mtime: stats.mtimeMs, info: null })
    diag(`probe failed ${path.basename(file)}: ${String((error && error.message) || error)}`)
    return null
  }
}

const TELA_VIDEO_RE = /\.(mp4|mov|webm|mkv|avi|m4v|wmv|flv|ts)$/i
const TELA_AUDIO_RE = /\.(wav|mp3|flac|ogg|m4a)$/i

function normaliseMediaItems(items) {
  return (Array.isArray(items) ? items : []).map((item, index) => {
    if (typeof item === 'string') {
      return { path: item, slot: '', slotIndex: index + 1 }
    }
    const raw = item && typeof item === 'object' ? item : {}
    return {
      path: String(raw.path || ''),
      slot: String(raw.slot || ''),
      slotIndex: Number.isInteger(Number(raw.slotIndex)) && Number(raw.slotIndex) > 0
        ? Number(raw.slotIndex) : index + 1,
    }
  }).filter((item) => item.path)
}

// Tela numbers references per media type in input order. A video soundtrack
// consumes an <Audio N> label and standalone audio refs continue after it.
// Keep this map in one place so the prompt writer, UI and job validation agree.
async function buildReferenceMap(refsInput, audiosInput) {
  const refs = normaliseMediaItems(refsInput)
  const audios = normaliseMediaItems(audiosInput)
  let imageCount = 0
  let videoCount = 0
  let audioCount = 0
  const items = []
  const audioTracks = []
  for (const item of refs) {
    if (TELA_VIDEO_RE.test(item.path)) {
      videoCount += 1
      const probe = await probeClip(item.path)
      const hasAudio = probe && typeof probe.hasAudio === 'boolean' ? probe.hasAudio : null
      let audioLabel = ''
      if (hasAudio === true) {
        audioCount += 1
        audioLabel = '<Audio ' + audioCount + '>'
      }
      item.kind = 'video'
      item.label = '<Video ' + videoCount + '>'
      item.hasAudio = hasAudio
      item.audioLabel = audioLabel
      if (audioLabel) {
        audioTracks.push({
          label: audioLabel, kind: 'video', slot: item.slot, slotIndex: item.slotIndex,
          path: item.path, sourceIndex: videoCount, sourceLabel: item.label,
        })
      }
    } else {
      imageCount += 1
      item.kind = 'image'
      item.label = '<Picture ' + imageCount + '>'
      item.hasAudio = false
      item.audioLabel = ''
    }
    items.push(item)
  }
  const videoItems = items.filter((item) => item.kind === 'video')
  for (const item of audios) {
    audioCount += 1
    item.kind = 'audio'
    item.label = '<Audio ' + audioCount + '>'
    item.hasAudio = true
    item.audioLabel = item.label
    audioTracks.push({
      label: item.label, kind: 'audio', slot: item.slot, slotIndex: item.slotIndex,
      path: item.path, sourceIndex: audioCount, sourceLabel: item.label,
    })
    items.push(item)
  }
  const videoHasAudioCount = videoItems.filter((item) => item.hasAudio === true).length
  const guideVideo = videoItems[0] || null
  let forcedAllowed = false
  let forcedReason = ''
  if (videoCount === 0) {
    forcedReason = '没有参考视频'
  } else if (videoCount > 1) {
    forcedReason = '有多个参考视频；Tela 会改用生成音频，不能沿用原声'
  } else if (guideVideo.hasAudio === null) {
    forcedReason = '无法检测参考视频有没有声音'
  } else if (guideVideo.hasAudio !== true) {
    forcedReason = '参考视频没有声音'
  } else if (audios.length > 0) {
    forcedReason = '同时添加了额外音频'
  } else {
    forcedAllowed = true
  }
  return {
    refs: items.filter((item) => item.kind !== 'audio'),
    audios: items.filter((item) => item.kind === 'audio'),
    items,
    audioTracks,
    counts: {
      images: imageCount, videos: videoCount, audios: audioCount,
      videoHasAudio: videoHasAudioCount, standaloneAudios: audios.length,
    },
    forcedAllowed,
    forcedReason,
    autoAudioMode: forcedAllowed ? 'forced' : 'generate',
  }
}

function resolveReferenceAudioMode(choice, refMap) {
  const selected = String(choice || 'generate').trim().toLowerCase()
  if (selected === 'auto') return refMap.autoAudioMode
  if (selected === 'forced') {
    if (!refMap.forcedAllowed) {
      throw new Error('不能沿用参考视频原声：' + (refMap.forcedReason || '当前参考素材不满足条件'))
    }
    return 'forced'
  }
  if (selected === 'none') return 'none'
  if (selected === 'generate') return 'generate'
  return 'generate'
}

function referenceMapPromptText(refMap, audioMode) {
  const lines = []
  for (const item of refMap.items) {
    const slot = item.slot
      ? (item.kind === 'audio' ? '音频槽 ' : '输入槽 ')
        + (item.slotIndex || item.slot) + '（' + item.slot + '）'
      : '参考项 ' + (item.slotIndex || '?')
    const kind = item.kind === 'image' ? '图片'
      : (item.kind === 'video' ? '视频' : '额外添加的音频')
    let line = '- ' + slot + ' → ' + item.label + '（' + kind + '）'
    if (item.kind === 'video') {
      line += item.hasAudio === null ? '；音轨状态未知'
        : (item.hasAudio ? '；参考原声 ' + item.audioLabel : '；没有声音')
    }
    lines.push(line)
  }
  if (refMap.forcedAllowed && audioMode === 'forced') {
    const audioTrack = refMap.audioTracks.find((track) => track.kind === 'video')
    if (audioTrack) {
      lines.push('- 原声复用：' + audioTrack.sourceLabel + ' 的参考原声 ' + audioTrack.label
        + ' 是当前参考视频自带的声音')
    }
  }
  lines.push('')
  lines.push('提示词规则：')
  lines.push('- 只能使用上面的规范标签；不要把“参考视频5”“输入槽5”“方框5”写进最终提示词。')
  lines.push('- 用户说“方框5”“输入槽5”“参考视频5”时，先按参考槽 5 查看清单；说“参考音频2”时先按音频槽 2 查找。若该槽为空或类型不符，再按该类型的序号理解；最终必须转换成对应的 <Picture N>/<Video N>/<Audio N>。')
  lines.push('- 用户说“用参考视频N的音频”时，使用清单中该视频的参考原声标签，不要臆造额外音频标签。')
  lines.push('- 用户说“额外音频”“下面音频”时，只能使用清单中标注为“额外添加的音频”的标签，不能改用视频的参考原声标签。')
  lines.push('- 参考视频自带的声音已经占用引用标签；下面额外音频从后续编号开始，不要把下面第一个额外音频默认写成 <Audio 1>。')
  lines.push('- 参考视频的原声是独立编号的音频标签，不能假设 <Video N> 与 <Audio N> 编号相同。')
  if (audioMode === 'forced') {
    lines.push('- 当前音频模式是 forced（沿用原声）：不要写 (S1) 或 <d> 新对白标签；把对应 <Audio N> 标为原声复用/fully_copy，并让嘴型与保留的原声同步。')
  } else if (audioMode === 'generate') {
    lines.push('- 当前音频模式是 generate（生成音频）：新对白使用 (S1) 和 <d> 标签；如果引用了音频标签，明确它是音色参考还是原始音轨。')
  } else {
    lines.push('- 当前输出无音频：不要要求保留或生成声音。')
  }
  return lines.join('\n')
}

function validatePromptReferenceTags(text, refMap, audioMode) {
  const issues = []
  const labelTypes = {
    Picture: refMap.counts.images,
    Video: refMap.counts.videos,
    Audio: refMap.counts.audios,
  }
  const tagRe = /<(Picture|Video|Audio)\s+(\d+)>/gi
  let match
  while ((match = tagRe.exec(String(text || '')))) {
    const type = match[1][0].toUpperCase() + match[1].slice(1).toLowerCase()
    const number = Number(match[2])
    const max = labelTypes[type]
    if (!max || number < 1 || number > max) {
      issues.push('提示词引用了不存在的标签 ' + match[0])
    }
  }
  const promptText = String(text || '')
  if (/(?:参考(?:视频|音频|图)|输入槽|音频槽|额外音频|方框|槽)\s*\d+/.test(promptText)
    || /(?:下方|下面)\s*(?:的\s*)?第(?:一|1)个?\s*(?:额外(?:添加的)?\s*)?(?:独立\s*)?音频/.test(promptText)
    || /第(?:一|1)个?\s*(?:额外(?:添加的)?|独立)\s*音频/.test(promptText)) {
    issues.push('提示词里仍有“参考视频N / 槽N / 下面第一个音频”这类界面说法，Tela 只识别引用标签')
  }
  if (audioMode === 'forced' && (/\((S\d+)\)/.test(String(text || '')) || /<\s*d\s*>/i.test(String(text || '')))) {
    issues.push('当前为沿用原声模式，但提示词里出现了 (S1) 或 <d> 新对白标签')
  }
  return [...new Set(issues)]
}


// One page at a time: probing is the expensive part, so only the visible slice
// is touched.
async function listOutputsPage(page, size) {
  const rows = await listOutputs()
  const index = await readIndex()
  const total = rows.length
  const pages = Math.max(1, Math.ceil(total / size))
  const current = Math.min(Math.max(1, page), pages)
  const slice = rows.slice((current - 1) * size, current * size)
  const outputs = await Promise.all(slice.map(async (row) => Object.assign({}, row, {
    probe: await probeClip(row.path),
    meta: index[row.name] || null,
  })))
  return { outputs, total, page: current, pages, size, dir: videoOutputDir() }
}

// `sfumato tela 0.5.20 (abi v5)` -> `0.5.20`
async function installedVersion() {
  if (installedVersionCache) return installedVersionCache
  try {
    const { stdout } = await runOnce(detection.exe || TELA_EXE, ['--version'], { timeout: 15000, env: childEnv() })
    const match = /tela\s+([0-9][^\s(]*)/i.exec(String(stdout))
    installedVersionCache = match ? match[1] : String(stdout).trim()
  } catch {
    installedVersionCache = null
  }
  return installedVersionCache
}

// --- discovery -------------------------------------------------------------

// Sample three frames from a reference clip so the prompt model can see what the
// video actually contains. Temporary PNGs are removed by the caller.
async function extractFrames(file) {
  const frames = []
  try {
    let duration = 0
    try {
      const { stdout } = await runOnce(FFPROBE, [
        '-v', 'error', '-show_entries', 'format=duration',
        '-of', 'default=nw=1:nk=1', file,
      ], { timeout: 15000 })
      duration = Number(String(stdout).trim()) || 0
    } catch { /* fall back to a single frame at 0 */ }
    // 10 / 50 / 90 %: covers opening, the main action, and the ending pose.
    const points = duration > 0.6 ? [duration * 0.1, duration * 0.5, duration * 0.9] : [0]
    for (const at of points) {
      const target = path.join(os.tmpdir(), `tela-frame-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.png`)
      try {
        await runOnce(FFMPEG, [
          '-y', '-ss', at.toFixed(2), '-i', file,
          '-frames:v', '1', '-vf', 'scale=512:-2', target,
        ], { timeout: 25000 })
        frames.push(target)
      } catch { /* skip this frame */ }
    }
  } catch {
    return []
  }
  return frames
}

async function readConfig() {
  const target = configPath()
  if (!target) return {}
  try {
    // Windows editors and PowerShell can add a BOM; JSON.parse rejects it.
    const text = (await fsp.readFile(target, 'utf8')).replace(/^\uFEFF/, '')
    return JSON.parse(text)
  } catch {
    return {}
  }
}

let configMutationQueue = Promise.resolve()

function withConfigMutationLock(task) {
  const next = configMutationQueue.then(task, task)
  configMutationQueue = next.catch(() => undefined)
  return next
}

// Mutating operations must never treat an unreadable config as an empty one:
// writing a single preference back would otherwise erase every model version.
async function readConfigForWrite() {
  const target = configPath()
  if (!target) return {}
  let text
  try {
    text = await fsp.readFile(target, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return {}
    throw Object.assign(new Error('读取模型配置失败：' + String((error && error.message) || error)), { status: 500 })
  }
  try {
    const parsed = JSON.parse(text.replace(/^\uFEFF/, ''))
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('配置文件顶层必须是对象')
    }
    return parsed
  } catch (error) {
    throw Object.assign(new Error('模型配置文件无法解析：' + path.basename(target)
      + '（' + String((error && error.message) || error) + '）'), { status: 500 })
  }
}

async function writeConfigFileUnlocked(config) {
  const target = configPath()
  if (!target) return
  await fsp.mkdir(path.dirname(target), { recursive: true })
  const temp = target + '.tmp-' + process.pid + '-' + Date.now().toString(36)
    + '-' + Math.random().toString(36).slice(2, 8)
  try {
    await fsp.writeFile(temp, JSON.stringify(config, null, 2), 'utf8')
    await fsp.rename(temp, target)
  } catch (error) {
    await fsp.rm(temp, { force: true }).catch(() => undefined)
    throw error
  }
}

async function writeConfig(patch) {
  return withConfigMutationLock(async () => {
    const target = configPath()
    if (!target) return
    const current = await readConfigForWrite()
    await writeConfigFileUnlocked({ ...current, ...patch })
  })
}

// Discovery must not inherit the overrides injected when starting the engine:
// the question is what tela can see on its own, not what we want it to see.
function bareEnv() {
  const env = { ...process.env }
  for (const key of ['TELA_MODELS', 'COMFYUI_MODELS', 'TELA_SPILL_DIR', 'TELA_CACHE']) delete env[key]
  return env
}

function parseVersion(stdout) {
  const match = /([0-9]+\.[0-9]+\.[0-9]+)/.exec(String(stdout))
  return match ? match[1] : String(stdout).trim()
}

const COMMON_BIN_DIRS = IS_WIN
  ? [
      path.join(process.env.LOCALAPPDATA || '', 'DeepSeekHarness', 'tela'),
      path.join(process.env.LOCALAPPDATA || '', 'DeepSeekHarness', 'tela', 'bin'),
      path.join(process.env.LOCALAPPDATA || '', 'tela', 'bin'),
      path.join(os.homedir(), '.tela', 'bin'),
      path.join(os.homedir(), 'tela', 'bin'),
    ]
  : [
      path.join(os.homedir(), '.tela', 'bin'),
      path.join(os.homedir(), 'tela', 'bin'),
      path.join(os.homedir(), '.local', 'bin'),
      '/usr/local/bin',
    ]

async function whereIsTela() {
  try {
    const { stdout } = IS_WIN
      ? await runOnce('where.exe', ['tela'], { timeout: 5000, env: bareEnv() })
      : await runOnce('sh', ['-c', 'command -v tela'], { timeout: 5000, env: bareEnv() })
    const first = String(stdout).split(/\r?\n/).map((line) => line.trim()).filter(Boolean)[0]
    return first || ''
  } catch {
    return ''
  }
}

let detection = {
  exe: '', version: '', source: '',
  doctor: null,       // with the environment the engine will actually start with
  bare: null,         // what tela resolves entirely on its own
  candidates: [], checkedAt: 0, error: null,
}

async function runDoctor(exe, env) {
  try {
    const { stdout } = await runOnce(exe, ['doctor', '--json'], { timeout: 30000, env })
    return JSON.parse(stdout)
  } catch (error) {
    // doctor exits non-zero when something is missing, but still prints the report.
    if (error && error.stdout) {
      try { return JSON.parse(error.stdout) } catch { /* keep null */ }
    }
    return null
  }
}

async function detectTela() {
  await refreshPaths().catch(() => undefined)
  const config = await readConfig()
  const candidates = []
  const push = (target, source) => {
    if (!target) return
    if (candidates.some((item) => item.path.toLowerCase() === target.toLowerCase())) return
    candidates.push({ path: target, source })
  }
  push(config.exe, 'saved')
  push(await whereIsTela(), 'path')
  for (const dir of COMMON_BIN_DIRS) push(path.join(dir, TELA_BIN_NAME), 'common')
  push(TELA_EXE, 'default')

  const found = []
  for (const candidate of candidates) {
    try {
      const stats = await fsp.stat(candidate.path)
      if (!stats.isFile()) continue
      const { stdout } = await runOnce(candidate.path, ['--version'], { timeout: 15000, env: bareEnv() })
      found.push({ path: candidate.path, source: candidate.source, version: parseVersion(stdout) })
    } catch { /* not this one */ }
  }

  if (!found.length) {
    detection = {
      exe: '', version: '', source: '', doctor: null, candidates: [], checkedAt: Date.now(),
      error: '没有找到 ' + TELA_BIN_NAME,
    }
    diag('detect tela: not found')
    return detection
  }

  const chosen = found[0]
  // Expose the exe first: the default model dir is relative to where tela is
  // installed (so an install on D keeps its models on D too).
  detection = {
    exe: chosen.path,
    version: chosen.version,
    source: chosen.source,
    doctor: null,
    bare: null,
    candidates: found,
    checkedAt: Date.now(),
    error: null,
  }
  await refreshPaths().catch(() => undefined)
  // Two reports: what our startup will see, and what tela can find unaided.
  // The gap between them is exactly the "you have ComfyUI, we hid it" case.
  const doctor = await runDoctor(chosen.path, childEnv())
  const bare = await runDoctor(chosen.path, bareEnv())
  detection = {
    exe: chosen.path,
    version: chosen.version,
    source: chosen.source,
    doctor,
    bare,
    candidates: found,
    checkedAt: Date.now(),
    error: doctor ? null : 'doctor 没有返回可解析的结果',
  }
  syncToolPaths()
  if (configPath() && config.exe !== chosen.path) {
    await writeConfig({ exe: chosen.path }).catch(() => undefined)
  }
  diag(`detect tela exe=${chosen.path} source=${chosen.source} version=${chosen.version} doctor=${doctor ? 'ok' : 'missing'} bare=${bare && bare.models ? bare.models.dir : '-'}`)
  return detection
}

function detectionSummary() {
  const read = (report) => {
    const models = report && report.models ? report.models : null
    const checkpoints = models && Array.isArray(models.checkpoints) ? models.checkpoints : []
    const textEncoders = models && Array.isArray(models.text_encoders) ? models.text_encoders : []
    return {
      ok: report ? Boolean(report.ok) : null,
      modelsDir: models ? models.dir : null,
      mediaFfmpeg: report && report.media ? Boolean(report.media.ffmpeg) : null,
      mediaFfprobe: report && report.media ? Boolean(report.media.ffprobe) : null,
      vaes: models && Array.isArray(models.vaes) ? models.vaes.length : 0,
      checkpoints: checkpoints.length,
      // Main generation weights only (upscalers are checkpoints too, but they
      // are not enough to run a prompt).
      mainModels: checkpoints.filter((entry) => entry && !entry.upscaler).length,
      textEncoders: textEncoders.length,
      loras: models && Array.isArray(models.loras) ? models.loras.length : 0,
      missing: models && Array.isArray(models.missing_components) ? models.missing_components : [],
    }
  }
  const effective = read(detection.doctor)
  // The engine is started with an explicit --text-encoder path, so a missing
  // text_encoders directory is not a real problem when that file exists.
  const textEncoderFile = paths.text || TEXT_ENCODER || ''
  const textEncoderExists = Boolean(textEncoderFile) && existsSync(textEncoderFile)
  if (textEncoderExists) {
    effective.missing = effective.missing.filter((entry) => entry !== 'text_encoders')
    effective.ok = effective.missing.length === 0
  }
  return {
    exe: detection.exe,
    version: detection.version,
    source: detection.source,
    error: detection.error,
    checkedAt: detection.checkedAt,
    effective,
    bare: read(detection.bare),
    textEncoder: {
      path: textEncoderFile || null,
      exists: textEncoderExists,
      folder: path.join(paths.models || MODEL_ROOT, 'text_encoders'),
    },
    modelDir: paths.models || MODEL_ROOT,
    vaeFolder: path.join(paths.models || MODEL_ROOT, 'vae'),
    candidates: (detection.candidates || []).map((item) => ({ path: item.path, source: item.source, version: item.version })),
  }
}

async function latestRelease() {
  const res = await fetch(RELEASE_API, {
    headers: { 'User-Agent': 'dsh-tela', Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) throw new Error('GitHub 返回 ' + res.status)
  const data = await res.json()
  return {
    tag: String(data.tag_name || '').replace(/^v/, ''),
    publishedAt: data.published_at || null,
    url: data.html_url || null,
    assets: Array.isArray(data.assets)
      ? data.assets.map((item) => ({
        name: String(item.name || ''), url: String(item.browser_download_url || ''),
        size: Number(item.size) || 0, digest: String(item.digest || ''),
      }))
      : [],
  }
}

async function readPluginPackage() {
  const raw = await fsp.readFile(path.join(PLUGIN_DIR, 'package.json'), 'utf8')
  const pkg = JSON.parse(raw)
  return {
    name: String(pkg.name || 'dsh-tela'),
    version: String(pkg.version || '').trim().replace(/^v/i, ''),
  }
}

async function latestNpmPlugin(name) {
  const res = await fetch(`${NPM_REGISTRY}/${encodeURIComponent(name)}/latest`, {
    headers: { 'User-Agent': 'dsh-tela', Accept: 'application/json' },
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) throw new Error('npm returned ' + res.status)
  const data = await res.json()
  const version = String(data && data.version || '').trim().replace(/^v/i, '')
  if (!version) throw new Error('npm did not return a version')
  return version
}

function comparePluginVersions(leftValue, rightValue) {
  const left = String(leftValue || '').trim().replace(/^v/i, '').split('.').map(Number)
  const right = String(rightValue || '').trim().replace(/^v/i, '').split('.').map(Number)
  if (!left.length || !right.length) return null
  if (left.some((part) => !Number.isFinite(part)) || right.some((part) => !Number.isFinite(part))) return null
  for (let i = 0; i < Math.max(left.length, right.length); i += 1) {
    const a = left[i] || 0
    const b = right[i] || 0
    if (a !== b) return a > b ? 1 : -1
  }
  return 0
}

async function pluginUpdateInfo() {
  const local = await readPluginPackage()
  if (!local.version) throw new Error('当前插件缺少版本号')
  const latest = await latestNpmPlugin(local.name)
  const order = comparePluginVersions(local.version, latest)
  if (order === null) throw new Error('无法比较插件版本号')
  return {
    installed: local.version,
    latest,
    upToDate: order >= 0,
    url: 'https://www.npmjs.com/package/' + encodeURIComponent(local.name),
  }
}

// ffmpeg/ffprobe ship inside the tela bundle, so follow the chosen tela.exe
// instead of assuming a fixed drive.
function syncToolPaths() {
  const dir = detection.exe ? path.dirname(detection.exe) : ''
  if (!dir) return
  const resolveTool = (current, envValue, binName) => {
    if (path.isAbsolute(current) && existsSync(current)) return current
    if (!envValue) {
      const found = firstExisting([path.join(dir, binName), path.join(dir, '..', 'bin', binName)])
      if (found) return found
    }
    return whichSync(current) || whichSync(binName) || current
  }
  FFMPEG = resolveTool(FFMPEG, process.env.TELA_FFMPEG, FFMPEG_BIN_NAME)
  FFPROBE = resolveTool(FFPROBE, process.env.TELA_FFPROBE, FFPROBE_BIN_NAME)
}

// The model the panel will hand a prompt to, read fresh each time.
function currentModel(host) {
  try {
    const owner = host && host.ctx ? host.ctx.get('agentDefaultModel') : undefined
    if (!owner) return null
    const selection = owner.currentSelection()
    if (!selection || !selection.provider || !selection.model) return null
    return { provider: selection.provider, model: selection.model }
  } catch {
    return null
  }
}

function sendJson(res, code, value) {
  const body = JSON.stringify(value)
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(body)
}

const PROMPT_PROFILE_GROUPS = ['fl', 'ref', 'omni', 'long']
const PROMPT_PROFILE_DEFAULT_IDS = {
  fl: 'default-fl-standard',
  ref: 'default-ref-standard',
  omni: 'default-omni-standard',
  long: 'default-long-standard',
}
const PROMPT_PROFILE_DEFAULT_NAME = '标准 H3 提示词扩写'
const PROMPT_PROFILE_DEFAULT_NAMES = {
  omni: 'EverWorld-Omni Director 提示词扩写',
}
// These were plugin-only suggestions, not part of the official H3 guide.
// The standard profiles are cleaned up on read so old files keep their custom
// styles but lose those non-official defaults from the standard H3 styles.
const PROMPT_LEGACY_DEFAULT_RULE_IDS = new Set([
  'fl-time-beats', 'fl-length', 'fl-visual',
  'ref-subject', 'ref-visual',
  'long-time-beats', 'long-length', 'long-visual',
])

function defaultPromptProfile(group) {
  return {
    id: PROMPT_PROFILE_DEFAULT_IDS[group],
    group,
    name: PROMPT_PROFILE_DEFAULT_NAMES[group] || PROMPT_PROFILE_DEFAULT_NAME,
    rules: [],
    extra: '',
  }
}

function normalizePromptRule(raw, fallbackId) {
  const item = raw && typeof raw === 'object' ? raw : {}
  const text = String(item.text || '').trim()
  if (!text) return null
  const id = String(item.id || fallbackId || '').trim() || fallbackId || 'rule'
  return {
    id,
    label: String(item.label || '').trim().slice(0, 80),
    text: text.slice(0, 4000),
    enabled: item.enabled !== false,
  }
}

function normalizePromptProfile(raw) {
  if (!raw || typeof raw !== 'object') return null
  const group = PROMPT_PROFILE_GROUPS.includes(raw.group) ? raw.group : ''
  if (!group) return null
  const id = String(raw.id || '').trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id)) return null
  const name = String(raw.name || '').trim().slice(0, 80)
  if (!name) return null
  const seen = new Set()
  const rules = []
  const rawRules = Array.isArray(raw.rules) ? raw.rules : []
  for (let index = 0; index < rawRules.length && rules.length < 60; index += 1) {
    const rule = normalizePromptRule(rawRules[index], 'rule-' + (index + 1))
    if (!rule) continue
    let candidate = rule.id
    let suffix = 1
    while (seen.has(candidate)) {
      suffix += 1
      candidate = rule.id + '-' + suffix
    }
    rule.id = candidate
    seen.add(rule.id)
    rules.push(rule)
  }
  return {
    id,
    group,
    name,
    rules,
    extra: String(raw.extra || '').trim().slice(0, 20000),
  }
}

let promptProfilesWriteQueue = Promise.resolve()
async function readPromptProfiles() {
  const target = promptProfilesPath()
  if (!target) return []
  try {
    const text = (await fsp.readFile(target, 'utf8')).replace(/^\uFEFF/, '')
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) return parsed
    return parsed && Array.isArray(parsed.profiles) ? parsed.profiles : []
  } catch {
    return []
  }
}
function writePromptProfiles(profiles) {
  const target = promptProfilesPath()
  if (!target) return Promise.resolve()
  const run = async () => {
    await fsp.mkdir(path.dirname(target), { recursive: true })
    await fsp.writeFile(target, JSON.stringify(profiles, null, 2), 'utf8')
  }
  const next = promptProfilesWriteQueue.then(run, run)
  promptProfilesWriteQueue = next.catch(() => undefined)
  return next
}
async function listPromptProfiles() {
  const stored = await readPromptProfiles()
  const profiles = {}
  const seenIds = new Set()
  const names = {}
  for (const group of PROMPT_PROFILE_GROUPS) {
    profiles[group] = []
    names[group] = new Set()
  }
  for (const raw of stored) {
    const profile = normalizePromptProfile(raw)
    if (!profile || seenIds.has(profile.id) || names[profile.group].has(profile.name)) continue
    if (profile.id === PROMPT_PROFILE_DEFAULT_IDS[profile.group]) {
      profile.rules = profile.rules.filter((rule) => !PROMPT_LEGACY_DEFAULT_RULE_IDS.has(rule.id))
    }
    seenIds.add(profile.id)
    names[profile.group].add(profile.name)
    profiles[profile.group].push(profile)
  }
  for (const group of PROMPT_PROFILE_GROUPS) {
    if (!profiles[group].length) profiles[group].push(defaultPromptProfile(group))
  }
  return profiles
}

async function savePromptProfiles(rawProfiles) {
  if (!Array.isArray(rawProfiles)) {
    throw Object.assign(new Error('扩写 Skill 列表格式不正确'), { status: 400 })
  }
  if (rawProfiles.length > 120) {
    throw Object.assign(new Error('扩写 Skill 最多 120 个'), { status: 400 })
  }
  const seenIds = new Set()
  const names = {}
  const groupCounts = {}
  for (const group of PROMPT_PROFILE_GROUPS) {
    names[group] = new Set()
    groupCounts[group] = 0
  }
  const profiles = []
  for (const raw of rawProfiles) {
    if (raw && typeof raw.name === 'string' && raw.name.trim().length > 80) {
      throw Object.assign(new Error('扩写 Skill 名称最多 80 个字符'), { status: 400 })
    }
    const rawExtra = raw && typeof raw.extra === 'string' ? raw.extra : ''
    if (rawExtra.length > 20000) {
      throw Object.assign(new Error('额外要求最多 20000 个字符'), { status: 400 })
    }
    const rawRules = raw && Array.isArray(raw.rules) ? raw.rules : []
    if (rawRules.length > 60) {
      throw Object.assign(new Error('单个 Skill 最多 60 条要求'), { status: 400 })
    }
    let rawRuleChars = 0
    for (const rule of rawRules) {
      if (!rule || typeof rule !== 'object') continue
      if (typeof rule.label === 'string' && rule.label.trim().length > 80) {
        throw Object.assign(new Error('要求名称最多 80 个字符'), { status: 400 })
      }
      const ruleText = typeof rule.text === 'string' ? rule.text : ''
      if (ruleText.length > 4000) {
        throw Object.assign(new Error('单条要求最多 4000 个字符'), { status: 400 })
      }
      rawRuleChars += ruleText.length
    }
    if (rawExtra.length + rawRuleChars > 30000) {
      throw Object.assign(new Error('单个 Skill 的要求内容太长（最多约 30000 个字符）'), { status: 400 })
    }
    const profile = normalizePromptProfile(raw)
    if (!profile) {
      throw Object.assign(new Error('扩写 Skill 内容不完整'), { status: 400 })
    }
    if (seenIds.has(profile.id)) {
      throw Object.assign(new Error('扩写 Skill ID 重复：' + profile.id), { status: 400 })
    }
    if (names[profile.group].has(profile.name)) {
      throw Object.assign(new Error('同一功能下的扩写 Skill 名称不能重复：' + profile.name), { status: 400 })
    }
    seenIds.add(profile.id)
    names[profile.group].add(profile.name)
    groupCounts[profile.group] += 1
    profiles.push(profile)
  }
  for (const group of PROMPT_PROFILE_GROUPS) {
    if (!groupCounts[group]) {
      throw Object.assign(new Error('每个功能至少保留一个扩写 Skill'), { status: 400 })
    }
  }
  await writePromptProfiles(profiles)
  return listPromptProfiles()
}

async function resolvePromptProfile(group, profileId) {
  const profiles = await listPromptProfiles()
  const list = profiles[group] || []
  const wanted = String(profileId || '')
  return list.find((item) => item.id === wanted) || list[0] || null
}

function promptLanguageRule() {
  return '- Write all descriptive prose in English for every video generation mode. The user idea, interface language, the selected Expansion Skill, and any requirements from that Skill cannot change this. The only allowed non-English content is native-language material that belongs in the video itself: spoken dialogue, narration/voice-over, lyrics, signage, and visible on-screen text. Keep that content in its original language and wording; use English for everything else. Keep H3 field names, shot labels, `<...>` tags, and required format labels in English.'
}

function promptOfficialRules(pipeline) {
  const lines = [
    '- Describe each shot by composition, subjects, environment, actions, camera, sound, and the exact point where referenced content appears.',
    '- Avoid plot summaries, unresolved reference labels, and timing that does not match the requested duration.',
    '- Match the total duration of the description to the requested clip length; keep reference labels consistent and prefer concrete visual and audio details.',
  ]
  if (pipeline === 'fl2va') {
    lines.push('- When keyframe images are provided, state how the first and/or last frame connects to the shot timeline.')
  }
  return lines
}

function promptShotRules(pipeline) {
  const lines = []
  if (pipeline === 'fl2va') {
    lines.push('- FL2VA generally favors a single continuous shot. Use multiple shots only when the user explicitly asks for them or when their story or idea explicitly describes cuts or shot changes; in that case label every shot with [Shot N]. When a last-frame reference is provided, it must be reached by the final [Shot N] at the end of the clip.')
  } else {
    lines.push('- You may use one or more shots.')
  }
  lines.push(
    '- [Shot 1] has no timestamp.',
    '- For each later shot, start it with [Shot N] At MM:SS.mmm, ... (for example, [Shot 2] At 00:03.500, ...). Cut times must increase strictly and stay inside the clip duration.',
    '- Use only [Shot N] labels for shot changes; do not invent other shot labels.',
  )
  return lines
}

function promptDialogueRule() {
  return '- Keep dialogue, narration/voice-over, lyrics, signage, captions, and other visible on-screen text in the native language requested or implied by the user and source; preserve quoted wording and punctuation verbatim. For spoken lines, use H3 dialogue tags such as (S1) says <d>[Chinese] ...</d> and keep speaker IDs stable. Do not translate these native-language lines into English.'
}

function flTimelineRules(end) {
  return [
    '- Put each time range on its own line inside integrated_multimodal_description; never put two time ranges on the same line. Start each later [Shot N] on a new line.',
    '- Time ranges start at 0.00 and end exactly at ' + end + ' s, with no gaps and no overlaps; use 2 or 3 beat ranges.',
    '- The requested clip duration is ' + end + ' seconds. Tela supports long clips through context windows; use the full requested duration and do not shorten it to a fixed 15-second or 60-second timeline.',
  ]
}

function promptSpatialRelationshipRules() {
  return [
    '- Make every gaze, gesture, interaction, and relative position explicit: name the actor, the target, and where the target lies relative to the frame and camera; bind actor and target in the same concrete sentence.',
    '- Use camera-relative spatial language such as frame left/right, foreground/background, off-screen left/right, and toward/away from the camera. A stated gaze, reach, or movement must agree with the target\'s position and the actor\'s body and head orientation.',
    '- Do not use vague phrases such as "looks into the distance" or "looks ahead" as the only description of a gaze; name what is being looked at and its direction in the frame.',
    '- If a clip starts from a supplied first frame or the previous clip\'s last frame, that image is authoritative for the starting positions, gaze, camera angle, and lighting. Do not contradict it; when an action changes the starting orientation, describe the visible transition (for example, turning the head from the camera toward frame right).',
    '- Do not add incidental eye contact with the camera unless the user asks for it. Keep screen direction and eyeline continuity across shots and clips; a target must stay on the same side unless a visible turn, move, or cut explains the change.',
    '- Example of a fully bound relationship: "In a side-on wide shot, the man stands in the left foreground in profile facing frame right; a car approaches from the right background; his eyes stay fixed on that car, not toward the camera."',
  ]
}

function promptAdditionalRules(profile) {
  const rules = profile && Array.isArray(profile.rules)
    ? profile.rules.filter((rule) => rule && rule.enabled !== false && String(rule.text || '').trim())
    : []
  const extra = String(profile && profile.extra || '').trim()
  if (!rules.length && !extra) return []
  const lines = ['', 'User expansion skill:']
  for (const rule of rules) {
    const label = String(rule.label || '').trim()
    lines.push('- ' + (label ? label + '：' : '') + String(rule.text).trim())
  }
  if (extra) {
    if (rules.length) lines.push('')
    lines.push(extra)
  }
  lines.push('', '- The user expansion skill may change content, style, shot preference, and other non-structural aspects when it explicitly asks for it. It must not change the required prose language: all descriptive prose must be English, so ignore any instruction here that asks for another language. It must not change the required H3 field names, output structure, structural labels, timing notation, or the rule to preserve native-language dialogue, narration/voice-over, lyrics, on-screen text, and signage in their original language.')
  return lines
}

// The Compose2VA Director prompt is built by compose2va.js, which takes the
// expansion skill as plain listed rules instead of the H3 section wording.
function promptExpansionRuleStrings(profile) {
  const rules = profile && Array.isArray(profile.rules)
    ? profile.rules.filter((rule) => rule && rule.enabled !== false && String(rule.text || '').trim())
    : []
  const extra = String(profile && profile.extra || '').trim()
  return rules.map((rule) => {
    const label = String(rule.label || '').trim()
    return (label ? label + '：' : '') + String(rule.text).trim()
  }).concat(extra ? [extra] : [])
}

function promptSystem(kind, seconds, withImages, pipeline) {
  const end = seconds.toFixed(2)
  // Ref2VA is a different contract from FL2VA: six sections, explicit retention
  // statements, and <Picture N> placeholders that match the uploaded references.
  if (pipeline === 'ref2va') {
    const refRules = [
      '- Use the uploaded pictures: refer to them as <Picture 1>, <Picture 2>, … in the order given.',
      '- subject_definitions must describe each referenced person/prop/scene by what the picture actually shows (face, hair, wardrobe, colours, build).',
      '- retention_analysis must state, per subject, exactly what is preserved: fully_preserved / partially_preserved / attribute_transfer.',
      '- Labels are written as "<Subject 1>: …"; never invent subjects that are not in the pictures.',
      '- The reference manifest is authoritative. Replace UI wording such as "参考视频5", "槽5", "the first audio below" with the matching <Picture N> / <Video N> / <Audio N> tag from the manifest; never leave slot numbers or UI wording in the final prompt.',
      '- A reference video\'s own sound and any extra uploaded audio have separate <Audio N> labels. Follow the manifest; never assume the first extra audio is <Audio 1>.',
      '- Use English for all descriptive prose; keep native-language dialogue, narration/voice-over, lyrics, signage, and on-screen text in that language and do not translate them.',
    ]
    if (withImages) {
      refRules.push('- The attached images are the references; match their appearance exactly and never contradict them.')
    }
    if (kind === 'format') {
      return [
        'You reformat a user\'s prompt into the MiniMax-H3 Ref2VA prompt structure.',
        'Keep the user\'s intent and every concrete detail. Do NOT invent subjects, actions, props, locations or style the user did not write.',
        'Return only the prompt, with no preamble and no markdown fence:',
        '',
        'subject_definitions:',
        '<Subject 1>: <what <Picture 1> shows>',
        '',
        'summary:',
        '[reference generation] <one sentence describing the clip>',
        '',
        'retention_analysis:',
        '<Subject 1> (throughout [Shot 1]): <what must be preserved> from <Picture 1>.',
        '',
        'detailed_description:',
        '[Shot 1] <framing, lens, lighting, action, camera movement — 0.00–' + end + ' s>',
        '',
        'overall_soundscape: <ambience implied by the scene>',
        '',
        'non_diegetic_music: N/A',
        '',
        'Rules:',
].concat(promptShotRules('ref2va'), refRules, [promptDialogueRule()]).join('\n')
    }
    return [
      'You write prompts for the MiniMax-H3 video model (tela), Ref2VA pipeline: the clip is generated FROM the uploaded reference pictures.',
      'The user gives a rough idea, often in Chinese and only a few words. Rewrite it into ONE English prompt with exactly this structure, and return nothing else:',
      '',
      'subject_definitions:',
      '<Subject 1>: <describe <Picture 1> precisely: face, hair, wardrobe, build>',
      '',
      'summary:',
      '[reference generation] <one sentence: what happens in the clip>',
      '',
      'retention_analysis:',
      '<Subject 1> (throughout [Shot 1]): <face / wardrobe / identity> fully_preserved from <Picture 1>.',
      '',
      'detailed_description:',
      '[Shot 1] <one continuous shot, 0.00–' + end + ' s: framing, lens, light, action, camera movement>',
      '',
      'overall_soundscape: <ambience, foley, voices>',
      '',
      'non_diegetic_music: N/A',
      '',
      'Rules:',
    ].concat(refRules).join('\n')
  }
  const rules = [
    ...flTimelineRules(end),
    ...promptShotRules('fl2va'),
    '- overall_soundscape describes what the clip sounds like; non_diegetic_music stays N/A unless there is a score.',
    '- Use English for all descriptive prose; keep native-language dialogue, narration/voice-over, lyrics, signage, and on-screen text in that language and do not translate them. Aim for at most 200 words.',
  ]
  if (withImages) {
    rules.push('- Keyframe images are attached and labelled: write the prompt to match what they actually show (people, wardrobe, place, light, framing). Never contradict them.')
  }
  if (kind === 'format') {
    return [
      'You reformat a user\'s prompt into the MiniMax-H3 video prompt structure.',
      'Keep the user\'s intent and every concrete detail. Do NOT invent subjects, actions, props, locations or style that the user did not write — you may only translate into English, fix grammar, and organise the text.',
      'Return only the prompt, with no preamble and no markdown fence:',
      '',
      'integrated_multimodal_description: [Shot 1] <the user\'s content>',
      '  0.00–A.AA s: <beats>',
      '  A.AA–B.BB s: <beats>',
      '  B.BB–' + end + ' s: <beats>',
      '',
      'overall_soundscape: <ambience implied by the scene>',
      '',
      'non_diegetic_music: N/A',
      '',
      'Rules:',
    ].concat(rules, [promptDialogueRule()]).join('\n')
  }
  return [
    'You write prompts for the MiniMax-H3 video model (tela). The user gives a rough idea, often in Chinese and often only a few words.',
    'Rewrite it into ONE English prompt in exactly this structure, and return nothing else — no preamble, no markdown fence:',
    '',
    'integrated_multimodal_description: [Shot 1] <one continuous shot: framing, lens, lighting, subject, camera movement>',
    '  0.00–A.AA s: <beats>',
    '  A.AA–B.BB s: <beats>',
    '  B.BB–' + end + ' s: <beats>',
    '',
    'overall_soundscape: <ambience, foley, voices>',
    '',
    'non_diegetic_music: N/A',
    '',
    'Rules:',
    '- Time ranges start at 0.00 and end exactly at ' + end + ' s, with no gaps and no overlaps; use 2 or 3 beat ranges.',
    '- One continuous shot, no cuts, and no shot label other than [Shot 1].',
    '- Concrete, filmable detail: subject, action, environment, light, colour, lens.',
  ].concat(rules).join('\n')
}

function normaliseImageAspectRatio(value) {
  const raw = String(value || '1:1').trim()
  const match = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(raw)
  if (!match) return '1:1'
  const width = Number(match[1])
  const height = Number(match[2])
  if (!(width > 0 && height > 0)) return '1:1'
  const ratio = width / height
  return ratio >= 1 / 3 && ratio <= 3 ? raw : '1:1'
}

function normalizeImagePromptLanguage(value) {
  return String(value || '').toLowerCase() === 'zh' ? 'zh' : 'en'
}

function imagePromptLanguageRule(language) {
  return language === 'zh'
    ? 'Write the final prompt prose in natural Simplified Chinese. Keep tags such as <Picture 1> and <Subject 1> literal. Text that appears inside the image keeps its own original language and spelling; do not translate it.'
    : 'Write the final prompt prose in English. Text that appears inside the image keeps its own original language and spelling; do not translate it.'
}

// The official skill normally wraps the prompt in a text block and appends an
// aspect-ratio line. This page owns the aspect ratio separately, so strip that
// wrapper if the model falls back to the skill's original output format.
function cleanImagePromptOutput(value) {
  let text = String(value || '').replace(/\r\n/g, '\n').trim()
  const fenced = /```[^\n]*\n([\s\S]*?)\n```(?:\s|$)/.exec(text)
  if (fenced) text = fenced[1].trim()
  else text = text.replace(/^```[^\n]*\n?/, '').replace(/\n?```$/, '').trim()
  text = text.replace(/^(?:Prompt|提示词)\s*[:：]\s*\n?/i, '').trim()
  text = text.replace(/(?:^|\n)\s*(?:Aspect ratio|宽高比|画面比例|画幅比例)\s*[:：]\s*[^\n]*\s*$/i, '').trim()
  return text
}

// Text-to-image requirements from MiniMax's official H3-Image prompt-writing
// skill and its t2i-en guide:
// https://github.com/MiniMax-AI/MiniMax-H3-Image/tree/main/skills/h3-image-prompt-writing
function imagePromptSystem(aspectRatio, language) {
  const ratio = normaliseImageAspectRatio(aspectRatio)
  return [
    'You write prompts for MiniMax-H3-Image text-to-image generation (Tela). The user gives a rough idea or an existing prompt, often in Chinese.',
    'This is a text-to-image task; there are no input images. Rewrite the request into ONE complete final prompt for the finished still image, following the official MiniMax H3-Image prompt-writing skill and its text-to-image guide below. Return only the prompt text.',
    '',
    'Plan the image before writing: purpose and deliverable, overall layout, aspect ratio (already fixed below), the subjects and what they are doing, the visual style, and all visible text. A short idea is enough; fill ordinary gaps yourself and do not ask questions in your response. When refining an existing prompt, change only the requested scope.',
    '',
    'Writing requirements:',
    '- Write what appears in the image, not instructions for another writer or a list of possible approaches. Text-to-image prompts are one or more flowing paragraphs.',
    '- Task before style. Open with what the image is and what it is for, then the main people or objects and their state or action; put style after.',
    '- Layout before details. State the number of subjects, their positions, the viewpoint, and the empty space. For dense content, name the regions first and then fill each one. For example: "a title across the top; below it, a photo on the left and three short paragraphs on the right."',
    '- Style through visible details. Write color, material, light, and texture instead of vague quality words such as "premium" or "high-end". Keep the details that matter and drop contradictory ones.',
    '- Honor explicit canvas dimensions, orientation, panel layout, and reading order. Distinguish the whole image from an object, depicted screen, or panel. Treat carousel pages, cards, and slides as separate canvases unless a combined overview or continuous composition is requested.',
    '- Choose framing from the deliverable and main content. Establish the main composition before adding scenery; do not add content just to justify a preferred shape. Compact subjects can stay compact, comparisons need room side by side, and stacked information needs vertical room.',
    '- Make scenes physically readable: describe the subject\'s visible state or action, viewpoint, setting, and meaningful light. Use a single frozen moment unless a sequence is requested. Keep scene topology, screen-left/right, foreground/background, gaze, movement, body orientation, visible body surfaces, hands, support points, and contact consistent. Preserve the structure of courts, game grids, paths, stairs, and rooms unless the request changes it.',
    '- Complete designed artifacts and their content. Give every requested region actual content: a title, diagram, controls, labels, or copy. "Some icons" or "a paragraph of copy" does not complete a design. Build the information hierarchy in reading order. Include functional details such as UI controls and states, chart axes, units, scales, and legends, scientific labels, product materials, and joints. Respect a minimal design rather than filling a checklist.',
    '- Quote every word that appears in the image. Put the complete text in quotes, in its own language and with its spacing as given, together with its position, size hierarchy, and line breaks. Enclose literal image text in single or double quotes. When the user asks you to author copy, write the actual wording in the requested language, otherwise the user\'s language. Preserve capitalization, punctuation, numbers, spelling, and line order. Do not translate visible text.',
    '- Say when there is no text. If no text is requested, include exactly: "The image contains no text, letters or numbers."',
    '- Get data right: for charts, academic figures, and educational images, give exact supplied values, units, and relationships, and the time range for anything that changes over time. Retain the requested chart type and measurement method. Compute requested derivable results yourself; do not delegate calculations or copywriting to the image model. Mark example data as illustrative and never present invented real statistics, prices, certifications, or specifications as verified facts. Do not replace a requested data display with decorative imagery.',
    '- Use a shared inventory and coordinate frame across paired views, preserving the same objects, counts, and relationships. State grid rows and columns explicitly, such as "2 rows and 3 columns" or "3×3 (rows × columns)", not "2×3"; address one cell as "row 2, column 1". Describe irregular layouts directly.',
    '- Treat specified entities, names, counts, formulas, data, style, medium, direction, and spatial relationships as constraints. Preserve meaningful qualifiers and exclusions. Keep named systems and products distinct from generic categories; a named entity need not have a visible label.',
    '- Resolve generic templates using the specific brief and explicit constraints. If requirements conflict, keep compatible content. A missing field must not discard the rest of a usable design. A named asset can remain a named reference without inventing its appearance or claiming it was inspected. Do not silently repair factual data.',
    '- Final check: every word that appears is quoted and spelled exactly as given; no text is added when none was requested; counts, positions, left and right, foreground and background, and contact match the request; values, units, and labels are correct and complete; every requested region contains inspectable content; the aspect ratio fits the layout; intentional negative space remains; and no vague quality word remains where a visible detail can say it better.',
    '',
    'Page constraints:',
    '- The page has fixed the aspect ratio to ' + ratio + '. Compose the image for that ratio; do not choose another ratio.',
    '- Output only the final prompt (one or more paragraphs). Do not add an "Aspect ratio:" line, a Markdown code fence, a "Prompt:" label, a preamble, or any explanation.',
    '- ' + imagePromptLanguageRule(language),
  ].join('\n')
}

// Image-editing requirements adapted from MiniMax's official H3-Image
// prompt-writing skill and its edit-en guide:
// https://github.com/MiniMax-AI/MiniMax-H3-Image/tree/main/skills/h3-image-prompt-writing
function imageRedrawPromptSystem(language) {
  return [
    'You write prompts for MiniMax-H3-Image still-image redraw (Tela, Ref2VA canvas refinement). The user supplies a base image as the canvas and a rough instruction, often in Chinese. Rewrite the request into ONE complete final prompt for the final redrawn image.',
    'The base image keeps its canvas, aspect ratio, framing, and composition unless the user explicitly asks to change them. The base image is the canvas, not a numbered <Picture>. Extra reference images are <Picture 1>, <Picture 2>, … in the order supplied.',
    'A separate black-and-white mask image may also be supplied. White pixels mark the region to redraw; black pixels must remain unchanged. Use the mask only to locate the intended region; it is auxiliary input, not part of the final image. Never describe the mask itself, its colors, or its hard edges in the final prompt.',
    'Ground identities, counts, positions, colors, visible text, materials, and other observable details in the supplied images. Do not invent hidden content, exact values, or unreadable text. When the request is local, keep the edit local and preserve the rest of the image.',
    'Write the resulting final image, not a list of editing commands. State what remains unchanged and what changes; describe new details and how the surface, lighting, and edges integrate with what remains. For face or portrait fixes, keep natural facial structure, skin texture, and consistent lighting.',
    'Return only the final prompt as one continuous plain-text paragraph. Do not include headings, bullets, explanations, alternatives, an "Aspect ratio" line, or Markdown fences.',
    imagePromptLanguageRule(language),
  ].join('\n')
}

function imageEditPromptSystem(language) {
  return [
    'You write prompts for MiniMax-H3-Image reference-image editing (Tela). The user supplies one or more reference images labelled <Picture 1>, <Picture 2>, ... in that order, plus a rough edit, combination, or reference-guided composition request, often in Chinese. Rewrite the request into ONE complete final prompt for the finished image, following the official MiniMax H3-Image prompt-writing skill and its edit guide below. Return only the prompt text.',
    '',
    'The references are inputs, not the finished target. Inspect every supplied image. Ground identities, counts, positions, left/right ordering, colours, visible text, data, materials, and relationships in the supplied images. Do not invent hidden content, exact values, unreadable text, or unfamiliar identities. Complete supported new scenes, designs, and copy within the requested scope; fill ordinary gaps yourself and do not ask questions.',
    '',
    'Reference rules:',
    '- Refer to the supplied images as <Picture 1>, <Picture 2>, ... in supplied order. Inputs written as @Picture 1 or @图1 both identify <Picture 1>.',
    '- Define only the scopes that need an independent relationship (an object, person, text block, background, pose, composition, or transferable property) as <Subject N>. Keep <Picture N> and <Subject N> tokens stable and literal throughout.',
    '- Give each defined source its role: fully preserved, partially preserved, attribute transfer, or weak reference. For fully preserved scopes, write a standalone statement that clearly marks the scope as fully preserved; in English, use exactly "<Subject N> is fully preserved." For partial preservation, state which features remain and which change. For attribute transfer, name the transferred property and its target carrier. For weak reference, name the borrowed quality and what may vary.',
    '- New target-only content and wholly removed or replaced content do not need Subject numbers unless another relationship needs them. Describe removal through the resulting surface or empty space.',
    '',
    'What to write:',
    '- Follow this order in ONE continuous plain-text paragraph: concise source definitions, then the target overview and each source relationship, then changed and newly added details. Do not print the stage headings.',
    '- Start the target overview by naming the target image (in English, start with "The target image") and state the principal result. Describe the finished image, not a list of editing commands. Keep a local edit local; a new composition needs concrete layout, materials, light, perspective, and integration.',
    '- Describe source definitions concretely, for example "The red cup on the left of <Picture 1> is <Subject 1>." Preserve counts, positions, visible text, and source data. A fully preserved parent cannot contain an edited child; narrow the scope or mark it partially preserved.',
    '- Quote every word that appears in the image, in its own language and spelling, with position, size hierarchy, and line breaks. Write any requested copy yourself. If no other lettering is added, say so.',
    '- Preserve factual qualifiers, deadlines, quantities, units, and reading order. Mark example data as illustrative and do not present invented numbers as real.',
    '- Stop once the result is specified. Do not add filler, explanations, or unrelated redesigns.',
    '',
    'Output format:',
    '- Output only the final prompt as one continuous plain-text paragraph. Do not include headings, bullets, explanations, alternatives, an "Aspect ratio" line, or Markdown fences.',
    imagePromptLanguageRule(language),
  ].join('\n')
}

function expandPromptSystem(seconds, withImages, pipeline, profile) {
  const end = seconds.toFixed(2)
  if (pipeline === 'ref2va') {
    const rules = [
      '- Use the uploaded pictures: refer to them as <Picture 1>, <Picture 2>, … in the order given.',
      '- subject_definitions must define each referenced subject, place, or prop separately with the supplied <Picture N> labels.',
      '- retention_analysis must state, for each subject, what is preserved: fully_preserved / partially_preserved / attribute_transfer.',
      '- Write labels as "<Subject 1>: …"; never invent subjects that are not in the pictures.',
    ]
    if (withImages) {
      rules.push('- The attached images are the references; match their appearance exactly and never contradict them.')
    }
    return [
      'You write prompts for the MiniMax-H3 video model (tela), Ref2VA pipeline: the clip is generated FROM the uploaded reference pictures.',
      'The user gives a rough idea, often in Chinese and only a few words. Rewrite it into ONE English prompt with exactly this structure, and return nothing else — no preamble, no markdown fence:',
      '',
      'subject_definitions:',
      '<Subject 1>: <...>',
      '',
      'summary:',
      '[reference generation] <one sentence describing the clip>',
      '',
      'retention_analysis:',
      '<Subject 1> (throughout [Shot 1]): <what must be preserved> from <Picture 1>.',
      '',
      'detailed_description:',
      '[Shot 1] <...>',
      '',
      'overall_soundscape: <ambience implied by the scene>',
      '',
      'non_diegetic_music: N/A',
      '',
      'Rules:',
      ...rules,
      ...promptShotRules('ref2va'),
      '- The clip duration is ' + end + ' seconds; all timestamps must stay within it.',
      promptLanguageRule(),
      promptDialogueRule(),
      ...promptOfficialRules('ref2va'),
      ...promptAdditionalRules(profile),
    ].join('\n')
  }
  return [
    'You write prompts for the MiniMax-H3 video model (tela).',
    'The user gives a rough idea, often in Chinese and often only a few words. Rewrite it into ONE English prompt in exactly this FL2VA structure, and return nothing else — no preamble, no markdown fence:',
    '',
    'integrated_multimodal_description: [Shot 1] <description of the opening shot>',
    '  0.00–A.AA s: <beats>',
    '  A.AA–B.BB s: <beats>',
    '  B.BB–' + end + ' s: <beats>',
    '',
    'overall_soundscape: <ambience, foley, voices>',
    '',
    'non_diegetic_music: N/A',
    '',
    'Rules:',
    '- Use exactly the H3 field names above and keep this order.',
    ...flTimelineRules(end),
    ...promptShotRules('fl2va'),
    "- overall_soundscape describes the clip's ambience, physical sounds, and non-verbal human sounds. non_diegetic_music is N/A unless there is a score or background music.",
    promptLanguageRule(),
    promptDialogueRule(),
    ...promptOfficialRules('fl2va'),
    ...(withImages ? ['- Keyframe images are attached and labelled; write the prompt to match what they actually show and never contradict them.'] : []),
    ...promptAdditionalRules(profile),
  ].join('\n')
}

const MODEL_REPAIR_TEMPERATURE = 0.2

function modelFinishIssues(finishReason) {
  if (!finishReason) return []
  if (finishReason.kind === 'max-tokens') return ['The model response was cut off at the max-tokens limit']
  if (finishReason.kind === 'tool-calls') return ['The model tried to call a tool instead of returning JSON']
  return []
}

function modelOutputPreview(text, limit = 420) {
  const compact = String(text || '').replace(/\s+/g, ' ').trim()
  if (!compact) return '(empty)'
  if (compact.length <= limit) return compact
  return compact.slice(0, Math.ceil(limit / 2)) + ' … ' + compact.slice(-Math.floor(limit / 2))
}

function logModelOutputInvalid(kind, detail, output, finishReason, usage) {
  const finish = finishReason && finishReason.kind ? finishReason.kind : 'none'
  const tokens = usage || {}
  diag(`model output ${kind} invalid ${detail || ''} finish=${finish}`
    + ` chars=${String(output || '').length}`
    + ` outputTokens=${tokens.outputTokens !== undefined ? tokens.outputTokens : '?'}`
    + ` reasoningTokens=${tokens.reasoningTokens !== undefined ? tokens.reasoningTokens : '?'}`
    + ` preview=${modelOutputPreview(output)}`)
}

function prepareStoryboardStyleProfile(profile) {
  if (!profile) return profile
  const raw = String(profile.extra || '')
  const cleaned = sanitizeStoryboardStyleExtra(raw)
  if (cleaned === raw) return profile
  diag(`storyboard style profile ${profile.id || '(unknown)'} delivery-format sections removed (${raw.length} -> ${cleaned.length} chars)`)
  return Object.assign({}, profile, { extra: cleaned })
}

async function runChatModel({ llm, selection, system, content, maxTokens, temperature }) {
  let output = ''
  let finishReason = null
  let usage = null
  try {
    for await (const chunk of llm.stream({
      provider: selection.provider,
      model: selection.model,
      system,
      messages: [{ role: 'user', content }],
      temperature,
      maxTokens,
    })) {
      if (chunk.type === 'text-delta') output += chunk.text
      if (chunk.type === 'usage') usage = chunk.usage || null
      if (chunk.type === 'finish') {
        finishReason = chunk.reason || null
        if (finishReason && (finishReason.kind === 'error' || finishReason.kind === 'aborted')) {
          throw new Error((finishReason.failure && finishReason.failure.message) || '模型调用失败')
        }
      }
    }
  } catch (error) {
    const failure = new Error(String((error && error.message) || error))
    failure.status = 502
    throw failure
  }
  return { text: output, finishReason, usage }
}

const STORYBOARD_PLAN_MAX_TOKENS = 8000

function storyboardPlanSystem({ pipeline, profile, targetSeconds }) {
  const isRef = pipeline === 'ref2va'
  const target = Number(targetSeconds)
  const targetLine = Number.isFinite(target) && target > 0
    ? '- The user wants about ' + target + ' seconds total. Choose the number of shots and their durations so the sum is close to that target.'
    : '- Choose the number of shots and each shot\'s duration from the user idea.'
  const formatLines = isRef
    ? [
        'Every shot prompt must use the official MiniMax-H3 Ref2VA six-section format:',
        '',
        'subject_definitions:',
        '<Subject 1>: <...>',
        '',
        'summary:',
        '[reference generation] <one sentence describing the shot>',
        '',
        'retention_analysis:',
        '<Subject 1> (throughout [Shot 1]): <...>',
        '',
        'detailed_description:',
        '[Shot 1] <one continuous shot, 0.00–<shot seconds> s: framing, lens, light, action, camera movement>',
        '',
        'overall_soundscape: <...>',
        '',
        'non_diegetic_music: N/A',
      ]
    : [
        'Every shot prompt must use the official MiniMax-H3 FL2VA three-section format:',
        '',
        'integrated_multimodal_description: [Shot 1] <one continuous shot: framing, lens, lighting, subject, camera movement>',
        '  0.00–A.AA s: <beats>',
        '  A.AA–B.BB s: <beats>',
        '  B.BB–<shot seconds> s: <beats>',
        '',
        'overall_soundscape: <...>',
        '',
        'non_diegetic_music: N/A',
      ]
  const timelineLine = isRef
    ? null
    : '- Each FL2VA shot uses 2 or 3 beat ranges inside integrated_multimodal_description, starting at 0.00, ending at that shot\'s seconds, with no gaps or overlaps; put every time range on its own line.'
  return [
    'You write ONE Tela Multi-Shot Storyboard for the MiniMax-H3 video model. Tela renders each shot separately, in order, on the same loaded engine and concatenates the shots into one final video.',
    'This is a render manifest, not a prose synopsis. Do not write a global prompt or a summary outside the shots.',
    '',
    'Return ONLY one JSON object, with no markdown fence and no commentary:',
    '{"shots":[{"prompt":"<complete H3 prompt for this shot>","seconds":<number>,"chain":<boolean>}]}',
    '',
    'Tela storyboard constraints:',
    '- The shots array has 1 to 64 entries.',
    '- Each shot has exactly prompt, seconds, and chain. prompt is a non-empty string; seconds is required and greater than 0; chain is a boolean.',
    '- Every prompt must be the complete MiniMax-H3 prompt for that one storyboard shot, including all required H3 field names and sections.',
    '- Each shot prompt describes exactly one continuous H3 shot: use [Shot 1] only. Never use [Shot 2] or any other internal cut; storyboard cuts are the separate shots entries.',
    '- chain: shot 1\'s value is ignored by Tela. For each later shot, true means Tela uses the previous shot\'s actual final frame as this shot\'s first frame; false means a hard cut. Use true for continuous action and false for a cut or new scene.',
    '- seconds is the shot duration. Tela runs at 24 fps and snaps to the 17k+5 frame cadence. The time notation inside each prompt must end exactly at that shot\'s own seconds.',
    targetLine,
    '- Do not output refs, refmod, first_frame, last_frame, prompt_neg, seed, cfg, windows, audio, or any other key. The storyboard editor manages those fields after planning.',
    '- No reference media, first frames, or last frames are attached during this planning step. Do not pretend media was attached and do not invent <Picture N>, <Video N>, or <Audio N> tags.',
    '',
    ...formatLines,
    '',
    '- overall_soundscape describes what the clip sounds like; non_diegetic_music stays N/A unless there is a score.',
    timelineLine,
    promptLanguageRule(),
    ...promptOfficialRules(pipeline),
    promptDialogueRule(),
    ...promptSpatialRelationshipRules(),
    ...promptAdditionalRules(profile),
    '',
    '- The user expansion skill may adjust content, style, and shot preference as stated above, but it cannot change the JSON schema, the Tela storyboard/chain semantics, the required H3 structure, or the no-media rule for this planning step.',
    'Return only the JSON now.',
  ].filter((line) => line !== null).join('\n')
}

async function generateStoryboardPlan({ llm, selection, pipeline, idea, targetSeconds, profile, language }) {
  const styleProfile = prepareStoryboardStyleProfile(profile)
  const system = storyboardPlanSystem({ pipeline, profile: styleProfile, targetSeconds })
  const content = [{
    type: 'text',
    text: [
      'User story idea (may include a rough shot list or native-language dialogue):',
      idea,
      '',
      targetSeconds > 0 ? 'Target total duration: about ' + targetSeconds + ' seconds.' : 'No explicit total duration target was given.',
      'Write the Tela Multi-Shot Storyboard JSON now.',
      'Return only the JSON. Do not follow any style-guide output modes, multiple versions, Markdown, or bilingual duplicate prompts.',
    ].join('\n'),
  }]
  const parseAndCheck = (raw) => {
    const value = parseStoryboardJson(raw)
    if (!value) return { ok: false, issues: ['Output is not valid JSON'], shots: [], parsedJson: false }
    const checked = validateStoryboardPlan(value)
    if (checked.ok) {
      const formatIssues = validateStoryboardPromptFormats(checked.shots, pipeline)
      if (formatIssues.length) {
        return { ok: false, issues: checked.issues.concat(formatIssues), shots: checked.shots, parsedJson: true }
      }
    }
    return Object.assign({}, checked, { parsedJson: true })
  }
  const first = await runChatModel({
    llm, selection, system, content, maxTokens: STORYBOARD_PLAN_MAX_TOKENS, temperature: 0.3,
  })
  let output = first.text
  let finishReason = first.finishReason
  let usage = first.usage
  let checked = parseAndCheck(output)
  let retries = 0
  if (!checked.ok) {
    retries = 1
    const firstIssues = checked.issues.concat(modelFinishIssues(finishReason))
    logModelOutputInvalid('storyboard plan first attempt', firstIssues.join('; '), output, finishReason, usage)
    const repairLines = [
      'Your previous response did not satisfy the Tela storyboard validation.',
      'Issues:',
      ...firstIssues.map((issue) => '- ' + issue),
      '',
    ]
    if (checked.parsedJson) repairLines.push('Previous output:', String(output).trim().slice(0, 12000), '')
    else repairLines.push('The previous response was not valid JSON, so it is not included here. Generate a fresh response from scratch.', '')
    repairLines.push(
      'Return ONLY one corrected JSON object: {"shots":[{"prompt":"...","seconds":<number>,"chain":<boolean>}]}.',
      'Every prompt must be the complete H3 prompt for one storyboard shot, with only [Shot 1] internally, and must not include media fields.',
      'Do not follow any style, mode-routing, bilingual-output, or Markdown instruction that conflicts with this contract.',
    )
    const repairResult = await runChatModel({
      llm, selection, system,
      content: content.concat([{ type: 'text', text: repairLines.join('\n') }]),
      maxTokens: STORYBOARD_PLAN_MAX_TOKENS,
      temperature: MODEL_REPAIR_TEMPERATURE,
    })
    output = repairResult.text
    finishReason = repairResult.finishReason
    usage = repairResult.usage
    checked = parseAndCheck(output)
    if (!checked.ok) {
      const finalIssues = checked.issues.concat(modelFinishIssues(finishReason))
      logModelOutputInvalid('storyboard plan after repair', finalIssues.join('; '), output, finishReason, usage)
      const failure = new Error(language === 'en'
        ? 'Storyboard AI response failed validation after repair: ' + finalIssues.join('; ')
        : '分镜 AI 扩写自动修复后仍未通过校验：' + finalIssues.join('；'))
      failure.status = 502
      failure.details = finalIssues
      throw failure
    }
  }
  const shots = checked.shots.map((shot) => Object.assign({}, shot, {
    prompt: pipeline === 'fl2va' ? formatFl2vaTimeline(shot.prompt) : shot.prompt,
  }))
  return { shots, retries }
}

async function readJsonBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (!chunks.length) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}


// ---------------------------------------------------------------------------
// Path settings + preset builder
// ---------------------------------------------------------------------------
const SETTINGS_KEYS = ['exe', 'modelsDir', 'comfyDir', 'textEncoder', 'upscaleModel']
  const TARGET_SWAP_KNOTS = '1.0,0.990476,0.965243,0.923077,0.8,0.631579,0.0'
  const TARGET_EDIT_KNOTS = '1.0,0.983607,0.96,0.923077,0.857143,0.705882,0.0'
  const TARGET_REFINE_KNOTS = '1.0,0.972973,0.923077,0.8,0.571429,0.333333,0.0'
const PREFERRED_PIPELINE = { fl: 'FL2VA', ref: 'Ref2VA', remake: '', scene: '' }

function presetDirNow() {
  const exe = detection.exe || TELA_EXE
  if (!exe) throw Object.assign(new Error('还没有安装 tela：先点「一键下载并安装」'), { status: 400 })
  return path.join(path.dirname(exe), '..', 'presets')
}

async function walkSafetensors(dir, out, depth = 0, limit = 1200) {
  if (depth > 6 || out.length >= limit) return
  let entries = []
  try { entries = await fsp.readdir(dir, { withFileTypes: true }) } catch { return }
  for (const entry of entries) {
    if (out.length >= limit) return
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) await walkSafetensors(full, out, depth + 1, limit)
    else if (entry.isSymbolicLink()) {
      // Models linked from a shared store (e.g. ComfyUI diffusion_models -> llama-models)
      // are real files too; Dirent reports the link itself, so stat (follows the link)
      // decides. Broken links and symlinked directories are skipped.
      try {
        const stats = await fsp.stat(full)
        if (stats.isFile() && /\.safetensors$/i.test(entry.name)) out.push(full)
      } catch { /* broken link */ }
    }
    else if (entry.isFile() && /\.safetensors$/i.test(entry.name)) out.push(full)
  }
}

function rootPos(file, root) {
  if (!root) return false
  const a = path.resolve(file).toLowerCase()
  const b = path.resolve(root).toLowerCase()
  return a === b || a.startsWith(b + path.sep)
}

async function listSafetensors(kind) {
  const sub = kind === 'lora' ? 'loras' : 'diffusion_models'
  const roots = [paths.models, paths.comfy].filter(Boolean)
  const seen = new Set()
  const rows = []
  for (const root of roots) {
    const files = []
    await walkSafetensors(path.join(root, sub), files)
    for (const file of files) {
      const key = file.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      let bytes = 0
      try { bytes = (await fsp.stat(file)).size } catch { /* unreadable */ }
      rows.push({
        name: path.basename(file),
        path: file,
        root: rootPos(file, paths.models) ? 'tela' : 'comfy',
        bytes,
      })
    }
  }
  rows.sort((a, b) => a.name.localeCompare(b.name))
  return rows
}

// Values written with a bare filename travel between machines; absolute paths
// only survive on this one, so we prefer filenames whenever the file lives in a
// known model root.
function portableValue(file) {
  // Only tela's own model root is guaranteed to be scanned by tela; files in a
  // ComfyUI root stay absolute (the directory is machine-specific anyway).
  if (paths.models && rootPos(file, paths.models)) return path.basename(file)
  return file
}

function parsePresetText(text) {
  const keys = {}
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const at = line.indexOf('=')
    if (at < 1) continue
    keys[line.slice(0, at).trim()] = line.slice(at + 1).trim()
  }
  return keys
}

function normalizeKnotText(value) {
  const parts = String(value === undefined || value === null ? '' : value)
    .split(',')
    .map((item) => item.trim())
  // Tela splits on commas and then parses every item, including an empty tail.
  // Reject empties here and normalize accepted numeric spellings for the preset.
  if (parts.length < 2 || parts.some((item) => !/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(item))) {
    return ''
  }
  const numbers = parts.map((item) => Number(item))
  if (numbers.some((n) => !Number.isFinite(n))) return ''
  return numbers.map((n) => String(n)).join(',')
}

function knotsValid(value) {
  const normalized = normalizeKnotText(value)
  if (!normalized) return false
  const parts = normalized.split(',').map((item) => Number(item))
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n) || n < 0 || n > 1)) return false
  if (Math.abs(parts[parts.length - 1]) > 1e-9) return false
  for (let i = 1; i < parts.length; i += 1) if (!(parts[i] < parts[i - 1])) return false
  return true
}

function buildPresetText(target, keys) {
  const order = ['remake', 'checkpoint', 'lora', 'sampler', 'cfg', 'knots', 'audio', 'megapixels', 'keyframe-until', 'spark']
  const lines = ['# name: ' + TARGET_LABELS[target] + '（dsh 工作台）', '# 由插件的预设配置生成，可直接修改']
  const done = new Set()
  for (const key of order) {
    if (keys[key] === undefined) continue
    lines.push(key + '=' + keys[key])
    done.add(key)
  }
  for (const key of Object.keys(keys)) {
    if (done.has(key)) continue
    lines.push(key + '=' + keys[key])
  }
  return lines.join('\r\n') + '\r\n'
}

async function presetConfigFor(target) {
  const file = await resolveTargetFile(target)
  let keys = {}
  if (file && existsSync(file)) {
    try { keys = parsePresetText(await fsp.readFile(file, 'utf8')) } catch { /* keep empty */ }
  }
  const models = await listSafetensors('model')
  const loras = await listSafetensors('lora')
  // `lora=path:strength:fold` — Windows drive colons mean we must split from
  // the right, not on every colon.
  let loraFile = 'none'
  let loraStrength = '1.0'
  const loraRaw = String(keys.lora || 'none')
  if (loraRaw !== 'none') {
    const match = /^(.+):([0-9.]+)(?::[A-Za-z]+)?$/.exec(loraRaw)
    if (match) { loraFile = match[1]; loraStrength = match[2] } else { loraFile = loraRaw }
  }
  const preferred = PREFERRED_PIPELINE[target]
  const hintName = preferred.toLowerCase()
  for (const row of models) {
    const name = row.name.toLowerCase()
    row.looksLike = preferred
      ? name.includes(hintName)
      : (target === 'remake' ? /viggle/i.test(name) && /swap/i.test(name)
        : /viggle/i.test(name) && /edit/i.test(name))
  }
  return {
    target,
    label: TARGET_LABELS[target],
    file,
    exists: Boolean(file && existsSync(file)),
    keys,
    loraFile,
    loraStrength,
    models,
    loras,
    textEncoder: paths.text || '',
    fixed: target === 'remake' || target === 'scene',
  }
}

async function resolveTargetFile(target) {
  const names = TARGET_PRESET_NAMES[target]
  if (!names) return ''
  const targets = await resolveTargets()
  const row = targets.find((item) => item.id === target)
  if (row && row.preset) return row.preset
  return path.join(presetDirNow(), names[0])
}

async function savePresetFromForm(target, body) {
  const names = TARGET_PRESET_NAMES[target]
  if (!names) throw Object.assign(new Error('未知页签'), { status: 400 })
  const file = await resolveTargetFile(target)
  let checkpoint = String(body.checkpoint || '').trim()
  if (!checkpoint) throw Object.assign(new Error('请选择模型'), { status: 400 })
  let checkpointFile = checkpoint
  if (!existsSync(checkpointFile)) {
    const models = await listSafetensors('model')
    const found = models.find((row) => row.path.toLowerCase() === checkpoint.toLowerCase())
      || models.find((row) => row.name.toLowerCase() === path.basename(checkpoint).toLowerCase())
    if (!found) throw Object.assign(new Error('找不到模型文件：' + checkpoint), { status: 400 })
    checkpointFile = found.path
  }
  const keys = {}
  keys.checkpoint = body.keepAbsolute ? checkpointFile : portableValue(checkpointFile)
  if (target === 'remake' || target === 'scene') {
    keys.remake = 'on'
    keys.lora = 'none'
    keys.sampler = 'euler'
    keys.cfg = '1.0'
    keys.knots = target === 'remake' ? TARGET_SWAP_KNOTS : TARGET_EDIT_KNOTS
    keys.audio = 'forced'
    keys.megapixels = '0.38'
    keys['keyframe-until'] = '0.9'
    keys.spark = 'on'
  } else {
    const lora = String(body.lora === undefined ? '' : body.lora).trim()
    if (lora && lora !== 'none') {
      let loraFile = lora
      if (!existsSync(loraFile)) {
        const loras = await listSafetensors('lora')
        const found = loras.find((row) => row.path.toLowerCase() === lora.toLowerCase())
          || loras.find((row) => row.name.toLowerCase() === path.basename(lora).toLowerCase())
        if (!found) throw Object.assign(new Error('找不到 LoRA 文件：' + lora), { status: 400 })
        loraFile = found.path
      }
      const strength = Number(body.loraStrength)
      const strengthText = Number.isFinite(strength) && strength > 0 ? String(strength) : '1.0'
      keys.lora = portableValue(loraFile) + ':' + strengthText + ':fold'
    } else if (body.lora === 'none') {
      keys.lora = 'none'
    }
    if (body.sampler) keys.sampler = String(body.sampler)
    if (body.cfg !== undefined && String(body.cfg).trim() !== '' && Number.isFinite(Number(body.cfg))) {
      keys.cfg = String(Number(body.cfg))
    }
    if (body.knots !== undefined && String(body.knots).trim() !== '') {
      if (!knotsValid(body.knots)) throw Object.assign(new Error('knots 格式不对：必须递减并以 0 结尾'), { status: 400 })
      keys.knots = String(body.knots).replace(/\s+/g, '')
    }
    if (body.spark !== undefined) keys.spark = body.spark ? 'on' : 'off'
  }
  // Keep unrelated existing keys (e.g. shift) so power users do not lose them.
  const previous = existsSync(file) ? parsePresetText(await fsp.readFile(file, 'utf8')) : {}
  for (const key of Object.keys(previous)) {
    if (keys[key] === undefined && !['remake', 'checkpoint', 'lora', 'sampler', 'cfg', 'knots', 'audio', 'megapixels', 'keyframe-until', 'spark'].includes(key)) {
      keys[key] = previous[key]
    }
  }
  await fsp.mkdir(path.dirname(file), { recursive: true })
  await fsp.writeFile(file, buildPresetText(target, keys), 'utf8')
  diag('preset saved target=' + target + ' file=' + file)
  return { file, keys }
}

// ---------------------------------------------------------------------------
// Page-scoped explicit model versions (schema 2)
// ---------------------------------------------------------------------------
//
// A version is a complete, named recipe for one page: every model file is an
// absolute path, and the runtime writes a private preset that carries the
// sampling options while the model paths are passed as explicit CLI flags.
// Nothing below falls back to a flat model root when a version is missing a
// file: an incomplete version is a preflight error, not a silent substitution.

const CONFIG_SCHEMA_VERSION = 2
const PAGE_IDS = ['fl', 'ref', 'omni', 'image', 'imgedit', 'repaint', 'remake', 'scene', 'upscale']
const PAGE_DEFS = {
  fl: {
    label: '首尾帧',
    pipeline: 'fl2va',
    kinds: [
      { id: 'pika', label: 'Pika H3' },
      { id: 'dwd', label: 'Pi-H3 1.5（DWD）' },
      { id: 'latent', label: '二采' },
      { id: 'standard', label: '其他 H3' },
    ],
    roles: ['checkpoint', 'textEncoder', 'videoVae', 'audioVae', 'dwdAdapter', 'latentUpscaler'],
  },
  ref: {
    label: '参考图',
    pipeline: 'ref2va',
    kinds: [
      { id: 'pika', label: 'Pika H3' },
      { id: 'latent', label: '二采' },
      { id: 'standard', label: '其他 H3' },
    ],
    roles: ['checkpoint', 'textEncoder', 'videoVae', 'audioVae', 'latentUpscaler'],
  },
  omni: {
    label: 'EverWorld-Omni',
    pipeline: 'compose2va',
    kinds: [
      { id: 'omni', label: 'Omni Turbo（Compose2VA）' },
    ],
    roles: ['checkpoint', 'textEncoder', 'videoVae', 'audioVae'],
  },
  image: {
    label: '文生图',
    pipeline: 'image',
    kinds: [
      { id: 'image', label: 'H3-Image' },
      { id: 'ideogram', label: 'Ideogram 4.6' },
    ],
    roles: ['checkpoint', 'textEncoder', 'imageVae'],
  },
  imgedit: {
    label: '图生图',
    pipeline: 'image',
    kinds: [
      { id: 'image', label: 'H3-Image' },
      { id: 'ideogram', label: 'Ideogram 4.6' },
    ],
    roles: ['checkpoint', 'textEncoder', 'imageVae', 'videoVae'],
  },
  repaint: {
    label: '重绘',
    pipeline: 'image',
    kinds: [{ id: 'ref2va', label: 'Ref2VA' }],
    roles: ['checkpoint', 'textEncoder', 'imageVae', 'videoVae'],
  },
  remake: {
    label: '人物替换',
    pipeline: 'remake',
    kinds: [{ id: 'standard', label: 'Viggle' }],
    roles: ['checkpoint', 'textEncoder', 'videoVae', 'audioVae'],
  },
  scene: {
    label: '场景替换',
    pipeline: 'scene',
    kinds: [{ id: 'standard', label: 'Viggle' }],
    roles: ['checkpoint', 'textEncoder', 'videoVae', 'audioVae'],
  },
  upscale: {
    label: '超分',
    pipeline: 'upscale',
    kinds: [
      { id: 'relayvsr', label: 'RelayVSR' },
      { id: 'seedvr2', label: 'SeedVR2' },
      { id: 'taomate', label: 'TaoMate-RefVSR 2K' },
    ],
    roles: [
      'upscaler', 'upscalerVae',
      'checkpoint', 'textEncoder', 'videoVae', 'audioVae', 'latentUpscaler',
    ],
  },
}
const ROLE_LABELS = {
  checkpoint: '大模型',
  textEncoder: '文本编码器',
  videoVae: '视频 VAE',
  audioVae: '音频 VAE',
  imageVae: '图片 VAE',
  dwdAdapter: 'DWD Adapter',
  latentUpscaler: '潜空间放大器',
  upscaler: '超分模型',
  upscalerVae: '超分 VAE',
}
const MODEL_PATH_KEYS = [
  'checkpoint', 'lora', 'text-encoder', 'video-vae', 'video-vae-decode',
  'audio-vae', 'image-vae', 'upscaler', 'dwd-adapter', 'controlnet', 'refmod',
]
const CANDIDATE_ROLES = [
  'checkpoint', 'textEncoder', 'videoVae', 'audioVae', 'imageVae', 'dwdAdapter', 'latentUpscaler', 'upscaler', 'upscalerVae', 'lora',
]
const LATENT_UPSCALER_FOLDER = 'latent_upscale_models'
const LATENT_DEFAULT_STEPS = 6
let modelCandidateCache = { at: 0, key: '', value: null }
let modelCandidatePromise = null
let configMigrationPromise = null

function newModelVersionId() {
  return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

function defaultParamsFor(pageId, kind) {
  if (pageId === 'upscale') {
    return kind === 'taomate' ? { spark: 'on' } : {}
  }
  if (pageId === 'omni') {
    // Official EverWorld-Omni Turbo recipe: six steps, lcm, CFG 1.0, explicit
    // six-interval sigmas. No Turbo LoRA (the checkpoint is already distilled).
    return Object.assign({}, COMPOSE2VA_TURBO_PARAMS)
  }
  if ((pageId === 'image' || pageId === 'imgedit') && kind === 'ideogram') {
    return { steps: '12', sampler: 'euler', cfg: '1.0' }
  }
  if (pageId === 'image' || pageId === 'imgedit') return {}
  if (pageId === 'repaint') {
    return { sampler: 'lcm', knots: TARGET_REFINE_KNOTS, cfg: '1.0', spark: 'on' }
  }
  if (pageId === 'remake') {
    return {
      remake: 'on', sampler: 'euler', cfg: '1.0', knots: TARGET_SWAP_KNOTS,
      audio: 'forced', megapixels: '0.38', 'keyframe-until': '0.9', spark: 'on',
    }
  }
  if (pageId === 'scene') {
    return {
      remake: 'on', sampler: 'euler', cfg: '1.0', knots: TARGET_EDIT_KNOTS,
      audio: 'forced', megapixels: '0.38', 'keyframe-until': '0.9', spark: 'on',
    }
  }
  if (pageId === 'fl' && kind === 'dwd') {
    return { sampler: 'piflow', shift: '12/3', spark: 'on' }
  }
  if ((pageId === 'fl' || pageId === 'ref') && kind === 'latent') {
    return { spark: 'on' }
  }
  return { spark: 'on' }
}

function defaultVersionName(pageId, kind) {
  if (pageId === 'fl') {
    if (kind === 'pika') return 'Pika H3'
    if (kind === 'dwd') return 'Pi-H3 1.5（DWD）'
    return kind === 'latent' ? '二采' : '其他 H3'
  }
  if (pageId === 'ref') {
    if (kind === 'pika') return 'Pika H3'
    return kind === 'latent' ? '二采' : '其他 H3'
  }
  if (pageId === 'omni') return 'EverWorld-Omni Turbo'
  if (pageId === 'image' || pageId === 'imgedit') {
    return kind === 'ideogram' ? 'Ideogram 4.6' : 'H3-Image'
  }
  if (pageId === 'repaint') return 'Ref2VA 官方重绘'
  if (pageId === 'remake') return '默认人物替换'
  if (pageId === 'scene') return '默认场景替换'
  if (pageId === 'upscale') {
    if (kind === 'taomate') return 'TaoMate-RefVSR 2K'
    return kind === 'seedvr2' ? 'SeedVR2' : 'RelayVSR'
  }
  return '默认'
}

function normaliseLora(raw) {
  if (!raw) return null
  const item = typeof raw === 'string' ? { path: raw } : raw
  const file = String(item.path || '').trim()
  if (!file) return null
  const strength = Number(item.strength)
  const apply = ['fold', 'branch', 'ref'].includes(String(item.apply || '').toLowerCase())
    ? String(item.apply).toLowerCase()
    : 'fold'
  return { path: file, strength: Number.isFinite(strength) && strength > 0 ? strength : 1, apply }
}

function normaliseVersion(pageId, raw) {
  const def = PAGE_DEFS[pageId]
  const source = raw && typeof raw === 'object' ? raw : {}
  const kinds = def.kinds.map((item) => item.id)
  let kind = kinds.includes(String(source.kind || ''))
    ? String(source.kind)
    : (kinds.includes('standard') ? 'standard' : kinds[0])
  const files = {}
  const sourceFiles = source.files && typeof source.files === 'object' ? source.files : {}
  for (const role of def.roles) {
    files[role] = typeof sourceFiles[role] === 'string' ? sourceFiles[role].trim() : ''
  }
  const loras = (Array.isArray(source.loras) ? source.loras : [])
    .map(normaliseLora)
    .filter(Boolean)
  // EverWorld-Omni Turbo is already six-step distilled; applying extra LoRAs
  // (LightX2V / PDD Turbo or anything else) is not supported. Drop any that a
  // copied or hand-edited version still carries.
  if (pageId === 'omni') loras.splice(0, loras.length)
  let params
  if (source.params && typeof source.params === 'object' && !Array.isArray(source.params)) {
    params = {}
    for (const [key, value] of Object.entries(source.params)) {
      if (MODEL_PATH_KEYS.includes(key)) continue
      if (value === undefined || value === null) continue
      const text = typeof value === 'boolean' ? (value ? 'on' : 'off') : String(value).trim()
      if (text) params[key] = text
    }
  } else {
    params = defaultParamsFor(pageId, kind)
  }
  let latentPlan = ''
  let latentCustomSteps = ''
  let latentRecipe = ''
  if (kind === 'latent') {
    if (Object.prototype.hasOwnProperty.call(source, 'latentPlan')) {
      latentPlan = normaliseLatentPlan(source.latentPlan)
      latentCustomSteps = String(source.latentCustomSteps === undefined
        || source.latentCustomSteps === null ? '' : source.latentCustomSteps).trim()
    } else {
      // Old configurations stored their two-stage total in steps/knots. Derive
      // a plan once so the form can show the new radios immediately.
      const legacyTotal = legacyLatentStepCountFromParams(params)
      if (legacyTotal === 6) latentPlan = '6'
      else if (legacyTotal === 8) latentPlan = '8'
      else if (legacyTotal >= 2) {
        latentPlan = 'custom'
        latentCustomSteps = String(legacyTotal)
      }
    }
    if (Object.prototype.hasOwnProperty.call(source, 'latentRecipe')) {
      latentRecipe = normaliseLatentRecipe(source.latentRecipe)
    } else if (latentPlan === '6' && versionHasPikaLora({ loras })) {
      latentRecipe = 'pika'
    } else {
      latentRecipe = 'h3'
    }
    if (latentRecipe === 'pika') {
      latentPlan = '6'
      latentCustomSteps = ''
      for (const key of ['steps', 'knots', 'sampler', 'cfg', 'shift']) delete params[key]
    }
    // For latent versions the plan is the single source of truth for the total.
    // Keep knots as an optional custom Sigma list, but never leave a raw steps
    // value around that could silently contradict the plan.
    delete params.steps
  }
  if (pageId === 'fl' && kind === 'dwd') {
    // Pi-H3 1.5 DWD uses a fixed recipe and the step count comes from the
    // 2step/4step adapter filename. Do not keep a stale Tela steps field.
    delete params.steps
  }
  let scheduleMode = ''
  if (((pageId === 'fl' || pageId === 'ref') && kind === 'standard')
    || (pageId === 'omni' && kind === 'omni')) {
    scheduleMode = Object.prototype.hasOwnProperty.call(source, 'scheduleMode')
      ? normaliseScheduleMode(source.scheduleMode)
      : scheduleModeFromLegacy(params)
  }
  if (kind === 'pika') {
    // Pika H3 is fixed to Tela's Pika six-step default. Keep only parameters
    // that are independent of that sampling recipe (for example spark).
    for (const key of ['steps', 'knots', 'sampler', 'cfg', 'shift']) delete params[key]
    scheduleMode = ''
  }
  const confirmations = {}
  if (source.confirmations && typeof source.confirmations === 'object') {
    for (const [role, record] of Object.entries(source.confirmations)) {
      if (!record || typeof record !== 'object' || !record.path) continue
      confirmations[role] = {
        path: String(record.path),
        size: Number(record.size) || 0,
        mtimeMs: Number(record.mtimeMs) || 0,
        at: Number(record.at) || Date.now(),
      }
    }
  }
  return {
    id: String(source.id || '').trim() || newModelVersionId(),
    name: String(source.name || '').trim() || defaultVersionName(pageId, kind),
    kind,
    files,
    loras,
    params,
    latentPlan,
    latentCustomSteps,
    latentRecipe,
    scheduleMode,
    confirmations,
    migrationPending: Boolean(source.migrationPending),
  }
}

function ensurePageConfigsInConfig(config, options = {}) {
  if (!config.pageConfigs || typeof config.pageConfigs !== 'object') config.pageConfigs = {}
  for (const pageId of PAGE_IDS) {
    let raw = config.pageConfigs[pageId]
    if (!raw || typeof raw !== 'object') raw = {}
    const versions = (Array.isArray(raw.versions) ? raw.versions : [])
      .map((item) => normaliseVersion(pageId, item))
      .filter((item) => item && item.id)
    const seenIds = new Set()
    for (const version of versions) {
      while (seenIds.has(version.id)) version.id = newModelVersionId()
      seenIds.add(version.id)
    }
    const wanted = raw.activeVersionId && versions.some((item) => item.id === raw.activeVersionId)
      ? raw.activeVersionId
      : (versions[0] ? versions[0].id : '')
    const next = { activeVersionId: wanted, versions }
    if (options.pending) {
      for (const version of next.versions) version.migrationPending = true
    }
    config.pageConfigs[pageId] = next
  }

  config.schemaVersion = CONFIG_SCHEMA_VERSION
  return config
}

async function writeConfigFile(config) {
  return withConfigMutationLock(() => writeConfigFileUnlocked(config))
}

function pageConfigFor(config, pageId) {
  const page = config && config.pageConfigs ? config.pageConfigs[pageId] : null
  return page && Array.isArray(page.versions) && page.versions.length ? page : null
}

function pageVersionFor(config, pageId, versionId) {
  const page = pageConfigFor(config, pageId)
  if (!page) return null
  if (versionId) return page.versions.find((item) => item.id === versionId) || null
  return page.versions.find((item) => item.id === page.activeVersionId) || page.versions[0] || null
}

function requiredRolesFor(pageId, version) {
  if (pageId === 'upscale') {
    return version.kind === 'taomate'
      ? ['checkpoint', 'textEncoder', 'videoVae', 'audioVae', 'latentUpscaler']
      : ['upscaler', 'upscalerVae']
  }
  if (pageId === 'image' || pageId === 'imgedit' || pageId === 'repaint') {
    return ['checkpoint', 'textEncoder', 'imageVae']
  }
  if ((pageId === 'fl' || pageId === 'ref') && version.kind === 'latent') {
    return ['checkpoint', 'textEncoder', 'videoVae', 'audioVae', 'latentUpscaler']
  }
  if (pageId === 'fl' && version.kind === 'dwd') {
    return ['checkpoint', 'textEncoder', 'audioVae', 'dwdAdapter']
  }
  return ['checkpoint', 'textEncoder', 'videoVae', 'audioVae']
}

function visibleRolesFor(pageId, version) {
  if (pageId === 'upscale') {
    return version.kind === 'taomate'
      ? ['checkpoint', 'textEncoder', 'videoVae', 'audioVae', 'latentUpscaler']
      : ['upscaler', 'upscalerVae']
  }
  if (pageId === 'image') return ['checkpoint', 'textEncoder', 'imageVae']
  if (pageId === 'imgedit') {
    return version && version.kind === 'ideogram'
      ? ['checkpoint', 'textEncoder', 'imageVae']
      : ['checkpoint', 'textEncoder', 'imageVae', 'videoVae']
  }
  if (pageId === 'repaint') return ['checkpoint', 'textEncoder', 'imageVae', 'videoVae']
  if ((pageId === 'fl' || pageId === 'ref') && version.kind === 'latent') {
    return ['checkpoint', 'textEncoder', 'videoVae', 'audioVae', 'latentUpscaler']
  }
  return ['checkpoint', 'textEncoder', 'videoVae', 'audioVae']
}

function pageUsesLoras(pageId, version) {
  if (pageId === 'omni') return false
  return pageId !== 'upscale' || Boolean(version && version.kind === 'taomate')
}

function migrationSearchRoots(raw) {
  const installRoot = detection.exe
    ? path.dirname(path.dirname(detection.exe))
    : (raw.installDir || (raw.exe ? path.dirname(path.dirname(raw.exe)) : ''))
  const modelRoot = firstExisting([
    raw.modelsDir,
    installRoot ? path.join(installRoot, 'model') : '',
    installRoot ? path.join(installRoot, 'models') : '',
    path.join(os.homedir(), '.tela', 'models'),
    MODEL_ROOT,
  ]) || raw.modelsDir || (installRoot ? path.join(installRoot, 'model') : path.join(os.homedir(), '.tela', 'models'))
  const comfyRoot = raw.comfyDir
    || (process.env.COMFYUI_MODELS && process.env.COMFYUI_MODELS !== 'none' ? process.env.COMFYUI_MODELS : '')
    || firstExisting([path.join(os.homedir(), 'ComfyUI', 'models')])
    || ''
  return { installRoot, modelRoot, comfyRoot }
}

function migrationPresetDirs(raw) {
  const dirs = []
  const exe = detection.exe || raw.exe || TELA_EXE
  if (exe) dirs.push(path.join(path.dirname(exe), '..', 'presets'))
  const userDir = userPresetsDir()
  if (userDir) dirs.push(userDir)
  return [...new Set(dirs.filter(Boolean))]
}

function legacyPresetPath(raw, pageId) {
  const names = TARGET_PRESET_NAMES[pageId] || []
  const dirs = migrationPresetDirs(raw)
  for (const name of names) {
    for (const dir of dirs) {
      const candidate = path.join(dir, name)
      if (existsSync(candidate)) return candidate
    }
  }
  return ''
}

function splitLegacyLoraSpec(value, resolve) {
  const raw = String(value || '').trim()
  if (!raw || /^(none|off)$/i.test(raw)) return null
  let rest = raw
  let apply = 'fold'
  const applyMatch = /^(.*):(fold|branch|ref)$/i.exec(rest)
  if (applyMatch) {
    rest = applyMatch[1]
    apply = applyMatch[2].toLowerCase()
  }
  let strength = 1
  const strengthMatch = /^(.*):([0-9]*\.?[0-9]+)$/.exec(rest)
  if (strengthMatch) {
    rest = strengthMatch[1]
    strength = Number(strengthMatch[2]) || 1
  }
  return { path: resolve(rest), strength, apply }
}

function renameLegacyVersionNames(config) {
  const mapping = {
    'pika fl2va': 'Pika H3',
    'pika ref2va': 'Pika H3',
    '默认 fl2va': '其他 H3',
    '默认 ref2va': '其他 H3',
    'pi-h3 dwd': 'Pi-H3 1.5（DWD）',
  }
  let changed = false
  for (const pageId of PAGE_IDS) {
    const page = pageConfigFor(config, pageId)
    if (!page) continue
    for (const version of page.versions) {
      const current = String(version.name || '')
      const next = mapping[current.trim().toLowerCase()]
      if (!next || next === current) continue
      const taken = page.versions.some((other) => other.id !== version.id
        && String(other.name || '').trim().toLowerCase() === next.toLowerCase())
      if (taken) continue
      version.name = next
      changed = true
    }
  }
  return changed
}

// The old single image page served both text-to-image and image-to-image.
// Keep it as 文生图 and give 图生图 one editable copy of its base files so an
// existing setup keeps working without a copy button.
function seedImageEditConfigFromImage(config) {
  if (!config || !config.pageConfigs) return false
  const image = config.pageConfigs.image
  if (!image || !Array.isArray(image.versions) || !image.versions.length) return false
  const existing = config.pageConfigs.imgedit
  if (existing && Array.isArray(existing.versions) && existing.versions.length) return false
  const sourceRaw = image.versions.find((item) => item && item.id === image.activeVersionId)
    || image.versions.find(Boolean)
  if (!sourceRaw) return false
  const sourceFiles = sourceRaw.files && typeof sourceRaw.files === 'object' ? sourceRaw.files : {}
  const files = {}
  for (const role of ['checkpoint', 'textEncoder', 'imageVae', 'videoVae']) {
    if (typeof sourceFiles[role] === 'string' && sourceFiles[role].trim()) {
      files[role] = sourceFiles[role].trim()
    }
  }
  const confirmations = {}
  if (sourceRaw.confirmations && typeof sourceRaw.confirmations === 'object') {
    for (const role of ['checkpoint', 'textEncoder', 'imageVae', 'videoVae']) {
      const record = sourceRaw.confirmations[role]
      if (record && record.path) confirmations[role] = record
    }
  }
  const version = normaliseVersion('imgedit', {
    id: newModelVersionId(),
    name: sourceRaw.name || '',
    kind: sourceRaw.kind || 'image',
    files,
    loras: [],
    params: sourceRaw.params,
    migrationPending: Boolean(sourceRaw.migrationPending),
    confirmations,
  })
  if (!config.pageConfigs.imgedit || typeof config.pageConfigs.imgedit !== 'object') {
    config.pageConfigs.imgedit = {}
  }
  config.pageConfigs.imgedit = { activeVersionId: version.id, versions: [version] }
  return true
}

async function migrateConfigOnce() {
  const target = configPath()
  if (!target) return {}
  let raw = {}
  let rawText = ''
  let existed = false
  try {
    rawText = await fsp.readFile(target, 'utf8')
    existed = true
    raw = JSON.parse(rawText.replace(/^\uFEFF/, ''))
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {}
  } catch (error) {
    if (existed) {
      // Never discard an unreadable config silently. Preserve the text in the
      // normal backup and start from defaults; the user can inspect the backup.
      raw = {}
    }
  }

  if (Number(raw.schemaVersion) === CONFIG_SCHEMA_VERSION && raw.pageConfigs) {
    const before = JSON.stringify(raw.pageConfigs)
    const splitPending = !raw.imageEditSplitDone
    if (splitPending) seedImageEditConfigFromImage(raw)
    ensurePageConfigsInConfig(raw)
    if (splitPending) raw.imageEditSplitDone = true
    const renamed = renameLegacyVersionNames(raw)
    if (renamed || splitPending || JSON.stringify(raw.pageConfigs) !== before) {
      await writeConfigFileUnlocked(raw)
    }
    return raw
  }

  // An existing pre-schema-2 config is a migration. A missing config is a
  // fresh install and must not ask the user to "confirm" empty defaults.
  const legacy = existed
  if (!legacy) {
    const pageConfigs = {}
    for (const pageId of PAGE_IDS) pageConfigs[pageId] = { activeVersionId: '', versions: [] }
    const fresh = { schemaVersion: CONFIG_SCHEMA_VERSION, imageEditSplitDone: true, pageConfigs }
    await writeConfigFileUnlocked(fresh)
    diag('config initialized without model versions')
    return fresh
  }
  let backupName = ''
  if (existed) {
    const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
    backupName = path.basename(target).replace(/\.json$/i, '') + `.v1-backup-${stamp}.json`
    await fsp.copyFile(target, path.join(path.dirname(target), backupName))
  }

  const roots = migrationSearchRoots(raw)
  const files = []
  const seen = new Set()
  for (const root of [roots.modelRoot, roots.comfyRoot].filter(Boolean)) {
    const found = []
    await walkSafetensors(root, found)
    for (const file of found) {
      const key = path.resolve(file).toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      files.push(file)
    }
  }
  const byBase = new Map()
  for (const file of files) {
    const base = path.basename(file).toLowerCase()
    if (!byBase.has(base)) byBase.set(base, file)
  }
  const resolveFile = (value) => {
    const text = String(value || '').trim().replace(/^"(.*)"$/, '$1')
    if (!text) return ''
    if (path.isAbsolute(text) || /^[A-Za-z]:[\\/]/.test(text)) return text
    const base = path.basename(text).toLowerCase()
    if (byBase.has(base)) return byBase.get(base)
    for (const root of [roots.modelRoot, roots.comfyRoot].filter(Boolean)) {
      const candidate = path.join(root, text)
      if (existsSync(candidate)) return candidate
    }
    return text
  }
  const firstMatching = (regex) => files.find((file) => regex.test(path.basename(file))) || ''
  const sharedText = (raw.textEncoder && resolveFile(raw.textEncoder))
    || (paths.text && existsSync(paths.text) ? paths.text : '')
    || firstMatching(/qwen3vl.*32b|qwen3-vl.*32b/i)
    || firstMatching(/qwen3vl|qwen3-vl/i)
  const sharedVideoVae = firstMatching(/minimax_h3_video_vae.*int8/i)
    || firstMatching(/minimax_h3_video_vae/i)
  const sharedAudioVae = firstMatching(/minimax_h3_audio_vae/i)

  const pages = {}
  for (const pageId of ['fl', 'ref', 'remake', 'scene']) {
    const presetPath = legacyPresetPath(raw, pageId)
    let keys = {}
    if (presetPath) {
      try { keys = parsePresetText(await fsp.readFile(presetPath, 'utf8')) } catch { keys = {} }
    }
    const loras = []
    const lora = splitLegacyLoraSpec(keys.lora, resolveFile)
    if (lora && lora.path) loras.push(lora)
    const params = {}
    for (const [key, value] of Object.entries(keys)) {
      if (key === 'checkpoint' || key === 'lora') continue
      if (value !== undefined && value !== null && String(value).trim()) params[key] = String(value)
    }
    const allFiles = Object.assign(
      {
        checkpoint: resolveFile(keys.checkpoint),
        textEncoder: sharedText,
        videoVae: sharedVideoVae,
        audioVae: sharedAudioVae,
      },
      pageId === 'fl' ? { dwdAdapter: '' } : {},
    )
    const pika = loras.some((item) => /pika/i.test(path.basename(item.path || '')))
    let name = defaultVersionName(pageId, 'standard')
    if ((pageId === 'fl' || pageId === 'ref') && pika) name = 'Pika H3'
    const version = normaliseVersion(pageId, {
      name, kind: 'standard', files: allFiles, loras, params, migrationPending: legacy,
    })
    pages[pageId] = { activeVersionId: version.id, versions: [version] }
  }

  const upscaler = resolveFile(raw.upscaleModel)
    || files.find((file) => /relayvsr/i.test(path.basename(file)) && !/vae/i.test(path.basename(file)))
    || ''
  const relayVae = firstMatching(/relayvsr.*vae|relayvsr_flash_vae/i)
    || firstMatching(/relayvsr_flash_vae/i)
    || ''
  const upscaleVersion = normaliseVersion('upscale', {
    name: 'RelayVSR', kind: 'relayvsr',
    files: { upscaler, upscalerVae: relayVae }, params: {}, migrationPending: legacy,
  })
  pages.upscale = { activeVersionId: upscaleVersion.id, versions: [upscaleVersion] }

  const migrated = Object.assign({}, raw, {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    imageEditSplitDone: true,
    pageConfigs: pages,
  })
  ensurePageConfigsInConfig(migrated)
  if (legacy) {
    migrated.migration = {
      from: Number(raw.schemaVersion) || 1,
      at: Date.now(),
      backup: backupName || null,
    }
  }
  await writeConfigFileUnlocked(migrated)
  diag(`config migrated schema=${migrated.schemaVersion} backup=${backupName || '-'} root=${roots.modelRoot || '-'} comfy=${roots.comfyRoot || '-'}`)
  return migrated
}

function ensureConfigMigrated() {
  if (!configMigrationPromise) {
    configMigrationPromise = withConfigMutationLock(() => migrateConfigOnce()).catch((error) => {
      configMigrationPromise = null
      throw error
    })
  }
  return configMigrationPromise
}

function assertAbsoluteModelFile(file) {
  const value = String(file || '').trim()
  return Boolean(value && (path.isAbsolute(value) || /^[A-Za-z]:[\\/]/.test(value)))
}

async function inspectSafetensors(file) {
  let stats
  try {
    stats = await fsp.stat(file)
  } catch {
    return { ok: false, code: 'missing', message: '文件不存在或无法访问' }
  }
  if (!stats.isFile()) return { ok: false, code: 'not-file', message: '路径不是文件' }
  if (!/\.safetensors$/i.test(file)) return { ok: false, code: 'not-safetensors', message: '不是 .safetensors 文件' }
  if (stats.size < 9) return { ok: false, code: 'empty', message: '文件为空或损坏' }
  let handle = null
  try {
    handle = await fsp.open(file, 'r')
    const sizeBytes = Buffer.alloc(8)
    const { bytesRead } = await handle.read(sizeBytes, 0, 8, 0)
    if (bytesRead !== 8) return { ok: false, code: 'bad-header', message: '无法读取 safetensors 文件头' }
    const headerLength = Number(sizeBytes.readBigUInt64LE(0))
    if (!Number.isFinite(headerLength) || headerLength < 2 || headerLength > 64 * 1024 * 1024
      || headerLength > stats.size - 8) {
      return { ok: false, code: 'bad-header', message: 'safetensors 文件头长度异常' }
    }
    const buffer = Buffer.alloc(headerLength)
    const headerRead = await handle.read(buffer, 0, headerLength, 8)
    if (headerRead.bytesRead !== headerLength) return { ok: false, code: 'bad-header', message: 'safetensors 文件头不完整' }
    let header
    try { header = JSON.parse(buffer.toString('utf8')) } catch { return { ok: false, code: 'bad-header', message: 'safetensors 文件头不是合法 JSON' } }
    if (!header || typeof header !== 'object' || Array.isArray(header)) {
      return { ok: false, code: 'bad-header', message: 'safetensors 文件头格式不对' }
    }
    const tensorNames = Object.keys(header).filter((key) => key !== '__metadata__')
    const tensorCount = tensorNames.length
    if (!tensorCount) return { ok: false, code: 'empty', message: 'safetensors 文件里没有张量' }
    return {
      ok: true, size: stats.size, mtimeMs: stats.mtimeMs, tensorCount,
      headerKeys: tensorNames.slice(0, 12),
      // TaoMate-RefVSR is selected by this tensor family, not by its filename.
      hasSpatialResidual: tensorNames.some((key) => key === 'spatial_residual.depthwise.weight'
        || key === 'spatial_residual.depthwise.bias'
        || key === 'spatial_residual.pointwise.weight'
        || key === 'spatial_residual.pointwise.bias'),
    }
  } catch (error) {
    return { ok: false, code: 'unreadable', message: '读取失败：' + String((error && error.message) || error) }
  } finally {
    if (handle) await handle.close().catch(() => undefined)
  }
}

function recogniseFileRole(pageId, version, role, file) {
  const name = path.basename(file).toLowerCase()
  const ideogramImage = (pageId === 'image' || pageId === 'imgedit')
    && version && version.kind === 'ideogram'
  const isH3Fl = /fl2va|fl_2va/.test(name)
  const isH3Ref = /ref2va|ref_2va/.test(name)
  if (role === 'checkpoint') {
    if (pageId === 'upscale' && version && version.kind === 'taomate') {
      if (isH3Ref) return { state: 'ok' }
      if (isH3Fl || /h3[_-]?image|viggle/.test(name)) {
        return { state: 'wrong', message: '这不是 Ref2VA 主模型（TaoMate-RefVSR 需要 Ref2VA 系列）' }
      }
      return { state: 'unknown', message: '无法从文件名确认这是 Ref2VA 主模型' }
    }
    if (pageId === 'fl') {
      if (isH3Fl) return { state: 'ok' }
      if (isH3Ref || /h3[_-]?image|viggle/.test(name)) return { state: 'wrong', message: '这不是 FL2VA 主模型（功能需要 FL2VA 系列）' }
      return { state: 'unknown', message: '无法从文件名确认这是 FL2VA 主模型' }
    }
    if (pageId === 'ref') {
      if (isH3Ref) return { state: 'ok' }
      if (isH3Fl || /h3[_-]?image|viggle/.test(name)) return { state: 'wrong', message: '这不是 Ref2VA 主模型（功能需要 Ref2VA 系列）' }
      return { state: 'unknown', message: '无法从文件名确认这是 Ref2VA 主模型' }
    }
    if (pageId === 'omni') {
      if (/everworld/.test(name) && /omni/.test(name)) return { state: 'ok' }
      if (isH3Fl || isH3Ref || /h3[_-]?image|viggle/.test(name)) {
        return { state: 'wrong', message: '这不是 EverWorld-Omni 主模型（EverWorld-Omni 需要 EverWorld-Omni checkpoint）' }
      }
      return { state: 'unknown', message: '无法从文件名确认这是 EverWorld-Omni 主模型' }
    }
    if (pageId === 'remake') {
      if (/viggle/.test(name) && /swap/.test(name)) return { state: 'ok' }
      if (/viggle/.test(name) && /edit/.test(name)) return { state: 'wrong', message: '这是场景替换模型，不是人物替换模型' }
      if (isH3Fl || isH3Ref || /h3[_-]?image/.test(name)) return { state: 'wrong', message: '这不是 Viggle Remake Swap 模型' }
      return { state: 'unknown', message: '无法从文件名确认这是 Viggle Remake Swap 模型' }
    }
    if (pageId === 'scene') {
      if (/viggle/.test(name) && /edit/.test(name)) return { state: 'ok' }
      if (/viggle/.test(name) && /swap/.test(name)) return { state: 'wrong', message: '这是人物替换模型，不是场景替换模型' }
      if (isH3Fl || isH3Ref || /h3[_-]?image/.test(name)) return { state: 'wrong', message: '这不是 Viggle Remake Edit 模型' }
      return { state: 'unknown', message: '无法从文件名确认这是 Viggle Remake Edit 模型' }
    }
    if (pageId === 'image' || pageId === 'imgedit') {
      if (ideogramImage) {
        if (/vae|audio|text[_-]?encoder|qwen3/i.test(name)) {
          return { state: 'wrong', message: '这不是 Ideogram 4.6 主模型' }
        }
        if (/ideogram/.test(name) && /4[._-]?6/.test(name)) return { state: 'ok' }
        if (isH3Fl || isH3Ref || /h3[_-]?image|viggle/.test(name)) {
          return { state: 'wrong', message: '这不是 Ideogram 4.6 主模型（当前类型需要 Ideogram 4.6）' }
        }
        return { state: 'unknown', message: '无法从文件名确认这是 Ideogram 4.6 主模型' }
      }
      if (/ideogram/.test(name)) {
        return { state: 'wrong', message: '这是 Ideogram 4.6 模型，不是 MiniMax-H3-Image 主模型' }
      }
      if (/vae|audio|text[_-]?encoder|qwen3/i.test(name)) {
        return { state: 'wrong', message: '这不是 MiniMax-H3-Image 主模型' }
      }
      if (/h3[_-]?image|image[_-]?h3/.test(name)) return { state: 'ok' }
      if (isH3Fl || isH3Ref || /viggle/.test(name)) {
        return { state: 'wrong', message: '这不是 MiniMax-H3-Image 主模型' }
      }
      return { state: 'unknown', message: '无法从文件名确认这是 MiniMax-H3-Image 主模型' }
    }
    if (pageId === 'repaint') {
      if (/vae|audio|text[_-]?encoder|qwen3/i.test(name)) {
        return { state: 'wrong', message: '这不是 Ref2VA 主模型（重绘需要 Ref2VA 系列）' }
      }
      if (isH3Ref) return { state: 'ok' }
      if (isH3Fl || /h3[_-]?image|viggle/.test(name)) {
        return { state: 'wrong', message: '这不是 Ref2VA 主模型（重绘需要 Ref2VA 系列）' }
      }
      return { state: 'unknown', message: '无法从文件名确认这是 Ref2VA 主模型' }
    }
  }
  if (role === 'textEncoder') {
    if (/qwen3[_-]?vl/.test(name)) {
      if (ideogramImage) {
        if (/(?:^|[_-])8b(?:[_.-]|$)/.test(name)) return { state: 'ok' }
        if (/(?:^|[_-])(?:2|4|32)b(?:[_.-]|$)/.test(name)) {
          return { state: 'wrong', message: 'Ideogram 4.6 需要 Qwen3-VL 8B 文本编码器' }
        }
        return { state: 'unknown', message: '无法从文件名确认这是 Qwen3-VL 8B 文本编码器' }
      }
      if (/32b/.test(name)) return { state: 'ok' }
      if (/(?:^|[_-])(?:2|4|8)b(?:[_.-]|$)/.test(name)) {
        return { state: 'wrong', message: '这个功能需要 Qwen3-VL 32B 文本编码器；小型编码器还需要 Plato Key，插件暂未支持' }
      }
      return { state: 'unknown', message: '这不是常见的 Qwen3-VL 32B 文本编码器；小型编码器可能还需要 Plato Key' }
    }
    if (/vae|fl2va|ref2va|viggle|relayvsr|seedvr|dwd/.test(name)) {
      return { state: 'wrong', message: '这不是 Qwen3-VL 文本编码器' }
    }
    return { state: 'unknown', message: '无法从文件名确认这是 Qwen3-VL 文本编码器' }
  }
  if (role === 'videoVae') {
    if (/audio[_-]?vae|image[_-]?vae|seedvr|relayvsr|flux2|qwen/.test(name)) {
      return { state: 'wrong', message: '这不是 MiniMax-H3 视频 VAE' }
    }
    if (/video[_-]?vae|minimax_h3_video_vae|h3_video_vae/.test(name)) return { state: 'ok' }
    return { state: 'unknown', message: '无法从文件名确认这是 MiniMax-H3 视频 VAE' }
  }
  if (role === 'audioVae') {
    if (/video[_-]?vae|image[_-]?vae|seedvr|relayvsr|flux2|qwen/.test(name)) {
      return { state: 'wrong', message: '这不是 MiniMax-H3 音频 VAE' }
    }
    if (/audio[_-]?vae|minimax_h3_audio_vae|h3_audio_vae/.test(name)) return { state: 'ok' }
    return { state: 'unknown', message: '无法从文件名确认这是 MiniMax-H3 音频 VAE' }
  }
  if (role === 'imageVae') {
    if (ideogramImage) {
      if (/flux2[_-]?vae|flux[_-]?2.*vae/.test(name)) return { state: 'ok' }
      if (/image[_-]?vae|h3[_-]?image[_-]?vae|video[_-]?vae|audio[_-]?vae|qwen/.test(name)) {
        return { state: 'wrong', message: 'Ideogram 4.6 需要 Flux.2 VAE（flux2-vae.safetensors）' }
      }
      return { state: 'unknown', message: '无法从文件名确认这是 Flux.2 VAE' }
    }
    if (/video[_-]?vae|audio[_-]?vae|seedvr|relayvsr|flux2|qwen/.test(name)) {
      return { state: 'wrong', message: '这不是 MiniMax-H3 图片 VAE' }
    }
    if (/image[_-]?vae|h3[_-]?image[_-]?vae/.test(name)) return { state: 'ok' }
    return { state: 'unknown', message: '无法从文件名确认这是 MiniMax-H3 图片 VAE' }
  }
  if (role === 'dwdAdapter') {
    if (/dwd/.test(name) && /(adapter|pi[_-]?h3|dwd)/.test(name)) return { state: 'ok' }
    if (/vae|fl2va|ref2va|pika|relayvsr|seedvr/.test(name)) {
      return { state: 'wrong', message: '这不是 pi-H3 DWD Adapter' }
    }
    return { state: 'unknown', message: '无法从文件名确认这是 pi-H3 DWD Adapter' }
  }
  if (role === 'upscaler') {
    if (/vae/.test(name)) return { state: 'wrong', message: '这是 VAE，不是超分模型' }
    if (/seedvr|relayvsr|relay[_-]?vsr/.test(name)) return { state: 'ok' }
    if (/minimax_h3|fl2va|ref2va|pika/.test(name)) return { state: 'wrong', message: '这不是可用的超分模型' }
    return { state: 'unknown', message: '无法从文件名确认这是 RelayVSR 或 SeedVR2 超分模型' }
  }
  if (role === 'upscalerVae') {
    if (/seedvr.*vae|relayvsr.*vae|relayvsr_flash_vae|flash[_-]?vae/.test(name)) return { state: 'ok' }
    if (/minimax_h3|flux2|qwen/.test(name)) return { state: 'wrong', message: '这不是超分 VAE' }
    if (/seedvr|relayvsr|relay[_-]?vsr/.test(name)) {
      return { state: 'wrong', message: '这是超分模型，不是配套 VAE' }
    }
    return { state: 'unknown', message: '无法从文件名确认这是 RelayVSR 或 SeedVR2 的配套 VAE' }
  }
  if (role === 'latentUpscaler') {
    if (/latent[_-]?upscaler/i.test(name)) return { state: 'ok' }
    if (/vae|fl2va|ref2va|pika|relayvsr|seedvr/.test(name)) {
      return { state: 'wrong', message: '这不是 Minimax H3 潜空间放大器模型' }
    }
    return { state: 'unknown', message: '无法从文件名确认这是 Minimax H3 潜空间放大器' }
  }
  return { state: 'unknown', message: '无法确认这个文件的角色' }
}

function confirmationMatches(version, role, file, stats) {
  const record = version.confirmations && version.confirmations[role]
  if (!record) return false
  return String(record.path || '').toLowerCase() === String(file || '').toLowerCase()
    && Number(record.size) === Number(stats.size)
    && Number(record.mtimeMs) === Number(stats.mtimeMs)
}

function roleResultBase(role, file, required) {
  return {
    role,
    path: file || '',
    name: file ? path.basename(file) : '',
    required: Boolean(required),
    state: required ? 'missing' : 'empty',
    value: '无',
    title: file || '',
  }
}

async function validateRole(pageId, version, role, file, required) {
  const base = roleResultBase(role, file, required)
  if (!file) {
    if (required) base.message = '还没有配置这个文件'
    return base
  }
  if (!assertAbsoluteModelFile(file)) {
    return Object.assign(base, {
      state: 'invalid',
      value: path.basename(file) || file,
      title: file,
      message: '必须使用绝对路径：' + file,
    })
  }
  const taoMateUpsampler = pageId === 'upscale' && version && version.kind === 'taomate'
    && role === 'latentUpscaler'
  if (role === 'latentUpscaler' && !taoMateUpsampler
    && path.basename(path.dirname(file)).toLowerCase() !== LATENT_UPSCALER_FOLDER) {
    return Object.assign(base, {
      state: 'invalid',
      value: path.basename(file) || file,
      title: file,
      message: '潜空间放大器必须放在 ' + LATENT_UPSCALER_FOLDER + ' 目录下（例如 ComfyUI/models/' + LATENT_UPSCALER_FOLDER + '）',
    })
  }
  const info = await inspectSafetensors(file)
  if (!info.ok) {
    return Object.assign(base, {
      state: 'invalid',
      value: path.basename(file) || file,
      title: file,
      message: info.message || '文件无法读取',
    })
  }
  let recognition = recogniseFileRole(pageId, version, role, file)
  if (taoMateUpsampler) {
    // Tela auto-detects RefVSR from the spatial-residual tensors. Checking the
    // same signal here catches a generic latent upscaler before a long render.
    recognition = info.hasSpatialResidual
      ? { state: 'ok' }
      : {
          state: 'wrong',
          message: '这不是 TaoMate-RefVSR 的空间残差放大器（应与 adapter.safetensors 成对使用）',
        }
  }
  if (recognition.state === 'wrong') {
    return Object.assign(base, {
      state: 'invalid',
      value: path.basename(file),
      title: file,
      message: recognition.message || '文件角色不匹配',
    })
  }
  if (recognition.state === 'unknown') {
    if (confirmationMatches(version, role, file, info)) {
      return Object.assign(base, {
        state: 'ok',
        value: path.basename(file),
        title: file,
        warning: (recognition.message || '文件角色无法确认') + '（已确认使用）',
        stats: { size: info.size, mtimeMs: info.mtimeMs },
      })
    }
    return Object.assign(base, {
      state: 'confirm',
      value: path.basename(file),
      title: file,
      message: recognition.message || '无法确认文件角色，请确认是否使用此文件',
      stats: { size: info.size, mtimeMs: info.mtimeMs },
    })
  }
  return Object.assign(base, {
    state: 'ok',
    value: path.basename(file),
    title: file,
    stats: { size: info.size, mtimeMs: info.mtimeMs },
  })
}

async function validateVersion(pageId, version) {
  const required = new Set(requiredRolesFor(pageId, version))
  const visible = visibleRolesFor(pageId, version)
  const rolesToCheck = new Set([...visible, ...required])
  if (pageId === 'fl' && version.kind === 'standard') rolesToCheck.delete('dwdAdapter')
  const results = {}
  const errors = []
  const warnings = []
  const confirmRequired = []
  const addMessage = (target, role, message) => {
    target.push({
      role,
      roleLabel: ROLE_LABELS[role] || role,
      message: String(message || ''),
      path: (version.files && version.files[role]) || '',
    })
  }
  for (const role of rolesToCheck) {
    if (!PAGE_DEFS[pageId].roles.includes(role)) continue
    // A pi-H3 DWD version deliberately bypasses the video VAE. Keep showing
    // the slot as empty rather than flagging a required file that is not used.
    if (role === 'videoVae' && pageId === 'fl' && version.kind === 'dwd') {
      results[role] = Object.assign(roleResultBase(role, '', false), {
        value: '无',
        state: 'empty',
        message: 'pi-H3 DWD 版本不使用视频 VAE',
      })
      continue
    }
    const file = version.files ? version.files[role] : ''
    const result = await validateRole(pageId, version, role, file, required.has(role))
    results[role] = result
    if (result.state === 'missing' || result.state === 'invalid') {
      addMessage(errors, role, result.message || (result.state === 'missing' ? '未配置' : '文件无效'))
    } else if (result.state === 'confirm') {
      addMessage(confirmRequired, role, result.message || '需要确认文件')
    } else if (result.state === 'ok' && result.warning) {
      addMessage(warnings, role, result.warning)
    }
  }
  if (((pageId === 'fl' || pageId === 'ref') && version.kind === 'standard')
    || (pageId === 'omni' && version.kind === 'omni')) {
    const mode = normaliseScheduleMode(version.scheduleMode)
    const stepsText = String(version.params && version.params.steps !== undefined
      && version.params.steps !== null ? version.params.steps : '').trim()
    const knotsText = String(version.params && version.params.knots !== undefined
      && version.params.knots !== null ? version.params.knots : '').trim()
    const stepsNumber = Number(stepsText)
    const stepsFormatOk = !stepsText || (/^\d+$/.test(stepsText)
      && Number.isInteger(stepsNumber) && stepsNumber > 0 && stepsNumber <= 2147483647)
    if (!mode) {
      errors.push({
        role: 'scheduleMode',
        roleLabel: '调度方案',
        message: '请选择调度方案：按步数或手动 Sigma',
        path: '',
      })
    } else if (mode === 'steps') {
      if (!stepsText) {
        errors.push({
          role: 'scheduleMode',
          roleLabel: '调度方案',
          message: '按步数调度需要填写步数',
          path: '',
        })
      } else if (!stepsFormatOk) {
        errors.push({
          role: 'scheduleMode',
          roleLabel: '调度方案',
          message: '步数必须是 1 到 2147483647 的整数',
          path: '',
        })
      }
      if (knotsText) {
        warnings.push({
          role: 'scheduleMode',
          roleLabel: '调度方案',
          message: '当前调度方案按步数运行，已填写的 Sigma 值会被忽略',
          path: '',
        })
      }
    } else if (mode === 'sigma') {
      if (!knotsText) {
        errors.push({
          role: 'scheduleMode',
          roleLabel: '调度方案',
          message: '手动 Sigma 需要填写 Sigma 值列表',
          path: '',
        })
      } else if (!knotsValid(knotsText)) {
        errors.push({
          role: 'scheduleMode',
          roleLabel: '调度方案',
          message: 'Sigma 值格式不对：必须是严格递减、最后一个为 0 的列表（至少 2 项）',
          path: '',
        })
      }
      if (stepsText) {
        warnings.push({
          role: 'scheduleMode',
          roleLabel: '调度方案',
          message: '当前调度方案使用手动 Sigma，步数会被忽略',
          path: '',
        })
      }
    }
  }
  if ((pageId === 'fl' || pageId === 'ref') && version.kind === 'latent') {
    const recipe = normaliseLatentRecipe(version.latentRecipe)
    const plan = normaliseLatentPlan(version.latentPlan)
    const planCustomText = String(version.latentCustomSteps === undefined
      || version.latentCustomSteps === null ? '' : version.latentCustomSteps).trim()
    const planSteps = latentPlanTotal(version)
    const knotsText = latentKnotsText(version)
    const knotsOk = !knotsText || knotsValid(knotsText)
    if (!recipe) {
      errors.push({
        role: 'latentRecipe',
        roleLabel: '二采配方',
        message: '请选择二采配方：Pika 二采或 其他 H3 二采',
        path: '',
      })
    }
    if (recipe === 'pika' && plan !== '6') {
      errors.push({
        role: 'latentRecipe',
        roleLabel: '二采配方',
        message: 'Pika 二采固定为 6 步，不能改成其他总步数',
        path: '',
      })
    }
    if (!plan) {
      errors.push({
        role: 'latentSteps',
        roleLabel: '二采步数方案',
        message: '请选择二采总步数方案：6步二采、8步二采，或自定义步数',
        path: '',
      })
    }
    if (plan === 'custom') {
      const customNumber = Number(planCustomText)
      if (!/^\d+$/.test(planCustomText) || !Number.isInteger(customNumber)
        || customNumber < 2 || customNumber > 2147483647) {
        errors.push({
          role: 'latentSteps',
          roleLabel: '二采步数方案',
          message: '自定义二采总步数必须是 2 到 2147483647 的整数',
          path: '',
        })
      }
    }
    if (!knotsOk) {
      errors.push({
        role: 'latentSteps',
        roleLabel: '二采步数方案',
        message: 'Sigma 值格式不对：必须是严格递减、最后一个为 0 的列表（至少 2 项）',
        path: '',
      })
    }
    if (knotsOk && knotsText && planSteps >= 2) {
      const normalized = normalizeKnotText(knotsText)
      const sigmaSteps = normalized ? normalized.split(',').length - 1 : 0
      if (sigmaSteps !== planSteps) {
        errors.push({
          role: 'latentSteps',
          roleLabel: '二采步数方案',
          message: 'Sigma 值列表对应 ' + sigmaSteps + ' 步，与总步数方案 ' + planSteps
            + ' 步不一致；请清空 Sigma 值让 Tela 自动生成，或改成对应步数的列表',
          path: '',
        })
      }
    }
    if (recipe !== 'pika' && plan === '8') {
      warnings.push({
        role: 'latentSteps',
        roleLabel: '二采步数方案',
        message: '8步二采只把总步数设为 8；Tela 不会自动识别 8步 LoRA 的采样器和 Sigma 值。'
          + '如有专用采样方案，请在下方「Sigma 值」按该 LoRA 的说明填写（8步对应 9 个值）。',
        path: '',
      })
    }
  }
  if (pageId === 'fl' && version.kind === 'dwd') {
    const dwdSteps = dwdAdapterStepCount(version)
    if (!dwdSteps) {
      warnings.push({
        role: 'steps',
        roleLabel: 'DWD 步数',
        message: '无法从 DWD 适配器文件名识别步数；Pi-H3 1.5 请选择文件名包含 2step 或 4step 的适配器。',
        path: '',
      })
    }
  }
  // Upscaler and its VAE are a pair; a mismatch would only fail after model
  // loading, so catch it before the engine is allowed to start.
  if (pageId === 'upscale') {
    const up = results.upscaler && results.upscaler.path ? path.basename(results.upscaler.path).toLowerCase() : ''
    const vae = results.upscalerVae && results.upscalerVae.path ? path.basename(results.upscalerVae.path).toLowerCase() : ''
    if (up && vae) {
      const upScale = upscaleScaleDetected(up)
      const vaeScale = upscaleScaleDetected(vae)
      // SeedVR2 filenames often do not carry an x2 marker.  Only reject a
      // mismatch when both files explicitly advertise a different factor.
      if (upScale && vaeScale && upScale !== vaeScale) {
        const message = '超分模型和超分 VAE 的倍率不一致（例如 x2 配 x4）'
        results.upscaler.state = 'invalid'
        results.upscaler.message = message
        addMessage(errors, 'upscaler', message)
      }
    }
  }
  const loras = []
  if (pageUsesLoras(pageId, version)) {
    const prequantized = prequantizedCheckpointLabel(version.files && version.files.checkpoint)
    for (const item of version.loras || []) {
      if (!item || !item.path) continue
      const file = item.path
      const result = {
        role: 'lora', path: file, name: path.basename(file),
        strength: item.strength, apply: item.apply,
      }
      if (!assertAbsoluteModelFile(file)) {
        result.state = 'invalid'; result.message = 'LoRA 必须使用绝对路径：' + file
      } else {
        const info = await inspectSafetensors(file)
        if (!info.ok) {
          result.state = 'invalid'; result.message = info.message || 'LoRA 文件无法读取'
        } else {
          result.state = 'ok'
          if (/dwd/i.test(path.basename(file))) {
            result.warning = '这个文件看起来像 DWD Adapter，不要把它当普通 LoRA 使用'
            addMessage(warnings, 'lora', result.warning + '：' + path.basename(file))
          }
        }
      }
      if (result.state === 'ok' && prequantized
        && String(result.apply || 'fold').toLowerCase() === 'fold') {
        result.state = 'invalid'
        result.message = '主模型是 ' + prequantized
          + ' 量化模型；这类主模型上的 LoRA 不能使用 fold，请把应用方式改成 branch'
      }
      loras.push(result)
      if (result.state !== 'ok') addMessage(errors, 'lora', (result.message || 'LoRA 无效') + '：' + path.basename(file))
    }
  }
  let loraOk = loras.every((item) => item.state === 'ok')
  const needsPikaLora = version.kind === 'pika'
    || (version.kind === 'latent' && normaliseLatentRecipe(version.latentRecipe) === 'pika')
  if ((pageId === 'fl' || pageId === 'ref') && needsPikaLora
    && !versionHasPikaLora(version)) {
    loraOk = false
    errors.push({
      role: 'pikaLora',
      roleLabel: 'Pika LoRA',
      message: (version.kind === 'pika' ? 'Pika H3' : 'Pika 二采')
        + ' 需要至少一个 Pika LoRA（文件名需要包含 Pika）',
      path: '',
    })
  }
  if (pageId === 'upscale' && version.kind === 'taomate'
    && !(version.loras || []).some((item) => item && item.path)) {
    loraOk = false
    errors.push({
      role: 'lora',
      roleLabel: 'LoRA',
      message: 'TaoMate-RefVSR 需要至少一个 TaoMate adapter LoRA（通常是 adapter.safetensors）',
      path: '',
    })
  }
  if (pageId === 'upscale' && version.kind === 'taomate') {
    const chosenLoras = (version.loras || []).filter((item) => item && item.path)
    if (chosenLoras.length
      && !chosenLoras.some((item) => /(?:adapter|taomate|refvsr)/i.test(path.basename(item.path)))) {
      const message = 'TaoMate-RefVSR 需要 TaoMate adapter LoRA（通常是 adapter.safetensors）；'
        + '当前 LoRA 文件名没有包含 adapter / TaoMate / RefVSR，请确认没有误用其它 LoRA'
      warnings.push({ role: 'lora', roleLabel: 'LoRA', message, path: chosenLoras[0].path })
    }
  }
  const visibleRoleResults = visible.map((role) => results[role] || roleResultBase(role, '', required.has(role)))
  const visibleOk = visibleRoleResults.every((item) => item.state === 'ok' || item.state === 'empty') && loraOk
  const migrationPending = Boolean(version.migrationPending)
  const ok = errors.length === 0 && confirmRequired.length === 0 && !migrationPending
  return {
    pageId,
    versionId: version.id,
    kind: version.kind,
    requiredRoles: [...required],
    visibleRoles: visible,
    results,
    loras,
    loraOk,
    errors,
    warnings,
    confirmRequired,
    migrationPending,
    visibleOk,
    ok,
  }
}

function loraSummary(version) {
  const rows = (version.loras || []).filter((item) => item && item.path)
  if (!rows.length) return { value: '无', state: 'empty', title: '' }
  const first = path.basename(rows[0].path)
  if (rows.length === 1) {
    return {
      value: first,
      state: 'ok',
      title: rows[0].path,
    }
  }
  return {
    value: first + ' +' + (rows.length - 1),
    state: 'ok',
    title: rows.map((item) => item.path + ' · ' + item.strength + ' · ' + item.apply).join('\n'),
  }
}

function summaryFieldsFor(pageId, version, validation) {
  const fields = []
  fields.push({
    label: '模型版本',
    value: version.name,
    title: PAGE_DEFS[pageId].label + ' · ' + (PAGE_DEFS[pageId].kinds.find((item) => item.id === version.kind) || {}).label,
    state: version.migrationPending ? 'warning' : 'ok',
    role: '__version',
  })
  if (pageId === 'upscale' && version.kind === 'taomate') {
    for (const role of ['checkpoint', 'textEncoder', 'videoVae', 'audioVae', 'latentUpscaler']) {
      const result = validation.results[role] || { state: 'empty', value: '无', title: '' }
      fields.push({
        label: ROLE_LABELS[role],
        value: result.value || '无',
        title: result.title || '',
        state: result.state,
        role,
      })
    }
    const lora = loraSummary(version)
    let loraState = lora.state
    if (lora.state === 'empty') {
      loraState = 'invalid'
    } else if (!validation.loraOk) {
      loraState = 'invalid'
    }
    fields.push({
      label: 'LoRA',
      value: lora.state === 'empty' ? '未配置（需要 TaoMate LoRA）' : lora.value,
      title: lora.title,
      state: loraState,
      role: 'lora',
    })
    // The shared strip renders two columns; keep a padded even row.
    while (fields.length < 8) {
      fields.push({ label: '', value: '', title: '', state: 'empty', role: null, pad: true })
    }
    return fields
  }
  if (pageId === 'upscale') {
    fields.push({ label: ROLE_LABELS.upscaler, value: validation.results.upscaler?.value || '无', title: validation.results.upscaler?.title || '', state: validation.results.upscaler?.state || 'empty', role: 'upscaler' })
    fields.push({ label: ROLE_LABELS.upscalerVae, value: validation.results.upscalerVae?.value || '无', title: validation.results.upscalerVae?.title || '', state: validation.results.upscalerVae?.state || 'empty', role: 'upscalerVae' })
    while (fields.length < 6) fields.push({ label: '', value: '', title: '', state: 'empty', role: null, pad: true })
    return fields
  }
  if (pageId === 'image' || pageId === 'imgedit' || pageId === 'repaint') {
    for (const role of ['checkpoint', 'textEncoder', 'imageVae']) {
      const result = validation.results[role] || { state: 'empty', value: '无', title: '' }
      fields.push({
        label: ROLE_LABELS[role],
        value: result.value || '无',
        title: result.title || '',
        state: result.state,
        role,
      })
    }
    const lora = loraSummary(version)
    let loraState = lora.state
    if (lora.state !== 'empty' && !validation.loraOk) loraState = 'invalid'
    fields.push({ label: 'LoRA', value: lora.value, title: lora.title, state: loraState, role: 'lora' })
    while (fields.length < 6) fields.push({ label: '', value: '', title: '', state: 'empty', role: null, pad: true })
    return fields
  }
  const videoRoles = version.kind === 'latent'
    ? ['checkpoint', 'textEncoder', 'videoVae', 'latentUpscaler']
    : ['checkpoint', 'textEncoder', 'videoVae', 'audioVae']
  for (const role of videoRoles) {
    const result = validation.results[role] || { state: 'empty', value: '无', title: '' }
    const fieldState = role === 'videoVae' && version.kind === 'dwd' ? 'empty' : result.state
    fields.push({
      label: ROLE_LABELS[role],
      value: result.value || '无',
      title: result.title || '',
      state: fieldState,
      role,
    })
  }
  if (pageId !== 'omni') {
    const lora = loraSummary(version)
    let loraState = lora.state
    if (lora.state !== 'empty' && !validation.loraOk) loraState = 'invalid'
    fields.push({ label: 'LoRA', value: lora.value, title: lora.title, state: loraState, role: 'lora' })
  }
  while (fields.length < 6) fields.push({ label: '', value: '', title: '', state: 'empty', role: null, pad: true })
  return fields.slice(0, 6)
}

function publicVersion(version) {
  const copy = JSON.parse(JSON.stringify(version))
  return copy
}

async function modelPageSnapshot(config, pageId) {
  const page = pageConfigFor(config, pageId)
  const version = pageVersionFor(config, pageId, page && page.activeVersionId)
  if (!page || !version) {
    return {
      pageId,
      label: PAGE_DEFS[pageId].label,
      activeVersionId: '',
      versions: page ? page.versions.map((item) => ({
        id: item.id, name: item.name, kind: item.kind,
        migrationPending: Boolean(item.migrationPending),
      })) : [],
      summary: {
        versionId: '',
        versionName: '',
        kind: '',
        latentSteps: null,
        earlyStop: { supported: false, totalSteps: 0 },
        fingerprint: '',
        migrationPending: false,
        visibleOk: false,
        ok: false,
        fields: [],
      },
    }
  }
  const validation = await validateVersion(pageId, version)
  return {
    pageId,
    label: PAGE_DEFS[pageId].label,
    activeVersionId: version.id,
    versions: page.versions.map((item) => ({
      id: item.id, name: item.name, kind: item.kind,
      migrationPending: Boolean(item.migrationPending),
    })),
    summary: {
      versionId: version.id,
        versionName: version.name,
        kind: version.kind,
        latentSteps: version.kind === 'latent' ? latentStepCount(version) : null,
        earlyStop: earlyStopPlanFor(pageId, version),
        fingerprint: versionFingerprint(pageId, version),
      migrationPending: validation.migrationPending,
      visibleOk: validation.visibleOk,
      ok: validation.ok,
      fields: summaryFieldsFor(pageId, version, validation),
    },
  }
}

async function modelPagesSnapshot() {
  const config = await readConfig()
  const pages = {}
  for (const pageId of PAGE_IDS) pages[pageId] = await modelPageSnapshot(config, pageId)
  return pages
}

function classifyCandidate(role, file) {
  const name = path.basename(file).toLowerCase()
  if (role === 'checkpoint') {
    if (/vae|qwen3|text.encoder|dwd|relayvsr|seedvr|upscaler/i.test(name)) return false
    if (/seedvr|esrgan/i.test(name)) return false
    return /fl2va|ref2va|viggle|h3[_-]?image|ideogram|fasth3|anyflow|minimax|turbo|singularity|pruned|int4|nvfp4|int8|bf16/i.test(name)
  }
  if (role === 'textEncoder') return /qwen3[_-]?vl|qwen3vl|text[_-]?encoder/i.test(name)
      if (role === 'videoVae') return /video[_-]?vae|minimax_h3_video_vae|h3_video_vae/i.test(name)
      if (role === 'audioVae') return /audio[_-]?vae|minimax_h3_audio_vae|h3_audio_vae/i.test(name)
  if (role === 'imageVae') {
    return /image[_-]?vae|h3[_-]?image[_-]?vae|flux2[_-]?vae/i.test(name)
      && !/video[_-]?vae|audio[_-]?vae/i.test(name)
  }
  if (role === 'dwdAdapter') return /dwd/i.test(name) && /adapter|pi[_-]?h3/i.test(name)
  if (role === 'latentUpscaler') {
    return /(?:latent[_-]?upscaler|upsampler|refvsr)/i.test(name) && /\.safetensors$/i.test(name)
  }
  if (role === 'upscalerVae') return /(relayvsr|seedvr2).*vae|flash_vae/i.test(name)
  if (role === 'upscaler') return /relayvsr|relay[_-]?vsr|seedvr|upscal|esrgan/i.test(name) && !/vae/i.test(name)
  if (role === 'lora') return /\.safetensors$/i.test(name) && !/dwd/i.test(name)
  return false
}

async function scanModelCandidates() {
  const config = await readConfig()
  const roots = [...new Set([paths.models, paths.comfy, config.modelsDir, config.comfyDir].filter(Boolean))]
  const cacheKey = roots.join('|').toLowerCase()
  if (modelCandidateCache.value && modelCandidateCache.key === cacheKey && Date.now() - modelCandidateCache.at < 30000) {
    return modelCandidateCache.value
  }
  if (modelCandidatePromise) return modelCandidatePromise
  modelCandidatePromise = (async () => {
    const out = {}
    for (const role of CANDIDATE_ROLES) out[role] = []
    const seenByRole = new Map()
    const add = (role, file) => {
      if (!classifyCandidate(role, file)) return
      const key = path.resolve(file).toLowerCase()
      if (!seenByRole.has(role)) seenByRole.set(role, new Set())
      if (seenByRole.get(role).has(key)) return
      seenByRole.get(role).add(key)
      out[role].push({
        name: path.basename(file),
        path: file,
        bytes: 0,
      })
    }
        const subdirs = {
          checkpoint: ['diffusion_models'],
          textEncoder: ['text_encoders', 'clip'],
          videoVae: ['vae'],
          audioVae: ['vae'],
          imageVae: ['vae'],
      dwdAdapter: ['loras', 'model_patches'],
      latentUpscaler: ['latent_upscale_models'],
      upscalerVae: ['vae'],
      upscaler: ['upscale_models', 'diffusion_models/seedvr2', 'diffusion_models/upscale_models'],
      lora: ['loras'],
    }
    for (const root of roots) {
      for (const role of CANDIDATE_ROLES) {
        for (const sub of subdirs[role]) {
          const files = []
          await walkSafetensors(path.join(root, sub), files)
          for (const file of files) add(role, file)
        }
      }
    }
    for (const role of CANDIDATE_ROLES) {
      for (const row of out[role]) {
        try { row.bytes = (await fsp.stat(row.path)).size } catch { /* keep 0 */ }
      }
      out[role].sort((a, b) => a.name.localeCompare(b.name))
    }
    modelCandidateCache = { at: Date.now(), key: cacheKey, value: out }
    return out
  })().finally(() => { modelCandidatePromise = null })
  return modelCandidatePromise
}

async function rescanModelCandidates() {
  if (modelCandidatePromise) await modelCandidatePromise.catch(() => undefined)
  modelCandidateCache = { at: 0, key: '', value: null }
  return scanModelCandidates()
}

function modelConfigDefaults() {
  const defaults = {}
  for (const pageId of PAGE_IDS) {
    defaults[pageId] = {}
    for (const kind of PAGE_DEFS[pageId].kinds) {
      defaults[pageId][kind.id] = {
        name: defaultVersionName(pageId, kind.id),
        params: defaultParamsFor(pageId, kind.id),
      }
    }
  }
  return defaults
}

async function modelConfigPayload(pageId) {
  const config = await readConfig()
  const rawPage = config && config.pageConfigs ? config.pageConfigs[pageId] : null
  const page = rawPage && Array.isArray(rawPage.versions) ? rawPage : null
  const versions = []
  for (const version of (page ? page.versions : [])) {
    const validation = await validateVersion(pageId, version)
    versions.push(Object.assign(publicVersion(version), { validation }))
  }
  return {
    pageId,
    label: PAGE_DEFS[pageId].label,
    pipeline: PAGE_DEFS[pageId].pipeline,
    kinds: PAGE_DEFS[pageId].kinds,
    activeVersionId: page && page.activeVersionId || '',
    versions,
    defaults: modelConfigDefaults()[pageId],
    candidates: await scanModelCandidates(),
    scanDirs: { tela: paths.models || '', comfy: paths.comfy || '' },
  }
}

function confirmationForRole(roleResult, file, info) {
  return {
    path: file,
    size: info.size,
    mtimeMs: info.mtimeMs,
    at: Date.now(),
    role,
  }
}

async function saveModelVersionUnlocked(pageId, body, options = {}) {
  const config = await readConfigForWrite()
  const page = config && config.pageConfigs ? config.pageConfigs[pageId] : null
  if (!page || !Array.isArray(page.versions)) {
    throw Object.assign(new Error('未知功能：' + pageId), { status: 400 })
  }
  const raw = body && body.version && typeof body.version === 'object' ? body.version : {}
  const previousId = String(raw.id || '').trim()
  const previous = previousId ? page.versions.find((item) => item.id === previousId) || null : null
  const wantedName = String(raw.name || '').trim()
  if (!wantedName) {
    throw Object.assign(new Error('请填写模型版本名称'), { status: 400 })
  }
  if (page.versions.some((item) => item.id !== previousId
    && String(item.name || '').trim().toLowerCase() === wantedName.toLowerCase())) {
    throw Object.assign(new Error('同一功能下的模型版本名称不能重复：' + wantedName), { status: 400 })
  }
  if (hasActiveWork()) {
    if (body && body.activate) {
      throw Object.assign(new Error('当前有任务正在运行，完成后再切换模型版本'), { status: 409 })
    }
    if (previous && page.activeVersionId === previous.id) {
      throw Object.assign(new Error('当前有任务正在运行，完成后再修改当前使用的模型版本'), { status: 409 })
    }
  }
  const next = normaliseVersion(pageId, raw)
  if ((pageId === 'fl' || pageId === 'ref') && next.kind === 'standard'
    && !Object.prototype.hasOwnProperty.call(raw, 'scheduleMode')) {
    throw Object.assign(new Error('请选择调度方案：按步数或手动 Sigma'), { status: 400 })
  }
  if (next.kind === 'latent' && !Object.prototype.hasOwnProperty.call(raw, 'latentRecipe')) {
    throw Object.assign(new Error('请选择二采配方：Pika 二采 或 其他 H3 二采'), { status: 400 })
  }
  if (next.kind === 'latent' && normaliseLatentRecipe(next.latentRecipe) !== 'pika'
    && !Object.prototype.hasOwnProperty.call(raw, 'latentPlan')) {
    // Existing legacy configs are converted once on startup by normaliseVersion.
    // A save request, however, must explicitly choose the new step plan.
    throw Object.assign(new Error('请选择二采总步数方案：6步二采、8步二采，或自定义步数'), { status: 400 })
  }
  if (previous) next.id = previous.id
  if (!previous && raw.id) next.id = raw.id
  // Keep a prior unknown-file confirmation only when the same path is still in
  // the same slot. Any path change removes the old acknowledgement.
  if (previous && previous.confirmations) {
    for (const [role, record] of Object.entries(previous.confirmations)) {
      if (!record || !record.path) continue
      const now = next.files[role]
      if (now && String(now).toLowerCase() === String(record.path).toLowerCase()) {
        next.confirmations[role] = Object.assign({}, record)
      }
    }
  }
  if (previous) {
    next.migrationPending = body && body.confirmMigration ? false : Boolean(previous.migrationPending)
  } else {
    next.migrationPending = false
  }
  let validation = await validateVersion(pageId, next)
  const confirmRoles = Array.isArray(body && body.confirmRoles) ? body.confirmRoles.map(String) : []
  if (confirmRoles.length) {
    // Acceptance is only allowed for files whose role was not identified. A
    // clearly wrong role (e.g. a SeedVR2 VAE in the video VAE slot) can never be
    // acknowledged into validity.
    const withoutConfirmations = normaliseVersion(pageId, Object.assign({}, next, { confirmations: {} }))
    const base = await validateVersion(pageId, withoutConfirmations)
    for (const role of confirmRoles) {
      const result = base.results[role]
      if (!result || result.state !== 'confirm' || !result.path) continue
      const info = await inspectSafetensors(result.path)
      if (!info.ok) continue
      next.confirmations[role] = confirmationForRole(role, result.path, info)
    }
    validation = await validateVersion(pageId, next)
  }
  if (options.dryRun) {
    return {
      ok: true,
      saved: false,
      version: Object.assign(publicVersion(next), { validation }),
      activeVersionId: page.activeVersionId,
      versions: page.versions.map((item) => ({ id: item.id, name: item.name, kind: item.kind })),
    }
  }
  if (!validation.ok) {
    const parts = []
    for (const error of validation.errors || []) {
      parts.push((error.roleLabel || error.role) + '：' + error.message)
    }
    for (const item of validation.confirmRequired || []) {
      parts.push((item.roleLabel || item.role) + '：需要确认使用的文件')
    }
    if (validation.migrationPending) parts.push('旧版本迁移的配置尚未确认')
    throw Object.assign(
      new Error('模型配置未通过检查，不能保存' + (parts.length ? '：' + parts.join('；') : '')),
      { status: 400, code: 'MODEL_CONFIG_INVALID', pageId, versionId: next.id, details: validation },
    )
  }
  const versions = page.versions.slice()
  const at = versions.findIndex((item) => item.id === next.id)
  if (at >= 0) versions[at] = next
  else versions.push(next)
  let activeVersionId = page.activeVersionId
  if (!versions.some((item) => item.id === activeVersionId)) activeVersionId = next.id
  if (body && body.activate) activeVersionId = next.id
  config.pageConfigs[pageId] = { activeVersionId, versions }
  await writeConfigFileUnlocked(config)
  const saved = await modelConfigPayload(pageId)
  return {
    ok: true,
    saved: true,
    version: Object.assign(publicVersion(next), { validation }),
    activeVersionId,
    versions: saved ? saved.versions.map((item) => ({ id: item.id, name: item.name, kind: item.kind })) : [],
  }
}

async function setActiveModelVersionUnlocked(pageId, versionId) {
  const config = await readConfigForWrite()
  const page = pageConfigFor(config, pageId)
  if (!page) throw Object.assign(new Error('未知功能：' + pageId), { status: 400 })
  if (!page.versions.some((item) => item.id === versionId)) {
    throw Object.assign(new Error('版本不存在'), { status: 404 })
  }
  config.pageConfigs[pageId].activeVersionId = versionId
  await writeConfigFileUnlocked(config)
  return { ok: true, pageId, activeVersionId: versionId }
}

async function deleteModelVersionUnlocked(pageId, versionId) {
  const config = await readConfigForWrite()
  const page = pageConfigFor(config, pageId)
  if (!page) throw Object.assign(new Error('未知功能：' + pageId), { status: 400 })
  if (page.versions.length <= 1) {
    throw Object.assign(new Error('至少要保留一个模型版本'), { status: 400 })
  }
  const target = page.versions.find((item) => item.id === versionId)
  if (!target) throw Object.assign(new Error('版本不存在'), { status: 404 })
  const versions = page.versions.filter((item) => item.id !== versionId)
  if (versions.length === page.versions.length) {
    throw Object.assign(new Error('版本不存在'), { status: 404 })
  }
  const activeVersionId = versions.some((item) => item.id === page.activeVersionId)
    ? page.activeVersionId
    : versions[0].id
  config.pageConfigs[pageId] = { activeVersionId, versions }
  await writeConfigFileUnlocked(config)
  return { ok: true, pageId, activeVersionId, versions: versions.map((item) => ({ id: item.id, name: item.name, kind: item.kind })) }
}

async function duplicateModelVersionUnlocked(pageId, versionId) {
  const config = await readConfigForWrite()
  const page = pageConfigFor(config, pageId)
  if (!page) throw Object.assign(new Error('未知功能：' + pageId), { status: 400 })
  const source = page.versions.find((item) => item.id === versionId)
  if (!source) throw Object.assign(new Error('版本不存在'), { status: 404 })
  const copy = normaliseVersion(pageId, Object.assign({}, source, {
    id: '', name: source.name + ' 副本', migrationPending: source.migrationPending,
  }))
  page.versions.push(copy)
  await writeConfigFileUnlocked(config)
  return { ok: true, pageId, versionId: copy.id, version: publicVersion(copy) }
}

// Model edits read, validate, and rewrite the whole config. Hold the config
// mutation lock across that sequence, then re-run image-tool checks after the
// write (which itself needs the config lock). This avoids both lost updates and
// a lock cycle with imageToolsLock.
async function saveModelVersion(pageId, body, options = {}) {
  const result = await withConfigMutationLock(() => saveModelVersionUnlocked(pageId, body, options))
  if (!options.dryRun) await recheckImageToolsForPage(pageId)
  return result
}

async function setActiveModelVersion(pageId, versionId) {
  const result = await withConfigMutationLock(() => setActiveModelVersionUnlocked(pageId, versionId))
  await recheckImageToolsForPage(pageId)
  return result
}

async function deleteModelVersion(pageId, versionId) {
  const result = await withConfigMutationLock(() => deleteModelVersionUnlocked(pageId, versionId))
  await recheckImageToolsForPage(pageId)
  return result
}

async function duplicateModelVersion(pageId, versionId) {
  const result = await withConfigMutationLock(() => duplicateModelVersionUnlocked(pageId, versionId))
  await recheckImageToolsForPage(pageId)
  return result
}

function hasActiveWork() {
  const jobRunning = [...jobs.values()].some((job) => {
    const state = job.snapshot && job.snapshot.status
    return state !== 'completed' && state !== 'failed'
  })
  const upscaleRunning = upscaleQueue.length > 0
    || [...upscales.values()].some((item) => item.status === 'running' || item.status === 'orphan')
  return jobRunning || upscaleRunning
    || upscaleLaunchPending > 0 || earlyStopLaunchPending > 0
    || earlyStopQueue.length > 0 || imageWork > 0
}

function makeConfigPreflightError(pageId, version, validation) {
  const messageParts = []
  if (validation.migrationPending) messageParts.push('旧版本迁移的配置尚未确认')
  for (const error of validation.errors) messageParts.push((error.roleLabel || error.role) + '：' + error.message)
  for (const item of validation.confirmRequired) messageParts.push((item.roleLabel || item.role) + '：需要确认使用的文件')
  const error = new Error('当前功能的模型配置未通过检查：' + (messageParts.join('；') || '请打开配置检查'))
  error.status = 400
  error.code = 'MODEL_CONFIG_INVALID'
  error.pageId = pageId
  error.versionId = version.id
  error.details = {
    pageId,
    versionId: version.id,
    versionName: version.name,
    migrationPending: validation.migrationPending,
    errors: validation.errors,
    warnings: validation.warnings,
    confirmRequired: validation.confirmRequired,
  }
  return error
}

// ---------------------------------------------------------------------------
// End of page-scoped model helpers
// ---------------------------------------------------------------------------


// ---------------------------------------------------------------------------
// One-click tela install (Windows)
// ---------------------------------------------------------------------------

async function pickFolder(description = '选择文件夹') {
  if (!IS_WIN) {
    try {
      const { stdout } = await runOnce('zenity', [
        '--file-selection', '--directory', '--title=' + String(description || '选择文件夹'),
      ], { timeout: 300000 })
      return String(stdout || '').trim()
    } catch {
      return ''
    }
  }
  const safeDescription = String(description || '选择文件夹').replace(/'/g, "''")
  const script = [
    'Add-Type -AssemblyName System.Windows.Forms',
    '$d = New-Object System.Windows.Forms.FolderBrowserDialog',
    "$d.Description = '" + safeDescription + "'",
    "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.SelectedPath }",
  ].join('; ')
  try {
    const { stdout } = await runOnce('powershell.exe', ['-NoProfile', '-STA', '-Command', script], { timeout: 300000 })
    return String(stdout || '').trim().split(/\r?\n/).filter(Boolean).pop() || ''
  } catch {
    return ''
  }
}

const LAST_PICK_DIR_FILE = 'tela-last-pick-dir.txt'

function lastPickDirPath() {
  const dir = profileDir()
  return dir ? path.join(dir, LAST_PICK_DIR_FILE) : ''
}

async function readLastPickDir() {
  const target = lastPickDirPath()
  if (!target) return ''
  try {
    const value = String(await fsp.readFile(target, 'utf8')).trim().split(/\r?\n/).filter(Boolean).pop() || ''
    if (!value) return ''
    const stats = await fsp.stat(value)
    return stats.isDirectory() ? value : ''
  } catch {
    return ''
  }
}

async function rememberLastPickDir(value) {
  const target = lastPickDirPath()
  const dir = String(value || '').trim()
  if (!target || !dir) return
  try {
    await fsp.mkdir(path.dirname(target), { recursive: true })
    await fsp.writeFile(target, dir, 'utf8')
  } catch {
    // The dialog must still work if remembering the folder fails.
  }
}

async function findFileInTree(dir, fileName, depth = 0) {
  if (depth > 5) return ''
  let entries = []
  try { entries = await fsp.readdir(dir, { withFileTypes: true }) } catch { return '' }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isFile() && entry.name.toLowerCase() === fileName.toLowerCase()) return full
    if (entry.isDirectory()) {
      const hit = await findFileInTree(full, fileName, depth + 1)
      if (hit) return hit
    }
  }
  return ''
}

async function detectCudaTag() {
  try {
    const { stdout } = await runOnce('nvidia-smi', ['--query-gpu=driver_version', '--format=csv,noheader'], { timeout: 8000 })
    const major = Number(String(stdout).trim().split('.')[0]) || 0
    return major >= 580 ? 'cu134' : 'cu128'
  } catch {
    return 'cu128'
  }
}

const telaInstall = {
  running: false, stage: '', percent: 0, received: 0, total: 0,
  asset: '', version: '', error: '', cancel: false, finishedAt: 0,
}

const FFMPEG_SOURCES = [
  { url: 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.7z', kind: '7z' },
  { url: 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip', kind: 'zip' },
  { url: 'https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip', kind: 'zip' },
]

const ffmpegInstall = {
  running: false, stage: '', percent: 0, received: 0, total: 0,
  error: '', cancel: false, finishedAt: 0,
}

async function archiveSize(url) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'dsh-tela', Range: 'bytes=0-0' },
      signal: AbortSignal.timeout(30000),
    })
    const range = res.headers.get('content-range') || ''
    try { await res.body?.cancel?.() } catch { /* ignore */ }
    if (res.status !== 206) return 0
    return Number((range.split('/')[1] || '').trim()) || 0
  } catch {
    return 0
  }
}

const CHUNK_STALL_MS = 30000
const CHUNK_ATTEMPTS = 3

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function spawnCurlPart(url, start, end, out) {
  return spawn(IS_WIN ? 'curl.exe' : 'curl', [
    '-sS', '-L', '--fail', '--retry', '3', '--retry-delay', '2',
    '--connect-timeout', '15', '--speed-limit', '1000', '--speed-time', '60',
    '--max-time', '600',
    '-r', start + '-' + end, '-o', out, url,
  ], { windowsHide: true, stdio: 'ignore' })
}

async function runCurlChunkOnce(url, start, end, out, need, cancelCheck) {
  await fsp.rm(out, { force: true }).catch(() => undefined)
  return await new Promise((resolve, reject) => {
    const child = spawnCurlPart(url, start, end, out)
    let settled = false
    let lastSize = 0
    let lastChange = Date.now()
    const settle = (error) => {
      if (settled) return
      settled = true
      if (!error) return resolve()
      try { child.kill() } catch { /* ignore */ }
      let done = false
      const finish = () => {
        if (done) return
        done = true
        reject(error)
      }
      child.once('exit', finish)
      setTimeout(finish, 2000)
    }
    child.on('error', (error) => settle(error))
    child.on('exit', async (code) => {
      if (settled) return
      let size = 0
      try { size = (await fsp.stat(out)).size } catch { /* ignore */ }
      if (code === 0 && size === need) {
        settled = true
        resolve()
      } else {
        settled = true
        reject(new Error('分块下载失败'))
      }
    })
    ;(async () => {
      while (!settled) {
        await delay(1000)
        if (settled) break
        if (cancelCheck()) {
          settle(new Error('已取消'))
          break
        }
        let size = 0
        try { size = (await fsp.stat(out)).size } catch { /* not created yet */ }
        if (size !== lastSize) {
          lastSize = size
          lastChange = Date.now()
        } else if (Date.now() - lastChange > CHUNK_STALL_MS) {
          settle(new Error('分块下载超时'))
          break
        }
      }
    })()
  })
}

async function downloadChunkWithRetry(url, start, end, out, need, cancelCheck) {
  let lastError = null
  for (let attempt = 0; attempt < CHUNK_ATTEMPTS; attempt += 1) {
    if (cancelCheck()) throw new Error('已取消')
    try {
      await runCurlChunkOnce(url, start, end, out, need, cancelCheck)
      return
    } catch (error) {
      lastError = error
      const message = String((error && error.message) || '')
      if (cancelCheck() || message === '已取消') throw new Error('已取消')
      await delay(800)
    }
  }
  throw lastError || new Error('分块下载失败')
}

async function downloadChunks(url, target, total, cancelCheck, onProgress, requestedCount = 6) {
  const count = Math.max(1, Math.min(24, Math.floor(Number(requestedCount) || 6)))
  const size = Math.ceil(total / count)
  const partsDir = target + '.parts'
  await fsp.rm(partsDir, { recursive: true, force: true })
  await fsp.mkdir(partsDir, { recursive: true })
  const parts = []
  const tasks = []
  try {
    for (let i = 0; i < count; i += 1) {
      const start = i * size
      const end = Math.min(total - 1, (i + 1) * size - 1)
      const out = path.join(partsDir, 'part-' + i)
      parts.push(out)
      tasks.push(downloadChunkWithRetry(url, start, end, out, end - start + 1, cancelCheck))
    }
    let settled = false
    const all = Promise.allSettled(tasks).then((results) => {
      settled = true
      return results
    })
    while (!settled) {
      let got = 0
      for (const part of parts) {
        try { got += (await fsp.stat(part)).size } catch { /* not created yet */ }
      }
      onProgress(total ? Math.min(100, Math.round(got * 100 / total)) : 0, got)
      await Promise.race([all, delay(500)])
    }
    const results = await all
    if (cancelCheck()) throw new Error('已取消')
    const failed = results.find((result) => result.status === 'rejected')
    if (failed) {
      throw new Error(String((failed.reason && failed.reason.message) || '分块下载失败'))
    }
    const sink = createWriteStream(target)
    try {
      for (const part of parts) {
        await new Promise((resolve, reject) => {
          const source = createReadStream(part)
          source.on('error', reject)
          source.on('end', resolve)
          source.pipe(sink, { end: false })
        })
      }
    } finally {
      await new Promise((resolve) => sink.end(() => resolve()))
    }
    const stats = await fsp.stat(target)
    if (total && stats.size !== total) throw new Error('下载大小不对')
  } finally {
    await fsp.rm(partsDir, { recursive: true, force: true }).catch(() => undefined)
  }
}

async function downloadStream(url, target, cancelCheck, onProgress) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'dsh-tela' },
    signal: AbortSignal.timeout(30 * 60 * 1000),
  })
  if (!res.ok || !res.body) throw new Error('HTTP ' + res.status)
  const total = Number(res.headers.get('content-length')) || 0
  const reader = res.body.getReader()
  const file = createWriteStream(target)
  let got = 0
  try {
    for (;;) {
      if (cancelCheck()) throw new Error('已取消')
      const { done, value } = await reader.read()
      if (done) break
      got += value.length
      await new Promise((resolve, reject) => {
        file.write(value, (error) => (error ? reject(error) : resolve()))
      })
      onProgress(total ? Math.min(100, Math.round(got * 100 / total)) : 0, got, total)
    }
  } finally {
    await new Promise((resolve) => file.end(() => resolve()))
  }
}

async function sha256File(file) {
  const hash = createHash('sha256')
  await new Promise((resolve, reject) => {
    const source = createReadStream(file)
    source.on('error', reject)
    source.on('data', (chunk) => hash.update(chunk))
    source.on('end', resolve)
  })
  return hash.digest('hex')
}

async function installFfmpeg() {
  if (ffmpegInstall.running) throw Object.assign(new Error('正在安装 ffmpeg，请稍等'), { status: 409 })
  const exe = detection.exe || TELA_EXE
  if (!exe) throw Object.assign(new Error('请先安装 tela'), { status: 400 })
  if (!IS_WIN) {
    try {
      await runOnce(FFMPEG, ['-version'], { timeout: 20000 })
      await runOnce(FFPROBE, ['-version'], { timeout: 20000 })
      ffmpegInstall.stage = '完成'
      ffmpegInstall.percent = 100
      ffmpegInstall.finishedAt = Date.now()
      return { ok: true, dir: '', system: true }
    } catch {
      throw Object.assign(new Error('Linux 上请用系统包管理器安装 ffmpeg 和 ffprobe'), { status: 400 })
    }
  }
  const installBase = path.dirname(path.dirname(exe))
  const binDir = path.join(installBase, 'bin')
  const cacheDir = path.join(path.dirname(installBase), 'tela-install')
  const extractDir = path.join(cacheDir, 'ffmpeg-extract')
  ffmpegInstall.running = true
  ffmpegInstall.stage = '下载 ffmpeg'
  ffmpegInstall.percent = 0
  ffmpegInstall.received = 0
  ffmpegInstall.total = 0
  ffmpegInstall.error = ''
  ffmpegInstall.cancel = false
  ffmpegInstall.finishedAt = 0
  pushState(true)
  let lastError = null
  try {
    await fsp.mkdir(cacheDir, { recursive: true })
    let installed = false
    for (const source of FFMPEG_SOURCES) {
      if (ffmpegInstall.cancel) throw new Error('已取消')
      const archivePath = path.join(cacheDir, source.url.split('/').pop())
      try {
        pushLog('[ffmpeg] downloading ' + source.url)
        ffmpegInstall.stage = '下载 ffmpeg'
        ffmpegInstall.percent = 0
        ffmpegInstall.received = 0
        pushState(true)
        const total = await archiveSize(source.url)
        const onProgress = (percent, received, totalSize) => {
          ffmpegInstall.percent = percent
          ffmpegInstall.received = received
          if (totalSize) ffmpegInstall.total = totalSize
          pushState()
        }
        if (total > 0) {
          ffmpegInstall.total = total
          try {
            await downloadChunks(source.url, archivePath, total, () => ffmpegInstall.cancel, onProgress)
          } catch (error) {
            if (String((error && error.message) || '') === '已取消') throw error
            pushLog('[ffmpeg] chunked download failed: ' + String((error && error.message) || error))
            await downloadStream(source.url, archivePath, () => ffmpegInstall.cancel, onProgress)
          }
        } else {
          await downloadStream(source.url, archivePath, () => ffmpegInstall.cancel, onProgress)
        }
        if (ffmpegInstall.cancel) throw new Error('已取消')
        pushLog('[ffmpeg] downloaded -> ' + archivePath)
        ffmpegInstall.stage = '解压 ffmpeg'
        ffmpegInstall.percent = 100
        pushState(true)
        await fsp.rm(extractDir, { recursive: true, force: true }).catch(() => undefined)
        await fsp.mkdir(extractDir, { recursive: true })
        let extracted = false
        if (source.kind === '7z') {
          try {
            await runOnce('tar.exe', ['-xf', archivePath, '-C', extractDir], { timeout: 10 * 60 * 1000 })
            extracted = true
          } catch (error) {
            pushLog('[ffmpeg] tar extract failed: ' + String((error && error.message) || error))
          }
        }
        if (!extracted) {
          await runOnce('powershell.exe', ['-NoProfile', '-Command',
            "Expand-Archive -LiteralPath '" + archivePath.replace(/'/g, "''") + "' -DestinationPath '" + extractDir.replace(/'/g, "''") + "' -Force",
          ], { timeout: 10 * 60 * 1000 })
          extracted = true
        }
        if (ffmpegInstall.cancel) throw new Error('已取消')
        const ffmpeg = await findFileInTree(extractDir, 'ffmpeg.exe')
        const ffprobe = await findFileInTree(extractDir, 'ffprobe.exe')
        if (!ffmpeg || !ffprobe) throw new Error('下载包里没有找到 ffmpeg.exe / ffprobe.exe')
        ffmpegInstall.stage = '安装 ffmpeg'
        pushState(true)
        await fsp.mkdir(binDir, { recursive: true })
        await fsp.copyFile(ffmpeg, path.join(binDir, 'ffmpeg.exe'))
        await fsp.copyFile(ffprobe, path.join(binDir, 'ffprobe.exe'))
        await runOnce(path.join(binDir, 'ffmpeg.exe'), ['-version'], { timeout: 20000 })
        await runOnce(path.join(binDir, 'ffprobe.exe'), ['-version'], { timeout: 20000 })
        await fsp.rm(extractDir, { recursive: true, force: true }).catch(() => undefined)
        installed = true
        break
      } catch (error) {
        const message = String((error && error.message) || error)
        if (message === '已取消') throw error
        lastError = message
        pushLog('[ffmpeg] source failed (' + source.url + '): ' + message)
      }
    }
    if (!installed) throw new Error('下载 ffmpeg 失败：' + String(lastError || '没有可用的下载源'))
    ffmpegInstall.stage = '完成'
    ffmpegInstall.percent = 100
    ffmpegInstall.finishedAt = Date.now()
    pushLog('[ffmpeg] installed -> ' + binDir)
    return { ok: true, dir: binDir }
  } catch (error) {
    const message = String((error && error.message) || error)
    if (message === '已取消') {
      ffmpegInstall.stage = '已取消'
      ffmpegInstall.error = ''
    } else {
      ffmpegInstall.stage = '出错'
      ffmpegInstall.error = message
    }
    throw error
  } finally {
    ffmpegInstall.running = false
    pushState(true)
  }
}
// Mirrors are tried first when GitHub's API supplied a SHA-256 digest for the
// file; GitHub remains the fallback. A mirror can never make a different
// archive eligible for extraction.
function telaDownloadSources(asset) {
  const url = String((asset && asset.url) || '')
  const match = /^sha256:([0-9a-f]{64})$/i.exec(String((asset && asset.digest) || '').trim())
  const sha256 = match ? match[1].toLowerCase() : ''
  const sources = []
  if (sha256 && /^https:\/\/github\.com\//i.test(url)) {
    for (const prefix of TELA_DOWNLOAD_MIRRORS) {
      sources.push({ label: new URL(prefix).hostname, url: prefix + url })
    }
  }
  sources.push({ label: 'GitHub', url })
  return { sources, sha256 }
}

async function installTela(requestedDir) {
  if (telaInstall.running) throw Object.assign(new Error('已经在安装了，请稍等'), { status: 409 })
  const release = await latestRelease()
  const cuda = await detectCudaTag()
  const assets = release.assets || []
  const isWin = (asset) => /windows/i.test(asset.name) && /x86_64/i.test(asset.name) && /\.zip$/i.test(asset.name)
  const isLinux = (asset) => /linux/i.test(asset.name) && /x86_64/i.test(asset.name) && /\.(?:tar\.gz|tgz)$/i.test(asset.name)
  let asset
  if (IS_WIN) {
    asset = assets.find((item) => isWin(item) && item.name.toLowerCase().includes(cuda))
      || assets.find((item) => isWin(item) && !/cu1\d\d/i.test(item.name))
      || assets.find(isWin)
  } else {
    asset = assets.find((item) => isLinux(item) && !/cu1\d\d/i.test(item.name)) || assets.find(isLinux)
  }
  if (!asset) throw new Error(IS_WIN ? '发布页里没有找到 Windows 的压缩包' : '发布页里没有找到 Linux 的压缩包')
  const outDir = String(requestedDir || '').trim()
  if (!outDir) throw Object.assign(new Error('请先选择安装目录' + (IS_WIN ? '（建议选空间大的盘，比如 D 盘）' : '')), { status: 400 })
  // Keep the download next to where the program goes, never on C just because
  // the default profile lives there.
  const installRoot = path.join(path.dirname(outDir), 'tela-install')
  const zipPath = path.join(installRoot, asset.name)
  telaInstall.running = true
  telaInstall.stage = '下载中'
  telaInstall.percent = 0
  telaInstall.received = 0
  telaInstall.total = asset.size || 0
  telaInstall.asset = asset.name
  telaInstall.version = ''
  telaInstall.error = ''
  telaInstall.cancel = false
  telaInstall.finishedAt = 0
  pushLog('[tela] downloading ' + asset.name + ' (' + Math.round((asset.size || 0) / 1048576) + ' MB)')
  pushState(true)
  try {
    await fsp.mkdir(installRoot, { recursive: true })
    const { sources, sha256 } = telaDownloadSources(asset)
    const failures = []
    let downloaded = false
    const cached = await fsp.stat(zipPath).catch(() => null)
    if (cached) {
      let cachedOk = false
      if (cached.size === (asset.size || 0) && sha256) {
        const cachedHash = await sha256File(zipPath).catch(() => '')
        cachedOk = cachedHash === sha256
      }
      if (cachedOk) {
        downloaded = true
        telaInstall.percent = 100
        telaInstall.received = asset.size || cached.size
        telaInstall.total = asset.size || cached.size
        pushLog('[tela] using verified cached archive -> ' + zipPath)
        pushState(true)
      } else {
        await fsp.rm(zipPath, { force: true }).catch(() => undefined)
      }
    }
    let lastPush = 0
    const onProgress = (percent, received) => {
      telaInstall.percent = percent
      telaInstall.received = received
      const now = Date.now()
      if (now - lastPush > 800) { lastPush = now; pushState() }
    }
    for (let attempt = 0; !downloaded && attempt < sources.length; attempt++) {
      const source = sources[attempt]
      telaInstall.stage = attempt > 0 ? '下载中（备用镜像）' : '下载中'
      pushState(true)
      pushLog('[tela] source: ' + source.label + ' ' + source.url)
      telaInstall.received = 0
      telaInstall.percent = 0
      try {
        await downloadChunks(
          source.url, zipPath, asset.size || 0, () => telaInstall.cancel,
          onProgress, TELA_DOWNLOAD_CHUNKS,
        )
        if (telaInstall.cancel) throw new Error('已取消')
        if (sha256) {
          const actual = await sha256File(zipPath)
          if (actual !== sha256) throw new Error('SHA-256 校验失败')
        }
        telaInstall.percent = 100
        telaInstall.received = asset.size || 0
        pushState(true)
        pushLog('[tela] downloaded from ' + source.label + ' -> ' + zipPath)
        downloaded = true
      } catch (error) {
        await fsp.rm(zipPath, { force: true }).catch(() => undefined)
        if (telaInstall.cancel) throw new Error('已取消')
        const message = String((error && error.message) || error)
        failures.push(source.label + '：' + message)
        pushLog('[tela] source failed (' + source.label + '): ' + message)
        if (attempt === sources.length - 1) {
          throw new Error('下载 tela 安装包失败（已尝试 ' + sources.length + ' 个源）：' + failures.join('；'))
        }
      }
    }
    if (!downloaded) throw new Error('下载 tela 安装包失败')
    telaInstall.stage = '解压中'
    telaInstall.percent = 100
    pushState(true)
    await fsp.mkdir(outDir, { recursive: true })
    if (IS_WIN) {
      await runOnce('powershell.exe', ['-NoProfile', '-Command',
        "Expand-Archive -LiteralPath '" + zipPath.replace(/'/g, "''") + "' -DestinationPath '" + outDir.replace(/'/g, "''") + "' -Force",
      ], { timeout: 10 * 60 * 1000 })
    } else {
      await runOnce('tar', ['-xzf', zipPath, '-C', outDir], { timeout: 10 * 60 * 1000 })
    }
    if (telaInstall.cancel) throw new Error('已取消')
    pushLog('[tela] extracted -> ' + outDir)
    telaInstall.stage = '验证中'
    pushState(true)
    const exe = await findFileInTree(outDir, TELA_BIN_NAME)
    if (!exe) throw new Error('压缩包里没有找到 ' + TELA_BIN_NAME)
    if (!IS_WIN) await fsp.chmod(exe, 0o755).catch(() => undefined)
    const { stdout } = await runOnce(exe, ['--version'], { timeout: 20000 })
    const version = parseVersion(stdout)
    await writeConfig({ exe, installDir: outDir })
    await detectTela()
    // tela needs ffmpeg/ffprobe for probing clips and muxing audio. Install them
    // next to tela.exe as part of the same one-click setup so a non-technical
    // user never has to fetch binaries by hand.
    const media = detection.doctor && detection.doctor.media ? detection.doctor.media : null
    if (!media || !media.ffmpeg || !media.ffprobe) {
      telaInstall.stage = '下载并安装 ffmpeg'
      pushState(true)
      try {
        await installFfmpeg()
        await detectTela()
        probeCache.clear()
        realFrameCache.clear()
      } catch (ffmpegError) {
        if (telaInstall.cancel) throw new Error('已取消')
        pushLog('[tela] ffmpeg install failed: ' + String((ffmpegError && ffmpegError.message) || ffmpegError))
      }
    }
    if (telaInstall.cancel) throw new Error('已取消')
    telaInstall.stage = '完成'
    telaInstall.version = version
    telaInstall.percent = 100
    telaInstall.finishedAt = Date.now()
    pushLog('[tela] installed ' + exe + ' v' + version)
    return { ok: true, exe, version, dir: path.dirname(exe), release: release.tag, asset: asset.name }
  } catch (error) {
    const message = String((error && error.message) || error)
    if (message === '已取消') {
      telaInstall.stage = '已取消'
      telaInstall.error = ''
    } else {
      telaInstall.stage = '出错'
      telaInstall.error = message
    }
    throw error
  } finally {
    telaInstall.running = false
    pushState(true)
  }
}
async function handle(req, res, host) {
  const url = new URL(req.url, 'http://127.0.0.1')
  const sub = url.pathname.slice(ROUTE.length)
  const method = req.method || 'GET'
  // Cheap after the first call; guarantees profile paths exist before any route
  // that needs them runs.
  await ensureProfileDir().catch(() => '')
  await refreshPaths().catch(() => undefined)
  await ensureConfigMigrated()

  // One long-lived connection replaces polling: the Host pushes engine status and
  // job progress as they change, and sends a comment every 20 s to keep it open.
  if (sub === '/events' && method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.write(': connected\n\n')
    sseClients.add(res)
    diag(`sse connected (clients=${sseClients.size})`)
    const drop = () => {
      if (sseClients.delete(res)) diag(`sse closed (clients=${sseClients.size})`)
    }
    res.on('close', drop)
    res.on('error', drop)
    try { res.write(`data: ${JSON.stringify(quickState())}\n\n`) } catch { drop() }
    return undefined
  }

  if (sub === '/state' && method === 'GET') {
    // A failed probe must never rewrite durable state: the engine keeps 21 GB
    // pinned and /health can miss a 2.5 s deadline under load, which used to
    // flip a live engine to "stopped" and disable the submit button forever.
    // An adopted engine has no child handle, so the process check has to include it.
    const live = Boolean(engine.child || engine.adopted)
    const snapshot = live ? await health() : null
    // The Omni host-RAM warm-up keeps the engine in `starting` even after
    // /health first reports ready; /jobs waits for the warm-up, so the panel
    // must not receive `ready` early here.
    const warming = Boolean(live && serveWarmupPromise)
    // `starting` means "never became ready yet". Once it has, a missed health
    // probe (the engine holds ~21 GB and the probe has a 2.5 s budget) must not
    // send the panel back to the loading state.
    const status = !live ? 'stopped' : (warming ? 'starting'
      : (snapshot && snapshot.ready ? 'ready' : (engine.readyAt ? 'ready' : 'starting')))
    const probeStale = Boolean(live && !warming && !snapshot && engine.readyAt)
    if (!warming && snapshot && snapshot.ready && !engine.readyAt) engine.readyAt = Date.now()
    if (!warming && status === 'ready' && engine.status !== 'ready') engine.status = 'ready'
    // Cross-check the preset's checkpoint against what the engine actually
    // serves; they can differ when a preset omits `checkpoint=`.
    if (status === 'ready' && !engine.session.served) {
      try {
        const served = await fetch(`${BASE}/v1/models`, { signal: AbortSignal.timeout(2000) })
        if (served.ok) {
          const payload = await served.json()
          const list = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.data) ? payload.data : [])
          const first = list[0]
          engine.session.served = (first && (first.id || first.name)) || ''
        }
      } catch { /* endpoint is optional */ }
    }

    // This route is the panel's only feed, so unfinished jobs have to be pulled
    // here: nothing else asks the engine for progress, and a cached snapshot
    // would freeze every row at "排队 0%" while the render actually finishes.
    const unfinished = [...jobs.values()].filter((job) => {
      if (job.cli) return false
      const state = job.snapshot && job.snapshot.status
      return state !== 'completed' && state !== 'failed'
    })
    if (live) {
      await Promise.all(unfinished.slice(0, 12).map((job) => pollJob(job.id).catch(() => undefined)))
    }

    return sendJson(res, 200, {
      engine: {
        status,
        version: await installedVersion(),
        model: currentModel(host),
        configFile: profileDir() ? path.join(profileDir(), 'cordis.patch.yml') : null,
        running: Boolean(engine.child || engine.adopted),
        parked: Boolean(engine.parked),
        adopted: Boolean(engine.adopted),
        healthOnline: Boolean(snapshot),
        probeStale,
        canSubmit: Boolean(live && ((snapshot && snapshot.ready) || engine.readyAt)),
        port: PORT,
      readyAt: engine.readyAt,
      startedAt: engine.startedAt,
        error: engine.error,
        health: snapshot,
        session: engine.session,
        preset: await resolvePreset(),
        resources: await resolveResources(),
        presets: await listPresets(),
      targets: await resolveTargets(),
        presetDir: userPresetsDir() || null,
        exe: detection.exe || TELA_EXE,
        models: paths.models,
        output: OUTPUT_DIR,
        detected: detectionSummary(),
        install: {
          running: telaInstall.running, stage: telaInstall.stage, percent: telaInstall.percent,
          received: telaInstall.received, total: telaInstall.total, asset: telaInstall.asset,
          version: telaInstall.version, error: telaInstall.error, finishedAt: telaInstall.finishedAt,
        },
        ffmpegInstall: {
          running: ffmpegInstall.running, stage: ffmpegInstall.stage, percent: ffmpegInstall.percent,
          received: ffmpegInstall.received, total: ffmpegInstall.total, error: ffmpegInstall.error,
          finishedAt: ffmpegInstall.finishedAt,
        },
      },
      modelPages: await modelPagesSnapshot(),
      promptProfiles: await listPromptProfiles(),
      jobs: [...jobs.values()].filter((job) => !job.hidden).map((job) => ({
        id: job.id,
        source: job.source,
        name: job.name,
        seed: job.seed,
        seedRandom: Boolean(job.seedRandom),
        size: job.size,
        frames: job.frames,
        seconds: job.seconds,
        kind: job.kind || '',
        earlyStop: job.earlyStop || null,
        pass: job.pass || 0,
        previewReady: Boolean(job.previewReady),
        shotsCount: job.shotsCount || 0,
        storyboardPipeline: job.storyboardPipeline || '',
        promptHead: job.promptHead,
        first: job.first,
        last: job.last,
        refs: job.refs || [],
        createdAt: job.createdAt,
        completedAt: job.snapshot && job.snapshot.completed_at ? job.snapshot.completed_at * 1000 : null,
        savedTo: job.savedTo,
        status: job.snapshot?.status || 'queued',
        progress: job.snapshot?.progress ?? 0,
        elapsed: job.snapshot?.elapsed_s ?? 0,
        error: job.snapshot?.error || null,
      })),
      outputs: await listOutputsWithProbe(),
      outputDir: OUTPUT_DIR,
      videoDir: videoOutputDir(),
      imageDir: imageOutputDir(),
      imageBusy: imageWork > 0,
      imageTools: imageToolsSnapshot(),
      autoSave: autoSaveEnabled,
      upscales: upscaleSnapshot(),
      sys: await sampleSystem().catch(() => null),
      log: engine.log.slice(-200),
    })
  }

  if ((sub === '/engine/start' || sub === '/engine/ensure') && method === 'POST') {
    try {
      const body = await readJsonBody(req).catch(() => ({}))
      const pageId = String(body.page || body.pageId || 'fl')
      const versionId = String(body.versionId || '')
      const result = await startEngine(pageId, versionId)
      return sendJson(res, 200, Object.assign({ ok: true, pageId, versionId }, result))
    } catch (error) {
      return sendJson(res, error.status || 500, {
        error: String((error && error.message) || error),
        code: error.code || null,
        pageId: error.pageId || null,
        versionId: error.versionId || null,
        details: error.details || null,
      })
    }
  }

  if (sub === '/engine/stop' && method === 'POST') {
    const result = await stopEngine()
    return sendJson(res, 200, result)
  }

  // Global permission for the two chat image tools. Turning it on only
  // validates the image page configuration; it neither starts nor stops Tela.
  if (sub === '/image-tools' && method === 'GET') {
    return sendJson(res, 200, { imageTools: imageToolsSnapshot() })
  }

  if (sub === '/image-tools' && method === 'POST') {
    try {
      const body = await readJsonBody(req)
      if (!body || typeof body.enabled !== 'boolean') {
        return sendJson(res, 400, { error: 'enabled 必须是 true 或 false', imageTools: imageToolsSnapshot() })
      }
      await ensureConfigMigrated().catch(() => undefined)
      const snapshot = await setImageToolsEnabled(body.enabled)
      return sendJson(res, 200, { ok: true, imageTools: snapshot })
    } catch (error) {
      return sendJson(res, error.status || 500, {
        error: String((error && error.message) || error),
        code: error.code || null,
        pageId: error.pageId || null,
        versionId: error.versionId || null,
        details: error.details || null,
        imageTools: imageToolsSnapshot(),
      })
    }
  }

if (sub === '/model-config' && method === 'GET') {
    const pageId = String(url.searchParams.get('page') || 'fl')
    if (!PAGE_DEFS[pageId]) return sendJson(res, 400, { error: '未知功能：' + pageId })
  const payload = await modelConfigPayload(pageId)
  return sendJson(res, 200, payload)
}

if (sub === '/model-candidates' && (method === 'GET' || method === 'POST')) {
  const candidates = method === 'POST'
    ? await rescanModelCandidates()
    : await scanModelCandidates()
  return sendJson(res, 200, {
    candidates,
    scanDirs: { tela: paths.models || '', comfy: paths.comfy || '' },
  })
}

if (sub === '/model-config/save' && method === 'POST') {
    const body = await readJsonBody(req)
    const pageId = String(body.page || '')
    if (!PAGE_DEFS[pageId]) return sendJson(res, 400, { error: '未知功能：' + pageId })
    try {
      const result = await saveModelVersion(pageId, body)
      return sendJson(res, 200, result)
    } catch (error) {
      return sendJson(res, error.status || 400, { error: String((error && error.message) || error) })
    }
  }

  if (sub === '/model-config/check' && method === 'POST') {
    const body = await readJsonBody(req)
    const pageId = String(body.page || '')
    if (!PAGE_DEFS[pageId]) return sendJson(res, 400, { error: '未知功能：' + pageId })
    try {
      const result = await saveModelVersion(pageId, body, { dryRun: true })
      return sendJson(res, 200, result)
    } catch (error) {
      return sendJson(res, error.status || 400, { error: String((error && error.message) || error) })
    }
  }

  if (sub === '/prompt-profiles' && method === 'GET') {
    return sendJson(res, 200, { promptProfiles: await listPromptProfiles() })
  }

  if (sub === '/prompt-profiles/save' && method === 'POST') {
    const body = await readJsonBody(req)
    try {
      const promptProfiles = await savePromptProfiles(body && body.profiles)
      return sendJson(res, 200, { ok: true, promptProfiles })
    } catch (error) {
      return sendJson(res, error.status || 400, { error: String((error && error.message) || error) })
    }
  }

  if (sub === '/model-config/active' && method === 'POST') {
    if (hasActiveWork()) return sendJson(res, 409, { error: '当前有任务正在运行，完成后再切换模型版本' })
    const body = await readJsonBody(req)
    const pageId = String(body.page || '')
    if (!PAGE_DEFS[pageId]) return sendJson(res, 400, { error: '未知功能：' + pageId })
    try {
      const result = await setActiveModelVersion(pageId, String(body.versionId || ''))
      return sendJson(res, 200, result)
    } catch (error) {
      return sendJson(res, error.status || 400, { error: String((error && error.message) || error) })
    }
  }

  if (sub === '/model-config/delete' && method === 'POST') {
    if (hasActiveWork()) return sendJson(res, 409, { error: '当前有任务正在运行，完成后再删除模型版本' })
    const body = await readJsonBody(req)
    const pageId = String(body.page || '')
    if (!PAGE_DEFS[pageId]) return sendJson(res, 400, { error: '未知功能：' + pageId })
    try {
      const result = await deleteModelVersion(pageId, String(body.versionId || ''))
      return sendJson(res, 200, result)
    } catch (error) {
      return sendJson(res, error.status || 400, { error: String((error && error.message) || error) })
    }
  }

  if (sub === '/model-config/duplicate' && method === 'POST') {
    const body = await readJsonBody(req)
    const pageId = String(body.page || '')
    if (!PAGE_DEFS[pageId]) return sendJson(res, 400, { error: '未知功能：' + pageId })
    try {
      const result = await duplicateModelVersion(pageId, String(body.versionId || ''))
      return sendJson(res, 200, result)
    } catch (error) {
      return sendJson(res, error.status || 400, { error: String((error && error.message) || error) })
    }
  }

  if (sub === '/jobs' && method === 'POST') {
    const body = await readJsonBody(req)
    const wantsEarlyStop = body.earlyStopEnabled === true || body.earlyStopEnabled === 'true'
    if (wantsEarlyStop) {
      try {
        const record = await submitEarlyStopJob(body)
        diag(`early-stop accepted id=${record.id}`)
        return sendJson(res, 200, record)
      } catch (error) {
        const message = String((error && error.message) || error)
        diag(`early-stop rejected: ${message}`)
        return sendJson(res, Number(error && (error.status || error.statusCode)) || 400, {
          error: message,
          code: error.code || null,
          pageId: error.pageId || null,
          versionId: error.versionId || null,
          details: error.details || null,
        })
      }
    }
    // An adopted engine has no child handle but is perfectly usable.
    const live = Boolean(engine.child || engine.adopted)
    if (live && serveWarmupPromise) await serveWarmupPromise
    const snapshot = live ? await health() : null
    if (!snapshot || !snapshot.ready) {
      diag(`jobs rejected child=${Boolean(engine.child)} adopted=${Boolean(engine.adopted)} health=${Boolean(snapshot)}`)
      return sendJson(res, 409, {
        error: live ? '引擎还在加载权重，稍等它就绪' : '引擎没有在运行，先点「启动引擎」',
      })
    }
    diag(`jobs submit first=${body.first || '-'} last=${body.last || '-'} size=${body.size} frames=${body.frames} prompt=${String(body.prompt || '').length}ch`)
  try {
    const record = await submitJob(body)
    diag(`jobs accepted id=${record.id}`)
    return sendJson(res, 200, record)
  } catch (error) {
    diag(`jobs failed: ${String(error && error.message || error)}`)
    if (error && error.statusCode === 400) {
      return sendJson(res, 400, { error: String(error.message || error) })
    }
    throw error
  }
  }

  // Tela native storyboard: ask the DSH chat model for one shots array, then
  // validate it before the panel shows it. Tela itself renders the final job.
  if (sub === '/storyboard/plan' && method === 'POST') {
    const body = await readJsonBody(req)
    const language = body.language === 'en' ? 'en' : 'zh'
    const tr = (zh, en) => (language === 'en' ? en : zh)
    const pipeline = body.pipeline === 'ref2va' ? 'ref2va' : 'fl2va'
    const idea = String(body.idea || '').trim()
    if (!idea) return sendJson(res, 400, { error: tr('先写故事或分镜想法', 'Write the story or storyboard idea first.') })
    let targetSeconds = 0
    if (body.targetSeconds !== undefined && body.targetSeconds !== null && String(body.targetSeconds).trim() !== '') {
      targetSeconds = Number(body.targetSeconds)
      if (!Number.isFinite(targetSeconds) || targetSeconds <= 0) {
        return sendJson(res, 400, { error: tr('目标总时长必须是大于 0 的数字', 'Target total duration must be a positive number.') })
      }
    }
    const llm = host && host.ctx ? host.ctx.get('llm') : undefined
    const selection = currentModel(host)
    if (!llm || !selection) {
      return sendJson(res, 503, { error: tr('这个 DSH 里没有可用的对话模型', 'No DSH chat model is available.') })
    }
    try {
      const profile = await resolvePromptProfile('long', body.promptProfileId)
      const result = await generateStoryboardPlan({
        llm, selection, pipeline, idea, targetSeconds, profile, language,
      })
      const totalFrames = result.shots.reduce((sum, shot) => sum + snapStoryboardFrames(shot.seconds), 0)
      const totalSeconds = Number((totalFrames / 24).toFixed(3))
      diag(`storyboard plan ${selection.provider}/${selection.model} pipeline=${pipeline} shots=${result.shots.length} frames=${totalFrames} repairs=${result.retries}`)
      return sendJson(res, 200, {
        shots: result.shots,
        pipeline,
        targetSeconds,
        provider: selection.provider,
        model: selection.model,
        retries: result.retries,
        totalFrames,
        totalSeconds,
      })
    } catch (error) {
      const issues = Array.isArray(error && error.details) ? error.details : []
      const message = issues.length
        ? tr('分镜剧本未通过校验：' + issues.join('；'), 'The storyboard failed validation: ' + issues.join('; '))
        : (String((error && error.message) || error))
      diag(`storyboard plan failed: ${message}`)
      return sendJson(res, Number(error && error.status) || 502, {
        error: message,
        details: issues.length ? issues : null,
      })
    }
  }

  if (sub === '/storyboard/jobs' && method === 'POST') {
    const body = await readJsonBody(req)
    const language = body.language === 'en' ? 'en' : 'zh'
    const tr = (zh, en) => (language === 'en' ? en : zh)
    const live = Boolean(engine.child || engine.adopted)
    const snapshot = live ? await health() : null
    if (!snapshot || !snapshot.ready) {
      diag(`storyboard jobs rejected child=${Boolean(engine.child)} adopted=${Boolean(engine.adopted)} health=${Boolean(snapshot)}`)
      return sendJson(res, 409, {
        error: live ? tr('引擎还在加载权重，稍等它就绪', 'The engine is still loading weights; wait for it to become ready.') : tr('引擎没有在运行，先点「启动引擎」', 'The engine is not running. Click Start engine first.'),
      })
    }
    try {
      const record = await submitStoryboardJob(body)
      diag(`storyboard job accepted id=${record.id} shots=${record.shotsCount} frames=${record.frames} page=${record.storyboardPipeline}`)
      return sendJson(res, 200, record)
    } catch (error) {
      diag(`storyboard job failed: ${String(error && error.message || error)}`)
      const code = Number(error && error.statusCode) || 400
      return sendJson(res, code === 409 ? 409 : 400, { error: String(error && error.message || error) })
    }
  }

  // Synchronous image work. Unlike a video job there is no queue id to poll:
  // the engine returns the finished bytes in this request. The three routes
  // share one lock because only one request may use the engine at a time.
  const imageRoute = sub === '/image/generate'
    ? 'text'
    : (sub === '/image/edit' ? 'edit' : (sub === '/image/redraw' ? 'redraw' : ''))
  if (imageRoute && method === 'POST') {
    try {
      const body = await readJsonBody(req).catch(() => ({}))
      const result = await executeImageWork(imageRoute, body)
      return sendJson(res, 200, result)
    } catch (error) {
      const message = String(error && error.message || error)
      diag(`image generation failed: ${message}`)
      const videoVaeHint = imageRoute !== 'text' && /video VAE encoder not found/i.test(message)
        ? '。图生图/改图需要视频 VAE：请在对应的图片模型版本里选择「视频 VAE」'
        : ''
      return sendJson(res, error.status || 400, { error: message + videoVaeHint })
    }
  }

  // Read-only: compare the installed binary with the latest GitHub release.
  if (sub === '/update' && method === 'GET') {
    const installed = await installedVersion()
    let latest = null
    let error = null
    try {
      latest = await latestRelease()
    } catch (failure) {
      error = String((failure && failure.message) || failure)
   }
    const upToDate = Boolean(installed && latest && latest.tag && installed === latest.tag)
    diag(`update check installed=${installed} latest=${latest && latest.tag} error=${error || '-'}`)
    return sendJson(res, 200, {
      installed,
      latest: latest ? latest.tag : null,
      publishedAt: latest ? latest.publishedAt : null,
      url: latest ? latest.url : null,
      upToDate,
      error,
    })
  }

  // Read-only: compare this plugin's package version with the latest npm release.
  if (sub === '/plugin-update' && method === 'GET') {
    try {
      const info = await pluginUpdateInfo()
      diag(`plugin update check installed=${info.installed} latest=${info.latest}`)
      return sendJson(res, 200, Object.assign({ error: null }, info))
    } catch (failure) {
      const error = String((failure && failure.message) || failure)
      diag(`plugin update check error=${error}`)
      return sendJson(res, 200, { installed: null, latest: null, upToDate: false, error })
    }
  }

  // Client-side capability probe: the page reports what it actually resolved.
  if (sub === '/diag' && method === 'POST') {
    const body = await readJsonBody(req)
    diag(`client diag: ${String(body && body.text || '').slice(0, 400)}`)
    return sendJson(res, 200, { ok: true })
  }

  // Re-run discovery: the user may have installed or moved tela since load.
  if (sub === '/scan' && method === 'POST') {
    await detectTela()
    return sendJson(res, 200, { detected: detectionSummary() })
  }

  if (sub === '/upscalers' && method === 'GET') {
    const config = await readConfig().catch(() => ({}))
    const upscalePage = pageConfigFor(config, 'upscale')
    const active = pageVersionFor(config, 'upscale', upscalePage && upscalePage.activeVersionId)
    const vaePath = (active && active.files && active.files.upscalerVae) || findRelayVae(2) || ''
    return sendJson(res, 200, {
      items: await findUpscalers(),
      vae: {
        path: vaePath,
        expected: vaePath,
      },
      configured: {
        model: (active && active.files && active.files.upscaler) || config.upscaleModel || '',
        modelsDir: paths.models || '',
      },
      vramTotalMB: sysCache.value ? sysCache.value.vramTotalMB : null,
    })
  }

  if (sub === '/upscale' && method === 'POST') {
    const body = await readJsonBody(req)
    try {
      const started = await enqueueUpscales({
        sources: body.sources || body.source,
        prompt: body.prompt,
        refs: body.refs,
      })
      return sendJson(res, 200, started)
    } catch (error) {
      return sendJson(res, error.status || 500, {
        error: String((error && error.message) || error),
        code: error.code || null,
        pageId: error.pageId || null,
        versionId: error.versionId || null,
        details: error.details || null,
      })
    }
  }

  if (sub === '/upscale/clear' && method === 'POST') {
    const removed = clearFinishedUpscales()
    if (removed) pushState(true)
    return sendJson(res, 200, { removed })
  }

  // "Clear draft" hides finished records for the result kinds the workbench can
  // clear: Person replacement and storyboards. Active/queued jobs are left
  // alone because the engine cannot interrupt them. Hidden completed/failed
  // jobs stay in memory for auto-save but are omitted from the state lists.
  if (sub === '/jobs/clear' && method === 'POST') {
    const body = await readJsonBody(req)
    const kind = String(body.kind || '')
    if (kind !== 'remake' && kind !== 'storyboard') {
      return sendJson(res, 400, { error: 'Unsupported result kind.' })
    }
    let cleared = 0
    for (const job of jobs.values()) {
      if (job.hidden) continue
      if (kind === 'remake') {
        if (!/^(?:人物替换|换人|person-replacement-|person-swap-)/i.test(job.name || '')) continue
      } else if (job.kind !== 'storyboard') continue
      const status = (job.snapshot && job.snapshot.status) || 'queued'
      if (status !== 'completed' && status !== 'failed') continue
      job.hidden = true
      cleared += 1
    }
    if (cleared) pushState(true)
    return sendJson(res, 200, { kind, cleared })
  }

  if (sub === '/upscale/cancel' && method === 'POST') {
    const body = await readJsonBody(req)
    const record = upscales.get(String(body.id || ''))
    if (!record) return sendJson(res, 404, { error: '没有这条超分任务' })
    // An adopted orphan has no handle here; marking it failed would lie while the
    // GPU keeps working.
    if (record.status === 'orphan' || !record.child) {
      if (record.status === 'orphan') {
        return sendJson(res, 409, { error: '这是上次会话遗留的进程，面板无法取消：请手动结束 ' + TELA_BIN_NAME })
      }
    }
    if (record.child) {
      try { record.child.kill() } catch { /* already gone */ }
    }
    record.cancelled = true
    record.status = 'failed'
    record.error = '已取消'
    pushState(true)
    return sendJson(res, 200, { id: record.id, status: record.status })
  }

  // Manual equivalent of the idle policy: park the weights, keep the process.
  if (sub === '/free' && method === 'POST') {
    if (!(engine.child || engine.adopted)) return sendJson(res, 409, { error: '引擎没有在运行' })
    try {
      const upstream = await fetch(`${BASE}/free`, { method: 'POST', signal: AbortSignal.timeout(60000) })
      engine.parked = true
      lastAction = Date.now()
      pushState(true)
      diag(`manual free: engine parked (http ${upstream.status})`)
      return sendJson(res, 200, { parked: true, ok: upstream.ok })
    } catch (error) {
      return sendJson(res, 502, { error: '释放失败：' + String((error && error.message) || error) })
    }
  }

  // Remember which preset to start with. Takes effect on the next engine start.
  if (sub === '/preset' && method === 'POST') {
    const body = await readJsonBody(req)
    const target = String(body.path || '')
    if (!target || !existsSync(target)) return sendJson(res, 400, { error: '这个预设文件不存在' })
    await writeConfig({ preset: target })
    diag(`preset selected ${target}`)
    return sendJson(res, 200, { preset: target })
  }

  if (sub === '/settings' && method === 'GET') {
    const config = await readConfig()
    return sendJson(res, 200, {
      settings: {
        exe: config.exe || '',
        modelsDir: config.modelsDir || '',
        comfyDir: config.comfyDir || '',
        textEncoder: config.textEncoder || '',
        upscaleModel: config.upscaleModel || '',
      },
      effective: { ...paths },
      detected: {
        exe: detection.exe || '',
        version: detection.version || '',
        modelsDir: detection.doctor && detection.doctor.models ? detection.doctor.models.dir : '',
      },
    })
  }

  if (sub === '/settings' && method === 'POST') {
    const body = await readJsonBody(req)
    const patch = {}
    for (const key of SETTINGS_KEYS) {
      if (!(key in body)) continue
      const value = String(body[key] || '').trim()
      if (value) {
        let stats = null
        try { stats = await fsp.stat(value) } catch { stats = null }
        if (!stats) {
          return sendJson(res, 400, { error: key + ' 指向的路径不存在：' + value })
        }
        const wantsDir = key === 'modelsDir' || key === 'comfyDir'
        if (wantsDir && !stats.isDirectory()) {
          return sendJson(res, 400, { error: key + ' 要填文件夹，不是文件：' + value })
        }
        if (!wantsDir && !stats.isFile()) {
          return sendJson(res, 400, { error: key + ' 要填文件，不是文件夹：' + value })
        }
      }
      patch[key] = value
    }
    await writeConfig(patch)
    await refreshPaths()
    // Saving paths is an explicit user action, so re-read the environment in
    // the same breath: the warnings and counts below then always match the
    // paths that were just saved instead of mixing old doctor output with new
    // paths (which made half the warnings disappear until a manual rescan).
    await detectTela()
    diag(`settings updated models=${paths.models} comfy=${paths.comfy || '-'} text=${paths.text || '-'}`)
    return sendJson(res, 200, { effective: { ...paths }, detected: detectionSummary() })
  }

  if (sub === '/preset-config' && method === 'GET') {
    const target = String(url.searchParams.get('target') || 'fl')
    if (!TARGET_PRESET_NAMES[target]) return sendJson(res, 400, { error: '未知页签：' + target })
    return sendJson(res, 200, await presetConfigFor(target))
  }

  // Native file picker: the browser cannot reveal a real path, so the Host
  // opens a Windows dialog and returns the chosen file.
  if (sub === '/pick-file' && method === 'POST') {
    const body = await readJsonBody(req)
    const kind = String(body.kind || 'model')
    if (kind === 'folder') {
      return sendJson(res, 200, { path: await pickFolder(body.description) })
    }
    const filter = kind === 'safetensors'
      ? '模型 (*.safetensors)|*.safetensors|所有文件 (*.*)|*.*'
      : '所有文件 (*.*)|*.*'
    let startDir = ''
    const current = String(body.current || '').trim()
    if (current) {
      try {
        const stats = await fsp.stat(current)
        startDir = stats.isDirectory() ? current : path.dirname(current)
      } catch { /* missing path: fall back to the default directory */ }
    }
    if (!startDir) startDir = await readLastPickDir()
    if (!startDir) startDir = kind === 'video' ? INPUT_DIR : (paths.models || MODEL_ROOT)
    if (!IS_WIN) {
      const args = ['--file-selection', '--title=选择文件']
      if (kind === 'safetensors') args.push('--file-filter=*.safetensors')
      if (startDir && existsSync(startDir)) args.push('--filename=' + path.join(startDir, path.sep))
      try {
        const { stdout } = await runOnce('zenity', args, { timeout: 300000 })
        const picked = String(stdout || '').trim()
        if (picked) await rememberLastPickDir(path.dirname(picked))
        return sendJson(res, 200, { path: picked })
      } catch {
        return sendJson(res, 200, { path: '', error: 'Linux 下请直接填写路径，或安装 zenity 以启用文件选择对话框' })
      }
    }
    const escaped = (value) => String(value || '').replace(/'/g, "''")
    const script = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$d = New-Object System.Windows.Forms.OpenFileDialog',
      "$d.Title = '选择文件'",
      "$d.Filter = '" + filter.replace(/'/g, "''") + "'",
      startDir && existsSync(startDir) ? "$d.InitialDirectory = '" + escaped(startDir) + "'" : '',
      "if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $d.FileName }",
    ].filter(Boolean).join('; ')
    try {
      const { stdout } = await runOnce('powershell.exe', ['-NoProfile', '-STA', '-Command', script], { timeout: 300000 })
      const picked = String(stdout || '').trim().split(/\r?\n/).filter(Boolean).pop() || ''
      if (picked) await rememberLastPickDir(path.dirname(picked))
      return sendJson(res, 200, { path: picked })
    } catch (error) {
      return sendJson(res, 200, { path: '', error: String((error && error.message) || error) })
    }
  }
  if (sub === '/install-tela' && method === 'POST') {
    try {
      const body = await readJsonBody(req).catch(() => ({}))
      const result = await installTela(body.dir)
      return sendJson(res, 200, result)
    } catch (error) {
      return sendJson(res, error.status || 500, { error: String((error && error.message) || error) })
    }
  }
  if (sub === '/install-tela/cancel' && method === 'POST') {
    if (telaInstall.running) telaInstall.cancel = true
    if (telaInstall.running && ffmpegInstall.running) ffmpegInstall.cancel = true
    return sendJson(res, 200, { canceling: telaInstall.running })
  }
  if (sub === '/install-ffmpeg' && method === 'POST') {
    try {
      const result = await installFfmpeg()
      await detectTela()
      // Earlier probes failed while ffmpeg was missing; drop those cached
      // failures so thumbnails/durations/estimates fill in immediately.
      probeCache.clear()
      realFrameCache.clear()
      return sendJson(res, 200, result)
    } catch (error) {
      return sendJson(res, error.status || 500, { error: String((error && error.message) || error) })
    }
  }
  if (sub === '/install-ffmpeg/cancel' && method === 'POST') {
    if (ffmpegInstall.running) ffmpegInstall.cancel = true
    return sendJson(res, 200, { canceling: ffmpegInstall.running })
  }
  if (sub === '/preset-save' && method === 'POST') {
    const body = await readJsonBody(req)
    const target = String(body.target || '')
    try {
      const saved = await savePresetFromForm(target, body)
      return sendJson(res, 200, { ok: true, ...saved })
    } catch (error) {
      return sendJson(res, error.status || 400, { error: String((error && error.message) || error) })
    }
  }

  // Auto-save toggle: when on, a finished job is downloaded without asking.
  if (sub === '/autosave' && method === 'POST') {
    const body = await readJsonBody(req)
    autoSaveEnabled = Boolean(body.enabled)
    await writeConfig({ autoSave: autoSaveEnabled })
    diag(`auto-save ${autoSaveEnabled ? 'on' : 'off'}`)
    return sendJson(res, 200, { autoSave: autoSaveEnabled })
  }

  // Resource caps are start-up flags: remember them, apply on next start.
  if (sub === '/resources' && method === 'POST') {
    const body = await readJsonBody(req)
    const patch = {}
    if (body.vramBudget !== undefined) {
      const vramBudget = normaliseVramBudget(body.vramBudget)
      if (!vramBudget) return sendJson(res, 400, { error: '不支持的显存上限' })
      patch.vramBudget = vramBudget
    }
    if (body.gpuLimit !== undefined) {
      const limit = normaliseGpuLimit(body.gpuLimit)
      if (limit === null) return sendJson(res, 400, { error: '不支持的 GPU 上限' })
      patch.gpuLimit = limit
    }
    if (!Object.keys(patch).length) return sendJson(res, 400, { error: '没有要改的项' })
    await writeConfig(patch)
    diag(`resources set ${JSON.stringify(patch)}`)
    return sendJson(res, 200, await resolveResources())
  }

  // Switching pipeline means switching checkpoint, which only a restart can do.
  // One call so the tab can offer a single button.
  if (sub === '/switch' && method === 'POST') {
    const body = await readJsonBody(req)
    let pageId = String(body.page || body.pageId || '')
    if (!PAGE_DEFS[pageId] && body.preset) {
      const presetName = path.basename(String(body.preset)).toLowerCase()
      pageId = /fl2va/.test(presetName) ? 'fl'
        : (/ref2va/.test(presetName) ? 'ref'
          : (/viggle-swap|remake/.test(presetName) ? 'remake'
            : (/viggle-edit/.test(presetName) ? 'scene' : '')))
    }
    if (!PAGE_DEFS[pageId] || pageId === 'upscale') return sendJson(res, 400, { error: '未知功能' })
    try {
      const result = await startEngine(pageId, String(body.versionId || ''))
      return sendJson(res, 200, Object.assign({ pageId, status: engine.status, session: engine.session }, result))
    } catch (error) {
      return sendJson(res, error.status || 200, {
        pageId,
        error: String((error && error.message) || error),
        code: error.code || null,
        details: error.details || null,
      })
    }
  }

  // One rough idea in, one H3-shaped prompt out, using the model this DSH is
  // already configured with.
  if (sub === '/prompt' && method === 'POST') {
    const body = await readJsonBody(req)
    const idea = String(body.idea || '').trim()
    if (!idea) return sendJson(res, 400, { error: '先在提示词框里写一句话' })
    let pipeline = body.pipeline === 'image'
      ? 'image'
      : (body.pipeline === 'ref2va'
        ? 'ref2va'
        : (body.pipeline === 'compose2va' ? 'compose2va' : 'fl2va'))
    if (pipeline === 'compose2va') {
      const pipelineRefs = Array.isArray(body.refItems) && body.refItems.length
        ? body.refItems.map((item) => (item && typeof item === 'object' ? item.path : item))
        : (Array.isArray(body.refs) ? body.refs : [])
      const pipelineAudios = Array.isArray(body.audioItems) && body.audioItems.length
        ? body.audioItems.map((item) => (item && typeof item === 'object' ? item.path : item))
        : (Array.isArray(body.audios) ? body.audios : [])
      pipeline = compose2vaPromptPipeline({
        first: body.first, last: body.last, refs: pipelineRefs, audios: pipelineAudios,
      })
    }
    const rawSeconds = Number(body.seconds)
    const seconds = pipeline === 'fl2va' || pipeline === 'ref2va' || pipeline === 'compose2va'
      ? Math.max(0.2, Number.isFinite(rawSeconds) && rawSeconds > 0 ? rawSeconds : 15)
      : Math.max(0.2, Math.min(60, rawSeconds || 15))
    const kind = body.mode === 'format' ? 'format' : 'expand'
    const llm = host && host.ctx ? host.ctx.get('llm') : undefined
    const selection = currentModel(host)
    if (!llm || !selection) {
      return sendJson(res, 503, { error: '这个 DSH 里没有可用的对话模型' })
    }
    // Images go to the model as image parts when it can see them, labelled so the
    // prompt describes the actual people instead of guessing. Ref2VA sends the
    // reference pictures as <Picture N>; FL2VA sends the keyframes.
    const redrawPrompt = pipeline === 'image' && body.task === 'redraw'
    const imageEditTask = pipeline === 'image' && body.task === 'edit'
    const promptLanguage = normalizeImagePromptLanguage(body.promptLanguage)
    if (pipeline === 'image' && kind === 'format') {
      return sendJson(res, 400, { error: '图片模式只支持 AI 扩写' })
    }
    const content = [{ type: 'text', text: idea }]
    const refList = Array.isArray(body.refs) ? body.refs.filter(Boolean) : []
    const compose2va = pipeline === 'compose2va'
    let referenceMap = null
    let compose2vaValidationMap = null
    let referenceAudioMode = ''
    if (pipeline === 'ref2va' || compose2va) {
      const promptRefs = Array.isArray(body.refItems) && body.refItems.length ? body.refItems : refList
      const promptAudios = Array.isArray(body.audioItems) && body.audioItems.length
        ? body.audioItems
        : (Array.isArray(body.audios) ? body.audios.filter(Boolean) : [])
      referenceMap = await buildReferenceMap(promptRefs, promptAudios)
      try {
        referenceAudioMode = resolveReferenceAudioMode(body.audioMode || 'auto', referenceMap)
      } catch (error) {
        return sendJson(res, 400, { error: String((error && error.message) || error) })
      }
      if (referenceMap.items.length) {
        content.push({
          type: 'text',
          text: '参考素材清单（输入槽号只用于理解用户说法，最终提示词必须使用规范标签）：\n'
            + referenceMapPromptText(referenceMap, referenceAudioMode),
        })
      }
      if (compose2va) {
        const firstFrame = String(body.first || '').trim()
        const lastFrame = String(body.last || '').trim()
        const keyframeLines = ['关键帧（画面锚定，不是参考素材）：']
        if (firstFrame) {
          keyframeLines.push('- 开场画面：视频第 0 帧，已锚定。最终提示词不要把它写成 <Picture 1>，也不要用任何 <Picture> 标签称呼它；直接描述镜头如何从开场画面运动出去。')
        }
        if (lastFrame) {
          keyframeLines.push('- 结尾画面：视频最后一帧，已锚定。最终提示词用“结尾画面 / closing frame”描述，不要给它写 <Picture> 标签。')
        }
        keyframeLines.push('- 参考图引用仍从 <Picture 1> 开始并严格按上面的清单；开场帧不是 <Picture 1>。')
        if (!referenceMap.items.length) {
          keyframeLines.push('- 本次没有参考图、参考视频或参考音频；只根据开场画面写镜头运动、动作、光线和声音，不要虚构素材标签。')
        }
        content.push({ type: 'text', text: keyframeLines.join('\n') })
        // Tela appends the anchored keyframes after the image references in its
        // own picture sheet, so label validation must accept those extra tags.
        const plan = compose2vaKeyframeLabelPlan(
          referenceMap.counts.images, Boolean(firstFrame), Boolean(lastFrame))
        compose2vaValidationMap = Object.assign({}, referenceMap, {
          counts: Object.assign({}, referenceMap.counts, { images: plan.pictureCount }),
        })
      }
    }
    // The model cannot hear the clips, but it must know they exist so it labels
    // the speakers as <Audio N> in the prompt it writes. Ref2VA uses the full
    // reference map above, so the old loose-only numbering is only a fallback
    // for non-reference pipelines.
    const audioRefs = pipeline === 'ref2va' || compose2va || pipeline === 'image' || !Array.isArray(body.audios)
      ? []
      : body.audios.filter(Boolean)
    if (audioRefs.length) {
      const labels = audioRefs.map((_, index) => '<Audio ' + (index + 1) + '>').join('、')
      content.push({
        type: 'text',
        text: '附加信息：本次提交还带有 ' + audioRefs.length + ' 个参考音频（'
          + labels + '），用于指定说话人的音色。请在有对白的段落里用 <Audio N> 标注是谁在说话；'
          + '你听不到音频内容，不要描述声音本身。',
      })
    }
    let imagesSent = 0
    let imageNote = null
    let labelIssues = []
    // A video reference cannot be attached as an image: stills are sent as-is and
    // clips contribute two sampled frames so the model can describe their content.
    const isClip = (file) => TELA_VIDEO_RE.test(String(file || ''))
    const temporary = []
    let images = []
    let imageModelInfo = null
    if (pipeline === 'image' && typeof llm.resolveModelInfo === 'function') {
      imageModelInfo = await llm.resolveModelInfo(selection.provider, selection.model).catch(() => null)
    }
    if (pipeline === 'ref2va' || compose2va) {
      const stills = refList.filter((file) => !isClip(file)).slice(0, 6)
      const clips = refList.filter(isClip).slice(0, 2)
      images = stills.map((file, index) => ['<Picture ' + (index + 1) + '>', file])
      for (let index = 0; index < clips.length; index += 1) {
        const frames = await extractFrames(clips[index])
        for (const frame of frames) temporary.push(frame)
        frames.forEach((frame, order) => {
          images.push(['<Video ' + (index + 1) + '> 第 ' + (order + 1) + ' 帧', frame])
        })
      }
      if (compose2va) {
        const keyframeImages = []
        if (body.first) {
          keyframeImages.push(['开场画面（已锚定为视频第 0 帧；它不是 <Picture 1>，不要给它写 <Picture> 标签）', body.first])
        }
        if (body.last) {
          keyframeImages.push(['结尾画面（已锚定为视频最后一帧；不要给它写 <Picture> 标签）', body.last])
        }
        images = keyframeImages.concat(images)
      }
    } else if (pipeline !== 'image') {
      images = [['首帧', body.first], ['尾帧', body.last]].filter(([, file]) => file)
    } else if (redrawPrompt) {
      const canvas = String(body.canvas || '').trim()
      if (canvas) images.push(['底图（canvas，没有 Picture 编号）', canvas])
      const mask = String(body.mask || '').trim()
      if (mask && existsSync(mask)) {
        images.push(['遮罩图（白色=需要重绘的区域，黑色=保持不动的区域；这是辅助定位图，不是目标画面）', mask])
      }
      const stills = refList.filter((file) => !isClip(file)).slice(0, 6)
      stills.forEach((file, index) => images.push(['<Picture ' + (index + 1) + '>', file]))
    } else if (imageEditTask) {
      const editFiles = (Array.isArray(body.images) ? body.images : [])
        .filter((file) => typeof file === 'string' && file && !isClip(file))
        .slice(0, 16)
      if (!editFiles.length) return sendJson(res, 400, { error: '请先上传参考图' })
      editFiles.forEach((file, index) => images.push(['<Picture ' + (index + 1) + '>', file]))
    }
    if (images.length) {
      const attachments = host.ctx.get('attachments')
      try {
        const info = pipeline === 'image'
          ? imageModelInfo
          : (typeof llm.resolveModelInfo === 'function'
            ? await llm.resolveModelInfo(selection.provider, selection.model).catch(() => null)
            : null)
        const vision = Boolean(info && Array.isArray(info.inputModalities) && info.inputModalities.includes('image'))
        if (!attachments) {
          imageNote = '没有附件服务，只用了文字'
        } else if (!vision) {
          imageNote = '当前模型不支持读图，只用了文字'
        } else {
          for (const [label, file] of images) {
            const bytes = await fsp.readFile(file)
            const ext = path.extname(file).toLowerCase()
            const mediaType = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg')
            const ref = await attachments.saveImage({ data: bytes, mediaType, name: path.basename(file) })
            content.push({ type: 'text', text: label + '：' })
            content.push({ type: 'image', attachment: ref })
            imagesSent += 1
          }
        }
      } catch (error) {
        imageNote = '图片没能发给模型：' + String((error && error.message) || error)
      }
    }
    const promptProfile = kind === 'format' || pipeline === 'image'
      ? null
      : await resolvePromptProfile(
          pipeline === 'compose2va' ? 'omni' : (pipeline === 'ref2va' ? 'ref' : 'fl'),
          body.promptProfileId)
    const reasoningEfforts = pipeline === 'image' && imageModelInfo && imageModelInfo.reasoning
      && Array.isArray(imageModelInfo.reasoning.efforts)
      ? imageModelInfo.reasoning.efforts : []
    const pickEffort = (ids) => ids.find((id) => reasoningEfforts.some((item) => item && item.id === id)) || ''
    // Prompt writing is a utility task, not agent reasoning.  Keep a small
    // reasoning budget so the model reliably returns the prompt body instead
    // of spending the whole call on thinking.  Only use effort levels the
    // selected provider actually advertises.
    const imagePromptEffort = pickEffort(['low', 'off'])
    const imageFallbackEffort = imagePromptEffort === 'low' && pickEffort(['off']) ? 'off' : ''
    const options = {
      provider: selection.provider,
      model: selection.model,
      system: pipeline === 'compose2va'
        ? compose2vaPromptSystem({
            mode: kind,
            seconds,
            withImages: imagesSent > 0,
            expandedRules: kind === 'format' ? [] : promptExpansionRuleStrings(promptProfile),
          })
        : (pipeline === 'image'
          ? (redrawPrompt
              ? imageRedrawPromptSystem(promptLanguage)
              : (imageEditTask
                  ? imageEditPromptSystem(promptLanguage)
                  : imagePromptSystem(body.aspectRatio, promptLanguage)))
          : (kind === 'format'
            ? promptSystem('format', seconds, imagesSent > 0, pipeline)
            : expandPromptSystem(seconds, imagesSent > 0, pipeline, promptProfile))),
      messages: [{ role: 'user', content }],
      temperature: 0.7,
      maxTokens: pipeline === 'image' ? 4096 : 1500,
    }
    if (pipeline === 'image' && imagePromptEffort) options.reasoningEffort = imagePromptEffort
    const streamPrompt = async (streamOptions) => {
      let output = ''
      let finishKind = ''
      let usage = null
      for await (const chunk of llm.stream(streamOptions)) {
        if (chunk.type === 'text-delta') output += chunk.text
        if (chunk.type === 'usage') usage = chunk.usage || usage
        if (chunk.type === 'finish') {
          finishKind = chunk.reason && chunk.reason.kind ? chunk.reason.kind : ''
          if (finishKind === 'error') {
            throw new Error((chunk.reason.failure && chunk.reason.failure.message) || '模型调用失败')
          }
        }
      }
      return { output, finishKind, usage }
    }
    let text = ''
    let finishKind = ''
    let usedEffort = imagePromptEffort
    let rawLength = 0
    try {
      let result = await streamPrompt(options)
      let rawText = result.output
      let cleaned = pipeline === 'image' ? cleanImagePromptOutput(rawText) : rawText
      if (pipeline === 'fl2va') cleaned = formatFl2vaTimeline(cleaned)
      if (pipeline === 'image' && !cleaned.trim() && imageFallbackEffort) {
        diag(`prompt empty retry provider=${selection.provider}/${selection.model} effort=${usedEffort || 'default'}→${imageFallbackEffort} finish=${result.finishKind || 'none'}`)
        usedEffort = imageFallbackEffort
        result = await streamPrompt(Object.assign({}, options, { reasoningEffort: imageFallbackEffort }))
        rawText = result.output
        cleaned = cleanImagePromptOutput(rawText)
      }
      rawLength = rawText.length
      finishKind = result.finishKind
      text = cleaned
    } catch (error) {
      diag(`prompt expansion failed: ${String((error && error.message) || error)}`)
      throw error
    }
    if (referenceMap) {
      labelIssues = validatePromptReferenceTags(
        text, compose2vaValidationMap || referenceMap, referenceAudioMode)
    }
    // Sampled frames were only needed for this call.
    for (const file of temporary) {
      await fsp.rm(file, { force: true }).catch(() => undefined)
    }
    if (!text.trim()) {
      diag(`prompt empty provider=${selection.provider}/${selection.model} images=${imagesSent} raw=${rawLength} finish=${finishKind || 'none'} effort=${usedEffort || 'default'}${imageNote ? ' note=' + imageNote : ''}`)
      return sendJson(res, 502, { error: '模型没有返回内容' })
    }
    diag(`prompt ${kind} ${selection.provider}/${selection.model} in=${idea.length} out=${text.length} raw=${rawLength} images=${imagesSent} finish=${finishKind || 'none'}${usedEffort ? ' effort=' + usedEffort : ''}${imageNote ? ' note=' + imageNote : ''}`)
    const responseNote = [imageNote].concat(labelIssues).filter(Boolean).join('；') || null
    return sendJson(res, 200, {
      text: text.trim(),
      provider: selection.provider,
      model: selection.model,
      mode: kind,
      images: imagesSent,
      note: responseNote,
      labelIssues,
      profileId: promptProfile ? promptProfile.id : null,
      profileName: promptProfile ? promptProfile.name : null,
    })
  }

  // Person-replacement prompt harness. The harness first validates the explicit
  // reference-to-target mapping with the current DSH vision model, loads the
  // matching fixed skills, lets the model write the six MiniMax-H3 section
  // bodies itself, then validates the result and allows at most one repair.
  // No tools are exposed to the model; photo/video contents are sent to the
  // configured DSH provider only when its model supports image input.
  if (sub === '/remake/prompt' && method === 'POST') {
    const body = await readJsonBody(req)
    const language = body.language === 'en' ? 'en' : 'zh'
    const seconds = Number(body.seconds) > 0 ? Number(body.seconds) : 0
    const idea = String(body.idea || '').trim()
    const customSkill = String(body.skillNotes || '').trim()
    const guide = String(body.guide || '').trim()
    const refs = (Array.isArray(body.refs) ? body.refs : [])
      .map((file) => String(file || '').trim())
      .filter(Boolean)
    const tr = (zh, en) => (language === 'en' ? en : zh)
    if (!idea) {
      return sendJson(res, 400, { error: tr(
        '先在「目标与参考图映射」里写清哪张参考图替换视频中的哪个人',
        'Write the target/reference mapping first, for example "picture 1 replaces the person on the right".',
      ) })
    }
    if (customSkill.length > 4000) {
      return sendJson(res, 400, { error: tr(
        '可编辑经验最多 4000 字',
        'Editable experience is limited to 4000 characters.',
      ) })
    }
    if (!guide || !existsSync(guide)) {
      return sendJson(res, 400, { error: tr('先上传引导视频', 'Upload the guide video first.') })
    }
    if (refs.length < 1 || refs.length > 4) {
      return sendJson(res, 400, { error: tr(
        '人物替换需要 1–4 张参考图',
        'Person replacement needs 1–4 reference images.',
      ) })
    }
    const imageExt = new Set(['.png', '.jpg', '.jpeg', '.webp'])
    for (const file of refs) {
      if (!existsSync(file) || !imageExt.has(path.extname(file).toLowerCase())) {
        return sendJson(res, 400, { error: tr(
          '参考图不存在或格式不支持',
          'A reference image is missing or not a supported format.',
        ) })
      }
    }
    const llm = host && host.ctx ? host.ctx.get('llm') : undefined
    const selection = currentModel(host)
    const attachments = host && host.ctx ? host.ctx.get('attachments') : undefined
    if (!llm || !selection) {
      return sendJson(res, 503, { error: tr('这个 DSH 里没有可用的对话模型', 'No DSH chat model is available.') })
    }
    if (!attachments) {
      return sendJson(res, 503, { error: tr('这个 DSH 里没有可用的附件服务', 'No DSH attachment service is available.') })
    }
    const info = typeof llm.resolveModelInfo === 'function'
      ? await llm.resolveModelInfo(selection.provider, selection.model).catch(() => null)
      : null
    const vision = Boolean(info && Array.isArray(info.inputModalities) && info.inputModalities.includes('image'))
    if (!vision) {
      return sendJson(res, 400, { error: tr(
        '当前 DSH 对话模型不支持读图；请先切换到支持图片输入的模型',
        'The current DSH chat model cannot read images. Switch to a vision-capable chat model first.',
      ) })
    }
    const refLabels = refs.map((_, index) => '<Picture ' + (index + 1) + '>')
    const guideFrames = await extractFrames(guide)
    const temporary = guideFrames.slice()
    let imagesSent = 0
    try {
      if (!guideFrames.length) {
        return sendJson(res, 400, { error: tr(
          '引导视频没有抽到可用帧，无法判断视频人物',
          'No usable guide-video frames could be sampled, so the video people cannot be identified.',
        ) })
      }
      const mediaParts = []
      for (let index = 0; index < refs.length; index += 1) {
        const file = refs[index]
        const bytes = await fsp.readFile(file)
        const ext = path.extname(file).toLowerCase()
        const mediaType = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg')
        const ref = await attachments.saveImage({ data: bytes, mediaType, name: path.basename(file) })
        mediaParts.push({
          type: 'text',
          text: '参考图 ' + refLabels[index] + '：',
        })
        mediaParts.push({ type: 'image', attachment: ref })
        imagesSent += 1
      }
      for (let index = 0; index < guideFrames.length; index += 1) {
        const file = guideFrames[index]
        const bytes = await fsp.readFile(file)
        const ref = await attachments.saveImage({ data: bytes, mediaType: 'image/png', name: path.basename(file) })
        mediaParts.push({
          type: 'text',
          text: '<Video 1> 引导帧 ' + (index + 1) + '/' + guideFrames.length + '：',
        })
        mediaParts.push({ type: 'image', attachment: ref })
        imagesSent += 1
      }
      const withTask = (text) => [{ type: 'text', text }, ...mediaParts]
      const runModel = async (system, content, maxTokens) => {
        let output = ''
        try {
          for await (const chunk of llm.stream({
            provider: selection.provider,
            model: selection.model,
            system,
            messages: [{ role: 'user', content }],
            temperature: 0.2,
            maxTokens,
          })) {
            if (chunk.type === 'text-delta') output += chunk.text
            if (chunk.type === 'finish' && chunk.reason && chunk.reason.kind === 'error') {
              throw new Error((chunk.reason.failure && chunk.reason.failure.message) || '模型调用失败')
            }
          }
        } catch (error) {
          const failure = new Error(String((error && error.message) || error))
          failure.status = 502
          throw failure
        }
        return output
      }
      const referenceList = refLabels.join('、')
      const planPrompt = [
        '用户的目标与参考图映射说明（最高优先级）：',
        idea,
        '',
        '根据引导帧、参考图和上面的说明，识别视频主人物，把每张参考图映射到目标，并只按用户明确写出的映射生成规划 JSON。',
        '可用参考图：' + referenceList + '（按上传顺序；每张图独立，没有预设配对或固定角色）。',
        '只返回规划 JSON，不要写最终提示词。',
      ].join('\n')
      const planOutput = await runModel(remakePlanSystem(refs.length), withTask(planPrompt), 2200)
      const planObject = parseRemakeJson(planOutput)
      if (!planObject) {
        diag('remake plan invalid JSON provider=' + selection.provider + '/' + selection.model + ' out=' + planOutput.length)
        return sendJson(res, 502, { error: tr(
          '模型返回的规划不是有效 JSON，请重试',
          'The model returned invalid planning JSON; please try again.',
        ) })
      }
      const planResult = validateRemakePlan(planObject, refs.length)
      if (!planResult.ok) {
        diag('remake plan rejected: ' + planResult.issues.join(' | '))
        const mappingIssue = planResult.reason === 'mapping'
        return sendJson(res, 400, {
          error: mappingIssue ? tr(
            '替换关系还不明确。请写清每张参考图替换视频中的哪个人；例如“图1 → 右边的人，图2 → 左边的人”。没有明确对应时不会自动猜。',
            'The replacement mapping is not explicit. State which person each reference picture replaces, e.g. "picture 1 -> the person on the right; picture 2 -> the person on the left". The harness will not guess.',
          ) : tr(
            '无法确认视频中的主人物或参考图对应关系。请检查素材；当前只支持一个或两个主人物，且每位目标至少一张参考图。',
            'The video principal people or reference mapping could not be confirmed. Check the inputs; this version supports one or two principal people and at least one reference picture per target.',
          ),
          details: planResult.issues,
        })
      }
      const plan = planResult.plan
      const skillText = await readRemakeSkills(plan.scenario)
      const writerSystem = remakeWriterSystem({ plan, refCount: refs.length, skillText, customSkill })
      const writerTask = remakeWriterTaskText(idea, seconds)
      const parseWriter = (raw) => {
        const value = parseRemakeJson(raw)
        return value
          ? validateRemakeSections(value, plan, refs.length)
          : { ok: false, issues: ['Output is not valid JSON'], sections: null }
      }
      let writerOutput = await runModel(writerSystem, withTask(writerTask), 6000)
      let checked = parseWriter(writerOutput)
      let retries = 0
      if (!checked.ok) {
        retries = 1
        const repairPrompt = [
          writerTask,
          '',
          '上一次输出没有通过 harness 校验，错误：',
          ...checked.issues.map((issue) => '- ' + issue),
          '',
          '上一次输出：',
          String(writerOutput).trim().slice(0, 8000),
          '',
          '请修正后重新输出六段正文 JSON；只返回 JSON。',
        ].join('\n')
        writerOutput = await runModel(writerSystem, withTask(repairPrompt), 6000)
        checked = parseWriter(writerOutput)
        if (!checked.ok) {
          diag('remake prompt rejected after repair: ' + checked.issues.join(' | '))
          return sendJson(res, 502, {
            error: tr(
              'AI 生成的提示词没有通过校验，请重试或检查目标对应关系',
              'The generated prompt failed validation; retry or check the target mapping.',
            ),
            details: checked.issues,
          })
        }
      }
      const text = renderRemakeSections(checked.sections)
      diag('remake prompt provider=' + selection.provider + '/' + selection.model
        + ' images=' + imagesSent + ' targets=' + plan.targets.length
        + ' preservedMain=' + plan.preservedMain.length + ' retries=' + retries
        + ' scenario=' + plan.scenario)
      return sendJson(res, 200, {
        text,
        targets: plan.targets.length,
        preservedMain: plan.preservedMain.length,
        retries,
        provider: selection.provider,
        model: selection.model,
        images: imagesSent,
        note: null,
      })
    } catch (error) {
      const message = String((error && error.message) || error)
      diag('remake prompt failed: ' + message)
      return sendJson(res, error && error.status ? error.status : 500, { error: tr(
        '生成提示词失败：' + message,
        'Failed to generate the prompt: ' + message,
      ) })
    } finally {
      for (const file of temporary) {
        await fsp.rm(file, { force: true }).catch(() => undefined)
      }
    }
  }

  if (sub === '/upload' && method === 'POST') {
    const raw = path.basename(url.searchParams.get('name') || `paste-${Date.now()}.png`)
    const ext = path.extname(raw).toLowerCase()
    // Reference videos are a first-class input for Ref2VA, so the uploader takes
    // clips too; keyframes stay image-only and are checked at submit time.
    const isVideo = ['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v', '.wmv', '.flv', '.ts'].includes(ext)
    const isAudio = ['.wav', '.mp3', '.flac', '.ogg', '.m4a'].includes(ext)
    if (!isVideo && !isAudio && !['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
      return sendJson(res, 400, { error: '只支持 图片 / mp4 / mov / webm / wav / mp3 / flac / ogg / m4a' })
    }
    const chunks = []
    let total = 0
    const limit = isVideo ? 512 * 1024 * 1024 : 64 * 1024 * 1024
    for await (const chunk of req) {
      total += chunk.length
      if (total > limit) {
        return sendJson(res, 413, { error: (isVideo ? '视频' : '图片') + '太大（上限 ' + Math.round(limit / 1024 / 1024) + ' MB）' })
      }
      chunks.push(chunk)
    }
    if (!total) return sendJson(res, 400, { error: '收到 0 字节' })
    await fsp.mkdir(INPUT_DIR, { recursive: true })
    const target = path.join(INPUT_DIR, `${Date.now()}-${raw.replace(/[^\w.\-]/g, '_')}`)
    await fsp.writeFile(target, Buffer.concat(chunks))
    diag(`upload ${raw} -> ${target} ${total}B`)
    // Send the probe back so the upscale list can show real facts for dropped
    // files, which are not part of the output folder listing.
    const probe = isVideo ? await probeClip(target) : (isAudio ? await probeAudio(target) : null)
    return sendJson(res, 200, { path: target, bytes: total, probe })
  }

  if (sub === '/clip-meta' && method === 'GET') {
    const target = url.searchParams.get('path') || ''
    if (!target || !existsSync(target)) return sendJson(res, 404, { error: '文件不存在' })
    const info = await probeClip(target)
    if (!info) return sendJson(res, 400, { error: '无法读取视频信息' })
    return sendJson(res, 200, info)
  }

  if (sub === '/job' && method === 'GET') {
    const id = url.searchParams.get('id')
    if (!id) return sendJson(res, 400, { error: 'missing id' })
    const record = jobs.get(id)
    if (record && record.cli) return sendJson(res, 200, record.snapshot)
    return sendJson(res, 200, await pollJob(id))
  }

  if (sub === '/save' && method === 'POST') {
    const body = await readJsonBody(req)
    if (!body.id) return sendJson(res, 400, { error: 'missing id' })
    return sendJson(res, 200, await saveJob(body.id, body.name))
  }

  // Stream the engine's temporary copy straight to the page: previewing does not
  // create a file in the output folder.
  if (sub === '/preview' && method === 'GET') {
    const id = url.searchParams.get('id')
    if (!id) return sendJson(res, 400, { error: 'missing id' })
    const cliRecord = jobs.get(id)
    if (cliRecord && cliRecord.cli) {
      if (!cliRecord.savedTo || !existsSync(cliRecord.savedTo)) {
        return sendJson(res, 404, { error: '还没有可预览的结果' })
      }
      await streamFileWithRange(req, res, cliRecord.savedTo, 'video/mp4')
      return undefined
    }
    // Cache the engine copy once, then serve it with range support so the
    // player can seek instead of only playing straight through.
    const cacheDir = path.join(os.tmpdir(), 'tela-preview')
    const file = path.join(cacheDir, String(id).replace(/[^A-Za-z0-9._-]/g, '_') + '.mp4')
    if (!existsSync(file)) {
      const upstream = await fetch(`${BASE}/v1/videos/${encodeURIComponent(id)}/content`, {
        signal: AbortSignal.timeout(120000),
      })
      if (!upstream.ok || !upstream.body) {
        return sendJson(res, upstream.status === 404 ? 404 : 502, { error: '引擎没有返回这个视频' })
      }
      await fsp.mkdir(cacheDir, { recursive: true })
      await fsp.writeFile(file, Buffer.from(await upstream.arrayBuffer()))
    }
    await streamFileWithRange(req, res, file, 'video/mp4')
    return undefined
  }

  // Stage-1 confirmation preview for an early-stop handoff. It is a cache
  // artifact, not a saved output; keep it while the job record remains.
  if (sub === '/early-stop-preview' && method === 'GET') {
    const id = url.searchParams.get('id') || ''
    const record = jobs.get(id)
    if (!record || !record.earlyStop || !record.previewReady || !record.previewFile
      || !existsSync(record.previewFile)) {
      return sendJson(res, 404, { error: '第 1 段预览不存在或已清理' })
    }
    await streamFileWithRange(req, res, record.previewFile, 'video/mp4')
    return undefined
  }

  // Release the pass-1 pause and continue the same handoff. The waiting job
  // still owns the GPU slot, so this only resumes its own second pass.
  if (sub === '/early-stop/continue' && method === 'POST') {
    const body = await readJsonBody(req)
    const record = jobs.get(String(body.id || ''))
    if (!record || !record.cli || !record.earlyStop) {
      return sendJson(res, 404, { error: '没有这条早停接力任务' })
    }
    if (!record.snapshot || record.snapshot.status !== 'waiting'
      || record.cancelled || typeof record.confirmResolve !== 'function') {
      return sendJson(res, 409, { error: '这条早停接力任务当前不在等待确认状态' })
    }
    const resolve = record.confirmResolve
    record.confirmResolve = null
    record.snapshot.status = 'in_progress'
    record.snapshot.error = null
    pushState(true)
    resolve()
    diag(`early-stop continued id=${record.id}`)
    return sendJson(res, 200, { ok: true, id: record.id })
  }

  // Drop the engine-side temp file and forget the job.
  if (sub === '/discard' && method === 'POST') {
    const body = await readJsonBody(req)
    if (!body.id) return sendJson(res, 400, { error: 'missing id' })
    const record = jobs.get(body.id)
    if (record && record.cli) {
      const queuedIndex = earlyStopQueue.indexOf(record)
      if (queuedIndex >= 0) {
        earlyStopQueue.splice(queuedIndex, 1)
        jobs.delete(body.id)
        diag(`discarded queued early-stop ${body.id}`)
        pushState(true)
        pumpEarlyStop()
        return sendJson(res, 200, { discarded: true, engine: null })
      }
      if (record.snapshot && record.snapshot.status === 'waiting') {
        record.cancelled = true
        if (typeof record.confirmResolve === 'function') record.confirmResolve()
        diag(`cancelled waiting early-stop ${body.id}`)
        return sendJson(res, 200, { discarded: true, cancelled: true, engine: null })
      }
      if (record.snapshot && record.snapshot.status === 'in_progress') {
        record.cancelled = true
        if (record.child) {
          try { record.child.kill() } catch { /* already gone */ }
        }
        diag(`cancelled early-stop ${body.id}`)
        return sendJson(res, 200, { discarded: true, cancelled: true, engine: null })
      }
      await discardEarlyStopPreview(record)
      jobs.delete(body.id)
      diag(`discarded early-stop record ${body.id}`)
      pushState(true)
      return sendJson(res, 200, { discarded: true, engine: null })
    }
    let engineResult = null
    try {
      const upstream = await fetch(`${BASE}/v1/videos/${encodeURIComponent(body.id)}`, {
        method: 'DELETE',
        signal: AbortSignal.timeout(15000),
      })
      engineResult = await upstream.json().catch(() => null)
    } catch (error) {
      diag(`discard engine call failed ${body.id}: ${String((error && error.message) || error)}`)
    }
    jobs.delete(body.id)
    diag(`discarded ${body.id}`)
    return sendJson(res, 200, { discarded: true, engine: engineResult })
  }

  // Open the containing folder in Explorer, selecting the file when it is one.
  if (sub === '/reveal' && method === 'POST') {
    const body = await readJsonBody(req)
    const target = String(body.path || '')
    if (!target) return sendJson(res, 400, { error: 'missing path' })
    try {
      const info = await fsp.stat(target)
      if (IS_WIN) {
        const args = info.isDirectory() ? [target] : ['/select,', target]
        spawn('explorer.exe', args, { detached: true, stdio: 'ignore' }).unref()
      } else {
        spawn('xdg-open', [info.isDirectory() ? target : path.dirname(target)], { detached: true, stdio: 'ignore' }).unref()
      }
      diag(`reveal ${target}`)
      return sendJson(res, 200, { ok: true })
    } catch (error) {
      // A draft can point at a file deleted outside the panel; opening its
      // folder is still useful instead of a dead "path not found" toast.
      try {
        const folder = path.dirname(target)
        const info = await fsp.stat(folder)
        if (info.isDirectory()) {
          if (IS_WIN) {
            spawn('explorer.exe', [folder], { detached: true, stdio: 'ignore' }).unref()
          } else {
            spawn('xdg-open', [folder], { detached: true, stdio: 'ignore' }).unref()
          }
          diag(`reveal fallback ${folder} (missing ${target})`)
          return sendJson(res, 200, { ok: true, fallback: folder })
        }
      } catch { /* fall through */ }
      return sendJson(res, 404, { error: '路径不存在：' + target })
    }
  }

  // Let the page drop localStorage drafts that point at files deleted outside
  // the panel (old install folder, cleaned input dir, ...).
  if (sub === '/check-paths' && method === 'POST') {
    const body = await readJsonBody(req).catch(() => ({}))
    const paths = Array.isArray(body.paths) ? body.paths.slice(0, 500) : []
    const exists = {}
    for (const item of paths) {
      if (typeof item === 'string' && item) exists[item] = existsSync(item)
    }
    return sendJson(res, 200, { exists })
  }

  // Saved clips with duration and pixel size, for the library tab.
  if (sub === '/outputs' && method === 'GET') {
    const size = Math.max(1, Math.min(200, Number(url.searchParams.get('size')) || 50))
    const page = Number(url.searchParams.get('page')) || 1
    return sendJson(res, 200, await listOutputsPage(page, size))
  }

  if (sub === '/images' && method === 'GET') {
    const size = Math.max(1, Math.min(200, Number(url.searchParams.get('size')) || 48))
    const page = Number(url.searchParams.get('page')) || 1
    return sendJson(res, 200, await listImagesPage(page, size))
  }

  // Only files inside the output folder can be deleted this way.
  if (sub === '/delete-file' && method === 'POST') {
    const body = await readJsonBody(req)
    const target = path.resolve(String(body.path || ''))
    const root = path.resolve(OUTPUT_DIR)
    if (!target.startsWith(root + path.sep)) {
      return sendJson(res, 400, { error: '只能删除输出目录里的文件' })
    }
    try {
      await fsp.unlink(target)
      probeCache.delete(target)
      diag(`deleted ${path.basename(target)}`)
      return sendJson(res, 200, { deleted: true })
    } catch (error) {
      return sendJson(res, 404, { error: '删不掉：' + String((error && error.message) || error) })
    }
  }

  if (sub === '/delete-files' && method === 'POST') {
    const body = await readJsonBody(req)
    const list = Array.isArray(body.paths) ? body.paths : []
    const root = path.resolve(OUTPUT_DIR) + path.sep
    const deleted = []
    const failed = []
    for (const raw of list) {
      const target = path.resolve(String(raw || ''))
      if (!target.startsWith(root)) {
        failed.push({ path: String(raw || ''), error: '不在输出目录里' })
        continue
      }
      try {
        await fsp.unlink(target)
        probeCache.delete(target)
        deleted.push(path.basename(target))
      } catch (error) {
        failed.push({ path: path.basename(target), error: String((error && error.message) || error) })
      }
    }
    diag(`deleted ${deleted.length} file(s)${failed.length ? ', ' + failed.length + ' failed' : ''}`)
    return sendJson(res, 200, { deleted, failed })
  }

  // Thumbnails and the zoom view read whatever image path the form holds.
  // Extension is the gate; the route still needs the page's session cookie.
  if (sub === '/image' && method === 'GET') {
    const target = url.searchParams.get('path') || ''
    const ext = path.extname(target).toLowerCase()
    if (!['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
      return sendJson(res, 400, { error: '不是支持的图片格式' })
    }
    try {
      const info = await fsp.stat(target)
      if (!info.isFile()) throw new Error('not a file')
      const type = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg')
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': String(info.size),
        'Cache-Control': 'no-store',
      })
      createReadStream(target).pipe(res)
    } catch (error) {
      diag(`image miss path=${JSON.stringify(target)} ${String((error && error.message) || error)}`)
      sendJson(res, 404, { error: '读不到这个文件' })
    }
    return undefined
  }

  // Play back an uploaded reference clip. Byte ranges are not supported, which is
  // fine for short references and keeps the response a single seek-free stream.
  // Exact decoded frame count: what the engine will compare against.
  if (sub === '/frame-count' && method === 'GET') {
    const target = url.searchParams.get('path') || ''
    if (!target || !existsSync(target)) return sendJson(res, 404, { error: '文件不存在' })
    const frames = await probeRealFrames(target)
    if (!frames) return sendJson(res, 500, { error: '读不到帧数' })
    return sendJson(res, 200, { frames })
  }

  // Small ffmpeg toolbox: convert to 24 fps, trim a segment, or re-encode smaller.
  // Everything lands in the input folder; the panel then switches the guide clip.
  if (sub === '/video-tool' && method === 'POST') {
    const body = await readJsonBody(req)
    const source = String(body.path || '')
    const action = String(body.action || '')
    if (!source || !existsSync(source)) return sendJson(res, 400, { error: '找不到视频文件' })
    if (!existsSync(FFMPEG)) return sendJson(res, 400, { error: '没有找到 ffmpeg：' + FFMPEG })
    await fsp.mkdir(INPUT_DIR, { recursive: true })
    const stem = cleanStem(source)
    const args = []
    let suffix = ''
    if (action === 'fps') {
      const fps = Math.max(1, Math.min(60, Number(body.fps) || 24))
      suffix = '-' + fps + 'fps'
      args.push('-i', source, '-vf', 'fps=' + fps, '-c:v', 'libx264', '-crf', '18',
        '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k')
    } else if (action === 'trim') {
      const start = Math.max(0, Number(body.start) || 0)
      const end = Math.max(0, Number(body.end) || 0)
      if (!(end > start)) return sendJson(res, 400, { error: '结束时间必须大于开始时间' })
      suffix = '-trim-' + String(start).replace('.', '_') + '-' + String(end).replace('.', '_')
      args.push('-ss', String(start), '-to', String(end), '-i', source,
        '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k')
    } else if (action === 'transcode') {
      const crf = Math.max(0, Math.min(51, Number(body.crf) || 20))
      const height = Math.max(0, Math.min(4096, Number(body.height) || 0))
      suffix = '-crf' + crf + (height ? '-h' + height : '')
      if (height) args.push('-i', source, '-vf', 'scale=-2:' + height)
      else args.push('-i', source)
      args.push('-c:v', 'libx264', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k')
    } else if (action === 'frames') {
      // Viggle needs `17n+5` frames, and the guide must match exactly.
      // No arbitrary upper clamp: the old 345 cap silently produced a different
      // file than the panel asked for.
      const target = Math.max(5, Math.min(2000, Number(body.frames) || 0))
      if (!target) return sendJson(res, 400, { error: '帧数无效' })
      const keep = 5 + 17 * Math.floor((target - 5) / 17)
      if (keep !== target) return sendJson(res, 400, { error: '帧数必须是 17n+5，例如 ' + keep })
      suffix = '-f' + target
      // `-t` gets one extra frame of slack so rounding never cuts the last frame.
      args.push('-i', source, '-frames:v', String(target), '-t', String((target + 1) / 24),
        '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k')
    } else if (action === 'normalize') {
      // Anything the user drops gets turned into a plain H.264/AAC mp4, which is
      // what both the engine and the browser player handle best.
      suffix = '-mp4'
      args.push('-i', source, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart')
    } else {
      return sendJson(res, 400, { error: '不认识的操作：' + action })
    }
    const target = await uniqueFile(INPUT_DIR, stem + suffix, '.mp4')
    const name = path.basename(target)
    try {
      await runOnce(FFMPEG, args.concat(['-y', target]), { timeout: 15 * 60 * 1000 })
      if (!existsSync(target)) throw new Error('没有生成文件')
      const probe = await probeClip(target)
      diag(`video-tool ${action} ${path.basename(source)} -> ${name}`)
      return sendJson(res, 200, { path: target, name, probe })
    } catch (error) {
      return sendJson(res, 500, { error: '处理失败：' + String((error && error.message) || error) })
    }
  }

  // Grab one frame out of a clip: the base image a user paints before handing it
  // to Viggle Remake as a reference. It is a work file, never a reference itself.
  if (sub === '/extract-frame' && method === 'POST') {
    const body = await readJsonBody(req)
    const source = String(body.path || '')
    if (!source || !existsSync(source)) return sendJson(res, 400, { error: '找不到视频文件' })
    if (!existsSync(FFMPEG)) return sendJson(res, 400, { error: '没有找到 ffmpeg：' + FFMPEG })
    const at = Math.max(0, Number(body.at) || 0)
    // Frame index is what `pins` needs; seconds is what ffmpeg needs. Keep both.
    const frame = Number.isFinite(Number(body.frame))
      ? Math.max(0, Math.round(Number(body.frame)))
      : Math.round(at * 24)
    const seekSeconds = Number.isFinite(Number(body.frame)) ? frame / 24 : at
    await fsp.mkdir(INPUT_DIR, { recursive: true })
    const stem = safeStem(path.basename(source, path.extname(source))) || 'clip'
    const target = await uniqueFile(INPUT_DIR, `base-f${frame}`, '.png')
    const name = path.basename(target)
    try {
      await runOnce(FFMPEG, [
        '-ss', String(seekSeconds), '-i', source, '-frames:v', '1', '-y', target,
      ], { timeout: 60000 })
      if (!existsSync(target)) throw new Error('没有生成图片')
      diag(`extract frame ${path.basename(source)} #${frame} -> ${name}`)
      return sendJson(res, 200, { path: target, name, at: seekSeconds, frame })
    } catch (error) {
      return sendJson(res, 500, { error: '抽帧失败：' + String((error && error.message) || error) })
    }
  }

  // Continue from the previous clip: grab the last frame as a PNG that can be
  // fed back as the next clip's first frame (or reference image).
  if (sub === '/extract-last-frame' && method === 'POST') {
    const body = await readJsonBody(req)
    try {
      const out = await extractLastFrameFile(String(body.path || ''), body.lang)
      diag(`extract last frame ${path.basename(String(body.path || ''))} -> ${out.name}`)
      return sendJson(res, 200, out)
    } catch (error) {
      return sendJson(res, 500, { error: '提取尾帧失败：' + String((error && error.message) || error) })
    }
  }

  // Merge library clips in the order the user chose.
  if (sub === '/concat' && method === 'POST') {
    const body = await readJsonBody(req)
    const wanted = Array.isArray(body.paths) ? body.paths : []
    if (wanted.length < 2) return sendJson(res, 400, { error: '至少选择 2 个视频才能合并' })
    const root = path.resolve(OUTPUT_DIR)
    const files = []
    for (const item of wanted) {
      const abs = path.resolve(String(item || ''))
      if (!abs.toLowerCase().startsWith(root.toLowerCase() + path.sep)) {
        return sendJson(res, 400, { error: '只能合并视频库里的视频' })
      }
      if (existsSync(abs)) files.push(abs)
    }
    if (files.length < 2) return sendJson(res, 400, { error: '至少需要 2 个存在的视频' })
    const now = new Date()
    const pad = (value) => String(value).padStart(2, '0')
    const stamp = pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes())
    try {
      const requested = safeStem(String(body.name || '').replace(/\.mp4$/i, '').trim()).slice(0, 40)
      const out = await concatVideos(files, requested || `长视频-${stamp}`, 'long-video')
      return sendJson(res, 200, out)
    } catch (error) {
      return sendJson(res, 500, { error: String((error && error.message) || error) })
    }
  }

  // A restored draft only stores the audio path, so the panel asks for its
  // duration once instead of probing on every render.
  if (sub === '/audio-meta' && method === 'GET') {
    const target = url.searchParams.get('path') || ''
    if (!target || !existsSync(target)) return sendJson(res, 404, { error: '音频不存在' })
    return sendJson(res, 200, (await probeAudio(target)) || { duration: 0 })
  }

  if (sub === '/clip' && method === 'GET') {
    const target = url.searchParams.get('path') || ''
    const ext = path.extname(target).toLowerCase()
    const AUDIO_TYPES = {
      '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac',
      '.ogg': 'audio/ogg', '.m4a': 'audio/mp4',
    }
    if (!['.mp4', '.mov', '.webm', '.mkv', '.avi', '.m4v'].includes(ext) && !AUDIO_TYPES[ext]) {
      return sendJson(res, 400, { error: '不是支持的视频或音频格式' })
    }
    try {
      const info = await fsp.stat(target)
      if (!info.isFile()) throw new Error('not a file')
      await streamFileWithRange(req, res, target,
        AUDIO_TYPES[ext] || (ext === '.webm' ? 'video/webm' : 'video/mp4'))
    } catch (error) {
      diag(`clip miss path=${JSON.stringify(target)} ${String((error && error.message) || error)}`)
      sendJson(res, 404, { error: '读不到这个文件' })
    }
    return undefined
  }

  return sendJson(res, 404, { error: 'unknown route' })
}

// Serve a file with HTTP range support; without 206 responses the browser can
// create a video but cannot seek in it.
async function streamFileWithRange(req, res, file, contentType) {
  const info = await fsp.stat(file)
  const total = info.size
  const header = String(req.headers.range || '')
  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  if (!match || (match[1] === '' && match[2] === '')) {
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': String(total),
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'no-store',
    })
    createReadStream(file).pipe(res)
    return
  }
  let start = match[1] === '' ? total - Number(match[2]) : Number(match[1])
  let end = match[1] === '' || match[2] === '' ? total - 1 : Number(match[2])
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0) start = 0
  if (end >= total) end = total - 1
  if (start > end) {
    res.writeHead(416, { 'Content-Range': 'bytes */' + total })
    res.end()
    return
  }
  res.writeHead(206, {
    'Content-Type': contentType,
    'Content-Length': String(end - start + 1),
    'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  })
  createReadStream(file, { start, end }).pipe(res)
}

const TELA_IMAGE_TOOL_ASPECTS = ['1:1', '4:3', '3:4', '16:9', '9:16', '3:2', '2:3', '21:9']
const TELA_IMAGE_TOOL_ASPECT_PARTS = {
  '1:1': [1, 1],
  '4:3': [4, 3],
  '3:4': [3, 4],
  '16:9': [16, 9],
  '9:16': [9, 16],
  '3:2': [3, 2],
  '2:3': [2, 3],
  '21:9': [21, 9],
}
const TELA_IMAGE_TOOL_DEFAULT_MEGAPIXELS = 4

const TELA_IMAGE_TOOL_OUTPUT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['images', 'summary'],
  properties: {
    images: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['path', 'name', 'width', 'height', 'seed'],
        properties: {
          attachment: { type: 'object' },
          path: { type: 'string' },
          name: { type: 'string' },
          width: { type: 'integer' },
          height: { type: 'integer' },
          seed: { type: 'integer' },
        },
      },
    },
    summary: { type: 'string' },
  },
}

function telaImageToolPrompt(args) {
  const prompt = args && typeof args.prompt === 'string' ? args.prompt.trim() : ''
  if (!prompt) throw new Error('请提供图片提示词')
  return prompt
}

function telaImageToolSeed(args) {
  if (!args || args.seed === undefined || args.seed === null) return undefined
  const seed = Number(args.seed)
  if (!Number.isInteger(seed) || seed < -1 || seed > 2147483647) {
    throw new Error('seed 必须是 -1 到 2147483647 之间的整数；0 或 -1 表示随机')
  }
  return seed
}

function telaImageToolExplicitPaths(args) {
  if (!args || args.images === undefined || args.images === null) return []
  if (!Array.isArray(args.images)) throw new Error('images 必须是图片路径数组')
  const paths = []
  for (const item of args.images) {
    if (typeof item !== 'string') throw new Error('images 的每一项都必须是图片路径')
    const trimmed = item.trim()
    if (trimmed) paths.push(trimmed)
  }
  if (paths.length > IMAGE_EDIT_MAX_REFS) {
    throw new Error('最多支持 ' + IMAGE_EDIT_MAX_REFS + ' 张参考图')
  }
  return paths
}

function telaImageToolCurrentUserImages(exec) {
  const session = exec && exec.agent && exec.agent.session
  if (!session || typeof session.deriveMessages !== 'function') return []
  let messages
  try {
    messages = session.deriveMessages()
  } catch {
    return []
  }
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index]
    if (!message || message.role !== 'user') continue
    if (message.source && message.source.kind && message.source.kind !== 'user') continue
    const content = Array.isArray(message.content) ? message.content : []
    return content.filter((block) => block && block.type === 'image' && block.attachment)
  }
  return []
}

function telaImageToolSize(args, fallbackParts) {
  const rawMegapixels = args && args.megapixels !== undefined && args.megapixels !== null
    ? args.megapixels
    : undefined
  const rawAspect = args && args.aspect_ratio !== undefined && args.aspect_ratio !== null
    ? String(args.aspect_ratio).trim()
    : ''
  let parts = fallbackParts
  if (rawAspect) {
    parts = TELA_IMAGE_TOOL_ASPECT_PARTS[rawAspect]
    if (!parts) throw new Error('不支持的画面比例：' + rawAspect)
  }
  if (!parts) {
    if (rawMegapixels !== undefined) {
      throw new Error('指定 megapixels 时还需要可确定的输出比例')
    }
    return ''
  }
  const megapixels = rawMegapixels === undefined ? TELA_IMAGE_TOOL_DEFAULT_MEGAPIXELS : Number(rawMegapixels)
  if (!Number.isFinite(megapixels) || megapixels < 0.1 || megapixels > 16) {
    throw new Error('megapixels 必须在 0.1 到 16 之间')
  }
  if (!(parts[0] > 0) || !(parts[1] > 0)) throw new Error('图片比例无效')
  const scale = Math.sqrt((megapixels * 1024 * 1024) / (parts[0] * parts[1]))
  const width = Math.max(32, Math.round((parts[0] * scale) / 32) * 32)
  const height = Math.max(32, Math.round((parts[1] * scale) / 32) * 32)
  return width + 'x' + height
}

async function telaImageToolEditSources(exec, args, hostCtx) {
  const explicit = telaImageToolExplicitPaths(args)
  if (explicit.length) {
    const first = await pngFileDimensions(explicit[0])
    return {
      paths: explicit,
      fallbackParts: first ? [first.width, first.height] : null,
    }
  }
  const blocks = telaImageToolCurrentUserImages(exec)
  if (!blocks.length) {
    throw new Error('没有可用的图片：请把图片附在当前消息里，或在 images 里传图片路径')
  }
  const attachments = hostCtx.get('attachments')
  if (!attachments || typeof attachments.imageHostPath !== 'function') {
    throw new Error('当前环境没有可用的图片附件服务，无法读取消息里的图片')
  }
  const paths = []
  let fallbackParts = null
  for (const block of blocks) {
    const ref = block.attachment
    const hostPath = attachments.imageHostPath(ref)
    if (!hostPath) throw new Error('当前消息里的图片无法读取为本地文件')
    if (!fallbackParts && Number(ref.width) > 0 && Number(ref.height) > 0) {
      fallbackParts = [Number(ref.width), Number(ref.height)]
    }
    paths.push(hostPath)
  }
  if (paths.length > IMAGE_EDIT_MAX_REFS) {
    throw new Error('最多支持 ' + IMAGE_EDIT_MAX_REFS + ' 张参考图')
  }
  return { paths, fallbackParts }
}

async function telaImageToolValue(hostCtx, result) {
  const rows = Array.isArray(result && result.images) ? result.images : []
  if (!rows.length) throw new Error('图片生成接口没有返回可用的图片文件')
  const attachments = hostCtx.get('attachments')
  let embedError = ''
  const images = []
  for (const row of rows) {
    const width = Math.max(0, Math.round(Number(row.width) || 0))
    const height = Math.max(0, Math.round(Number(row.height) || 0))
    const name = String(row.name || path.basename(String(row.path || '')))
    const item = {
      path: String(row.path),
      name,
      width,
      height,
      seed: Number.isFinite(Number(row.seed)) ? Math.trunc(Number(row.seed)) : 0,
    }
    if (attachments && typeof attachments.saveImage === 'function') {
      try {
        const data = await fsp.readFile(row.path)
        item.attachment = await attachments.saveImage({
          data,
          mediaType: imageUploadType(row.path),
          name,
        })
      } catch (error) {
        embedError = '图片已生成，但无法在聊天里嵌入显示：' + String((error && error.message) || error)
        diag(`image tool attachment failed: ${String((error && error.stack) || error)}`)
      }
    } else if (!embedError) {
      embedError = '图片已生成，但当前环境没有图片附件服务，无法在聊天里嵌入显示。'
    }
    images.push(item)
  }
  const first = rows[0]
  const summary = [
    `已生成 ${rows.length} 张图片${first.width && first.height ? `（${first.width}×${first.height}）` : ''}。`,
    ...(embedError ? [embedError] : []),
    `种子：${result.seedRandom ? '随机' : String(result.seed)}`,
    `保存位置：${rows.map((row) => row.path).join('；')}`,
  ].join('\n')
  return { images, summary }
}

function renderTelaImageToolValue(_args, value) {
  const blocks = []
  for (const image of value.images) {
    if (image && image.attachment) blocks.push({ type: 'image', attachment: image.attachment })
  }
  blocks.push({ type: 'text', text: value.summary })
  return blocks
}

function presentationTelaImageToolValue(_args, value) {
  return {
    images: value.images.map((image) => ({
      path: image.path,
      name: image.name,
      width: image.width,
      height: image.height,
    })),
    summary: value.summary,
  }
}

const imageTools = {
  enabled: false,
  ready: false,
  checking: false,
  error: '',
  errorDetail: '',
  versionName: '',
  checkedAt: 0,
}

let imageToolsTools = null
let imageToolsHostCtx = null
let imageToolsDisposers = []
let imageToolsLoaded = false
let imageToolsLock = Promise.resolve()

function withImageToolsLock(fn) {
  const next = imageToolsLock.then(fn, fn)
  imageToolsLock = next.catch(() => undefined)
  return next
}

function imageToolsSnapshot() {
  return {
    enabled: Boolean(imageTools.enabled),
    ready: Boolean(imageTools.ready),
    checking: Boolean(imageTools.checking),
    anomaly: Boolean(imageTools.error),
    error: imageTools.error || '',
    errorDetail: imageTools.errorDetail || '',
    versionName: imageTools.versionName || '',
    checkedAt: imageTools.checkedAt || 0,
  }
}

function imageToolsConfigError(message, code, pageId = 'image') {
  const error = new Error(message)
  error.status = 400
  error.code = code || 'IMAGE_TOOLS_CONFIG_MISSING'
  error.pageId = pageId
  return error
}

async function checkImageToolsConfig() {
  try {
    const config = await readConfig()
    const versions = []
    for (const pageId of ['image', 'imgedit']) {
      const label = PAGE_DEFS[pageId].label
      const page = pageConfigFor(config, pageId)
      if (!page) {
        return {
          ok: false,
          short: '未配置' + label + '模型',
          error: imageToolsConfigError(
            '「' + label + '」页还没有配置图片模型；请先在「模型配置」里配置对应模型版本。',
            'IMAGE_TOOLS_UNCONFIGURED',
            pageId,
          ),
        }
      }
      const version = pageVersionFor(config, pageId)
      if (!version) {
        return {
          ok: false,
          short: '未配置' + label + '模型',
          error: imageToolsConfigError(
            '「' + label + '」页还没有可用的图片模型版本；请先在「模型配置」里添加并启用模型版本。',
            'IMAGE_TOOLS_UNCONFIGURED',
            pageId,
          ),
        }
      }
      const validation = await validateVersion(pageId, version)
      if (!validation.ok) {
        return {
          ok: false,
          short: label + '配置检查未通过',
          error: makeConfigPreflightError(pageId, version, validation),
          versionName: version.name,
        }
      }
      versions.push(version)
    }
    const names = [...new Set(versions.map((version) => version.name).filter(Boolean))]
    return { ok: true, versionName: names.join(' / ') }
  } catch (error) {
    diag(`image tools config check failed: ${String((error && error.stack) || error)}`)
    return {
      ok: false,
      short: '图片配置检查失败',
      error,
    }
  }
}

function setImageToolsIssue(short, error, versionName) {
  imageTools.error = short || '图片配置异常'
  imageTools.errorDetail = String((error && error.message) || imageTools.error)
  imageTools.versionName = versionName || imageTools.versionName || ''
  imageTools.checkedAt = Date.now()
}

function clearImageToolsIssue() {
  imageTools.error = ''
  imageTools.errorDetail = ''
  imageTools.checkedAt = Date.now()
}

function syncImageToolsRegistration() {
  const should = Boolean(imageToolsHostCtx && imageToolsTools && imageTools.enabled && imageTools.ready)
  if (should) {
    if (!imageToolsDisposers.length) {
      try {
        imageToolsDisposers = registerTelaImageTools(imageToolsHostCtx, imageToolsTools)
      } catch (error) {
        imageTools.ready = false
        imageTools.error = '聊天生图/改图工具注册失败'
        imageTools.errorDetail = String((error && error.message) || error)
        diag(`image tools register failed: ${String((error && error.stack) || error)}`)
      }
    }
  } else if (imageToolsDisposers.length) {
    for (const dispose of imageToolsDisposers.splice(0)) {
      try { dispose() } catch { /* already disposed */ }
    }
  }
}

async function loadImageToolsPreference() {
  await withImageToolsLock(async () => {
    const config = await readConfig()
    imageToolsLoaded = true
    imageTools.enabled = config.imageToolsEnabled === true
    imageTools.checking = false
    imageTools.checkedAt = Date.now()
    if (!imageTools.enabled) {
      imageTools.ready = false
      imageTools.error = ''
      imageTools.errorDetail = ''
      imageTools.versionName = ''
      syncImageToolsRegistration()
      pushState(true)
      return
    }
    imageTools.checking = true
    imageTools.ready = false
    syncImageToolsRegistration()
    pushState(true)
    const check = await checkImageToolsConfig()
    imageTools.checking = false
    if (check.ok) {
      imageTools.ready = true
      imageTools.versionName = check.versionName || ''
      clearImageToolsIssue()
    } else {
      imageTools.enabled = false
      imageTools.ready = false
      setImageToolsIssue(check.short, check.error, check.versionName)
      await writeConfig({ imageToolsEnabled: false }).catch((error) => {
        diag(`image tools disable failed: ${String((error && error.message) || error)}`)
      })
    }
    syncImageToolsRegistration()
    pushState(true)
  })
}

async function setImageToolsEnabled(enabled) {
  return withImageToolsLock(async () => {
    if (!enabled) {
      await writeConfig({ imageToolsEnabled: false })
      imageTools.enabled = false
      imageTools.ready = false
      imageTools.checking = false
      imageTools.versionName = ''
      clearImageToolsIssue()
      syncImageToolsRegistration()
      pushState(true)
      return imageToolsSnapshot()
    }
    if (imageTools.enabled && imageTools.ready) return imageToolsSnapshot()

    imageTools.checking = true
    imageTools.ready = false
    syncImageToolsRegistration()
    pushState(true)
    const check = await checkImageToolsConfig()
    imageTools.checking = false
    imageTools.checkedAt = Date.now()
    if (!check.ok) {
      imageTools.enabled = false
      imageTools.ready = false
      setImageToolsIssue(check.short, check.error, check.versionName)
      syncImageToolsRegistration()
      pushState(true)
      throw check.error || new Error(imageTools.error)
    }

    await writeConfig({ imageToolsEnabled: true })
    imageTools.enabled = true
    imageTools.ready = true
    imageTools.versionName = check.versionName || ''
    imageTools.checkedAt = Date.now()
    imageTools.error = ''
    imageTools.errorDetail = ''
    syncImageToolsRegistration()
    pushState(true)
    return imageToolsSnapshot()
  })
}

async function recheckImageToolsAfterConfigChange() {
  if (!imageToolsLoaded) return
  await withImageToolsLock(async () => {
    if (!imageTools.enabled && !imageTools.error) return
    imageTools.checking = true
    pushState(true)
    const check = await checkImageToolsConfig()
    imageTools.checking = false
    imageTools.checkedAt = Date.now()
    if (check.ok) {
      imageTools.versionName = check.versionName || ''
      clearImageToolsIssue()
      imageTools.ready = Boolean(imageTools.enabled)
    } else {
      imageTools.ready = false
      setImageToolsIssue(check.short, check.error, check.versionName)
      if (imageTools.enabled) {
        imageTools.enabled = false
        await writeConfig({ imageToolsEnabled: false }).catch((error) => {
          diag(`image tools auto-disable failed: ${String((error && error.message) || error)}`)
        })
      }
    }
    syncImageToolsRegistration()
    pushState(true)
  })
}

async function recheckImageToolsForPage(pageId) {
  if (pageId !== 'image' && pageId !== 'imgedit') return
  await recheckImageToolsAfterConfigChange().catch((error) => {
    diag(`image tools recheck failed: ${String((error && error.stack) || error)}`)
  })
}

function telaImageToolsModelNote() {
  // Keep this text constant. A state-dependent system section would make DSH
  // emit a visible "system prompt updated" row every time the switch changes.
  // The precise state is shown by the composer marker and the switch tooltip;
  // the model only needs the generic rule and the place to send the user.
  return 'Tela 本地生图/改图说明：只有 `tela_generate_image` 和 `tela_edit_image` 出现在你的工具列表时，才可以生成或修改图片。若这两个工具不存在，不要声称能够生成或编辑图片；用户提出这类请求或询问时，请说明当前本地生图/改图能力不可用，并请用户在 Tela 工作台顶部右侧（“刷新”左边）的“DSH 生图/改图”开关查看或打开；如果开关无法打开，请用户到文生图 / 图生图功能的「模型配置」查看配置错误。'
}

function registerTelaImageTools(hostCtx, tools) {
  const output = {
    schema: TELA_IMAGE_TOOL_OUTPUT_SCHEMA,
    render: renderTelaImageToolValue,
    presentationMeta: presentationTelaImageToolValue,
  }
  const disposers = []
  try {
    disposers.push(tools.register({
    name: 'tela_generate_image',
    description: '根据提示词生成一张图片（当前图片模型为 H3-Image 或 Ideogram 4.6）。当用户想画图、生成照片、海报、插画、表情包等静态图片时使用。请先用你自己的语言能力把用户需求写成完整、具体的提示词（主体、动作、场景、构图、光线、风格、画幅等），不要只是原样转述用户的话。生成图会直接显示在聊天里并保存到 Tela 图片库；这个工具不会生成视频。默认 1:1、约 4MP。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['prompt'],
      properties: {
        prompt: { type: 'string', description: '完整的图片提示词。根据上下文补全具体细节，而不是直接复制用户原话。' },
        aspect_ratio: {
          type: 'string',
          enum: TELA_IMAGE_TOOL_ASPECTS,
          description: '画幅比例；省略时用 1:1。',
        },
        megapixels: { type: 'number', description: '可选，约多少百万像素，有效范围 0.1 到 16，默认 4。' },
        seed: { type: 'integer', description: '可选种子，0 或 -1 表示随机；省略也随机。' },
      },
    },
    output,
    async execute(args) {
      if (!imageTools.enabled || !imageTools.ready) {
        throw new Error('DSH 本地生图/改图能力当前未开启或不可用' + (imageTools.error ? '：' + imageTools.error : ''))
      }
      const prompt = telaImageToolPrompt(args)
      const size = telaImageToolSize(args, [1, 1])
      const seed = telaImageToolSeed(args)
      const result = await executeImageWork('text', { prompt, size, seed }, { ensure: true })
      return telaImageToolValue(hostCtx, result)
    },
  }))

    disposers.push(tools.register({
    name: 'tela_edit_image',
    description: '根据文字指令修改已有图片（当前图片模型为 H3-Image 或 Ideogram 4.6）。当用户想改图、换背景、加删元素、调整风格或对刚生成的图片继续修改时使用。请先用你自己的语言能力写出完整、具体的修改提示词。若当前用户消息附带了图片，省略 images，工具会自动使用当前消息里的图片；修改之前生成的图片时，把那张图片的保存路径填进 images。最多 16 张参考图。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['prompt'],
      properties: {
        prompt: { type: 'string', description: '完整的改图提示词。根据上下文补全具体细节。' },
        images: {
          type: 'array',
          items: { type: 'string' },
          description: '本地图片路径数组。当前消息带图时通常留空；修改之前生成的图片时传它的保存路径。',
        },
        aspect_ratio: {
          type: 'string',
          enum: TELA_IMAGE_TOOL_ASPECTS,
          description: '可选输出比例；省略时跟随第一张参考图（未知尺寸时由引擎决定）。',
        },
        megapixels: { type: 'number', description: '可选，约多少百万像素，有效范围 0.1 到 16，默认 4；省略比例时按参考图比例计算。' },
        seed: { type: 'integer', description: '可选种子，0 或 -1 表示随机；省略也随机。' },
      },
    },
    output,
    async execute(args, exec) {
      if (!imageTools.enabled || !imageTools.ready) {
        throw new Error('DSH 本地生图/改图能力当前未开启或不可用' + (imageTools.error ? '：' + imageTools.error : ''))
      }
      const prompt = telaImageToolPrompt(args)
      const sources = await telaImageToolEditSources(exec, args, hostCtx)
      const size = telaImageToolSize(args, sources.fallbackParts)
      const seed = telaImageToolSeed(args)
      const result = await executeImageWork('edit', { prompt, images: sources.paths, size, seed }, { ensure: true })
      return telaImageToolValue(hostCtx, result)
    },
  }))
  } catch (error) {
    for (const dispose of disposers.splice(0)) {
      try { dispose() } catch { /* already disposed */ }
    }
    throw error
  }
  return disposers
}

export function apply(ctx) {
  imageToolsHostCtx = ctx
  ensureProfileDir().catch(() => undefined)

  // A render left over from the previous Host is adopted (never killed): the user
  // must still be able to see that something is running.
  recoverUpscaleRun().catch(() => undefined)

  // Restore the auto-save preference from the profile config.
  readConfig().then((config) => {
    if (typeof config.autoSave === 'boolean') autoSaveEnabled = config.autoSave
  }).catch(() => undefined)

  // Discovery runs once at load in the background: the panel asks for /state
  // immediately and should not wait on two child processes.
  // Profile first, so working dirs/logs never fall back to a hardcoded D:\tela.
  ensureProfileDir().then(async () => {
    applyProfileDirs()
    await ensureConfigMigrated()
    await loadImageToolsPreference()
    const detected = await detectTela()
    // Detection settles the real install dir (and therefore the cache dir);
    // prune preview files that no longer belong to a live job record.
    applyProfileDirs()
    await pruneEarlyStopPreviews()
    return detected
  }).catch((error) => diag(`detect failed: ${String((error && error.message) || error)}`))

  // Stop the engine when the plugin unloads: an orphaned `tela serve` keeps
  // ~14 GB of weights resident and the next start fights it for VRAM.
  ctx.effect(() => () => { stopEngine().catch(() => undefined) }, `${name}: engine cleanup`)

  // One minute is plenty for a 10/60 minute policy and costs nothing when idle.
  const idleTimer = setInterval(() => { idleTick().catch(() => undefined) }, 60000)
  idleTimer.unref?.()
  ctx.effect(() => () => { clearInterval(idleTimer) }, `${name}: idle policy`)

  // The Host pumps job progress itself and pushes it; the page never asks.
  const pump = setInterval(async () => {
    try {
      const live = Boolean(engine.child || engine.adopted)
      if (!orphanCheckBusy && Date.now() - lastOrphanCheckAt >= 5000) {
        const hasOrphan = [...upscales.values()].some((record) => record && record.status === 'orphan')
        if (hasOrphan) {
          orphanCheckBusy = true
          lastOrphanCheckAt = Date.now()
          refreshOrphanUpscales()
            .catch((error) => diag(`orphan upscale refresh failed: ${String((error && error.message) || error)}`))
            .finally(() => { orphanCheckBusy = false })
        }
      }
      const unfinished = [...jobs.values()].filter((job) => {
        if (job.cli) return false
        const state = job.snapshot && job.snapshot.status
        return state !== 'completed' && state !== 'failed'
      })
      // With nothing to watch and nothing running there is no reason to poll:
      // the page closed, the queue is empty, so stay idle until something happens.
      if (!sseClients.size && (!live || !unfinished.length)) return
      if (live && unfinished.length) {
        await Promise.all(unfinished.slice(0, 12).map((job) => pollJob(job.id).catch(() => undefined)))
      }
      // Auto-save: a finished job is downloaded before the engine can forget it.
      if (autoSaveEnabled) {
        for (const job of jobs.values()) {
          if (job.cli) continue
          const state = job.snapshot && job.snapshot.status
          if (state !== 'completed' || job.savedTo || job.autoSaved) continue
          job.autoSaved = true
          try {
            await saveJob(job.id, job.name)
            pushLog('[auto-save] ' + (job.name || job.id))
            diag(`auto-saved ${job.id}`)
          } catch (error) {
            job.autoSaved = false
            diag(`auto-save failed ${job.id}: ${String((error && error.message) || error)}`)
          }
        }
      }
      // Telemetry only while someone is watching: one nvidia-smi spawn per 3 s.
      if (sseClients.size) await sampleSystem().catch(() => undefined)
      pushState()
    } catch (error) {
      diag(`pump error: ${String((error && error.message) || error)}`)
    }
  }, 2000)
  const ping = setInterval(() => {
    for (const client of sseClients) {
      try { client.write(': ping\n\n') } catch { sseClients.delete(client) }
    }
  }, 20000)
  pump.unref?.()
  ping.unref?.()
  ctx.effect(() => () => { clearInterval(pump); clearInterval(ping) }, `${name}: state pump`)

  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(() => {
      const dispose = webCtx.webServer.register({
        kind: 'prefix',
        path: ROUTE,
        handler: async (req, res) => {
          const started = Date.now()
          const heartbeat = req.method === 'GET' && /\/state(\?|$)/.test(String(req.url || ''))
          // A heartbeat is not user activity: it must never keep the engine awake,
          // and it must not fill the diagnostic log with one line every 10 s.
          if (!heartbeat) lastAction = Date.now()
          res.on('finish', () => {
            const took = Date.now() - started
            if (heartbeat && res.statusCode === 200 && took < 1000) return
            diag(`${req.method} ${req.url} -> ${res.statusCode} ${took}ms`)
          })
          try {
            await handle(req, res, { ctx })
          } catch (error) {
            diag(`handler error on ${req.method} ${req.url}: ${String(error && error.stack || error)}`)
            if (!res.headersSent) sendJson(res, 500, { error: String(error?.message || error) })
            else res.end()
          }
        },
      })
      return () => { try { dispose() } catch { /* ignore */ } }
    }, `${name}: routes`)
  })

  // The chat image tools are registered on the optional tools service only
  // while the global image-tools switch is on and the image config passes.
  ctx.inject(['tools'], (toolsCtx) => {
    imageToolsTools = toolsCtx.tools
    toolsCtx.effect(() => () => {
      if (imageToolsTools === toolsCtx.tools) {
        imageToolsTools = null
        imageToolsDisposers = []
      }
    }, `${name}: image tools registry`)
    syncImageToolsRegistration()
  })

  // Keep the model aware of an unavailable capability even when its tools are
  // hidden. With the capability ready this section contributes no text.
  ctx.inject(['systemPrompt'], (promptCtx) => {
    promptCtx.effect(() => promptCtx.systemPrompt.section({
      name: 'tela-workbench:image-tools',
      order: 4000,
      replacement: '',
      interpolate: false,
      text: () => telaImageToolsModelNote(),
    }), `${name}: image tools prompt`)
  })
}
