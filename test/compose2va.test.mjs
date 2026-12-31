import test from 'node:test'
import assert from 'node:assert/strict'
import {
  COMPOSE2VA_KNOTS,
  COMPOSE2VA_MIN_TELA_VERSION,
  COMPOSE2VA_TURBO_PARAMS,
  compareVersions,
  compose2vaKeyframeLabelPlan,
  compose2vaPromptSystem,
  compose2vaPromptPipeline,
  compose2vaTelaVersionMessage,
  versionAtLeast,
} from '../compose2va.js'

test('Turbo defaults match the official EverWorld-Omni values', () => {
  assert.equal(COMPOSE2VA_KNOTS.split(',').length, 7)
  assert.equal(COMPOSE2VA_TURBO_PARAMS.sampler, 'lcm')
  assert.equal(COMPOSE2VA_TURBO_PARAMS.cfg, '1.0')
  assert.equal(COMPOSE2VA_TURBO_PARAMS.knots, COMPOSE2VA_KNOTS)
  assert.equal(COMPOSE2VA_TURBO_PARAMS.steps, undefined)
})

test('Tela version gate uses 0.6.2', () => {
  assert.equal(COMPOSE2VA_MIN_TELA_VERSION, '0.6.2')
  assert.equal(versionAtLeast('0.6.2', '0.6.2'), true)
  assert.equal(versionAtLeast('0.6.3', '0.6.2'), true)
  assert.equal(versionAtLeast('0.6.1', '0.6.2'), false)
  assert.equal(versionAtLeast('', '0.6.2'), false)
  assert.equal(compareVersions('0.10.0', '0.6.2'), 1)
})

test('Tela version gate message names the 0.6.2 minimum', () => {
  assert.equal(compose2vaTelaVersionMessage('0.6.2'), '')
  assert.equal(compose2vaTelaVersionMessage('0.6.3'), '')
  assert.match(compose2vaTelaVersionMessage('0.6.1'), /0\.6\.2/)
  assert.match(compose2vaTelaVersionMessage(''), /未知/)
})

test('keyframes are numbered after the image references', () => {
  assert.deepEqual(compose2vaKeyframeLabelPlan(2, true, false), {
    first: '<Picture 3>', last: '', pictureCount: 3,
  })
  assert.deepEqual(compose2vaKeyframeLabelPlan(1, true, true), {
    first: '<Picture 2>', last: '<Picture 3>', pictureCount: 3,
  })
  assert.deepEqual(compose2vaKeyframeLabelPlan(0, true, false), {
    first: '<Picture 1>', last: '', pictureCount: 1,
  })
  assert.deepEqual(compose2vaKeyframeLabelPlan(3, false, true), {
    first: '', last: '<Picture 4>', pictureCount: 4,
  })
})

test('Director prompt keeps the official framing and Tela numbering rules', () => {
  const prompt = compose2vaPromptSystem({ mode: 'expand', seconds: 5, withImages: true })
  assert.match(prompt, /3-5 sentences, under 120 words/)
  assert.match(prompt, /opening frame is already anchored by the engine as video frame 0/)
  assert.match(prompt, /Never call the opening frame <Picture 1>/)
  assert.match(prompt, /Reference images are <Picture 1>/)
  assert.match(prompt, /32 kHz stereo sound/)
  assert.match(prompt, /Attached images show/)
  assert.match(prompt, /no H3 six-section fields/i)
  assert.match(prompt, /requested clip duration is 5\.00 seconds/)
})

test('Tidy mode keeps user intent and forbids inventing detail', () => {
  const prompt = compose2vaPromptSystem({ mode: 'format', seconds: 0 })
  assert.match(prompt, /Restructure what the user already wrote/)
  assert.match(prompt, /Do NOT invent/)
  assert.match(prompt, /Return only the prompt/)
  assert.doesNotMatch(prompt, /Attached images show/)
})

test('expansion skill rules are appended', () => {
  const prompt = compose2vaPromptSystem({
    mode: 'expand', seconds: 5, expandedRules: ['Use a slow dolly move.'],
  })
  assert.match(prompt, /User expansion skill:/)
  assert.match(prompt, /- Use a slow dolly move\./)
})

test('all official Omni input forms map to the right prompt pipeline', () => {
  const first = '/tmp/first.png'
  const last = '/tmp/last.png'
  const ref = '/tmp/ref.png'
  const audio = '/tmp/voice.wav'
  // Four core modes: T2VA, I2VA, FL2VA, Ref2VA.
  assert.equal(compose2vaPromptPipeline({}), 'fl2va')
  assert.equal(compose2vaPromptPipeline({ first }), 'fl2va')
  assert.equal(compose2vaPromptPipeline({ first, last }), 'fl2va')
  assert.equal(compose2vaPromptPipeline({ refs: [ref] }), 'ref2va')
  assert.equal(compose2vaPromptPipeline({ refs: ['/tmp/motion.mp4'] }), 'ref2va')
  assert.equal(compose2vaPromptPipeline({ audios: [audio] }), 'ref2va')
  // Compose2VA and its voice variant (first frame + standalone audio).
  assert.equal(compose2vaPromptPipeline({ first, refs: [ref] }), 'compose2va')
  assert.equal(compose2vaPromptPipeline({ first, last, refs: [ref] }), 'compose2va')
  assert.equal(compose2vaPromptPipeline({ first, audios: [audio] }), 'compose2va')
  assert.equal(compose2vaPromptPipeline({ first, refs: [ref], audios: [audio] }), 'compose2va')
  // Tela also accepts these extras; the nearest prompt format applies.
  assert.equal(compose2vaPromptPipeline({ last }), 'fl2va')
  assert.equal(compose2vaPromptPipeline({ last, refs: [ref] }), 'ref2va')
  // Blank entries do not count as inputs.
  assert.equal(compose2vaPromptPipeline({ first: '  ', refs: ['', '  '], audios: [' '] }), 'fl2va')
})

test('blank expansion rules are ignored', () => {
  const prompt = compose2vaPromptSystem({ expandedRules: ['', '   ', 'Keep it simple.'] })
  assert.match(prompt, /User expansion skill:\n- Keep it simple\.$/)
})
