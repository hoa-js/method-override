## @hoajs/method-override

Method Override Middleware for Hoa.

## Installation

```bash
$ npm i @hoajs/method-override --save
```

## Quick Start

```js
import { Hoa } from 'hoa'
import { methodOverride } from '@hoajs/method-override'

const app = new Hoa()
app.use(methodOverride())

app.use(async (ctx) => {
  ctx.res.body = ctx.req.method
})

export default app
```

## Documentation

The documentation is available on [hoa-js.com](https://hoa-js.com/middleware/method-override.html)

## Test (100% coverage)

```sh
$ npm test
```

## License

MIT
