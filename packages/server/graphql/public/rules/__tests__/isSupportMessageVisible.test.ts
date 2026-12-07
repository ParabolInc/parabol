import type {GraphQLResolveInfo} from 'graphql'
import AuthToken from '../../../../database/types/AuthToken'
import {isSupportMessageVisible} from '../isSupportMessageVisible'

type ResolveArgs = Parameters<typeof isSupportMessageVisible.resolve>

const check = (source: {id: number; isInternal: boolean}, authToken: AuthToken | null) => {
  const ctx = {authToken, _shield: {cache: {}}} as unknown as ResolveArgs[2]
  const options = {hashFunction: JSON.stringify} as unknown as ResolveArgs[4]
  return isSupportMessageVisible.resolve(source, {}, ctx, {} as GraphQLResolveInfo, options)
}

test.each([
  [
    'a public message, to a customer',
    {id: 1, isInternal: false},
    new AuthToken({sub: 'customer1', tms: []})
  ],
  [
    'an internal note, to a superuser',
    {id: 2, isInternal: true},
    new AuthToken({sub: 'staff1', tms: [], rol: 'su'})
  ]
])('%s is visible', async (_name, source, authToken) => {
  expect(await check(source, authToken)).toBe(true)
})

test.each([
  ['to a customer', new AuthToken({sub: 'customer1', tms: []})],
  [
    'to an impersonation session',
    new AuthToken({sub: 'customer1', tms: [], rol: 'impersonate', act: {sub: 'staff1'}})
  ],
  ['with no token', null]
])('an internal note %s is not found', async (_name, authToken) => {
  expect(await check({id: 3, isInternal: true}, authToken)).toMatchObject({
    message: 'Support message not found',
    extensions: {code: 'NOT_FOUND'}
  })
})
