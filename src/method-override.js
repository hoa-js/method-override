/**
 * Method Override Middleware for Hoa.
 *
 * Defaults to reading `_method` from query/form and `x-http-method-override` from headers,
 * and only applies when the original method is included in `allowedMethods`.
 * All sources and key names are configurable.
 */
const SUPPORTED_METHODS = [
  'ACL', 'BIND', 'CHECKOUT', 'CONNECT', 'COPY',
  'DELETE', 'GET', 'HEAD', 'LINK', 'LOCK',
  'M-SEARCH', 'MERGE', 'MKACTIVITY', 'MKCALENDAR', 'MKCOL',
  'MOVE', 'NOTIFY', 'OPTIONS', 'PATCH', 'POST',
  'PROPFIND', 'PROPPATCH', 'PURGE', 'PUT', 'QUERY',
  'REBIND', 'REPORT', 'SEARCH', 'SOURCE', 'SUBSCRIBE',
  'TRACE', 'UNBIND', 'UNLINK', 'UNLOCK', 'UNSUBSCRIBE'
]

/**
 * @param {Object} [options] - Middleware options.
 * @param {string[]} [options.allowedMethods] - List of original methods allowed to be overridden. Default ['POST'].
 * @param {{ query?: string|false, form?: string|false, header?: string|false }} [options.sources] - Key names for each source; pass false to disable a source.
 * @returns {import('hoa').HoaMiddleware}
 */
export function methodOverride (options = {}) {
  const allowedMethods = Array.isArray(options.allowedMethods) && options.allowedMethods.length > 0
    ? options.allowedMethods.map(m => String(m).toUpperCase())
    : ['POST']

  const sources = options.sources ?? {
    query: '_method',
    form: '_method',
    header: 'x-http-method-override'
  }

  return async function overrideMethod (ctx, next) {
    const originalMethod = ctx.req.method
    if (!allowedMethods.includes(originalMethod)) {
      return next()
    }

    let method // Target override method (upper-case)

    // Query parameter
    if (!method && sources.query) {
      const queryMethod = ctx.req.query?.[sources.query]
      if (typeof queryMethod === 'string') method = queryMethod.toUpperCase()
      else if (Array.isArray(queryMethod)) method = String(queryMethod[0] ?? '').toUpperCase()
    }

    // FormData (multipart/urlencoded); read via clone() to avoid consuming original stream
    if (!method && sources.form) {
      const type = ctx.req.type || ''
      const isForm = typeof type === 'string' && (
        type === 'multipart/form-data' ||
        type === 'application/x-www-form-urlencoded'
      )
      if (isForm) {
        try {
          const cloned = ctx.request.clone()
          const clonedForm = await cloned.formData()
          const formMethod = clonedForm.get(sources.form)
          if (typeof formMethod === 'string') method = formMethod.toUpperCase()
        } catch {
          // ignore parse errors
        }
      }
    }

    // Header
    if (!method && sources.header) {
      const headerMethod = ctx.req.get(sources.header)
      if (typeof headerMethod === 'string') method = headerMethod.toUpperCase()
    }

    if (method) {
      if (!SUPPORTED_METHODS.includes(method)) {
        ctx.throw(400, `Invalid override method: "${method}"`)
      }
      ctx.req.method = method
    }

    return next()
  }
}

export default methodOverride
