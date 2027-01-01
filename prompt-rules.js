// Shared shot/timing rules for the H3 prompt-writing system prompts.

export function promptShotRules(pipeline) {
  const lines = ['- You may use one or more shots.']
  if (pipeline === 'fl2va') {
    lines.push('- When a last-frame reference is provided, it must be reached by the final [Shot N] at the end of the clip.')
  }
  lines.push(
    '- [Shot 1] has no timestamp.',
    '- For each later shot, start it with [Shot N] At MM:SS.mmm, ... (for example, [Shot 2] At 00:03.500, ...). Cut times must increase strictly and stay inside the clip duration.',
    '- Use only [Shot N] labels for shot changes; do not invent other shot labels.',
  )
  return lines
}
