import { Hoa } from 'hoa'
import methodOverride, { methodOverride as namedMethodOverride } from '../src/method-override.js'

describe('Method Override middleware for Hoa', () => {
  it('exports both default and named functions', () => {
    expect(typeof methodOverride).toBe('function')
    expect(typeof namedMethodOverride).toBe('function')
  })

  it('overrides method from query string on POST', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/?_method=DELETE', { method: 'POST' }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('DELETE')
  })

  it('does not override on GET by default', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/?_method=DELETE', { method: 'GET' }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('GET')
  })

  it('query array picks first value', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/?_method=put&_method=patch', { method: 'POST' }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('PUT')
  })

  it('query array first element undefined falls through and uses header', async () => {
    const app = new Hoa()
    // Force internal _query to simulate [undefined] first element
    app.use(async (ctx, next) => { ctx.req._query = { _method: [undefined] }; await next() })
    app.use(methodOverride())
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/', {
      method: 'POST',
      headers: { 'x-http-method-override': 'PUT' }
    }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('PUT')
  })

  it('overrides method via header on POST', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/', {
      method: 'POST',
      headers: { 'x-http-method-override': 'PUT' }
    }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('PUT')
  })

  it('overrides method via header on GET when allowedMethods include GET', async () => {
    const app = new Hoa()
    app.use(methodOverride({ allowedMethods: ['get'] }))
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/', {
      method: 'GET',
      headers: { 'x-http-method-override': 'PATCH' }
    }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('PATCH')
  })

  it('overrides from application/x-www-form-urlencoded and keeps body readable', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => {
      const fd = await ctx.req.formData()
      ctx.res.body = JSON.stringify({
        method: ctx.req.method,
        form: { name: fd.get('name'), _method: fd.get('_method') }
      })
    })

    const body = new URLSearchParams({ name: 'alice', _method: 'patch' }).toString()
    const res = await app.fetch(new Request('http://localhost/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.method).toBe('PATCH')
    expect(json.form).toEqual({ name: 'alice', _method: 'patch' })
  })

  it('overrides from multipart/form-data', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => {
      const fd = await ctx.req.formData()
      ctx.res.body = JSON.stringify({
        method: ctx.req.method,
        form: { name: fd.get('name'), _method: fd.get('_method') }
      })
    })

    const fd = new FormData()
    fd.append('name', 'bob')
    fd.append('_method', 'delete')
    const res = await app.fetch(new Request('http://localhost/', { method: 'POST', body: fd }))
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.method).toBe('DELETE')
    expect(json.form).toEqual({ name: 'bob', _method: 'delete' })
  })

  it('header is ignored when disabled via sources', async () => {
    const app = new Hoa()
    app.use(methodOverride({ sources: { query: false, form: false, header: false } }))
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/', {
      method: 'POST',
      headers: { 'x-http-method-override': 'PUT' }
    }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('POST')
  })

  it('custom sources names work and query takes precedence over header', async () => {
    const app = new Hoa()
    app.use(methodOverride({ sources: { query: 'm', form: 'm', header: 'x-override' } }))
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/?m=put', {
      method: 'POST',
      headers: { 'x-override': 'PATCH' }
    }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('PUT')
  })

  it('invalid override method yields 400', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/', {
      method: 'POST',
      headers: { 'x-http-method-override': 'FOO' }
    }))
    expect(res.status).toBe(400)
    const text = await res.text()
    expect(text.includes('Invalid override method')).toBe(true)
  })

  it('non-form content-type does not parse form and falls back to header', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', 'x-http-method-override': 'DELETE' },
      body: '_method=patch'
    }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('DELETE')
  })

  it('does not override when form has no _method key', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const body = new URLSearchParams({ name: 'carol' }).toString()
    const res = await app.fetch(new Request('http://localhost/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('POST')
  })

  it('does not override when no query/form/header provided', async () => {
    const app = new Hoa()
    app.use(methodOverride())
    app.use(async (ctx) => { ctx.res.body = ctx.req.method })

    const res = await app.fetch(new Request('http://localhost/', { method: 'POST' }))
    expect(res.status).toBe(200)
    expect(await res.text()).toBe('POST')
  })
})
