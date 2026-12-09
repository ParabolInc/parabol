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
    imageUrl: thumbnailUrl,
    createdAt: '2026-12-03T09:00:00'
  } as unknown as WhatsNewCard_whatsNewEntry$key
  const router = createTestRouter({
    routes: {
      '/notifications': (
        <WhatsNewCard
          whatsNewEntry={whatsNewEntry}
          isSelected={isSelected}
          isHeldRead={isHeldRead}
          now={now}
          replace={replace}
        />
      )
    },
    initialEntry: `/notifications${initialSearch}`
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
  const [kicker, title, firstParagraph] = Array.from(card.querySelectorAll('p'))
  expect(kicker!.className.split(' ')).toEqual(
    expect.arrayContaining(['text-grape-600', 'dark:text-lilac-200', 'uppercase'])
  )
  expect(title!.className.split(' ')).toEqual(expect.arrayContaining(['truncate', 'font-semibold']))
  expect(firstParagraph!.className.split(' ')).toEqual(
    expect.arrayContaining(['line-clamp-2', 'text-fg-secondary'])
  )
  const thumbnail = card.querySelector('img')!
  expect(thumbnail.getAttribute('src')).toBe(thumbnailUrl)
  expect(thumbnail.getAttribute('alt')).toBe('')
})

test('the kicker leads with the sparkle, hidden from assistive technology', async () => {
  const {card} = await renderCard()
  const kicker = card.querySelector('p')!
  expect(kicker.className.split(' ')).toEqual(
    expect.arrayContaining(['flex', 'items-center', 'gap-1'])
  )
  const sparkle = kicker.firstElementChild!
  expect(sparkle.tagName.toLowerCase()).toBe('svg')
  expect(sparkle.getAttribute('aria-hidden')).toBe('true')
  expect(sparkle.getAttribute('class')!.split(' ')).toContain('size-3.5')
})

test('the body stacks its lines with a small gap and sets the card’s height', async () => {
  const {card} = await renderCard()
  const body = card.querySelector('p')!.parentElement!
  expect(body.className.split(' ')).toEqual(
    expect.arrayContaining(['flex', 'flex-col', 'gap-0.5', 'flex-1'])
  )
})

test('the thumbnail fills its column without sizing the card', async () => {
  const {card} = await renderCard()
  const thumbnail = card.querySelector('img')!
  expect(thumbnail.className.split(' ')).toEqual(
    expect.arrayContaining(['absolute', 'inset-0', 'size-full', 'object-cover'])
  )
  const thumbnailColumn = thumbnail.parentElement!
  expect(thumbnailColumn.parentElement).toBe(card)
  expect(thumbnailColumn.className.split(' ')).toEqual(
    expect.arrayContaining(['relative', 'w-26', 'shrink-0'])
  )
  expect(thumbnailColumn.children).toHaveLength(1)
})

test('links to the entry with whatsNew and clears the other selections', async () => {
  const {router, card} = await renderCard({initialSearch: '?notification=notification1&meeting=m1'})
  await act(async () => {
    card.click()
    await sleep(10)
  })
  expect(router.state.location.pathname).toBe('/notifications')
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
  expect(card.firstElementChild!.className).toBe('sr-only')
  expect(card.firstElementChild!.textContent).toBe('Unread')
  const dot = card.querySelector('.bg-rose-500')!
  expect(dot.className.split(' ')).toEqual(
    expect.arrayContaining(['absolute', 'top-3', 'right-29'])
  )
  expect(dot.className).not.toContain('invisible')
})

test('a card read while open hides the dot', async () => {
  const {card} = await renderCard({isHeldRead: true})
  expect(card.textContent).not.toContain('Unread')
  expect(card.querySelector('.bg-rose-500')!.className.split(' ')).toContain('invisible')
})

test('a selected card is picked and current', async () => {
  const {card} = await renderCard({isSelected: true})
  expect(card.getAttribute('aria-current')).toBe('page')
  expect(card.className.split(' ')).toEqual(
    expect.arrayContaining(['bg-surface-row-picked', 'border-hairline-strong'])
  )
  expect(card.className).not.toContain('hover:bg-surface-hover')
  expect(card.className.split(' ')).not.toContain('bg-surface-card')
})

test('another card is not current or picked, and answers a hover', async () => {
  const {card} = await renderCard()
  expect(card.getAttribute('aria-current')).toBeNull()
  expect(card.className).not.toContain('bg-surface-row-picked')
  expect(card.className.split(' ')).toEqual(
    expect.arrayContaining(['bg-surface-card', 'border-hairline', 'hover:bg-surface-hover'])
  )
})

test('its element id is the notification row id', async () => {
  const {card} = await renderCard()
  expect(card.id).toBe(getNotificationRowElementId(whatsNewEntryId))
})
