import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PreloadedQuery} from 'react-relay'
import type {NotificationPageExcerptQuery} from '../../../../__generated__/NotificationPageExcerptQuery.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationPageExcerpt from '../NotificationPageExcerpt'

interface ExcerptQueryData {
  viewer: {notification: {page?: {content: string | null}} | null}
}

let mockData: ExcerptQueryData

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  usePreloadedQuery: () => mockData
}))

const queryRef = {} as PreloadedQuery<NotificationPageExcerptQuery>

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderExcerpt = (data: ExcerptQueryData) => {
  mockData = data
  act(() => root.render(<NotificationPageExcerpt queryRef={queryRef} />))
}

test("shows the excerpt of the notification's Page", () => {
  renderExcerpt({
    viewer: {notification: {page: {content: '# Q4 plan\n\nGoals for Q4: ship it.'}}}
  })
  expect(container.querySelector('p')!.textContent).toBe('Goals for Q4: ship it.')
  expect(container.textContent).not.toContain('Q4 plan')
})

test.each([
  {caseName: 'the content is null', notification: {page: {content: null}}},
  {caseName: 'the notification is gone', notification: null}
])('draws nothing when $caseName', ({notification}) => {
  renderExcerpt({viewer: {notification}})
  expect(container.innerHTML).toBe('')
})
