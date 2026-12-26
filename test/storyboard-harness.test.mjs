import assert from 'node:assert/strict'
import test from 'node:test'
import {
  parseStoryboardJson,
  validateStoryboardPlan,
  validateStoryboardPromptFormats,
  STORYBOARD_MAX_SHOTS,
} from '../storyboard-harness.js'

test('parses a storyboard JSON wrapped in markdown and prose', () => {
  const raw = 'Here is the script:\n```json\n{"shots":[{"prompt":"A courtyard at dawn.","seconds":5}]}\n```'
  const parsed = parseStoryboardJson(raw)
  assert.equal(parsed.shots.length, 1)
})

test('validates a Tela storyboard plan and defaults chain', () => {
  const result = validateStoryboardPlan({
    shots: [
      { prompt: 'Leaf one', seconds: 5, chain: false },
      { prompt: 'Leaf two', seconds: 8.5 },
      { prompt: 'Leaf three', frames: 124 },
    ],
  })
  assert.equal(result.ok, true)
  assert.deepEqual(result.shots.map((shot) => shot.chain), [false, true, true])
  assert.ok(Math.abs(result.shots[2].seconds - 124 / 24) < 1e-9)
})

test('rejects empty and oversized storyboards', () => {
  assert.equal(validateStoryboardPlan({ shots: [] }).ok, false)
  const shots = Array.from({ length: STORYBOARD_MAX_SHOTS + 1 }, (_, index) => ({
    prompt: 'Leaf ' + (index + 1), seconds: 5,
  }))
  assert.equal(validateStoryboardPlan({ shots }).ok, false)
})

test('checks shot fields', () => {
  const result = validateStoryboardPlan({
    shots: [
      { prompt: ' ', seconds: 5 },
      { prompt: 'ok', seconds: 0 },
      { prompt: 'ok', seconds: 5, chain: 'maybe' },
    ],
  })
  assert.equal(result.ok, false)
  assert.equal(result.issues.length, 3)
  assert.equal(result.shots.length, 1)
})

test('accepts a top-level array', () => {
  assert.equal(validateStoryboardPlan([{ prompt: 'A leaf', seconds: 5 }]).ok, true)
})

test('checks the H3 sections for FL2VA storyboard shots', () => {
  const good = 'integrated_multimodal_description: [Shot 1] A courtyard.\noverall_soundscape: Wind.\nnon_diegetic_music: N/A'
  assert.deepEqual(validateStoryboardPromptFormats([{ prompt: good }], 'fl2va'), [])
  assert.match(validateStoryboardPromptFormats([{ prompt: 'A courtyard.' }], 'fl2va').join(';'), /integrated_multimodal_description/)
  assert.match(validateStoryboardPromptFormats([{ prompt: good.replace('A courtyard.', 'A courtyard.\n[Shot 2] A cut.') }], 'fl2va').join(';'), /internal cuts/)
})

test('checks all six H3 sections for Ref2VA storyboard shots', () => {
  const good = [
    'subject_definitions:', '<Subject 1>: A woman.', '',
    'summary:', '[reference generation] She reads.', '',
    'retention_analysis:', '<Subject 1> (throughout [Shot 1]): identity.', '',
    'detailed_description:', '[Shot 1] A medium shot, 0.00-5.00 s.', '',
    'overall_soundscape: Rain.', '',
    'non_diegetic_music: N/A',
  ].join('\n')
  assert.deepEqual(validateStoryboardPromptFormats([{ prompt: good }], 'ref2va'), [])
  assert.match(validateStoryboardPromptFormats([{ prompt: good.replace('retention_analysis:', '') }], 'ref2va').join(';'), /retention_analysis/)
})
