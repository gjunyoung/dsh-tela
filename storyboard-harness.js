// Tela Multi-Shot Storyboard helpers. Tela renders the `shots` array itself;
// this module only extracts and checks the authoring result before it is sent.
export const STORYBOARD_MAX_SHOTS = 64

function clean(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function findJsonEnd(text, start) {
  const stack = [text[start] === '{' ? '}' : ']']
  let inString = false
  let escape = false
  for (let index = start + 1; index < text.length; index += 1) {
    const character = text[index]
    if (inString) {
      if (escape) escape = false
      else if (character === '\\') escape = true
      else if (character === '"') inString = false
      continue
    }
    if (character === '"') inString = true
    else if (character === '{') stack.push('}')
    else if (character === '[') stack.push(']')
    else if (character === '}' || character === ']') {
      if (stack[stack.length - 1] !== character) return -1
      stack.pop()
      if (!stack.length) return index
    }
  }
  return -1
}

function findContainerJson(text) {
  let best = null
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] !== '{' && text[index] !== '[') continue
    const end = findJsonEnd(text, index)
    if (end < 0) continue
    try {
      const value = JSON.parse(text.slice(index, end + 1))
      if (value && typeof value === 'object') {
        const length = end - index + 1
        if (!best || length > best.length) best = { value, length }
        index = end
      }
    } catch { /* try the next container */ }
  }
  return best ? best.value : null
}

export function parseStoryboardJson(raw) {
  const source = String(raw || '').replace(/^\uFEFF/, '').trim()
  if (!source) return null
  const texts = []
  const fences = /```(?:json)?\s*([\s\S]*?)```/gi
  for (const match of source.matchAll(fences)) {
    const inner = match[1].trim()
    if (inner) texts.push(inner)
  }
  texts.push(source)
  for (const text of texts) {
    try {
      const value = JSON.parse(text)
      if (value && typeof value === 'object') return value
    } catch { /* try a container inside this text */ }
    const recovered = findContainerJson(text)
    if (recovered) return recovered
  }
  return null
}

export function validateStoryboardPlan(raw) {
  const root = Array.isArray(raw) ? { shots: raw } : raw
  const issues = []
  if (!isObject(root)) {
    return { ok: false, issues: ['response must be a JSON object with a shots array'], shots: [] }
  }
  const rawShots = Array.isArray(root.shots) ? root.shots : []
  if (!rawShots.length) issues.push('shots must contain at least one shot')
  if (rawShots.length > STORYBOARD_MAX_SHOTS) {
    issues.push('shots may contain at most ' + STORYBOARD_MAX_SHOTS + ' Tela storyboard entries')
  }
  const shots = []
  rawShots.forEach((item, index) => {
    const label = 'shot ' + (index + 1)
    if (!isObject(item)) {
      issues.push(label + ' must be an object')
      return
    }
    const prompt = clean(item.prompt)
    if (!prompt) issues.push(label + ' prompt must be a non-empty string')
    let seconds = item.seconds
    if ((seconds === undefined || seconds === null || seconds === '') && item.frames !== undefined) {
      const frames = Number(item.frames)
      if (Number.isFinite(frames) && frames > 0) seconds = frames / 24
    }
    const numericSeconds = Number(seconds)
    if (!Number.isFinite(numericSeconds) || numericSeconds <= 0) {
      issues.push(label + ' seconds must be a positive number')
    }
    const rawChain = item.chain !== undefined ? item.chain : item.continue
    let chain = true
    if (rawChain !== undefined) {
      if (typeof rawChain === 'boolean') chain = rawChain
      else if (rawChain === 'true' || rawChain === 'false') chain = rawChain === 'true'
      else issues.push(label + ' chain must be a boolean')
    }
    if (prompt && Number.isFinite(numericSeconds) && numericSeconds > 0) {
      shots.push({ prompt, seconds: numericSeconds, chain })
    }
  })
  return { ok: issues.length === 0, issues, shots }
}

export function validateStoryboardPromptFormats(shots, pipeline) {
  const isRef = pipeline === 'ref2va'
  const sections = isRef
    ? [
        'subject_definitions',
        'summary',
        'retention_analysis',
        'detailed_description',
        'overall_soundscape',
        'non_diegetic_music',
      ]
    : ['integrated_multimodal_description', 'overall_soundscape', 'non_diegetic_music']
  const issues = []
  shots.forEach((shot, index) => {
    const prompt = String(shot && shot.prompt || '')
    const label = 'shot ' + (index + 1)
    let cursor = -1
    for (const section of sections) {
      const at = prompt.indexOf(section + ':')
      if (at < 0) {
        issues.push(label + ' prompt is missing the ' + section + ': section')
        break
      }
      if (at <= cursor) {
        issues.push(label + ' prompt has the ' + section + ': section out of order')
        break
      }
      cursor = at
    }
    if (!/\[Shot 1\]/.test(prompt)) issues.push(label + ' prompt is missing [Shot 1]')
    if (/\[Shot (?:[2-9]|[1-9][0-9]+)\]/.test(prompt)) {
      issues.push(label + ' prompt contains internal cuts; Tela storyboard shots must be one continuous [Shot 1]')
    }
  })
  return issues
}

const DELIVERY_HEADING = /(?:模式路由|输出模式|输出格式|输出规范|输出双语|双语规范|双语输出|交付格式|交付规范|响应格式|响应模式|mode\s*routing|output\s+(?:mode|modes|format|formats|requirements)|response\s*(?:format|mode)|bilingual\s+(?:output|format|version)|Mode\s+[A-Z]\b)/i

// Expansion Skills may be written as full prompt-generation skills with
// delivery-mode sections (Mode A-J, bilingual duplicate outputs, Markdown
// contracts). The storyboard writer needs their creative guidance but its
// response format stays the Tela shots JSON. Drop only those layout sections.
export function sanitizeStoryboardStyleExtra(extra) {
  const text = String(extra || '').replace(/\r\n?/g, '\n')
  if (!text.trim()) return ''
  const lines = text.split('\n')
  const headings = []
  let fenced = false
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (/^\s*(?:```|~~~)/.test(line)) {
      fenced = !fenced
      continue
    }
    if (fenced) continue
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line)
    if (match) headings.push({ index, level: match[1].length, title: match[2] })
  }
  if (!headings.length) return text
  const ranges = []
  for (let headingIndex = 0; headingIndex < headings.length; headingIndex += 1) {
    const heading = headings[headingIndex]
    if (!DELIVERY_HEADING.test(heading.title)) continue
    let end = lines.length
    for (let next = headingIndex + 1; next < headings.length; next += 1) {
      if (headings[next].level <= heading.level) {
        end = headings[next].index
        break
      }
    }
    ranges.push([heading.index, end])
  }
  if (!ranges.length) return text
  ranges.sort((left, right) => left[0] - right[0])
  const merged = []
  for (const range of ranges) {
    const last = merged[merged.length - 1]
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1])
    else merged.push(range.slice())
  }
  const kept = []
  let cursor = 0
  for (const [start, end] of merged) {
    while (cursor < start) kept.push(lines[cursor++])
    cursor = Math.max(cursor, end)
  }
  while (cursor < lines.length) kept.push(lines[cursor++])
  return kept.join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}
