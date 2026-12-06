import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import NotificationPaneKeyValueList from '../NotificationPaneKeyValueList'
import paneListClassName from '../paneListClassName'
import paneObjectCardClassName from '../paneObjectCardClassName'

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

test('lists each name with its value', () => {
  act(() =>
    root.render(
      <NotificationPaneKeyValueList
        rows={[
          {key: 'team1', name: 'C Team', value: 'Joined just now'},
          {key: 'team2', name: 'Platform', value: 'Joined 2 minutes ago'}
        ]}
      />
    )
  )
  const list = container.querySelector('ul')!
  expect(list.className).toBe(paneListClassName)
  expect(list.className).toContain('divide-y divide-hairline')
  expect(list.className).toContain(paneObjectCardClassName)
  const rows = Array.from(list.children)
  expect(rows.map((row) => row.tagName)).toEqual(['LI', 'LI'])
  expect(rows.map((row) => Array.from(row.children).map(({textContent}) => textContent))).toEqual([
    ['C Team', 'Joined just now'],
    ['Platform', 'Joined 2 minutes ago']
  ])
  const [firstRow] = rows
  expect(firstRow!.className).toBe('flex justify-between gap-4 px-4 py-2.5 text-sm')
  const [name, value] = Array.from(firstRow!.children)
  expect(name!.className).toBe('wrap-break-word min-w-0 text-fg-secondary')
  expect(value!.className).toBe('shrink-0 font-semibold text-fg-primary')
})
