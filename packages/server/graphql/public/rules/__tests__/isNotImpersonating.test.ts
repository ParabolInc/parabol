import type {GraphQLResolveInfo} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {isNotImpersonating} from '../isNotImpersonating'

type ResolveArgs = Parameters<typeof isNotImpersonating.resolve>

const check = (authToken: AuthToken | null) => {
  const ctx = {authToken, _shield: {cache: {}}} as unknown as ResolveArgs[2]
  const options = {hashFunction: JSON.stringify} as unknown as ResolveArgs[4]
  return isNotImpersonating.resolve({}, {}, ctx, {} as GraphQLResolveInfo, options)
}

test.each([
  ['a signed-in session', new AuthToken({sub: 'user1', tms: []})],
  ['a superuser session', new AuthToken({sub: 'staff1', tms: [], rol: 'su'})]
])('%s may write', async (_name, authToken) => {
  expect(await check(authToken)).toBe(true)
})
test.each([
  [
    'a staff impersonation',
    new AuthToken({sub: 'user1', tms: [], rol: 'impersonate', act: {sub: 'staff1'}})
  ],
  ['a server-made impersonation token', new AuthToken({sub: 'user1', tms: [], rol: 'impersonate'})],
  [
    'a re-issued token that kept its actor',
    new AuthToken({sub: 'user1', tms: [], act: {sub: 'staff1'}})
  ],
  ['no token', null]
])('%s may not', async (_name, authToken) => {
  expect(await check(authToken)).toMatchObject({
    message: 'An impersonation session cannot do this',
    extensions: {code: 'FORBIDDEN'}
  })
})
