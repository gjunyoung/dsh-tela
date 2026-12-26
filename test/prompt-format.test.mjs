import assert from 'node:assert/strict'
import test from 'node:test'
import { formatFl2vaTimeline } from '../prompt-format.js'

test('splits inline FL2VA timeline ranges onto separate lines', () => {
  const input = [
    'integrated_multimodal_description: [Shot 1] A woman waits under an awning. 0.00–4.00 s: She looks right. 4.00–9.00 s: A man walks in. 9.00–60.00 s: They face each other.',
    'overall_soundscape: Rain on the awning, distant traffic.',
    'non_diegetic_music: N/A',
  ].join('\n')
  assert.equal(formatFl2vaTimeline(input), [
    'integrated_multimodal_description: [Shot 1] A woman waits under an awning.',
    '  0.00–4.00 s: She looks right.',
    '  4.00–9.00 s: A man walks in.',
    '  9.00–60.00 s: They face each other.',
    'overall_soundscape: Rain on the awning, distant traffic.',
    'non_diegetic_music: N/A',
  ].join('\n'))
})

test('is idempotent and keeps already formatted timeline lines', () => {
  const input = [
    'integrated_multimodal_description: [Shot 1] A woman waits under an awning.',
    '  0.00–20.00 s: She watches the rain.',
    '  20.00–40.00 s: A man enters frame right.',
    '  40.00–60.00 s: They face each other.',
    'overall_soundscape: Rain on the awning.',
    'non_diegetic_music: N/A',
  ].join('\n')
  assert.equal(formatFl2vaTimeline(input), input)
  assert.equal(formatFl2vaTimeline(formatFl2vaTimeline(input)), input)
})

test('starts later shots on a new line without touching other sections', () => {
  const input = [
    'integrated_multimodal_description: [Shot 1] A woman waits under an awning. 0.00-5.00 s: She looks right. [Shot 2] At 00:05.000, A man walks in. 5.00–10.00 s: They see each other.',
    'overall_soundscape: Rain at 0.00–5.00 s.',
    'non_diegetic_music: N/A',
  ].join('\n')
  assert.equal(formatFl2vaTimeline(input), [
    'integrated_multimodal_description: [Shot 1] A woman waits under an awning.',
    '  0.00-5.00 s: She looks right.',
    '[Shot 2] At 00:05.000, A man walks in.',
    '  5.00–10.00 s: They see each other.',
    'overall_soundscape: Rain at 0.00–5.00 s.',
    'non_diegetic_music: N/A',
  ].join('\n'))
})

test('returns text unchanged when there is no integrated description', () => {
  const input = 'A short prompt with 0.00–5.00 s: nothing to format.'
  assert.equal(formatFl2vaTimeline(input), input)
  assert.equal(formatFl2vaTimeline(''), '')
})

test('formats timeline ranges beyond 60 seconds', () => {
  const input = 'integrated_multimodal_description: [Shot 1] A long take. 0.00–600.00 s: First part. 600.00–1440.00 s: Second part.\noverall_soundscape: Rain.'
  assert.equal(formatFl2vaTimeline(input), [
    'integrated_multimodal_description: [Shot 1] A long take.',
    '  0.00–600.00 s: First part.',
    '  600.00–1440.00 s: Second part.',
    'overall_soundscape: Rain.',
  ].join('\n'))
})
