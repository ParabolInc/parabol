import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {NotificationScopeInput} from '../../../../__generated__/HistoryRouteQuery.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import HistoryRoute from '../HistoryRoute'

const mockLoader: {scope: NotificationScopeInput | null} = {scope: null}

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  getRouteApi: () => ({
    useLoaderData: () => ({queryRef: {}}),
    useLoaderDeps: () => ({scope: mockLoader.scope})
  })
}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  usePreloadedQuery: () => ({viewer: {}})
}))
jest.mock('../../../../routing/useQueryRefLease', () => ({__esModule: true, default: jest.fn()}))
jest.mock('../HistoryPage', () => ({
  __esModule: true,
  default: ({loadedScope}: {loadedScope: NotificationScopeInput | null}) => {
    const urlSearch = jest
      .requireActual('../../useNotificationsSearchStr')
      .default('/notifications/history')
    return (
      <>
        <span data-loaded-scope>{JSON.stringify(loadedScope)}</span>
        <span data-url-search>{urlSearch}</span>
      </>
    )
  }
}))

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

const renderRouteAt = async (initialEntry: string, loadedScope: NotificationScopeInput | null) => {
  mockLoader.scope = loadedScope
  const router = createTestRouter({
    routes: {'/notifications/history': <HistoryRoute />},
    initialEntry
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
}

const getLoadedScope = () => container.querySelector('[data-loaded-scope]')!.textContent
const getUrlSearch = () => container.querySelector('[data-url-search]')!.textContent

test('hands HistoryPage the scope its loader loaded, not the scope the URL asks for', async () => {
  await renderRouteAt('/notifications/history?about=team&teamId=t2', {teamIds: ['t1']})
  expect(getUrlSearch()).toBe('?about=team&teamId=t2')
  expect(getLoadedScope()).toBe('{"teamIds":["t1"]}')
})

test('with everything loaded it hands HistoryPage no scope, whatever the URL asks for', async () => {
  await renderRouteAt('/notifications/history?about=page&pageId=p1', null)
  expect(getUrlSearch()).toBe('?about=page&pageId=p1')
  expect(getLoadedScope()).toBe('null')
})
