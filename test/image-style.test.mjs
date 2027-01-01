import test from 'node:test'
import assert from 'node:assert/strict'
import {
  IMAGE_STYLE_MAX_LENGTH,
  imageStylePromptRule,
  normalizeImageStyleText,
} from '../image-style.js'

test('image style rule is omitted when no style is selected', () => {
  assert.equal(imageStylePromptRule(''), '')
  assert.equal(imageStylePromptRule('   \n '), '')
  assert.equal(imageStylePromptRule(undefined), '')
})

test('image style rule adds the style as subordinate visual guidance', () => {
  const rule = imageStylePromptRule('水彩画风：保留纸张纹理与柔和的边缘晕染')
  assert.match(rule, /水彩画风：保留纸张纹理与柔和的边缘晕染/)
  assert.match(rule, /light, colour, material, lens, and texture/)
  assert.match(rule, /reference or base image constraints/)
  assert.match(rule, /explicitly requests a different style/)
  assert.match(rule, /only as visual guidance/)
  assert.match(rule, /requested output language, output format/)
  assert.match(rule, /Do not print the style description/)
})

test('image style text is trimmed, newline-normalized, and bounded', () => {
  assert.equal(normalizeImageStyleText('  a\r\nb  '), 'a\nb')
  const long = 'x'.repeat(IMAGE_STYLE_MAX_LENGTH + 50)
  assert.equal(normalizeImageStyleText(long), 'x'.repeat(IMAGE_STYLE_MAX_LENGTH))
})
