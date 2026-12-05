import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act, type ComponentType, type SVGProps} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import type {PagePreviewBreadcrumb_page$key} from '../../../../__generated__/PagePreviewBreadcrumb_page.graphql'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {Autorenew, Description, Storage} from '../../../../ui/icons'
import PagePreviewBreadcrumb from '../PagePreviewBreadcrumb'

const mockCommitLocalUpdate = jest.fn()

jest.mock('babel-plugin-relay/macro', () => ({__esModule: true, default: () => ({})}))
jest.mock('react-relay', () => ({
  ...jest.requireActual('react-relay'),
  useFragment: (_fragment: unknown, fragmentRef: unknown) => fragmentRef,
  commitLocalUpdate: (...args: unknown[]) => mockCommitLocalUpdate(...args)
}))

interface PreviewAncestor {
  id: string
  title: string | null
  team: {name: string} | null
}

interface PreviewPage {
  title: string | null
  isDatabase: boolean | null
  isSyncedBlock: boolean
  team: {name: string} | null
  ancestors: PreviewAncestor[]
}

const makeAncestor = (code: number, title: string, teamName?: string): PreviewAncestor => ({
  id: `page:${code}`,
  title,
  team: teamName ? {name: teamName} : null
})

const retroNotesPage: PreviewPage = {
  title: 'Retro notes',
  isDatabase: false,
  isSyncedBlock: false,
  team: null,
  ancestors: [makeAncestor(1, 'Meeting Summaries', 'Alpha')]
}

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  mockCommitLocalUpdate.mockReset()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const renderBreadcrumb = (
  page: PreviewPage,
  ReferenceIcon?: ComponentType<SVGProps<SVGSVGElement>>
) => {
  act(() =>
    root.render(
      <>
        <PagePreviewBreadcrumb page={page as unknown as PagePreviewBreadcrumb_page$key} />
        {ReferenceIcon && <ReferenceIcon />}
      </>
    )
  )
  const breadcrumb = container.firstElementChild!
  const trail = breadcrumb.lastElementChild!
  return {breadcrumb, trail, pageTitle: trail.lastElementChild!}
}

test('names the team, the ancestors and the Page', () => {
  const {breadcrumb, trail, pageTitle} = renderBreadcrumb(retroNotesPage)
  expect(trail.textContent).toBe('Alpha / Meeting Summaries / Retro notes')
  expect(pageTitle.textContent).toBe('Retro notes')
  expect(pageTitle.className.split(' ')).toEqual(
    expect.arrayContaining(['font-medium', 'text-fg-primary'])
  )
  expect(trail.className.split(' ')).toEqual(expect.arrayContaining(['wrap-break-word', 'min-w-0']))
  expect(breadcrumb.className.split(' ')).toEqual(
    expect.arrayContaining(['flex', 'min-w-0', 'items-center', 'gap-1.5'])
  )
  expect(container.querySelector('a, button')).toBeNull()
})

test('hides the middle ancestors behind an ellipsis', () => {
  const {trail} = renderBreadcrumb({
    title: 'Page',
    isDatabase: false,
    isSyncedBlock: false,
    team: null,
    ancestors: [
      makeAncestor(1, 'Root', 'Acme'),
      makeAncestor(2, 'Planning'),
      makeAncestor(3, 'Quarterly'),
      makeAncestor(4, 'Parent')
    ]
  })
  expect(trail.textContent).toBe('Acme / Root / … / Parent / Page')
})

