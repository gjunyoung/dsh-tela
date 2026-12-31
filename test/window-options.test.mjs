import assert from 'node:assert/strict'
import test from 'node:test'
import { buildWindowOptionList } from '../window-options.js'

const base = {
  page: 'fl',
  windowEnabled: true,
  windowFrames: '124',
  windowOverlap: '22',
  windowBlend: 'warmup:4:5',
  windowRope: 'local',
}

test('builds the Tela options list for a custom window', () => {
  assert.deepEqual(buildWindowOptionList(base), [
    'window-frames=124',
    'window-overlap=22',
    'window-blend=warmup:4:5',
    'window-rope=local',
  ])
})

test('returns no window options when custom windowing is off', () => {
  assert.deepEqual(buildWindowOptionList({ page: 'fl', windowEnabled: false }), [])
  assert.deepEqual(buildWindowOptionList(null), [])
})

test('accepts the Reference page', () => {
  assert.deepEqual(buildWindowOptionList({ ...base, page: 'ref' }), [
    'window-frames=124',
    'window-overlap=22',
    'window-blend=warmup:4:5',
    'window-rope=local',
  ])
})

test('accepts the EverWorld-Omni page', () => {
  assert.deepEqual(buildWindowOptionList({ ...base, page: 'omni' }), [
    'window-frames=124',
    'window-overlap=22',
    'window-blend=warmup:4:5',
    'window-rope=local',
  ])
})

test('accepts the official blend variants', () => {
  for (const blend of ['auto', 'average', 'pin', 'pin:full', 'pin:auto', 'pin:9',
    'warmup', 'warmup:auto', 'warmup:4', 'warmup:4:5', 'warmup:auto:9']) {
    const options = buildWindowOptionList({ ...base, windowBlend: blend })
    assert.equal(options.find((entry) => entry.startsWith('window-blend=')), 'window-blend=' + blend, blend)
  }
})

test('rejects invalid window parameters', () => {
  for (const patch of [
    { page: 'image' },
    { windowFrames: '0' },
    { windowFrames: '17.5' },
    { windowOverlap: '-1' },
    { windowOverlap: '' },
    { windowBlend: 'auto:1' },
    { windowBlend: 'pin:4' },
    { windowBlend: 'warmup:0:5' },
    { windowBlend: 'warmup:4:4' },
    { windowBlend: 'average:full' },
    { windowBlend: 'invalid' },
    { windowRope: 'diagonal' },
  ]) {
    assert.throws(() => buildWindowOptionList({ ...base, ...patch }), (error) => error.statusCode === 400, JSON.stringify(patch))
  }
})
