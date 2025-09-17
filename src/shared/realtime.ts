import type {T2} from '@devvit/web/shared'
import type {UUID} from './uuid.ts'

export type RealtimeMessage = {
  t2: T2
  uuid: UUID
  type: 'CursorUpdate'
  x: number
  y: number
  click: boolean
  rgb: string
}
