import {connectRealtime, context, isRealtimeConnected} from '@devvit/web/client'
import {version} from '../../package.json'
import {type CursorUpdateRequest, Endpoint} from '../shared/api.ts'
import {lerp} from '../shared/math.ts'
import type {RealtimeMessage} from '../shared/realtime.ts'
import type {UUID} from '../shared/uuid.ts'
import type {XY} from '../shared/xy.ts'

type Cursor = {
  click: boolean
  invalid?: boolean
  color: number
  posting?: boolean
  updated: number
  uuid: UUID
  xy: {cur: XY; dst: XY}
}

const p1: Cursor = {
  xy: {cur: {x: -100, y: -100}, dst: {x: -100, y: -100}},
  click: false,
  color: Math.random() * 360,
  updated: 0,
  uuid: crypto.randomUUID()
}
console.log(`5dx v${version} ${context.userId} ${p1.uuid}`)

const cursors: {[uuid: UUID]: Cursor} = {[p1.uuid]: p1}

const canvas = document.querySelector('canvas')!
if (!canvas) throw Error('no canvas')

await connectRealtime<RealtimeMessage>({
  channel: context.postId,
  onConnect() {
    console.debug(`${context.userId} ${p1.uuid} connected`)
    p1.invalid = true
  },
  onDisconnect() {
    console.debug(`${context.userId} ${p1.uuid} disconnected`)
  },
  onMessage(msg) {
    if (msg.uuid === p1.uuid) return
    cursors[msg.uuid] = {
      xy: {
        cur: cursors[msg.uuid]?.xy.cur ?? {x: msg.x, y: msg.y},
        dst: {x: msg.x, y: msg.y}
      },
      click: msg.click,
      color: msg.color,
      updated: Date.now(),
      uuid: msg.uuid
    }
  }
})

addEventListener('pointerdown', ev => {
  p1.click = (ev.buttons & 1) === 1
  p1.invalid = true
})

addEventListener('pointerup', ev => {
  p1.click = (ev.buttons & 1) === 1
  p1.invalid = true
})

addEventListener('pointermove', ev => {
  p1.xy.cur.x = p1.xy.dst.x = ev.offsetX
  p1.xy.cur.y = p1.xy.dst.y = ev.offsetY
  p1.invalid = true
})

const ctx = canvas.getContext('2d')!
if (!ctx) throw Error('no context')

const hand = await loadImage('hand.png')

requestAnimationFrame(onFrame)

/** draw circle centered at xy. */
function drawCircle(
  c2d: CanvasRenderingContext2D,
  xy: Readonly<XY>,
  radius: number,
  fill: string
): void {
  c2d.beginPath()
  c2d.arc(xy.x, xy.y, radius, 0, 2 * Math.PI)
  c2d.closePath()
  if (fill) {
    c2d.fillStyle = fill
    c2d.fill()
  }
}

function drawCursor(
  c2d: CanvasRenderingContext2D,
  cursor: Readonly<Cursor>
): void {
  const x = cursor.xy.cur.x - hand.width / 8
  const y = cursor.xy.cur.y - hand.width / 8
  c2d.beginPath()
  c2d.drawImage(hand, x, y, hand.width / 4, hand.height / 4)

  c2d.globalCompositeOperation = 'hue'
  c2d.fillStyle = `hsl(${cursor.color}deg, 100%, 50%)`
  c2d.fillRect(x, y, hand.width / 4, hand.height / 4)
  c2d.globalCompositeOperation = 'source-over'

  c2d.closePath()
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(Error('no image'))
    img.src = url
  })
}

function onFrame(): void {
  requestAnimationFrame(onFrame)

  canvas.width = innerWidth
  canvas.height = innerHeight

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  for (const cursor of Object.values(cursors)) {
    drawCursor(ctx, cursor)
    if (cursor.uuid !== p1.uuid) {
      cursor.xy.cur.x = lerp(cursor.xy.cur.x, cursor.xy.dst.x, 0.1)
      cursor.xy.cur.y = lerp(cursor.xy.cur.y, cursor.xy.dst.y, 0.1)
    }
  }

  drawCircle(
    ctx,
    {x: canvas.width - 32, y: 32},
    16,
    isRealtimeConnected(context.postId) ? '#0f0' : '#f00'
  )

  if (p1.invalid && !p1.posting && Date.now() - p1.updated > 300)
    void postCursorUpdate()
}

async function postCursorUpdate(): Promise<void> {
  if (!p1.invalid || p1.posting) return

  const req: CursorUpdateRequest = {
    click: p1.click,
    color: p1.color,
    uuid: p1.uuid,
    x: p1.xy.dst.x,
    y: p1.xy.dst.y
  }
  p1.invalid = false
  p1.posting = true
  let rsp
  try {
    rsp = await fetch(Endpoint.CursorUpdate, {
      method: 'POST',
      body: JSON.stringify(req)
    })
  } finally {
    p1.posting = false
  }

  if (rsp?.ok) p1.updated = Date.now()
  else {
    console.error('cursor update nok')
    p1.invalid = true
  }

  // const json: CursorUpdateResponse = await rsp.json()
}
