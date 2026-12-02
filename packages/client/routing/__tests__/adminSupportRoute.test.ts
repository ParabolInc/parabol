import {isNotFound, isRedirect} from '@tanstack/react-router'
import staffThreadViewQuery from '../../__generated__/StaffThreadViewQuery.graphql'
import supportInboxPageQuery from '../../__generated__/SupportInboxPageQuery.graphql'
import {adminSupportRoute, adminSupportThreadRoute} from '../routes/privateRoutes'

jest.mock('../routes/rootRoute', () => ({rootRoute: {}}))

type LoaderOptions = {
  context: unknown
  location: {searchStr: string}
  params: Record<string, string>
}

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow)
  else Reflect.deleteProperty(globalThis, 'window')
})

const runBeforeLoad = (rol: 'su' | 'impersonate' | null, isChatEnabled: boolean) => {
  Object.assign(globalThis, {window: {__ACTION__: {SUPPORT_CHAT_ENABLED: isChatEnabled}}})
  const {beforeLoad} = adminSupportRoute.options
  if (typeof beforeLoad !== 'function') throw new Error('adminSupportRoute has no beforeLoad')
  const beforeLoadOptions = {context: {atmosphere: {authObj: {rol, exp: Date.now() / 1000 + 60}}}}
  return () => (beforeLoad as (options: unknown) => void)(beforeLoadOptions)
}

const callLoader = async (
  route: {options: {loader?: unknown}},
  context: unknown,
  {searchStr = '', params = {}}: {searchStr?: string; params?: Record<string, string>} = {}
) => {
  const {loader} = route.options
  if (typeof loader !== 'function') throw new Error('route has no loader')
  const loaderOptions: LoaderOptions = {context, location: {searchStr}, params}
  return (loader as (options: LoaderOptions) => Promise<unknown>)(loaderOptions)
}

test('a superuser with chat on stays', () => {
  expect(runBeforeLoad('su', true)).not.toThrow()
})

test.each([[null], ['impersonate']])('a session with role %s goes to /meetings', (rol) => {
  try {
    runBeforeLoad(rol as 'impersonate' | null, true)()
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
  await callLoader(
    adminSupportRoute,
    {queryRefs: {load}},
    {searchStr: '?filter=waitingOnUs&q=acme'}
  )
  expect(load).toHaveBeenCalledWith(
    supportInboxPageQuery,
    {filter: 'waitingOnUs', search: 'acme', first: 25},
    {fetchPolicy: 'network-only'}
  )
})

test('a thread loads its own query by id, from the network every time', async () => {
  const load = jest.fn(async () => ({}))
  await callLoader(
    adminSupportThreadRoute,
    {queryRefs: {load}},
    {params: {threadId: 'supportThread:abc'}}
  )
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
  expect((loaderDeps as (options: unknown) => unknown)({search})).toEqual({search})
  expect(adminSupportThreadRoute.options.loaderDeps).toBeUndefined()
  expect(adminSupportThreadRoute.options.staleTime).toBe(Number.POSITIVE_INFINITY)
})
