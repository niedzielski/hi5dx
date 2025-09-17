import {connectRealtime, context} from '@devvit/web/client'
import type {JsonValue} from '@devvit/web/shared'
import {version} from '../../package.json'
import {type CursorUpdateRequest, Endpoint} from '../shared/api.ts'
import type {RealtimeMessage} from '../shared/realtime.ts'
import type {UUID} from '../shared/uuid.ts'

const uuid = crypto.randomUUID() // to-do: t2-uuid
const rgb = crypto.randomUUID().slice(0, 6)
console.log(`5dx v${version} ${context.userId} ${uuid}`)

// await new Promise(resolve => addEventListener('load', resolve))

const canvas = document.querySelector('canvas')!
if (!canvas) throw Error('no canvas')

const fives: {
  [uuid: UUID]: {x: number; y: number; click: boolean; rgb: string}
} = {
  [uuid]: {x: -100, y: -100, click: false, rgb}
}

connectRealtime({
  channel: context.postId,
  onConnect() {
    console.debug(`${context.userId} ${uuid} connected`)
  },
  onDisconnect() {
    console.debug(`${context.userId} ${uuid} disconnected`)
  },
  onMessage(todofixme: JsonValue) {
    const msg = todofixme as RealtimeMessage
    if (msg.uuid === uuid) return
    fives[msg.uuid] = {x: msg.x, y: msg.y, click: msg.click, rgb: msg.rgb}
  }
})

addEventListener('pointerdown', async ev => {
  fives[uuid]!.click = (ev.buttons & 1) === 1
  await update()
})
addEventListener('pointerup', async ev => {
  fives[uuid]!.click = (ev.buttons & 1) === 1
  await update()
})

addEventListener('pointermove', async ev => {
  fives[uuid]!.x = ev.offsetX
  fives[uuid]!.y = ev.offsetY
  await update()
})

async function update(): Promise<void> {
  const req: CursorUpdateRequest = {
    x: fives[uuid]!.x,
    y: fives[uuid]!.y,
    click: fives[uuid]!.click,
    uuid,
    rgb
  }
  const rsp = await fetch(Endpoint.CursorUpdate, {
    method: 'POST',
    body: JSON.stringify(req)
  })
  if (!rsp.ok) console.error('cusor update nok')
  // const json: CursorUpdateResponse = await rsp.json()
}

const ctx = canvas.getContext('2d')!
if (!ctx) throw Error('no context')

// to-do: playtest isn't working.
// to-do: can't upload new app name.

const hand = await new Promise<HTMLImageElement>((resolve, reject) => {
  const img = new Image()
  img.onload = () => resolve(img)
  img.onerror = () => reject(new Error('no image'))
  img.src = 'hand.png'
})

function onFrame(): void {
  canvas.width = innerWidth
  canvas.height = innerHeight
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  for (const five of Object.values(fives)) {
    ctx.beginPath()
    ctx.fillStyle = `#${five.rgb}`
    ctx.roundRect(five.x, five.y, 50, 50, five.click ? 0 : 24)
    // ctx.globalCompositeOperation = 'destination-in'
    // ctx.globalCompositeOperation = 'source-in'
    console.log('draw')

    ctx.drawImage(
      hand,
      five.x - hand.width / 8,
      five.y - hand.width / 8,
      hand.width / 4,
      hand.height / 4
    )
    ctx.fill()
  }
  requestAnimationFrame(onFrame)
}
requestAnimationFrame(onFrame)
