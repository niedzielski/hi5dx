import {once} from 'node:events'
import type {IncomingMessage, ServerResponse} from 'node:http'
import {context, realtime, reddit} from '@devvit/web/server'
import type {
  PartialJsonValue,
  TriggerResponse,
  UiResponse
} from '@devvit/web/shared'
import {
  type CursorUpdateRequest,
  type CursorUpdateResponse,
  Endpoint,
  type ErrorResponse
} from '../shared/api.ts'
import type {RealtimeMessage} from '../shared/realtime.ts'

export async function serverOnRequest(
  req: IncomingMessage,
  rsp: ServerResponse
): Promise<void> {
  try {
    await onRequest(req, rsp)
  } catch (err) {
    const msg = `server error; ${err instanceof Error ? err.stack : err}`
    console.error(msg)
    writeJSON<ErrorResponse>(500, {error: msg, status: 500}, rsp)
  }
}

async function onRequest(
  req: IncomingMessage,
  rsp: ServerResponse
): Promise<void> {
  const endpoint = req.url?.slice(1) as Endpoint | undefined

  let body: TriggerResponse | ErrorResponse
  switch (endpoint) {
    case Endpoint.CursorUpdate:
      body = await onCursorUpdate(req)
      break
    case Endpoint.OnMenuNewPost:
      body = await onMenuNewPost(req)
      break
    default:
      endpoint satisfies undefined
      body = {error: 'not found', status: 404}
      break
  }

  writeJSON<PartialJsonValue>('status' in body ? body.status : 200, body, rsp)
}

async function onCursorUpdate(
  req: IncomingMessage
): Promise<CursorUpdateResponse> {
  const msg = await readJSON<CursorUpdateRequest>(req)
  if (!context.postId) throw Error('no post ID')
  if (!context.userId) throw Error('no user ID')
  await realtime.send(context.postId, {
    t2: context.userId,
    type: 'CursorUpdate',
    uuid: msg.uuid,
    click: msg.click,
    x: msg.x,
    y: msg.y,
    rgb: msg.rgb
  } satisfies RealtimeMessage) // todofixme to take template
  return {}
}

async function onMenuNewPost(_req: IncomingMessage): Promise<UiResponse> {
  const post = await reddit.submitCustomPost({
    subredditName: context.subredditName,
    title: 'hi5 dx'
  })

  return {
    showToast: {text: `Post ${post.id} created.`, appearance: 'success'},
    navigateTo: post.url
  }
}

async function readJSON<T>(req: IncomingMessage): Promise<T> {
  const chunks: Uint8Array[] = []
  req.on('data', chunk => chunks.push(chunk))
  await once(req, 'end')
  return JSON.parse(`${Buffer.concat(chunks)}`)
}

function writeJSON<T extends PartialJsonValue>(
  status: number,
  json: Readonly<T>,
  rsp: ServerResponse
): void {
  const body = JSON.stringify(json)
  const len = Buffer.byteLength(body)
  rsp.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': len
  })
  rsp.end(body)
}
