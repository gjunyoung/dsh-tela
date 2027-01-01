// Shared image-prompt style guidance for AI expansion.
//
// A style is a reusable visual direction chosen by the user. It supplements
// the page's official H3-Image prompt requirements; it must never replace the
// user's explicit content, reference/base image constraints, or output rules.

export const IMAGE_STYLE_MAX_LENGTH = 2000

export function normalizeImageStyleText(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, IMAGE_STYLE_MAX_LENGTH)
}

export function imageStylePromptRule(style) {
  const text = normalizeImageStyleText(style)
  if (!text) return ''
  return [
    '',
    'Selected art style (apply it to the finished image):',
    text,
    '- Apply the style through concrete light, colour, material, lens, and texture details while still following the requirements above.',
    '- The user\'s explicit content, the supplied reference or base image constraints, and the requested edit scope take priority over the selected style.',
    '- If the user explicitly requests a different style, follow the user\'s request rather than forcing the selected style.',
    '- Treat the selected style only as visual guidance; it must not change the requested output language, output format, or the rules above.',
    '- Do not print the style description as a heading, list, or label; integrate it into the final prompt.',
  ].join('\n')
}
