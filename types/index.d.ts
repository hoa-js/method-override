import type { HoaMiddleware } from 'hoa'

export interface OverrideMiddlewareOptions {
  allowedMethods?: string[]
  sources?: {
    query?: string | false
    form?: string | false
    header?: string | false
  }
}

export function methodOverride (options?: OverrideMiddlewareOptions): HoaMiddleware

export default methodOverride