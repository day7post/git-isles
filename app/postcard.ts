import { fileCount, islandCount, LOGO } from './ui.ts'
import type { Context } from './inspect.ts'

/** A printable, local-only keepsake. Do not put any individual filenames on the print. */
export async function postcard(image: HTMLCanvasElement, ctx: Context) {
  const canvas = document.createElement('canvas')
  const width = image.width, h = image.height
  const u = Math.max(0.65,Math.min(width/940,h/500))
  const pad = Math.round(u*18)
  canvas.width = width+2*pad
  canvas.height = h+pad+Math.round(102*u)
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fffaf0'
  c.fillRect(0,0,canvas.width,canvas.height)
  c.drawImage(image,pad,pad)
  c.translate(pad,pad+h)
  c.scale(u,u)
  const w = width/u
  const logo = new Image()
  logo.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(LOGO.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" '))
  await logo.decode()
  c.drawImage(logo,0,21,54,54)
  c.fillStyle = '#18394c'
  c.font = '800 24px Jakarta, sans-serif'
  const name = ctx.data.name
  c.fillText(name.length>54 ? name.slice(0,51)+'…' : name,70,44,w-284)
  c.font = '600 15px Jakarta, sans-serif'
  c.fillStyle = '#4a6879'
  const rev = ctx.data.frames[ctx.index]
  const note = [islandCount(ctx.state.towns.filter(t=>t.count).length),fileCount(ctx.state.count),
    rev.id?.slice(0,7),rev.at ? new Date(rev.at*1000).toISOString().slice(0,10) : null].filter(Boolean)
  c.fillText(note.join('   /   '),70,70,w-266)
  c.translate(w-79,50)
  c.rotate(-0.075)
  c.lineWidth = 2.3
  c.strokeStyle = '#df552e'
  c.fillStyle = '#df552e'
  c.beginPath()
  c.roundRect(-68,-25,136,50,10)
  c.stroke()
  c.font = '800 24px Jakarta, sans-serif'
  c.textAlign = 'center'
  c.fillText('GitIsles',0,8)
  for (let i=-1; i<=1; i++) {
    c.beginPath()
    const y = i*10
    c.moveTo(-123,y)
    c.bezierCurveTo(-107,y-12,-97,y+11,-82,y)
    c.stroke()
  }
  return new Promise<Blob>((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('export'))))
}
