import assert from 'node:assert/strict'
import test from 'node:test'
import { sanitizeStoryboardStyleExtra } from '../storyboard-harness.js'

test('keeps creative guidance but drops delivery-mode sections', () => {
  const input = [
    '## Cinematography',
    'Use low-angle wide shots and motivated practical light.',
    '## 输出模式',
    'Mode A: return a Markdown table.',
    'Mode B: return bilingual duplicate prompts.',
    '## Continuity',
    'Keep the same wardrobe across shots.',
  ].join('\n')
  const output = sanitizeStoryboardStyleExtra(input)
  assert.match(output, /low-angle wide shots/)
  assert.match(output, /Keep the same wardrobe/)
  assert.doesNotMatch(output, /Mode A/)
  assert.doesNotMatch(output, /输出模式/)
})

test('leaves a plain style skill untrimmed', () => {
  assert.equal(sanitizeStoryboardStyleExtra('Keep it cinematic.'), 'Keep it cinematic.')
  assert.equal(sanitizeStoryboardStyleExtra(''), '')
})
