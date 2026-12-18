import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {RouterProvider} from '@tanstack/react-router'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {WhatsNewCard_whatsNewEntry$key} from '../../../../__generated__/WhatsNewCard_whatsNewEntry.graphql'
import {createTestRouter, destroyTestRouters} from '../../../../routing/__tests__/testRouter'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import sleep from '../../../../utils/sleep'
import getNotificationRowElementId from '../../getNotificationRowElementId'
import WhatsNewCard from '../WhatsNewCard'

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))

const now = new Date('2026-12-03T12:00:00').getTime()
const whatsNewEntryId = 'WhatsNew:fixtureEntry'
const thumbnailUrl = 'https://example.com/embed-blocks.png'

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

interface RenderOptions {
  isSelected?: boolean
  isHeldRead?: boolean
  replace?: boolean
  initialSearch?: string
}

const renderCard = async ({
  isSelected = false,
  isHeldRead = false,
  replace = false,
  initialSearch = ''
}: RenderOptions = {}) => {
  const whatsNewEntry = {
    id: whatsNewEntryId,
    title: 'Embed blocks in Pages',
    body: [
      'Paste a Figma, Loom or YouTube link into any Page and it plays right there.',
      'Embeds keep their place when you move the block.'
    ],
    thumbnailUrl,
    createdAt: '2026-12-03T09:00:00'
  } as unknown as WhatsNewCard_whatsNewEntry$key
  const router = createTestRouter({
    routes: {
      '/inbox': (
        <WhatsNewCard
          whatsNewEntry={whatsNewEntry}
          isSelected={isSelected}
          isHeldRead={isHeldRead}
          now={now}
          replace={replace}
        />
      )
    },
    initialEntry: `/inbox${initialSearch}`
  })
  await act(async () => {
    root.render(<RouterProvider router={router} />)
    await sleep(10)
  })
  const card = container.querySelector('a')!
  return {router, card}
}

test('shows the kicker, title, first paragraph and thumbnail', async () => {
  const {card} = await renderCard()
  const paragraphTexts = Array.from(card.querySelectorAll('p')).map(({textContent}) => textContent)
  expect(paragraphTexts).toEqual([
    'What’s new · 3 hours ago',
    'Embed blocks in Pages',
    'Paste a Figma, Loom or YouTube link into any Page and it plays right there.'
  ])
  const thumbnail = card.querySelector('img')!
  expect(thumbnail.getAttribute('src')).toBe(thumbnailUrl)
  expect(thumbnail.getAttribute('alt')).toBe('')
})

test('links to the entry with whatsNew and clears the other selections', async () => {
  const {router, card} = await renderCard({initialSearch: '?notification=notification1&meeting=m1'})
  await act(async () => {
    card.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/inbox')
  expect(router.state.location.search).toEqual({whatsNew: whatsNewEntryId})
})

test('selecting a card replaces the current history entry when asked', async () => {
  const {router, card} = await renderCard({replace: true})
  await act(async () => {
    card.click()
    await sleep(10)
  })
  expect(router.history.length).toBe(1)
})

test('an unread card says Unread and shows the dot', async () => {
  const {card} = await renderCard()
  expect(card.firstElementChild!.textContent).toBe('Unread')
  expect(card.querySelector('.bg-rose-500')!.className).not.toContain('invisible')
})

test('a card read while open hides the dot', async () => {
  const {card} = await renderCard({isHeldRead: true})
  expect(card.textContent).not.toContain('Unread')
  expect(card.querySelector('.bg-rose-500')!.className.split(' ')).toContain('invisible')
})

test('a selected card is picked and current', async () => {
  const {card} = await renderCard({isSelected: true})
  expect(card.getAttribute('aria-current')).toBe('page')
})

test('its element id is the notification row id', async () => {
  const {card} = await renderCard()
  expect(card.id).toBe(getNotificationRowElementId(whatsNewEntryId))
})
