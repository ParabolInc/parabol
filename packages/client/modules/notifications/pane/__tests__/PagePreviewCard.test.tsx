import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Outlet, RouterProvider} from '@tanstack/react-router'
import {act, type ReactNode} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PagePreviewCard_page$key} from '../../../../__generated__/PagePreviewCard_page.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import accentTextLinkClassName from '../../../../ui/accentTextLinkClassName'
import {cn} from '../../../../ui/cn'
import sleep from '../../../../utils/sleep'
import PagePreviewCard from '../PagePreviewCard'
import paneObjectCardClassName from '../paneObjectCardClassName'

const mockSetNotificationStatus = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../mutations/useSetNotificationStatusMutation', () => ({
  __esModule: true,
  default: () => [mockSetNotificationStatus, false]
}))

const frozenNow = new Date('2026-12-04T12:00:00')

const q4PlanPage = {
  id: 'page:9',
  title: 'Q4 plan',
  updatedAt: '2026-12-02T12:00:00' as string | null,
  isDatabase: false,
  isSyncedBlock: false,
  team: {name: 'Alpha'},
  ancestors: []
}

let root: Root
let container: HTMLElement

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
  jest.useFakeTimers({
    now: frozenNow,
    doNotFake: ['setImmediate', 'queueMicrotask', 'nextTick'],
    advanceTimers: true
  })
})

afterAll(async () => {
  jest.useRealTimers()
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockSetNotificationStatus.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  destroyTestRouters()
  container.remove()
})

interface RenderCardOptions {
  page?: typeof q4PlanPage
  loadPage?: jest.Mock
  aside?: ReactNode
  dateText?: string
  showsTitle?: boolean
}

const renderCard = async ({
  page = q4PlanPage,
  loadPage = jest.fn(async () => null),
  aside = <span>Can edit</span>,
  dateText,
  showsTitle
}: RenderCardOptions = {}) => {
  const router = createTestRouter({
    routes: {'/notifications': null, '/pages/$pageSlug': null},
    rootComponent: () => (
      <>
        <PagePreviewCard
          page={page as unknown as PagePreviewCard_page$key}
          aside={aside}
          dateText={dateText}
          showsTitle={showsTitle}
        >
          <p>Excerpt slot</p>
        </PagePreviewCard>
        <Outlet />
      </>
    ),
    initialEntry: '/notifications',
    loaders: {'/pages/$pageSlug': loadPage}
  })
  router.update({defaultPreload: 'intent', defaultPreloadDelay: 0})
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const card = container.firstElementChild!
  const [crumbRow, body, foot] = Array.from(card.children)
  return {router, card, crumbRow: crumbRow!, body: body!, foot: foot!}
}

const openPageLink = () => container.querySelector('a')!

const click = async (element: HTMLElement) => {
  await act(async () => {
    element.click()
    await sleep(10)
  })
}

test('draws the breadcrumb, the aside, the title and the excerpt slot', async () => {
  const {card, crumbRow, body} = await renderCard()
  expect(card.className).toContain(paneObjectCardClassName)
  expect(card.className.split(' ')).toContain('overflow-hidden')
  expect(card.children).toHaveLength(3)
  expect(crumbRow.className.split(' ')).toEqual(
    expect.arrayContaining(['justify-between', 'border-b', 'border-hairline', 'text-xs'])
  )
  expect(crumbRow.firstElementChild!.textContent).toBe('Alpha / Q4 plan')
  const aside = crumbRow.lastElementChild!
  expect(aside.textContent).toBe('Can edit')
  expect(aside.className.split(' ')).toEqual(expect.arrayContaining(['flex', 'shrink-0']))
  const title = body.querySelector('h4')!
  expect(title.textContent).toBe('Q4 plan')
  expect(title.className.split(' ')).toEqual(
    expect.arrayContaining(['m-0', 'font-semibold', 'text-fg-primary'])
  )
  expect(title.nextElementSibling!.textContent).toBe('Excerpt slot')
})

