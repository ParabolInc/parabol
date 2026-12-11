import '../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act, StrictMode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {
  commitMutation as commitMutationReal,
  loadQuery,
  RelayEnvironmentProvider
} from 'react-relay'
import {type GraphQLResponse, Observable} from 'relay-runtime'
import pageEntryQuery, {type PageEntryQuery} from '../../../__generated__/PageEntryQuery.graphql'
import type Atmosphere from '../../../Atmosphere'
import {IsAuthenticatedProvider} from '../../../components/IsAuthenticatedProvider'
import PrivateRoutes from '../../../components/PrivateRoutes'
import {createTestRouter, destroyTestRouters} from '../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../utils/sleep'
import {PageEntry} from '../PageEntry'

jest.mock('babel-plugin-relay/macro', () => ({
  __esModule: true,
  default: (strings: TemplateStringsArray) => {
    const [, name] = strings.join('').match(/(?:fragment|query|mutation|subscription)\s+(\w+)/)!
    return jest.requireActual(`../../../__generated__/${name}.graphql`).default
  }
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitMutation: jest.fn(() => ({dispose: () => {}}))
}))
jest.mock('../../../components/SignedInRoutes', () => ({
  __esModule: true,
  default: () => {
    const {Outlet} = jest.requireActual('@tanstack/react-router')
    return <Outlet />
  }
}))
// The real page's public header signs in the same way
jest.mock('../Page', () => ({
  __esModule: true,
  default: () => {
    const {useSignInAndReturn} = jest.requireActual('../../../hooks/useSignInAndReturn')
    const signIn = useSignInAndReturn()
    return <button data-page onClick={signIn} />
  }
}))
jest.mock('../PageNoAccess', () => ({PageNoAccess: () => <div data-page-no-access />}))

const commitMutation = jest.mocked(commitMutationReal)

const encodeTokenPart = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url')
const readableToken = `${encodeTokenPart({alg: 'none', typ: 'JWT'})}.${encodeTokenPart({
  sub: 'user1',
  jti: 'session1',
  tms: [],
  iat: Math.floor(Date.now() / 1000),
  exp: Math.floor(Date.now() / 1000) + 3600
})}.`

const makePageEntryResponse = (pageId: string): GraphQLResponse => ({
  data: {
    viewer: {id: 'user1', organizations: [], preferredName: 'Ana', highestTier: 'starter'},
    public: {
      id: 'public',
      page: {
        id: pageId,
        title: 'Roadmap',
        team: null,
        ancestors: [],
        deletedAt: null,
        deletedByUser: null,
        access: {viewer: 'owner', public: 'viewer'},
        deletedBy: null,
        isSyncedBlock: false,
        ancestorIds: [],
        isDatabase: false,
        linkedPages: []
      }
    }
  }
})

let root: Root
let container: HTMLElement
let atmosphere: Atmosphere
let renderErrors: unknown[]
let pageEntryRequestCount: number

beforeAll(() => {
  Object.assign(globalThis, {
    self: happyWindow,
    indexedDB: {databases: async () => [], deleteDatabase: () => {}}
  })
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  // a stand-in, so the sign-out's redirect doesn't navigate happy-dom away from the rendered page
  const {protocol, host, hostname, pathname, origin, href} = new URL(
    'https://parabol.test/pages/roadmap-1'
  )
  Object.defineProperty(happyWindow, 'location', {
    value: {protocol, host, hostname, pathname, origin, href},
    configurable: true
  })
  commitMutation.mockImplementation((_environment, {onCompleted}) => {
    Promise.resolve().then(() => onCompleted?.({}, null))
    return {dispose: () => {}}
  })
  container = document.createElement('div')
  document.body.appendChild(container)
  renderErrors = []
  const recordError = (error: unknown) => renderErrors.push(error)
  root = createRoot(container, {onCaughtError: recordError, onUncaughtError: recordError})
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

// Atmosphere's store outlives each instance, so every test opens a page of its own
const openPage = async (variables: {pageId: string; isSignedIn: boolean}) => {
  document.cookie = variables.isSignedIn
    ? `authToken=${readableToken}`
    : 'authToken=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  const {default: AtmosphereClass} = await import('../../../Atmosphere')
  atmosphere = new AtmosphereClass()
  pageEntryRequestCount = 0
  atmosphere.fetchFunction = () => {
    pageEntryRequestCount++
    return Observable.from(makePageEntryResponse(variables.pageId))
  }
  const queryRef = loadQuery<PageEntryQuery>(atmosphere, pageEntryQuery, variables)
  await queryRef.source?.toPromise()
  const router = createTestRouter({
    routes: {
      '/': <div data-sign-in />,
      '/pages/$pageSlug': <PageEntry queryRef={queryRef} pageId={variables.pageId} />
    },
    rootComponent: PrivateRoutes,
    initialEntry: '/pages/roadmap-1'
  })
  await act(async () => {
    root.render(
      <StrictMode>
        <RelayEnvironmentProvider environment={atmosphere}>
          <IsAuthenticatedProvider>
            <RouterProvider router={router} />
          </IsAuthenticatedProvider>
        </RelayEnvironmentProvider>
      </StrictMode>
    )
    await sleep(10)
  })
}

test('a page stays on screen while a signed-out tab waits to leave', async () => {
  await openPage({pageId: 'page:1', isSignedIn: true})
  expect(container.querySelector('[data-page]')).not.toBeNull()

  await act(async () => {
    atmosphere.invalidateSession('You’ve been logged out from another device')
    await sleep(1100)
  })

  expect(renderErrors).toEqual([])
  expect(atmosphere.authObj).toBeNull()
  expect(container.querySelector('[data-page]')).not.toBeNull()
  expect(window.location.href).toBe('/')
})

test('signing in from a public page loads its access again', async () => {
  const variables = {pageId: 'page:2', isSignedIn: false}
  await openPage(variables)

  await act(async () => {
    container.querySelector<HTMLButtonElement>('[data-page]')!.click()
    await sleep(10)
  })
  await loadQuery<PageEntryQuery>(atmosphere, pageEntryQuery, variables).source?.toPromise()

  expect(renderErrors).toEqual([])
  expect(container.querySelector('[data-sign-in]')).not.toBeNull()
  expect(pageEntryRequestCount).toBe(2)
})
