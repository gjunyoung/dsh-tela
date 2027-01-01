import test from 'node:test'
import assert from 'node:assert/strict'
import { promptShotRules } from '../prompt-rules.js'

test('FL2VA shot rules allow multiple shots and keep the last-frame landing rule', () => {
  assert.deepEqual(promptShotRules('fl2va'), [
    '- You may use one or more shots.',
    '- When a last-frame reference is provided, it must be reached by the final [Shot N] at the end of the clip.',
    '- [Shot 1] has no timestamp.',
    '- For each later shot, start it with [Shot N] At MM:SS.mmm, ... (for example, [Shot 2] At 00:03.500, ...). Cut times must increase strictly and stay inside the clip duration.',
    '- Use only [Shot N] labels for shot changes; do not invent other shot labels.',
  ])
})

test('Ref2VA shot rules keep allowing one or more shots without the FL2VA last-frame rule', () => {
  assert.deepEqual(promptShotRules('ref2va'), [
    '- You may use one or more shots.',
    '- [Shot 1] has no timestamp.',
    '- For each later shot, start it with [Shot N] At MM:SS.mmm, ... (for example, [Shot 2] At 00:03.500, ...). Cut times must increase strictly and stay inside the clip duration.',
    '- Use only [Shot N] labels for shot changes; do not invent other shot labels.',
  ])
})
