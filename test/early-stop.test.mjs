import test from 'node:test'
import assert from 'node:assert/strict'
import { COMPOSE2VA_KNOTS } from '../compose2va.js'
import {
  earlyStopEngineDisposition,
  earlyStopPageSupported,
  earlyStopPlanFor,
  earlyStopUsesReferenceAudio,
} from '../early-stop.js'

const omniVersion = {
  kind: 'omni',
  scheduleMode: 'sigma',
  params: { knots: COMPOSE2VA_KNOTS },
}

test('Draft video mode is available on First/Last, Reference, and EverWorld-Omni pages', () => {
  assert.equal(earlyStopPageSupported('fl'), true)
  assert.equal(earlyStopPageSupported('ref'), true)
  assert.equal(earlyStopPageSupported('omni'), true)
  for (const pageId of ['image', 'imgedit', 'repaint', 'remake', 'scene', 'upscale', 'long', '']) {
    assert.equal(earlyStopPageSupported(pageId), false, pageId)
  }
})

test('Omni plans six steps from its default sigma schedule', () => {
  assert.deepEqual(earlyStopPlanFor('omni', omniVersion), { supported: true, totalSteps: 6 })
})

test('Omni plans honour an explicit step schedule', () => {
  assert.deepEqual(earlyStopPlanFor('omni', {
    kind: 'omni',
    scheduleMode: 'steps',
    params: { steps: '10' },
  }), { supported: true, totalSteps: 10 })
})

test('existing single-clip plans keep their behaviour', () => {
  assert.deepEqual(earlyStopPlanFor('fl', { kind: 'pika' }), { supported: true, totalSteps: 6 })
  assert.deepEqual(earlyStopPlanFor('ref', { kind: 'pika' }), { supported: true, totalSteps: 6 })
  assert.deepEqual(earlyStopPlanFor('fl', {
    kind: 'standard',
    scheduleMode: 'sigma',
    params: { knots: '1.0, 0.9, 0.5, 0.0' },
  }), { supported: true, totalSteps: 3 })
  assert.deepEqual(earlyStopPlanFor('ref', {
    kind: 'standard',
    scheduleMode: 'steps',
    params: { steps: '8' },
  }), { supported: true, totalSteps: 8 })
})

test('unsupported pages, kinds, and invalid schedules have no plan', () => {
  const unsupported = { supported: false, totalSteps: 0 }
  assert.deepEqual(earlyStopPlanFor('image', { kind: 'image' }), unsupported)
  assert.deepEqual(earlyStopPlanFor('fl', { kind: 'dwd' }), unsupported)
  assert.deepEqual(earlyStopPlanFor('omni', { kind: 'standard', scheduleMode: 'sigma', params: { knots: COMPOSE2VA_KNOTS } }), unsupported)
  assert.deepEqual(earlyStopPlanFor('omni', { kind: 'omni', scheduleMode: 'steps', params: { steps: '1' } }), unsupported)
  assert.deepEqual(earlyStopPlanFor('omni', { kind: 'omni', scheduleMode: 'sigma', params: { knots: '1.0,0.0' } }), unsupported)
  assert.deepEqual(earlyStopPlanFor('omni', { kind: 'omni', scheduleMode: '', params: { steps: '8' } }), unsupported)
  assert.deepEqual(earlyStopPlanFor('fl', { kind: 'standard', scheduleMode: 'sigma', params: { knots: 'bad' } }), unsupported)
})

test('Reference audio rules apply to Reference and Omni pages', () => {
  assert.equal(earlyStopUsesReferenceAudio('ref'), true)
  assert.equal(earlyStopUsesReferenceAudio('omni'), true)
  assert.equal(earlyStopUsesReferenceAudio('fl'), false)
  assert.equal(earlyStopUsesReferenceAudio('image'), false)
})

test('Draft video mode only auto-stops an idle serve engine', () => {
  assert.equal(earlyStopEngineDisposition(), 'proceed')
  assert.equal(earlyStopEngineDisposition({ live: false, activeWork: false }), 'proceed')
  assert.equal(earlyStopEngineDisposition({ live: true }), 'stop')
  assert.equal(earlyStopEngineDisposition({ live: false, starting: true }), 'starting')
  assert.equal(earlyStopEngineDisposition({ live: true, starting: true }), 'starting')
  for (const input of [
    { live: false, starting: true, activeWork: true },
    { live: true, starting: true, activeWork: true },
    { live: true, activeWork: true },
    { live: false, activeWork: true },
  ]) {
    assert.equal(earlyStopEngineDisposition(input), 'busy')
  }
})
