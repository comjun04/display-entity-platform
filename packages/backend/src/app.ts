import { Hono, Context } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { rateLimiter } from 'hono-rate-limiter'
import { requestId } from 'hono/request-id'
import { nanoid } from 'nanoid'
import TTLCache from '@isaacs/ttlcache'

import {
  PlayerSkinQueryResult,
  ProfileLookupData,
  TextureValue,
  BackendAPIV1GetPlayerSkinResponse,
} from './types'
import { getConnInfoFn } from './platform-dependent'

const getConnInfo = await getConnInfoFn()
function getRemoteIp(c: Context) {
  if (
    typeof process.env.CLIENT_IP_HEADER === 'string' &&
    process.env.CLIENT_IP_HEADER.length > 0
  ) {
    // check client ip from header
    const value = c.req.header(process.env.CLIENT_IP_HEADER)
    if (value != null) {
      return value
    }
  }

  // fallback to remote.address
  return getConnInfo(c).remote.address
}

const cache = new TTLCache<string, BackendAPIV1GetPlayerSkinResponse>({
  ttl: 1000 * 60 * 10, // 10min
  updateAgeOnGet: true,
  checkAgeOnGet: true,
})

// Usernames are case-insensitive, and UUIDs can be supplied with hyphens.
function skinCacheKey(usernameOrUuid: string) {
  return usernameOrUuid.replaceAll('-', '').toLowerCase()
}

const app = new Hono()

app.use(
  requestId({
    generator: () => nanoid(32),
  }),
)
app.use(async (c, next) => {
  const clientIp = getRemoteIp(c)

  const origFn = logger((msg, ...rest) => {
    console.log(msg, { reqId: c.get('requestId'), remote: clientIp }, ...rest)
  })
  await origFn(c, next)
})

app.use(
  rateLimiter({
    windowMs: 60 * 1000,
    limit: 60, // 60 requests in 60 seconds (1 minute)
    standardHeaders: 'draft-6',
    keyGenerator: (c) => getConnInfo(c).remote.address!,
  }),
)

app.use(
  '/*',
  cors({
    origin: (process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((item) => item.trim()),
    allowMethods: ['GET'],
    maxAge: 3600,
  }),
)

app.get('/v1/skin/:usernameOrUuid', async (c) => {
  const { usernameOrUuid } = c.req.param()

  let type: 'username' | 'uuid'
  if (/^[a-z0-9_]{3,16}$/gi.test(usernameOrUuid)) {
    type = 'username'
  } else if (
    /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/gi.test(
      usernameOrUuid,
    )
  ) {
    type = 'uuid'
  } else {
    c.status(400)
    return c.json({ error: 'Invalid username or uuid' })
  }

  // try to get from cache
  const cachedSkin = cache.get(skinCacheKey(usernameOrUuid))
  if (cachedSkin != null) {
    return c.json(cachedSkin)
  }

  let uuid: string
  if (type === 'username') {
    const profileLookupResponse = await fetch(
      `https://api.minecraftservices.com/minecraft/profile/lookup/name/${usernameOrUuid}`,
    )
    if (profileLookupResponse.status === 404) {
      c.status(404)
      return c.json({ error: 'Player not found' })
    } else if (!profileLookupResponse.ok) {
      console.error(await profileLookupResponse.json())
      throw new Error('Unexpected')
    }

    const profileLookupData =
      (await profileLookupResponse.json()) as ProfileLookupData
    console.log(profileLookupData)
    uuid = profileLookupData.id
  } else {
    uuid = usernameOrUuid
  }

  uuid = uuid.replaceAll('-', '')

  const skinQueryResult = (await fetch(
    `https://sessionserver.mojang.com/session/minecraft/profile/${uuid}`,
  ).then((res) => res.json())) as PlayerSkinQueryResult
  const textureValue = JSON.parse(
    Buffer.from(skinQueryResult.properties[0].value, 'base64').toString(),
  ) as TextureValue

  const finalData = {
    id: skinQueryResult.id,
    name: skinQueryResult.name,
    skinUrl: textureValue.textures.SKIN?.url ?? null,
  } satisfies BackendAPIV1GetPlayerSkinResponse
  // cache both username and uuid
  cache.set(skinCacheKey(finalData.id), finalData)
  cache.set(skinCacheKey(finalData.name), finalData)

  return c.json({
    id: skinQueryResult.id,
    name: skinQueryResult.name,
    skinUrl: textureValue.textures.SKIN?.url ?? null,
  } satisfies BackendAPIV1GetPlayerSkinResponse)
})

export default app
