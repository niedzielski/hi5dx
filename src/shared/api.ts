import type {UUID} from './uuid.ts'

export type ErrorResponse = {error: string; status: number}

export type CursorUpdateRequest = {
  click: boolean
  color: number
  uuid: UUID
  x: number
  y: number
}
export type CursorUpdateResponse = Record<never, never>

export type Endpoint = (typeof Endpoint)[keyof typeof Endpoint]
export const Endpoint = {
  CursorUpdate: 'api/cursor/update',
  OnMenuNewPost: 'internal/on/menu/new-post'
} as const
