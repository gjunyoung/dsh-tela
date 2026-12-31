// EverWorld-Omni Turbo: shared constants and prompt helpers.
//
// The Omni page accepts the official input forms: text only (T2VA), a first
// frame (I2VA), first/last frames (FL2VA), references only (Ref2VA), and
// keyframes plus references (Compose2VA, including voice references). The
// prompt format follows the supplied inputs. Two rules differ from the
// existing pages and are easy to get wrong:
//
//   * Tela 0.6.2 numbers `--ref` material first (<Picture 1..N>, <Video 1..K>,
//     <Audio 1..>) and appends the anchored keyframes after them. ComfyUI and
//     the EverWorld native SDK use a different order, so the UI must never copy
//     their examples.
//   * The official ComfyUI Compose2VA guide uses a short "Director" paragraph
//     (3-5 sentences, under 120 words) instead of the H3 six-section Ref2VA
//     format. The opening frame is anchored by the engine and is not referenced
//     as a picture in the prompt.
//
// The functions here are pure so they can be tested without the DSH host.

export const COMPOSE2VA_MIN_TELA_VERSION = '0.6.2'

// Official EverWorld-Omni Turbo manual sigmas (six sampling steps).
export const COMPOSE2VA_KNOTS = '1.0,0.972972973,0.923076923,0.8,0.571428571,0.333333333,0.0'

// EverWorld-Omni Turbo is already six-step distilled: no Turbo LoRA, sampler
// lcm, CFG 1.0, and the explicit sigma list above.
export const COMPOSE2VA_TURBO_PARAMS = Object.freeze({
  sampler: 'lcm',
  cfg: '1.0',
  knots: COMPOSE2VA_KNOTS,
  spark: 'on',
})

export function compareVersions(a, b) {
  const left = String(a || '').split(/[^0-9]+/).filter(Boolean).map(Number)
  const right = String(b || '').split(/[^0-9]+/).filter(Boolean).map(Number)
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const x = left[index] || 0
    const y = right[index] || 0
    if (x > y) return 1
    if (x < y) return -1
  }
  return 0
}

export function versionAtLeast(version, minimum) {
  if (!version) return false
  return compareVersions(version, minimum) >= 0
}

export function compose2vaTelaVersionMessage(telaVersion) {
  if (versionAtLeast(telaVersion, COMPOSE2VA_MIN_TELA_VERSION)) return ''
  return 'EverWorld-Omni 需要 Tela ' + COMPOSE2VA_MIN_TELA_VERSION
    + ' 或更高版本（当前 ' + (telaVersion || '未知') + '）'
}

// Official Omni input forms map to the prompt format that fits them:
// T2VA / I2VA / FL2VA -> H3 three-section FL2VA, Ref2VA -> H3 six-section
// Ref2VA, keyframes + references (Compose2VA, including voice) -> Compose2VA
// Director. Tela also accepts a last frame alone or with references; those use
// the nearest format.
export function compose2vaPromptPipeline({ first, last, refs, audios } = {}) {
  const hasFirst = String(first ?? '').trim() !== ''
  const hasReference = (value) => (Array.isArray(value) ? value : [])
    .some((item) => String(item ?? '').trim())
  const hasRefs = hasReference(refs) || hasReference(audios)
  if (hasFirst && hasRefs) return 'compose2va'
  if (hasRefs) return 'ref2va'
  return 'fl2va'
}

// Tela labels the anchored keyframes after the image references: with N
// reference images the opening frame is <Picture N+1> and the closing frame is
// <Picture N+2>. `pictureCount` is the total picture count Tela will see, which
// is what prompt label validation must accept.
export function compose2vaKeyframeLabelPlan(imageRefCount, hasFirst, hasLast) {
  const base = Math.max(0, Number(imageRefCount) || 0)
  let next = base + 1
  const first = hasFirst ? '<Picture ' + next++ + '>' : ''
  const last = hasLast ? '<Picture ' + next++ + '>' : ''
  return { first, last, pictureCount: base + (hasFirst ? 1 : 0) + (hasLast ? 1 : 0) }
}

function compose2vaSharedRules(expandedRules) {
  const lines = [
    '- The opening frame is already anchored by the engine as video frame 0. Describe how the camera moves out of it. Never call the opening frame <Picture 1>, never give it a <Picture N> label, and never write interface wording such as "first-frame slot" or "首帧栏".',
    '- An optional closing frame is anchored as the last frame. Describe it in words as the opening/closing frame; do not give it a <Picture N> label either.',
    '- Reference images are <Picture 1>, <Picture 2>, ... in the supplied manifest order; reference videos are <Video 1>, ...; reference audio is <Audio 1>, .... Use only tags listed in the manifest. Never invent a tag, a subject, or a reference that was not supplied.',
    '- Bind every character, prop, and voice explicitly to its tag: entrance, action, expression, and voice all belong to the matching <Picture i> / <Video i> / <Audio i>.',
    '- The paragraph must cover (a) continuous camera choreography starting from the opening frame, (b) character entrance, action, and expression bound explicitly to <Picture i>, (c) lighting and physical motion, and (d) synchronized 32 kHz stereo sound: dialogue, foley footsteps/cloth/props, and room ambience.',
    '- Keep dialogue in its original language. For spoken lines use Tela speech syntax, for example: The red robot (S1) says, <d>[English] "Hello, nice to meet you."</d>. If a supplied <Audio i> is a voice reference, attribute that speaker\'s voice to it.',
    '- Do not add music, extra characters, extra props, cuts, or actions the user did not ask for. Non-diegetic music stays absent unless requested.',
    '- Avoid plot summaries, unresolved reference labels, and timestamps unless the user explicitly asks for cuts.',
  ]
  if (Array.isArray(expandedRules) && expandedRules.length) {
    lines.push('', 'User expansion skill:')
    for (const rule of expandedRules) {
      const text = String(rule || '').trim()
      if (text) lines.push('- ' + text)
    }
  }
  return lines
}

// Build the system prompt for the Compose2VA "AI expand" / "Tidy prompt"
// buttons. `mode` is 'expand' (add detail) or 'format' (restructure only).
export function compose2vaPromptSystem({ mode = 'expand', seconds = 0, withImages = false, expandedRules = [] } = {}) {
  const format = mode === 'format'
  const lines = [
    format
      ? 'You reformat a Compose2VA prompt for EverWorld-Omni-1.0 in Tela (MiniMax-H3 Compose2VA).'
      : 'You are a concise audio-video shot director for EverWorld-Omni-1.0 Compose2VA in Tela (MiniMax-H3 Compose2VA).',
    format
      ? 'Restructure what the user already wrote into ONE English Compose2VA prompt: a single cohesive plain-text paragraph of 3-5 sentences, under 120 words. Keep the user\'s intent and every concrete detail. Do NOT invent characters, props, actions, locations, dialogue, or style the user did not write.'
      : 'Rewrite the user\'s rough idea (often Chinese and only a few words) into ONE English Compose2VA prompt: a single cohesive plain-text paragraph of 3-5 sentences, under 120 words.',
    'Return only the prompt. No preamble, no explanation, no markdown fence, no headings, no bullets, and no H3 six-section fields.',
  ]
  if (withImages) {
    lines.push('Attached images show the actual supplied frames/references; match their appearance exactly and never contradict them.')
  }
  if (Number(seconds) > 0) {
    lines.push('The requested clip duration is ' + Number(seconds).toFixed(2) + ' seconds; the prompt does not need timestamps.')
  }
  lines.push('', 'Rules:', ...compose2vaSharedRules(expandedRules))
  return lines.join('\n')
}
