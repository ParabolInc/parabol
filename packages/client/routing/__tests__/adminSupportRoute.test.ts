import {isNotFound, isRedirect} from '@tanstack/react-router'
import staffThreadViewQuery from '../../__generated__/StaffThreadViewQuery.graphql'
import supportInboxPageQuery from '../../__generated__/SupportInboxPageQuery.graphql'
import type {AuthToken} from '../../types/AuthToken'
import {adminSupportRoute, adminSupportThreadRoute} from '../routes/privateRoutes'

jest.mock('../routes/rootRoute', () => ({rootRoute: {}}))

type RouteFunction<RouteOption> = Extract<NonNullable<RouteOption>, (...args: never[]) => unknown>
type SupportRouteLoaderDeps = RouteFunction<typeof adminSupportRoute.options.loaderDeps>
type SupportRouteLoader = RouteFunction<typeof adminSupportRoute.options.loader>
type SupportThreadRouteLoader = RouteFunction<typeof adminSupportThreadRoute.options.loader>

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow)
  else Reflect.deleteProperty(globalThis, 'window')
})

const runBeforeLoad = (rol: AuthToken['rol'], isChatEnabled: boolean) => {
  Object.assign(globalThis, {window: {__ACTION__: {SUPPORT_CHAT_ENABLED: isChatEnabled}}})
  const {beforeLoad} = adminSupportRoute.options
  if (typeof beforeLoad !== 'function') throw new Error('adminSupportRoute has no beforeLoad')
  const beforeLoadOptions = {context: {atmosphere: {authObj: {rol, exp: Date.now() / 1000 + 60}}}}
  return () => (beforeLoad as (options: unknown) => void)(beforeLoadOptions)
}

const loadInbox = (load: jest.Mock, searchStr: string) => {
  const {loader} = adminSupportRoute.options
  if (typeof loader !== 'function') throw new Error('adminSupportRoute has no loader')
  const loaderContext = {
    context: {queryRefs: {load}},
    location: {searchStr}
  } as unknown as Parameters<SupportRouteLoader>[0]
  return loader(loaderContext)
}

const loadThread = (load: jest.Mock, threadId: string) => {
  const {loader} = adminSupportThreadRoute.options
  if (typeof loader !== 'function') throw new Error('adminSupportThreadRoute has no loader')
  const loaderContext = {
    context: {queryRefs: {load}},
    params: {threadId}
  } as unknown as Parameters<SupportThreadRouteLoader>[0]
  return loader(loaderContext)
}

test('a superuser with chat on stays', () => {
  expect(runBeforeLoad('su', true)).not.toThrow()
})

test.each([[null], ['impersonate']] as const)('a session with role %s goes to /meetings', (rol) => {
  try {
    runBeforeLoad(rol, true)()
    throw new Error('no redirect')
  } catch (error) {
    expect(isRedirect(error)).toBe(true)
    expect((error as {options: {to: string; replace: boolean}}).options).toMatchObject({
      to: '/meetings',
      replace: true
    })
  }
})

test('with chat off, even a superuser gets not found', () => {
  try {
    runBeforeLoad('su', false)()
    throw new Error('no notFound')
  } catch (error) {
    expect(isNotFound(error)).toBe(true)
  }
})

test('the inbox loads its query from the search, from the network every time', async () => {
  const load = jest.fn(async () => ({}))
  await loadInbox(load, '?filter=waitingOnUs&q=acme')
  expect(load).toHaveBeenCalledWith(
    supportInboxPageQuery,
    {filter: 'waitingOnUs', search: 'acme', first: 25},
    {fetchPolicy: 'network-only'}
  )
})

test('a thread loads its own query by id, from the network every time', async () => {
  const load = jest.fn(async () => ({}))
  await loadThread(load, 'supportThread:abc')
  expect(load).toHaveBeenCalledWith(
    staffThreadViewQuery,
    {threadId: 'supportThread:abc'},
    {fetchPolicy: 'network-only'}
  )
})

test('the inbox keeps its data while a thread opens, reloads only for a new search, and a search keeps the open thread', () => {
  const {loaderDeps, pendingMs, staleTime} = adminSupportRoute.options
  expect(staleTime).toBe(Number.POSITIVE_INFINITY)
  expect(pendingMs).toBe(Number.POSITIVE_INFINITY)
  if (typeof loaderDeps !== 'function') throw new Error('adminSupportRoute has no loaderDeps')
  const search = {filter: 'resolved', q: 'acme'}
  const loaderDepsContext = {search} as unknown as Parameters<SupportRouteLoaderDeps>[0]
  expect(loaderDeps(loaderDepsContext)).toEqual({search})
  expect(adminSupportThreadRoute.options.loaderDeps).toBeUndefined()
  expect(adminSupportThreadRoute.options.staleTime).toBe(Number.POSITIVE_INFINITY)
})
