// Draft video mode planning shared by the host and tests.
//
// A draft run needs the concrete total step count so the UI and the host can
// keep k in [1, total - 1]. Pika H3 deliberately leaves scheduling to Tela's
// built-in six-step ladder; Omni and standard H3 follow the version's schedule.

const PIKA_DEFAULT_STEPS = 6
const EARLY_STOP_PAGES = new Set(['fl', 'ref', 'omni'])

function normaliseScheduleMode(value) {
  const text = String(value === undefined || value === null ? '' : value).trim()
  return text === 'steps' || text === 'sigma' ? text : ''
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

function scheduleTotalSteps(version) {
  const mode = normaliseScheduleMode(version.scheduleMode)
  const params = version.params || {}
  if (mode === 'steps') {
    const raw = String(params.steps === undefined || params.steps === null ? '' : params.steps).trim()
    const steps = Number(raw)
    if (/^\d+$/.test(raw) && Number.isInteger(steps) && steps >= 2 && steps <= 2147483647) return steps
  } else if (mode === 'sigma') {
    const normalized = normalizeKnotText(String(params.knots === undefined || params.knots === null
      ? '' : params.knots))
    const count = normalized ? normalized.split(',').length - 1 : 0
    if (count >= 2) return count
  }
  return 0
}

export function earlyStopPageSupported(pageId) {
  return EARLY_STOP_PAGES.has(pageId)
}

export function earlyStopUsesReferenceAudio(pageId) {
  return pageId === 'ref' || pageId === 'omni'
}

// Draft video mode runs render as a one-off CLI process. An idle serve engine
// can be stopped automatically before submitting; an engine that is still
// starting or a GPU job that is already running must not be interrupted.
export function earlyStopEngineDisposition({ live = false, starting = false, activeWork = false } = {}) {
  if (activeWork) return 'busy'
  if (starting) return 'starting'
  if (live) return 'stop'
  return 'proceed'
}

export function earlyStopPlanFor(pageId, version) {
  const unsupported = { supported: false, totalSteps: 0 }
  if (!version || !earlyStopPageSupported(pageId)) return unsupported
  let total = 0
  if (pageId === 'omni') {
    if (version.kind === 'omni') total = scheduleTotalSteps(version)
  } else if (version.kind === 'pika') {
    total = PIKA_DEFAULT_STEPS
  } else if (version.kind === 'standard') {
    total = scheduleTotalSteps(version)
  }
  return { supported: total >= 2, totalSteps: total >= 2 ? total : 0 }
}
