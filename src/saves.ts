import { tasks, newSave, progressionKey, write, safePoints, type Save } from './lore'
import { letters } from './moon'

const backupKey = progressionKey + '_checkpoint'
const mask = (v: unknown): v is string => typeof v === 'string' && /^[01]{81}$/.test(v)
const clean = (v: unknown, n: number) =>
  typeof v === 'string'
    ? letters(v.replace(/[\u0000-\u001f]/g, ' '))
        .slice(0, n)
        .join('')
    : ''
function route(candidate: unknown, final: boolean) {
  if (!Array.isArray(candidate) || candidate.length > 4) return []
  let last = 0
  for (let i = 0; i < candidate.length; i++) {
    const j = candidate[i]
    if (
      !Number.isInteger(j) ||
      Math.abs(j - last) > 1 ||
      j < (final ? -1 : -4) ||
      j > 1 ||
      (i === (final ? 2 : 1) && j === 0)
    )
      return []
    last = j
  }
  return [...candidate] as number[]
}
function normalize(raw: unknown, strict = false): Save | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const a = raw as Partial<Save>,
    s = newSave()
  if (!Number.isInteger(a.i) || !tasks[a.i!]) return null
  s.i = a.i!
  // Earlier builds can omit optional keys. Preserve a known good checkpoint
  // when a newer record is present but the player's text is corrupted.
  if (strict) {
    const valid = (v: unknown): boolean => {
      if (!v || typeof v !== 'object' || Array.isArray(v)) return false
      const copy = v as Record<string, unknown>
      return (
        ['wish', 'signed'].every((k) => !(k in copy) || typeof copy[k] === 'string') &&
        (!('print' in copy) || typeof copy.print === 'boolean')
      )
    }
    if (!valid(a) || (a.draftLetter != null && !valid(a.draftLetter))) return null
  }
  if (
    strict &&
    (!mask(a.mask) ||
      !a.mask.includes('1') ||
      !mask(a.draft) ||
      !Number.isInteger(a.stars) ||
      !Number.isInteger(a.stamps))
  )
    return null
  for (const k of ['stamps', 'stars', 'stamp', 'day'] as const) {
    const max = { stamps: 7, stars: 4095, stamp: 4, day: 1 }[k]
    const n = a[k]!
    if (Number.isInteger(n) && n >= 0 && n <= max) s[k] = n
    else if (strict) return null
  }
  if (s.stamp && !(s.stamp === 4 ? s.stars === 4095 : s.stamps & (1 << (s.stamp - 1)))) s.stamp = 0
  if (mask(a.mask) && a.mask.includes('1')) s.mask = a.mask
  s.draft = mask(a.draft) ? a.draft : s.mask
  for (const k of ['heard', 'print', 'bonus', 'landing', 'watched'] as const) s[k] = a[k] === true
  s.seen = s.i === 21
  if (s.i < 6 || s.stamps & 1) s.bonus = false
  s.wish = clean(a.wish, 36)
  s.signed = clean(a.signed, 12)
  const d = a.draftLetter
  if (d && typeof d === 'object')
    s.draftLetter = { wish: clean(d.wish, 36), signed: clean(d.signed, 12), print: d.print === true }
  for (const k of ['liftVanes', 'flags'] as const) {
    const turns = a[k]
    if (
      Array.isArray(turns) &&
      turns.length === s[k].length &&
      turns.every((v) => Number.isInteger(v) && v >= 0 && v <= 3)
    )
      s[k] = turns.slice()
  }
  const book = route(a.route, false),
    side = route(a.other, false),
    bridge = route(a.draftPath, true)
  if (s.i >= 7) {
    if (strict && book[3] !== 0) return null
    s.route = book[3] === 0 ? book : [0, -1, -1, 0]
  }
  if (s.i >= 6) {
    if (side[3] === -4 || s.stamps & 2) s.other = [-1, -2, -3, -4]
    s.seedPath = route(a.seedPath, false)
  }
  if (s.i >= 18) {
    if (strict && bridge[3] !== 0) return null
    s.draftPath = bridge[3] === 0 ? bridge : [0, -1, -1, 0]
    s.heard = true
  } else if (s.i === 17) s.half = route(a.half, true)
  const at = a.at
  if (
    Array.isArray(at) &&
    at.length === 3 &&
    at.every(Number.isFinite) &&
    Math.abs(at[0]) <= 134.36 &&
    Math.abs(at[2]) <= 99.33 &&
    at[1] >= -0.25 &&
    at[1] <= 56
  ) {
    s.at = [at[0], at[1], at[2]]
  } else if (s.i) s.at = [...safePoints[s.i]]
  if (Number.isFinite(a.yaw) && Math.abs(a.yaw!) < 1e7) s.yaw = a.yaw!
  return s
}
export function currentRecord() {
  try {
    return localStorage.getItem(progressionKey)
  } catch {
    // Distinguish temporarily blocked access from a genuinely empty record.
    return undefined
  }
}
export function loadGame() {
  let salvage: Save | null = null
  for (const key of [progressionKey, backupKey]) {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) continue
      const parsed = JSON.parse(raw)
      const s = normalize(parsed, true)
      if (s) return s
      salvage ??= normalize(parsed)
    } catch {}
  }
  return salvage ?? newSave()
}
// A broken or unavailable save must never prevent playing the standalone file.
export function storeGame(s: Save, checkpoint: boolean) {
  const ok = write(progressionKey, s)
  if (ok && checkpoint) write(backupKey, s)
  return ok
}