test.each([
  {
    caseName: 'a Page at the top of a team takes the team from itself',
    page: {...retroNotesPage, title: 'Roadmap', team: {name: 'Alpha'}, ancestors: []},
    expectedTrail: 'Alpha / Roadmap'
  },
  {
    caseName: 'a private Page has no team',
    page: {...retroNotesPage, title: 'Roadmap', ancestors: []},
    expectedTrail: 'Roadmap'
  },
  {
    caseName: 'two ancestors show both with no ellipsis',
    page: {
      ...retroNotesPage,
      title: 'Page',
      ancestors: [makeAncestor(1, 'Root', 'Acme'), makeAncestor(2, 'Parent')]
    },
    expectedTrail: 'Acme / Root / Parent / Page'
  },
  {
    caseName: 'empty titles read <Untitled>',
    page: {...retroNotesPage, title: '', ancestors: [makeAncestor(1, '', 'Alpha')]},
    expectedTrail: 'Alpha / <Untitled> / <Untitled>'
  },
  {
    caseName: 'an unnamed synced block reads Synced block',
    page: {
      ...retroNotesPage,
      title: '',
      isSyncedBlock: true,
      ancestors: [makeAncestor(1, 'Runbook', 'Alpha')]
    },
    expectedTrail: 'Alpha / Runbook / Synced block'
  }
])('$caseName', ({page, expectedTrail}) => {
  const {trail} = renderBreadcrumb(page)
  expect(trail.textContent).toBe(expectedTrail)
})

test.each([
  {caseName: 'a Page', isDatabase: false, isSyncedBlock: false, ReferenceIcon: Description},
  {caseName: 'a database', isDatabase: true, isSyncedBlock: false, ReferenceIcon: Storage},
  {caseName: 'a synced block', isDatabase: false, isSyncedBlock: true, ReferenceIcon: Autorenew}
])(
  "draws $caseName's icon, hidden from screen readers",
  ({isDatabase, isSyncedBlock, ReferenceIcon}) => {
    const {breadcrumb} = renderBreadcrumb(
      {...retroNotesPage, isDatabase, isSyncedBlock},
      ReferenceIcon
    )
    const [breadcrumbIcon, referenceIcon] = Array.from(container.querySelectorAll('svg'))
    expect(breadcrumb.firstElementChild).toBe(breadcrumbIcon)
    expect(breadcrumbIcon!.innerHTML).toBe(referenceIcon!.innerHTML)
    expect(breadcrumbIcon!.getAttribute('aria-hidden')).toBe('true')
    expect(breadcrumbIcon!.getAttribute('class')!.split(' ')).toEqual(
      expect.arrayContaining(['size-4', 'shrink-0'])
    )
  }
)

test("shows the Page's emoji as its icon and leaves it out of the title", () => {
  const {breadcrumb, trail, pageTitle} = renderBreadcrumb({
    ...retroNotesPage,
    title: '🚀 Launch plan'
  })
  const emojiIcon = breadcrumb.firstElementChild!
  expect(emojiIcon.textContent).toBe('🚀')
  expect(emojiIcon.getAttribute('aria-hidden')).toBe('true')
  expect(emojiIcon.className.split(' ')).toEqual(
    expect.arrayContaining(['text-base', 'leading-none'])
  )
  expect(container.querySelector('svg')).toBeNull()
  expect(pageTitle.textContent).toBe('Launch plan')
  expect(trail.textContent).toBe('Alpha / Meeting Summaries / Launch plan')
})

test("keeps a synced block's icon and its whole name when the name starts with an emoji", () => {
  const {pageTitle} = renderBreadcrumb(
    {...retroNotesPage, title: '🚀 Launch steps', isSyncedBlock: true},
    Autorenew
  )
  const [breadcrumbIcon, referenceIcon] = Array.from(container.querySelectorAll('svg'))
  expect(breadcrumbIcon!.innerHTML).toBe(referenceIcon!.innerHTML)
  expect(pageTitle.textContent).toBe('🚀 Launch steps')
})

test('writes nothing to the store', () => {
  renderBreadcrumb({
    ...retroNotesPage,
    ancestors: [
      makeAncestor(1, 'Root', 'Acme'),
      makeAncestor(2, 'Middle'),
      makeAncestor(3, 'Parent')
    ]
  })
  act(() => root.unmount())
  root = createRoot(container)
  expect(mockCommitLocalUpdate).not.toHaveBeenCalled()
})
