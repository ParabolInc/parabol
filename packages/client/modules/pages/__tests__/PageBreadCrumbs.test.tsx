import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PageBreadCrumbs_page$key} from '../../../__generated__/PageBreadCrumbs_page.graphql'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import {PageBreadCrumbs} from '../PageBreadCrumbs'

const team = {id: 'team1', name: 'Platform', isViewerOnTeam: true}

const makeAncestor = (title: string, index: number) => ({
  id: `page:${index + 1}`,
  title,
  isDatabase: false,
  isMeetingTOC: false,
  access: {viewer: 'owner', public: null},
  team: index === 0 ? team : null
})

let mockAncestors: ReturnType<typeof makeAncestor>[]

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  commitLocalUpdate: jest.fn(),
  useClientQuery: () => ({viewer: {}}),
  useFragment: () => ({id: 'page:99', title: 'Self', team, ancestors: mockAncestors})
}))
jest.mock('@tanstack/react-router', () => ({
  ...jest.requireActual('@tanstack/react-router'),
  Link: ({children, className}: {children: unknown; className?: string}) =>
    jest.requireActual('react').createElement('a', {className}, children)
}))
jest.mock('../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({})
}))
jest.mock('../../../hooks/usePageViewerAccess', () => ({getStrongestRole: () => 'owner'}))
jest.mock('../PageDropTarget', () => ({
  PageDropTarget: ({children}: {children: unknown}) =>
    jest.requireActual('react').createElement('span', null, children)
}))

const FOUR_ANCESTORS_HTML =
  '<span><span><a class="rounded-md px-1 hover:bg-surface-hover">Platform</a></span><span class="px-1">/</span><a class="rounded-md px-1 hover:bg-surface-hover">Docs</a></span><span class="px-1">/</span><button class="cursor-pointer rounded-md bg-surface-document px-1 hover:bg-surface-hover" aria-label="Open ancestor menu" type="button" id="radix-id" aria-haspopup="menu" aria-expanded="false" data-state="closed">…</button><span class="px-1">/</span><span><a class="rounded-md px-1 hover:bg-surface-hover">Notes</a></span><span class="px-1">/</span><span class="font-medium text-fg-primary">Self</span>'

let root: Root

const renderCrumbs = (ancestorTitles: string[]) => {
  mockAncestors = ancestorTitles.map(makeAncestor)
  const host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
  act(() => root.render(<PageBreadCrumbs pageRef={{} as PageBreadCrumbs_page$key} />))
  return host.querySelector('nav')!
}

afterEach(() => {
  act(() => root.unmount())
  document.body.replaceChildren()
})

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

test('a Page with no ancestors starts at its team', () => {
  expect(renderCrumbs([]).textContent).toBe('Platform/Self')
})

test('a Page with two ancestors shows both', () => {
  const nav = renderCrumbs(['Docs', 'Specs'])
  expect(nav.textContent).toBe('Platform/Docs/Specs/Self')
  expect(nav.querySelector('button')).toBeNull()
})

test('a Page with four ancestors shows the oldest and the parent around an ellipsis', () => {
  const nav = renderCrumbs(['Docs', 'Specs', 'Drafts', 'Notes'])
  expect(nav.textContent).toBe('Platform/Docs/…/Notes/Self')
  expect(nav.innerHTML.replace(/id="radix-[^"]*"/, 'id="radix-id"')).toBe(FOUR_ANCESTORS_HTML)
})
