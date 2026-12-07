import '../../__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {NodeViewProps} from '@tiptap/react'
import {act, type ComponentType, type SVGProps} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {Description, FileOpen, Storage} from '../../../../ui/icons'
import {happyWindow} from '../../__tests__/installHappyDom'
import {PageLinkBlockView} from '../PageLinkBlockView'

jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useClientQuery: () => ({viewer: null})
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  Link: ({children, className}: {children: unknown; className?: string}) =>
    jest.requireActual('react').createElement('a', {className}, children)
}))
jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({eventEmitter: {emit: jest.fn()}})
}))
jest.mock('../../../../hooks/usePageViewerAccess', () => ({
  usePageViewerAccess: () => 'owner',
  usePageIsMeetingTOC: () => false
}))
jest.mock('../../../../mutations/useArchivePageMutation', () => ({
  useArchivePageMutation: () => [jest.fn(), false]
}))
jest.mock('../../../../modules/pages/PageDropTarget', () => ({
  PageDropTarget: ({children}: {children: unknown}) =>
    jest.requireActual('react').createElement('div', null, children)
}))

interface LinkAttrs {
  title: string
  canonical?: boolean
  database?: boolean
}

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

const renderLink = (attrs: LinkAttrs) => {
  const props = {
    node: {attrs: {pageCode: 7, ...attrs}},
    getPos: () => 0,
    view: {}
  } as unknown as NodeViewProps
  act(() =>
    root.render(
      <TooltipProvider>
        <PageLinkBlockView {...props} />
      </TooltipProvider>
    )
  )
  const link = container.querySelector('a')!
  return {iconHtml: link.firstElementChild!.outerHTML, titleText: link.children[1]!.textContent}
}

const renderedIcon = (Icon: ComponentType<SVGProps<SVGSVGElement>>) => {
  const iconContainer = document.body.appendChild(document.createElement('div'))
  const iconRoot = createRoot(iconContainer)
  act(() => iconRoot.render(<Icon className='text-fg-secondary' />))
  const html = iconContainer.innerHTML
  act(() => iconRoot.unmount())
  return html
}

const EMOJI_HTML =
  '<span class="relative inline-flex size-6 shrink-0 items-center justify-center"><span class="text-base leading-none">🚀</span></span>'

const EMOJI_ELSEWHERE_HTML =
  '<span class="relative inline-flex size-6 shrink-0 items-center justify-center"><span class="text-base leading-none">🚀</span><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="inline-block shrink-0 select-none fill-current text-[24px] absolute right-0 bottom-0 size-3 text-fg-muted"><path d="M9 5v2h6.59L4 18.59 5.41 20 17 8.41V15h2V5z"></path></svg></span>'

test('an emoji title draws the emoji and drops it from the title', () => {
  const {iconHtml, titleText} = renderLink({title: '🚀 Launch', canonical: true})
  expect(iconHtml).toBe(EMOJI_HTML)
  expect(titleText).toBe('Launch')
})

test('an emoji title on a link elsewhere adds the arrow', () => {
  const {iconHtml} = renderLink({title: '🚀 Launch'})
  expect(iconHtml).toBe(EMOJI_ELSEWHERE_HTML)
})

test('a Page draws the document icon', () => {
  const {iconHtml} = renderLink({title: 'Roadmap', canonical: true})
  expect(iconHtml).toBe(renderedIcon(Description))
})

test('a database draws the storage icon', () => {
  const {iconHtml} = renderLink({title: 'Roadmap', canonical: true, database: true})
  expect(iconHtml).toBe(renderedIcon(Storage))
})

test('a link elsewhere draws the open-file icon', () => {
  const {iconHtml} = renderLink({title: 'Roadmap'})
  expect(iconHtml).toBe(renderedIcon(FileOpen))
})

test('an untitled Page draws the document icon and its placeholder', () => {
  const {iconHtml, titleText} = renderLink({title: '', canonical: true})
  expect(iconHtml).toBe(renderedIcon(Description))
  expect(titleText).toBe('<Untitled>')
})
