import {request as requestHttp} from 'node:http'
import {request as requestHttps} from 'node:https'
import {HOST, PROTOCOL, signUp} from './common'

const requestAsset = (partialPath: string, cookie?: string) =>
  fetch(`${PROTOCOL}://${HOST}/assets/${partialPath}`, {
    headers: cookie ? {cookie} : {},
    redirect: 'manual'
  })

const requestRawAsset = (rawPartialPath: string, cookie: string) =>
  new Promise<{status: number; location: string | undefined}>((resolve, reject) => {
    const request = PROTOCOL === 'https' ? requestHttps : requestHttp
    const [hostname, port] = HOST.split(':')
    request({hostname, port, path: `/assets/${rawPartialPath}`, headers: {cookie}}, (res) => {
      res.resume()
      resolve({status: res.statusCode!, location: res.headers.location})
    })
      .on('error', reject)
      .end()
  })

test('Redirects to an asset the viewer owns', async () => {
  const {userId, cookie} = await signUp()
  const res = await requestAsset(`User/${userId}/assets/abc.png`, cookie)
  expect(res.status).toBe(307)
  expect(res.headers.get('Location')).toContain(`User/${userId}/assets/abc.png`)
})

test('Refuses an encoded path that climbs into another org', async () => {
  const [attacker, victim] = await Promise.all([signUp(), signUp()])
  const climb = encodeURIComponent(`../../../Organization/${victim.orgId}/assets/abc.png`)
  const res = await requestAsset(`User/${attacker.userId}/assets/${climb}`, attacker.cookie)
  expect(res.status).toBe(404)
  expect(res.headers.get('Location')).toBeNull()
})

test('Refuses an encoded climb out of a public asset type without a sign-in', async () => {
  const {orgId} = await signUp()
  const climb = encodeURIComponent(`../../../Organization/${orgId}/assets/abc.png`)
  const res = await requestAsset(`Organization/${orgId}/picture/${climb}`)
  expect(res.status).toBe(404)
  expect(res.headers.get('Location')).toBeNull()
})

test('Redirects the owner to their asset when the browser escapes their user id', async () => {
  const {userId, cookie} = await signUp()
  expect(userId).toContain('|')
  const res = await requestAsset(`User/${encodeURIComponent(userId)}/assets/abc.png`, cookie)
  expect(res.status).toBe(307)
  expect(res.headers.get('Location')).toContain(`User/${userId}/assets/abc.png`)
})

test('Gives another user the placeholder for an escaped user id', async () => {
  const [owner, other] = await Promise.all([signUp(), signUp()])
  const res = await requestAsset(
    `User/${encodeURIComponent(owner.userId)}/assets/abc.png`,
    other.cookie
  )
  expect(res.status).toBe(200)
  expect(res.headers.get('content-type')).toBe('image/png')
  expect(res.headers.get('Location')).toBeNull()
})

test.each([
  ['a climb', '%2e%2e'],
  ['a slash', 'local%2Fx'],
  ['a backslash', 'local%5Cx'],
  ['a malformed escape', '%E0%A4%A']
])('Refuses a scope code holding %s', async (_label, scopeCode) => {
  const {cookie} = await signUp()
  const res = await requestRawAsset(`User/${scopeCode}/assets/abc.png`, cookie)
  expect(res.status).toBe(404)
  expect(res.location).toBeUndefined()
})

test('Refuses a scope code holding a NUL before it reaches the asset route', async () => {
  const {cookie} = await signUp()
  const res = await requestRawAsset('User/local%00x/assets/abc.png', cookie)
  expect(res.status).toBe(400)
  expect(res.location).toBeUndefined()
})
