import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {cn} from '../../../../ui/cn'
import filterPillClassName from '../../../../ui/filterPillClassName'
import focusOutlineClassName from '../../../../ui/focusOutlineClassName'
import {Business, Description, Groups} from '../../../../ui/icons'
import ScopeFilter from '../ScopeFilter'
import {SCOPE_KINDS, type ScopeKind} from '../ScopeFilterValue'
import SCOPE_KIND_COPY from '../scopeKindCopy'

const onPickKind = jest.fn()

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  onPickKind.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const renderFilter = async (kind: ScopeKind | 'all') => {
  await act(async () => root.render(<ScopeFilter kind={kind} onPickKind={onPickKind} />))
  return Array.from(container.querySelectorAll('button'))
}

const pillNamed = (pills: HTMLButtonElement[], name: string) =>
  pills.find((pill) => pill.textContent === name)!

test('a group named Show items about with four pills, the current one pressed', async () => {
  const pills = await renderFilter('team')
  const group = container.querySelector('[role="group"]')!
  expect(group.getAttribute('aria-label')).toBe('Show items about')
  expect(pills.map((pill) => pill.textContent)).toEqual(['All', 'Organization', 'Team', 'Page'])
  expect(pills.map((pill) => pill.getAttribute('aria-pressed'))).toEqual([
    'false',
    'false',
    'true',
    'false'
  ])
  const pillsUnderAll = await renderFilter('all')
  expect(pillsUnderAll.map((pill) => pill.getAttribute('aria-pressed'))).toEqual([
    'true',
    'false',
    'false',
    'false'
  ])
})

test('pressing a pill picks its kind', async () => {
  const pills = await renderFilter('all')
  await act(async () => pillNamed(pills, 'Team').click())
  expect(onPickKind).toHaveBeenLastCalledWith('team')
  await act(async () => pillNamed(pills, 'Organization').click())
  expect(onPickKind).toHaveBeenLastCalledWith('organization')
  await act(async () => pillNamed(pills, 'Page').click())
  expect(onPickKind).toHaveBeenLastCalledWith('page')
  await act(async () => pillNamed(pills, 'All').click())
  expect(onPickKind).toHaveBeenLastCalledWith('all')
})

test('the pills share the discussion filter’s look, with a focus outline', async () => {
  const pills = await renderFilter('all')
  const expectedClassName = cn(filterPillClassName, focusOutlineClassName)
  pills.forEach((pill) => {
    expect(pill.className).toBe(expectedClassName)
    expect(pill.type).toBe('button')
  })
})

test('Organization, Team and Page each carry their icon, and All has none', async () => {
  const pills = await renderFilter('all')
  expect(pillNamed(pills, 'All').querySelector('svg')).toBeNull()
  expect(SCOPE_KIND_COPY.organization.Icon).toBe(Business)
  expect(SCOPE_KIND_COPY.team.Icon).toBe(Groups)
  expect(SCOPE_KIND_COPY.page.Icon).toBe(Description)
  ;['Organization', 'Team', 'Page'].forEach((name) => {
    const icon = pillNamed(pills, name).querySelector('svg')!
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.getAttribute('class')!.split(' ')).toContain('size-3.5')
  })
})

test('draws one pill for each scope kind, after All, in the kinds’ own order', async () => {
  const pills = await renderFilter('all')
  expect(SCOPE_KINDS).toEqual(['organization', 'team', 'page'])
  expect(pills.map((pill) => pill.textContent)).toEqual([
    'All',
    ...SCOPE_KINDS.map((scopeKind) => SCOPE_KIND_COPY[scopeKind].label)
  ])
})
