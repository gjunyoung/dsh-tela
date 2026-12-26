// Layout-only cleanup for FL2VA prompt output. It keeps the model's wording
// intact and only puts each timeline range on its own line.
const BEAT_SOURCE =
  '(?:\\d+(?:\\.\\d+)?)\\s*s?\\s*[–—-]\\s*(?:\\d+(?:\\.\\d+)?)\\s*s\\s*:'
const BEAT_LINE_RE = new RegExp('^' + BEAT_SOURCE)
const SHOT_AT_LINE_RE = /^\[Shot\s+\d+\]\s+At\b/i
const BEAT_INLINE_RE = new RegExp('(\\S)[ \\t]+(' + BEAT_SOURCE + ')', 'g')
const SHOT_AT_INLINE_RE = /(\S)[ \t]+(\[Shot\s+\d+\]\s+At\b)/gi

export function formatFl2vaTimeline(value) {
  if (typeof value !== 'string' || !value) return value
  const text = value.replace(/\r\n?/g, '\n')
  const fieldMatch = /integrated_multimodal_description\s*:/.exec(text)
  if (!fieldMatch) return text

  const contentStart = fieldMatch.index + fieldMatch[0].length
  const rest = text.slice(contentStart)
  const nextField = /\n[ \t]*(?:overall_soundscape|non_diegetic_music)\s*:/.exec(rest)
  const contentEnd = nextField ? nextField.index : rest.length
  const before = text.slice(0, contentStart)
  const content = text.slice(contentStart, contentStart + contentEnd)
  const after = text.slice(contentStart + contentEnd)

  const lines = []
  for (const line of content.split('\n')) {
    const split = line
      .replace(BEAT_INLINE_RE, '$1\n  $2')
      .replace(SHOT_AT_INLINE_RE, '$1\n$2')
      .split('\n')
    lines.push(...split)
  }

  const formatted = lines.map((line) => {
    const trimmed = line.replace(/^[ \t]+/, '')
    if (BEAT_LINE_RE.test(trimmed)) return '  ' + trimmed.replace(/[ \t]+$/, '')
    if (SHOT_AT_LINE_RE.test(trimmed)) return trimmed.replace(/[ \t]+$/, '')
    return line.replace(/[ \t]+$/, '')
  }).join('\n')

  return before + formatted + after
}
