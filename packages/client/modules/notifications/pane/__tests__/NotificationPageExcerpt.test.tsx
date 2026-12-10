import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PreloadedQuery} from 'react-relay'
import type {NotificationPageExcerptQuery} from '../../../../__generated__/NotificationPageExcerptQuery.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import NotificationPageExcerpt from '../NotificationPageExcerpt'

type ExcerptResult = {ok: true; value: string | null} | {ok: false; errors: readonly unknown[]}

interface ExcerptQueryData {
  viewer: {
    notification: {
      __typename?: string
      page?: {content: string | null}
      excerpt?: ExcerptResult
    } | null
  }
}

let mockData: ExcerptQueryData
const mockExcerpt = {isLoading: false}
const mockRenderExcerpt = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  usePreloadedQuery: () => mockData
}))
jest.mock('../PagePreviewExcerpt', () => ({
  __esModule: true,
  default: ({markdown}: {markdown: string}) => {
    mockRenderExcerpt(markdown)
    if (mockExcerpt.isLoading) throw new Promise(() => {})
    return jest.requireActual('react').createElement('div', {'data-markdown': markdown})
  }
}))

jest.mock('../PageMentionExcerptBlocks', () => ({
  __esModule: true,
  default: ({markdown}: {markdown: string}) =>
    jest.requireActual('react').createElement('div', {'data-mention-markdown': markdown})
}))

const queryRef = {} as PreloadedQuery<NotificationPageExcerptQuery>
const excerptSpace = '<div class="mt-2 h-[22px]"></div>'

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockExcerpt.isLoading = false
  mockRenderExcerpt.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderExcerpt = async (data: ExcerptQueryData) => {
  mockData = data
  await act(async () => {
    root.render(<NotificationPageExcerpt queryRef={queryRef} />)
    await sleep(10)
  })
}

const excerptQueryDataWith = (content: string | null) => ({
  viewer: {notification: {page: {content}}}
})

test("shows the excerpt of the notification's Page", async () => {
  await renderExcerpt(excerptQueryDataWith('# Q4 plan\n\nGoals for Q4: ship it.'))
  expect(container.querySelector('[data-markdown]')!.getAttribute('data-markdown')).toBe(
    '# Q4 plan\n\nGoals for Q4: ship it.'
  )
})

test("holds one line of the excerpt's space while it loads", async () => {
  mockExcerpt.isLoading = true
  await renderExcerpt(excerptQueryDataWith('\n\nShip steps: freeze the branch.'))
  expect(container.innerHTML).toBe(excerptSpace)
})

test.each([
  {caseName: 'only a title', content: '# Q4 plan'},
  {caseName: 'a title and an empty line', content: '# Q4 plan\n\n'},
  {caseName: 'no title and no body', content: '\n\n'}
])('draws no space and loads no excerpt for a Page with $caseName', async ({content}) => {
  mockExcerpt.isLoading = true
  await renderExcerpt(excerptQueryDataWith(content))
  expect(container.innerHTML).toBe('')
  expect(mockRenderExcerpt).not.toHaveBeenCalled()
})

test.each([
  {caseName: 'the content is null', notification: {page: {content: null}}},
  {caseName: 'the notification is gone', notification: null}
])('draws nothing when $caseName', async ({notification}) => {
  await renderExcerpt({viewer: {notification}})
  expect(container.innerHTML).toBe('')
})

test.each(['NotifyPageAccessGranted', 'NotifyPageAccessRequested'])(
  'a %s notification still shows the excerpt of its Page',
  async (typeName) => {
    await renderExcerpt({
      viewer: {notification: {__typename: typeName, page: {content: '# Q4 plan\n\nShip it.'}}}
    })
    expect(container.querySelector('[data-markdown]')!.getAttribute('data-markdown')).toBe(
      '# Q4 plan\n\nShip it.'
    )
    expect(container.querySelector('[data-mention-markdown]')).toBeNull()
  }
)

test('a Page mention shows its excerpt', async () => {
  const excerpt = 'The platform lands in Now.\n\nTimeline retros: [@ id="u1" label="Jordan"] go.'
  await renderExcerpt({
    viewer: {notification: {__typename: 'NotifyPageMentioned', excerpt: {ok: true, value: excerpt}}}
  })
  expect(
    container.querySelector('[data-mention-markdown]')!.getAttribute('data-mention-markdown')
  ).toBe(excerpt)
  expect(mockRenderExcerpt).not.toHaveBeenCalled()
})

test('a Page mention whose mention was deleted says so', async () => {
  await renderExcerpt({
    viewer: {
      notification: {__typename: 'NotifyPageMentioned', excerpt: {ok: true, value: null}}
    }
  })
  expect(container.textContent).toBe('The mention was removed from this Page.')
  expect(container.querySelector('[data-mention-markdown]')).toBeNull()
})

test('a Page mention whose excerpt read was refused draws nothing', async () => {
  await renderExcerpt({
    viewer: {
      notification: {
        __typename: 'NotifyPageMentioned',
        excerpt: {ok: false, errors: [{extensions: {code: 'FORBIDDEN'}}]}
      }
    }
  })
  expect(container.innerHTML).toBe('')
})
