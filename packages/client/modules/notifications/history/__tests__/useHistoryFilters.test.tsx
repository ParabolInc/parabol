import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import useHistoryFilters from '../useHistoryFilters'

let root: Root
let container: HTMLElement
let historyFilters: ReturnType<typeof useHistoryFilters>

const HistoryFiltersProbe = () => {
  historyFilters = useHistoryFilters()
  return null
}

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

const renderProbe = async (initialEntry: string) => {
  const router = createTestRouter({
    routes: {'/notifications/history': <HistoryFiltersProbe />},
    initialEntry
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  return {router}
}

const settle = (change: () => void) =>
  act(async () => {
    change()
    await sleep(10)
  })

test('reads the picked kind and id from the URL', async () => {
  await renderProbe('/notifications/history?about=team&teamId=t1')
  expect(historyFilters.scope).toEqual({kind: 'team', id: 't1'})
})

test('with nothing in the URL the scope is everything', async () => {
  await renderProbe('/notifications/history')
  expect(historyFilters.scope).toEqual({kind: 'all'})
})

test('refining replaces the entry, keeps the selection and drops every other kind’s id', async () => {
  const {router} = await renderProbe(
    '/notifications/history?meeting=e1&notification=n1&about=page&pageId=p1'
  )
  await settle(() => historyFilters.refineHistory({kind: 'team', id: 't1'}))
  expect(router.state.location.pathname).toBe('/notifications/history')
  expect(router.state.location.search).toEqual({
    meeting: 'e1',
    notification: 'n1',
    about: 'team',
    teamId: 't1'
  })
  expect(router.history.length).toBe(1)
  expect(historyFilters.scope).toEqual({kind: 'team', id: 't1'})
  await settle(() => historyFilters.refineHistory({kind: 'organization', id: null}))
  expect(router.state.location.search).toEqual({
    meeting: 'e1',
    notification: 'n1',
    about: 'organization'
  })
})

test('clearing the filters returns to everything and keeps the selection', async () => {
  const {router} = await renderProbe('/notifications/history?notification=n1&about=team&teamId=t1')
  await settle(() => historyFilters.clearHistoryFilters())
  expect(router.state.location.search).toEqual({notification: 'n1'})
  expect(router.history.length).toBe(1)
  expect(historyFilters.scope).toEqual({kind: 'all'})
})
