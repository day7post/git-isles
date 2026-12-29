export type Rect = { left: number; right: number; top: number; bottom: number }

export function clear(a: Rect, b: Rect) {
  return a.right+4 < b.left || a.left-4 > b.right || a.bottom+4 < b.top || a.top-4 > b.bottom
}

// Prefer the shoreline. When a tool or another name occupies it, move up the island.
export function label(x: number, y: number, w: number, h: number, viewport: Rect, taken: Rect[]) {
  if (x < viewport.left || x > viewport.right || y < 0 || y > viewport.bottom+10) return
  const left = Math.round(Math.min(viewport.right-w, Math.max(viewport.left,x-w/2)))
  for (let i=0; i<=3; i++) {
    const top = Math.round(y-h/2-i*(h+6))
    const box = { left, top, right:left+w, bottom:top+h }
    if (top >= viewport.top && box.bottom <= viewport.bottom && box.right <= viewport.right &&
      box.left >= viewport.left && taken.every(obstacle => clear(box,obstacle))) return box
  }
}
