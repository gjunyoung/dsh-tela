// Build the Tela `options` entries for First/Last frame and Reference context windows.
// Tela's /v1/videos form forwards key=value entries from `options`; the
// window flags are not separate top-level form fields in Tela 0.5.x.
function badRequest(message) {
  return Object.assign(new Error(message), { statusCode: 400 })
}

function integerText(value, min, message) {
  const text = String(value === undefined || value === null ? '' : value).trim()
  if (!/^\d+$/.test(text)) throw badRequest(message)
  const number = Number(text)
  if (!Number.isSafeInteger(number) || number < min) throw badRequest(message)
  return number
}

function normalizeBlend(raw) {
  const parts = String(raw === undefined || raw === null ? '' : raw).trim().toLowerCase().split(':')
  const mode = parts[0]
  if (!mode || parts.length > 3) throw badRequest('窗口融合方式无效')
  if (mode === 'auto' || mode === 'average') {
    if (parts.length !== 1) throw badRequest('窗口融合方式无效')
    return mode
  }
  if (mode === 'pin') {
    if (parts.length === 1) return 'pin'
    const carry = parts[1]
    if (parts.length !== 2 || !carry) throw badRequest('窗口融合方式无效')
    if (carry !== 'full' && carry !== 'auto'
      && (!/^\d+$/.test(carry) || !Number.isSafeInteger(Number(carry)) || Number(carry) < 5)) {
      throw badRequest('窗口融合方式无效')
    }
    return 'pin:' + carry
  }
  if (mode === 'warmup') {
    if (parts.length === 1) return 'warmup'
    const steps = parts[1]
    if (!steps) throw badRequest('窗口融合方式无效')
    if (steps !== 'auto'
      && (!/^\d+$/.test(steps) || !Number.isSafeInteger(Number(steps)) || Number(steps) < 1)) {
      throw badRequest('窗口融合方式无效')
    }
    if (parts.length === 2) return 'warmup:' + steps
    const carry = parts[2]
    if (parts.length !== 3 || !carry) throw badRequest('窗口融合方式无效')
    if (carry !== 'auto'
      && (!/^\d+$/.test(carry) || !Number.isSafeInteger(Number(carry)) || Number(carry) < 5)) {
      throw badRequest('窗口融合方式无效')
    }
    return 'warmup:' + steps + ':' + carry
  }
  throw badRequest('窗口融合方式无效')
}

export function buildWindowOptionList(input) {
  if (!input || !input.windowEnabled) return []
  const page = String(input.page || '')
  if (page !== 'fl' && page !== 'ref' && page !== 'omni') {
    throw badRequest('自定义长视频分窗仅支持首尾帧、参考图或 EverWorld-Omni')
  }
  const frames = integerText(input.windowFrames, 1, '窗口帧数必须填写正整数')
  const overlap = integerText(input.windowOverlap, 0, '窗口重叠帧数必须填写非负整数')
  const blend = normalizeBlend(input.windowBlend === undefined || input.windowBlend === null
    ? 'auto' : input.windowBlend)
  const rope = String(input.windowRope === undefined || input.windowRope === null
    ? 'local' : input.windowRope).trim().toLowerCase() || 'local'
  if (rope !== 'local' && rope !== 'global') throw badRequest('窗口 RoPE 只能是 local 或 global')
  return [
    'window-frames=' + frames,
    'window-overlap=' + overlap,
    'window-blend=' + blend,
    'window-rope=' + rope,
  ]
}