test('showsTitle={false} leaves out the title and keeps the breadcrumb, the excerpt and the footer', async () => {
  const {card, crumbRow, body, foot} = await renderCard({showsTitle: false})
  expect(card.children).toHaveLength(3)
  expect(body.querySelector('h4')).toBeNull()
  expect(body.textContent).toBe('Excerpt slot')
  expect(crumbRow.firstElementChild!.textContent).toBe('Alpha / Q4 plan')
  expect(foot.textContent).toBe('Edited 2 days ago · Open page')
})

test('says when it was last edited and links to the Page without preloading', async () => {
  const loadPage = jest.fn(async () => null)
  const {router, foot} = await renderCard({loadPage})
  expect(foot.textContent).toBe('Edited 2 days ago · Open page')
  expect(foot.className.split(' ')).toEqual(
    expect.arrayContaining(['border-t', 'border-hairline', 'text-fg-muted', 'text-xs'])
  )
  const link = openPageLink()
  expect(link.getAttribute('href')).toBe('/pages/q4-plan-9')
  expect(link.className.split(' ')).toEqual(
    expect.arrayContaining([
      'font-semibold',
      'text-accent-strong',
      'focus-visible:outline-accent-strong',
      'hover:underline',
      'text-xs'
    ])
  )
  expect(link.className).toContain(cn(accentTextLinkClassName, 'text-xs'))

  await act(async () => {
    link.dispatchEvent(new MouseEvent('mouseover', {bubbles: true}))
    link.focus()
    link.dispatchEvent(new Event('touchstart', {bubbles: true}))
    await sleep(50)
  })
  expect(loadPage).not.toHaveBeenCalled()

  await click(link)
  expect(loadPage).toHaveBeenCalledTimes(1)
  expect(router.state.location.pathname).toBe('/pages/q4-plan-9')
})

test('says just now for a fresh edit', async () => {
  const {foot} = await renderCard({page: {...q4PlanPage, updatedAt: '2026-12-04T11:59:40'}})
  expect(foot.textContent).toBe('Edited just now · Open page')
})

test('shows the given date text in place of the edited time', async () => {
  const {foot} = await renderCard({dateText: 'Created Nov 19'})
  expect(foot.textContent).toBe('Created Nov 19 · Open page')
})

test('shows the given date text even when the Page has no edited time', async () => {
  const {foot} = await renderCard({
    page: {...q4PlanPage, updatedAt: null},
    dateText: 'Created Nov 19'
  })
  expect(foot.textContent).toBe('Created Nov 19 · Open page')
})

test('leaves out the edited time when there is none', async () => {
  const {foot} = await renderCard({page: {...q4PlanPage, updatedAt: null}})
  expect(foot.textContent).toBe('Open page')
})

test('reads <Untitled> for a Page with no title and still links to it', async () => {
  const {body} = await renderCard({page: {...q4PlanPage, title: ''}})
  expect(body.querySelector('h4')!.textContent).toBe('<Untitled>')
  expect(openPageLink().getAttribute('href')).toBe('/pages/9')
})

test('the Open page link marks nothing', async () => {
  const {router} = await renderCard()
  await click(openPageLink())
  expect(router.state.location.pathname).toBe('/pages/q4-plan-9')
  expect(mockSetNotificationStatus).not.toHaveBeenCalled()
})

test('names an unnamed synced block Synced block', async () => {
  const {crumbRow, body} = await renderCard({
    page: {...q4PlanPage, title: '', isSyncedBlock: true}
  })
  expect(body.querySelector('h4')!.textContent).toBe('Synced block')
  expect(crumbRow.firstElementChild!.textContent).toBe('Alpha / Synced block')
})

test("hides the aside's box when the aside draws nothing", async () => {
  const DrawsNothing = () => null
  const {crumbRow} = await renderCard({aside: <DrawsNothing />})
  const asideBox = crumbRow.lastElementChild!
  expect(crumbRow.children).toHaveLength(2)
  expect(asideBox.childNodes).toHaveLength(0)
  expect(asideBox.className.split(' ')).toContain('empty:hidden')
})
