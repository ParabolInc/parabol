import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import {cn} from '../../../../ui/cn'
import filterPillClassName from '../../../../ui/filterPillClassName'
import focusOutlineClassName from '../../../../ui/focusOutlineClassName'
import {Business, Description, Groups, LiveHelp} from '../../../../ui/icons'
import ScopeFilter from '../ScopeFilter'
import {SCOPE_KINDS, type ScopeFilterValue} from '../ScopeFilterValue'
import SCOPE_KIND_COPY, {SUPPORT_PILL_COPY} from '../scopeKindCopy'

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

const renderFilter = async (kind: ScopeFilterValue['kind'], isSupportOffered?: boolean) => {
  await act(async () =>
    root.render(
      <ScopeFilter kind={kind} onPickKind={onPickKind} isSupportOffered={isSupportOffered} />
    )
  )
  return Array.from(container.querySelectorAll('button'))
}

const pillNamed = (pills: HTMLButtonElement[], name: string) =>
  pills.find((pill) => pill.textContent === name)!

test('a group named Show items about with four pills, the current one pressed', async () => {
  const pills = await renderFilter('team')
  const group = container.querySelector('[role="group"]')!
  expect(group.getAttribute('aria-label')).toBe('Show items about')
  expect(pills.map((pill) => pill.textContent)).toEqual(['All', 'Org', 'Team', 'Page'])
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
  await act(async () => pillNamed(pills, 'Org').click())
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

test('Org, Team and Page each carry their icon, and All has none', async () => {
  const pills = await renderFilter('all')
  expect(pillNamed(pills, 'All').querySelector('svg')).toBeNull()
  expect(SCOPE_KIND_COPY.organization.Icon).toBe(Business)
  expect(SCOPE_KIND_COPY.team.Icon).toBe(Groups)
  expect(SCOPE_KIND_COPY.page.Icon).toBe(Description)
  ;['Org', 'Team', 'Page'].forEach((name) => {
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
    ...SCOPE_KINDS.map((scopeKind) => SCOPE_KIND_COPY[scopeKind].pillLabel)
  ])
})

test('the Organization pill reads Org, and its picker and menu keep the full word', async () => {
  expect(SCOPE_KIND_COPY.organization).toMatchObject({
    pillLabel: 'Org',
    label: 'Organization',
    pickerPrefix: 'Organization: ',
    menuLabel: 'Organizations',
    menuHeading: 'Your organizations'
  })
})

test('offered, Support comes last with its icon, pressed when picked, and picks support', async () => {
  const pills = await renderFilter('support', true)
  expect(pills.map((pill) => pill.textContent)).toEqual(['All', 'Org', 'Team', 'Page', 'Support'])
  expect(pills.map((pill) => pill.getAttribute('aria-pressed'))).toEqual([
    'false',
    'false',
    'false',
    'false',
    'true'
  ])
  expect(SUPPORT_PILL_COPY).toEqual({pillLabel: 'Support', Icon: LiveHelp})
  const icon = pillNamed(pills, 'Support').querySelector('svg')!
  expect(icon.getAttribute('aria-hidden')).toBe('true')
  expect(pillNamed(pills, 'Support').className).toBe(cn(filterPillClassName, focusOutlineClassName))
  await act(async () => pillNamed(pills, 'All').click())
  expect(onPickKind).toHaveBeenLastCalledWith('all')
  const pillsUnderAll = await renderFilter('all', true)
  await act(async () => pillNamed(pillsUnderAll, 'Support').click())
  expect(onPickKind).toHaveBeenLastCalledWith('support')
})

test('not offered, there is no Support pill', async () => {
  const pills = await renderFilter('all', false)
  expect(pills.map((pill) => pill.textContent)).toEqual(['All', 'Org', 'Team', 'Page'])
})
