import type {T2} from '@devvit/web/shared'
import type {UUID} from './uuid.ts'

export type RealtimeMessage = {
  click: boolean
  color: number
  t2: T2
  type: 'CursorUpdate'
  uuid: UUID
  x: number
  y: number
}
