import '../../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import ScopeFilter from '../ScopeFilter'
import type {ScopeFilterValue} from '../ScopeFilterValue'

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
  const icon = pillNamed(pills, 'Support').querySelector('svg')!
  expect(icon.getAttribute('aria-hidden')).toBe('true')
  await act(async () => pillNamed(pills, 'All').click())
  expect(onPickKind).toHaveBeenLastCalledWith('all')
  const pillsUnderAll = await renderFilter('all', true)
  await act(async () => pillNamed(pillsUnderAll, 'Support').click())
  expect(onPickKind).toHaveBeenLastCalledWith('support')
})
