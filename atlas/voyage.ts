/** Serializable on purpose. No authors, commit text, file bodies or absolute paths. */
export type Entry = [path: string, bytes: number]
export type Frame = { files: Entry[]; id?: string; at?: number }
export type Voyage = { v: 1; name: string; frames: Frame[] }

export const MAX_FILES = 60_000
export const MAX_RECORDS = 300_000
export const MAX_INPUT = 32 * 1024 * 1024
const hidden = /^(?:\.git|\.svn|\.hg|node_modules|\.venv|__pycache__|dist|coverage|test-results|playwright-report|\.next|\.DS_Store|Thumbs\.db|\.env(?:\..*)?|\.npmrc|\.netrc|\.ssh|id_(?:rsa|ed25519)|.*\.(?:pem|p12|key|isles\.json))$/i
const controls = /[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u

export function safePath(path: string) {
  return typeof path === 'string' && path.length <= 768 && !controls.test(path)
    && !/[\\:]/.test(path) && path.split('/').every(s => s && s !== '.' && s !== '..' && !hidden.test(s))
}

export function safeSize(size: number) {
  return Number.isSafeInteger(size) && size >= 0 && size <= 2 ** 36
}

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('schema')
}

// Rebuild the value with an allowlist. Nothing else survives a round-trip.
export function readVoyage(value: unknown): Voyage {
  const data = value as Voyage
  check(data?.v === 1 && typeof data.name === 'string' && data.name.trim() &&
    data.name.length <= 160 && !controls.test(data.name))
  check(Array.isArray(data.frames) && data.frames.length > 0 && data.frames.length <= 64)
  let count = 0
  const frames = data.frames.map(frame => {
    check(Array.isArray(frame?.files))
    count += frame.files.length
    if (frame.files.length > MAX_FILES || count > MAX_RECORDS) throw new Error('limit')
    const paths = new Set<string>()
    const files = frame.files.map((entry): Entry => {
      check(Array.isArray(entry) && entry.length === 2)
      const [path, size] = entry
      check(safePath(path) && safeSize(size) && !paths.has(path))
      paths.add(path)
      return [path, size]
    })
    const out: Frame = { files }
    if (frame.id !== undefined) {
      check(typeof frame.id === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(frame.id))
      out.id = frame.id
    }
    if (frame.at !== undefined) {
      check(Number.isSafeInteger(frame.at) && frame.at >= 0 && frame.at <= 253402300799)
      out.at = frame.at
    }
    return out
  })
  if (!count) throw new Error('empty')
  return { v: 1, name: data.name, frames }
}

export function bytes(n: number) {
  const i = Math.min(5, Math.floor(Math.log(Math.max(1, n)) / Math.log(1024)))
  return (n / 1024 ** i).toFixed(i === 0 || n / 1024 ** i >= 10 ? 0 : 1) + ' ' + ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'][i]
}
