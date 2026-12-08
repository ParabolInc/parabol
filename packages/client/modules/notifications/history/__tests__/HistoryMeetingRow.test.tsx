import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {HistoryMeetingRow_timelineEvent$key} from '../../../../__generated__/HistoryMeetingRow_timelineEvent.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import HistoryMeetingRow from '../HistoryMeetingRow'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))

const now = new Date('2026-11-26T15:00:00').getTime()

const retroBoardEvent = {
  id: 'event1',
  createdAt: '2026-11-19T10:00:00',
  eventTeam: {name: 'C Team'},
  meeting: {
    name: 'Sprint 41 Retro',
    meetingType: 'retrospective',
    reflectionCount: 38,
    topicCount: 12,
    taskCount: 5
  }
}

const teamHealthEvent = {
  id: 'event2',
  createdAt: '2026-11-02T10:00:00',
  eventTeam: {name: 'C Team'},
  meeting: {name: 'Team Health · October', meetingType: 'teamHealth'}
}

let root: Root
let container: HTMLElement
let consoleError: jest.SpyInstance

beforeAll(() => {
  Object.assign(globalThis, {self: happyWindow})
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  try {
    await act(async () => root.unmount())
    destroyTestRouters()
    container.remove()
    expect(consoleError.mock.calls).toEqual([])
  } finally {
    consoleError.mockRestore()
  }
})

interface RenderOptions {
  timelineEvent?: object
  isSelected?: boolean
  initialSearch?: string
}

const renderRow = async ({
  timelineEvent = retroBoardEvent,
  isSelected = false,
  initialSearch = ''
}: RenderOptions = {}) => {
  const router = createTestRouter({
    routes: {
      '/notifications/history': (
        <HistoryMeetingRow
          timelineEvent={timelineEvent as unknown as HistoryMeetingRow_timelineEvent$key}
          isSelected={isSelected}
          now={now}
          replace
        />
      )
    },
    initialEntry: `/notifications/history${initialSearch}`
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const row = container.querySelector('a')!
  const textLines = Array.from(row.querySelectorAll('div'))
    .filter((element) => element.childElementCount === 0)
    .map(({textContent}) => textContent)
  return {router, row, textLines}
}

test("the retro board's row reads its title, place and counts", async () => {
  const {textLines} = await renderRow()
  expect(textLines).toEqual([
    'Sprint 41 Retro',
    'C Team · Retrospective · Nov 19',
    '38 reflections · 12 topics · 5 tasks'
  ])
})

test('a Team Health row has no counts line', async () => {
  const {textLines} = await renderRow({timelineEvent: teamHealthEvent})
  expect(textLines).toEqual(['Team Health · October', 'C Team · Team Health · Nov 2'])
})

test('the type tile is decorative, so the text carries the type', async () => {
  const {row} = await renderRow()
  const tile = row.querySelector('[aria-hidden]')!
  expect(tile.className).toContain('size-9')
  expect(tile.className).toContain('bg-grape-500')
})

test('the type tile draws its icon at 20 px', async () => {
  const {row} = await renderRow()
  const tile = row.querySelector('[aria-hidden]')!
  const icon = tile.firstElementChild!
  expect(icon.getAttribute('class')!.split(' ')).toContain('text-xl')
  expect(icon.getAttribute('class')!.split(' ')).not.toContain('text-base')
})

test('a selected row is marked current and picked, like a notification row', async () => {
  const {row} = await renderRow({isSelected: true})
  expect(row.getAttribute('aria-current')).toBe('page')
  expect(row.className).toContain('bg-surface-row-picked')
})

test('another row is not marked current', async () => {
  const {row} = await renderRow()
  expect(row.getAttribute('aria-current')).toBeNull()
  expect(row.className).toContain('hover:bg-surface-hover')
})

test('the row links to its meeting in History, dropping a selected notification', async () => {
  const {router, row} = await renderRow({initialSearch: '?notification=n1'})
  expect(row.getAttribute('href')).toBe('/notifications/history?meeting=event1')
  expect(row.id).toBe('notification-row-event1')
  await act(async () => {
    row.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications/history')
  expect(router.state.location.search).toEqual({meeting: 'event1'})
})
