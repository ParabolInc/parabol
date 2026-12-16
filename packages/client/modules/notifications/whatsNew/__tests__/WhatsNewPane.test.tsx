import '../../../../tiptap/extensions/__tests__/installHappyDom'
import type {WhatsNewPane_whatsNewEntry$key} from '../../../../__generated__/WhatsNewPane_whatsNewEntry.graphql'
import {meetingTypeToBgClass} from '../../../../utils/meetings/lookups'
import setUpPaneInRouter from '../../pane/__tests__/setUpPaneInRouter'
import WhatsNewPane from '../WhatsNewPane'

const mockBreakpoint = {isWide: true}
const mockMarkReadAfterDwell = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef
}))
jest.mock('../../../../hooks/useBreakpoint', () => ({
  __esModule: true,
  default: () => mockBreakpoint.isWide
}))
jest.mock('../useMarkWhatsNewReadAfterDwell', () => ({
  __esModule: true,
  default: (whatsNewEntry: unknown) => mockMarkReadAfterDwell(whatsNewEntry)
}))

const frozenNow = new Date('2026-12-08T12:00:00').getTime()
const {container, renderPaneInRouter} = setUpPaneInRouter(frozenNow)

const embedBlocksEntry = {
  id: 'WhatsNew:fixtureEntry',
  title: 'Embed blocks in Pages',
  body: [
    'Paste a link from Figma, Loom, YouTube or Google Docs into any Page and it becomes a live block.',
    'Retro summaries can now carry the prototype or recording the team talked about.'
  ],
  imageUrl: '/static/whatsNew/embedBlocks.png',
  imageAlt: 'A Page with a Figma embed',
  media: {url: 'https://www.loom.com/share/embedBlocks', label: '0:42'},
  actionLabel: 'Try it in a Page',
  actionPath: '/pages',
  createdAt: '2026-11-23T09:00:00',
  readAt: null
}

const renderPane = (whatsNewEntry: object = embedBlocksEntry) =>
  renderPaneInRouter(
    <WhatsNewPane whatsNewEntry={whatsNewEntry as unknown as WhatsNewPane_whatsNewEntry$key} />
  )

const kicker = () => container.querySelector('p')!
const image = () => container.querySelector('img')!
const mediaLink = () => container.querySelector<HTMLAnchorElement>('a[target="_blank"]')

beforeEach(() => {
  mockBreakpoint.isWide = true
  mockMarkReadAfterDwell.mockClear()
})

test('shows the kicker, the title, the image, the paragraphs and the action', async () => {
  await renderPane()
  expect(kicker().textContent).toBe('What’s new · November 23')
  expect(kicker().querySelector('svg')).not.toBeNull()
  expect(container.querySelector('h2')!.textContent).toBe('Embed blocks in Pages')
  expect(image().getAttribute('alt')).toBe('A Page with a Figma embed')
  expect(image().getAttribute('src')).toBe('/static/whatsNew/embedBlocks.png')
  expect(Array.from(image().classList)).toEqual(
    expect.arrayContaining(['absolute', 'bottom-0', 'h-65'])
  )
  const [, ...paragraphs] = Array.from(container.querySelectorAll('p'))
  expect(paragraphs.map(({textContent}) => textContent)).toEqual(embedBlocksEntry.body)
  expect(paragraphs[0]!.classList.contains('mt-6')).toBe(true)
  expect(paragraphs[1]!.classList.contains('mt-3')).toBe(true)
  const actionLink = Array.from(container.querySelectorAll('a')).find(
    ({textContent}) => textContent === 'Try it in a Page'
  )!
  expect(actionLink.getAttribute('href')).toBe('/pages')
  expect(mockMarkReadAfterDwell).toHaveBeenCalledWith(
    expect.objectContaining({id: 'WhatsNew:fixtureEntry', readAt: null})
  )
})

test('the image sits on the retrospective tint', async () => {
  await renderPane()
  expect(image().parentElement!.classList.contains(meetingTypeToBgClass.retrospective)).toBe(true)
})

test('the media label links out in a new tab', async () => {
  await renderPane()
  const link = mediaLink()!
  expect(link.getAttribute('aria-label')).toBe('Play video, 0:42')
  expect(link.textContent).toBe('0:42')
  expect(link.getAttribute('href')).toBe('https://www.loom.com/share/embedBlocks')
  expect(link.getAttribute('rel')!.split(' ')).toContain('noopener')
})

test('an entry without media has no media link', async () => {
  await renderPane({...embedBlocksEntry, media: null})
  expect(mediaLink()).toBeNull()
  expect(image()).not.toBeNull()
})

test('an entry from another year shows the year', async () => {
  await renderPane({...embedBlocksEntry, createdAt: '2025-11-23T09:00:00'})
  expect(kicker().textContent).toBe('What’s new · November 23, 2025')
})

test('the heading takes focus on a phone', async () => {
  mockBreakpoint.isWide = false
  await renderPane()
  expect(document.activeElement).toBe(container.querySelector('h2'))
})
