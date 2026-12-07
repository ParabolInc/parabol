import '../../../../tiptap/extensions/__tests__/installHappyDom'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../../tiptap/extensions/__tests__/installHappyDom'
import typeIntoInput from '../../../../utils/__tests__/typeIntoInput'
import ScopeFilterControls from '../ScopeFilterControls'
import type {ScopeFilterValue, ScopeKind, ScopeOptionsByKind} from '../ScopeFilterValue'

const tick = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms))

const scopeOptionsByKind: ScopeOptionsByKind = {
  organization: [],
  team: [],
  page: [
    {id: 'page:1', name: 'Roadmap', detail: 'Platform'},
    {id: 'page:2', name: 'Retro notes', isLocked: true}
  ]
}

const onRefineScope = jest.fn()
const onPickerQueryChange = jest.fn()

let root: Root
let container: HTMLElement

afterAll(async () => {
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  onRefineScope.mockClear()
  onPickerQueryChange.mockClear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => {
    root.unmount()
    await tick()
  })
  container.remove()
  document.body.replaceChildren()
})

const renderControls = async (
  scope: ScopeFilterValue,
  withQueryChange = true,
  pickerSearchMaxLengthByKind?: Partial<Record<ScopeKind, number>>
) => {
  await act(async () =>
    root.render(
      <RadixTooltip.Provider>
        <ScopeFilterControls
          scope={scope}
          scopeOptionsByKind={scopeOptionsByKind}
          onRefineScope={onRefineScope}
          onPickerQueryChange={withQueryChange ? onPickerQueryChange : undefined}
          pickerSearchMaxLengthByKind={pickerSearchMaxLengthByKind}
        />
      </RadixTooltip.Provider>
    )
  )
}

const pillNamed = (name: string) =>
  Array.from(container.querySelectorAll<HTMLButtonElement>('[role="group"] button')).find(
    ({textContent}) => textContent === name
  )!
const searchBox = () => document.querySelector<HTMLInputElement>('input[name="search"]')
const radios = () => Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'))

const openPagePicker = async () => {
  await act(async () => {
    pillNamed('Page').click()
    await tick(60)
  })
}

test('pressing a kind refines the scope to that kind with nothing picked', async () => {
  await renderControls({kind: 'all'})
  await act(async () => pillNamed('Page').click())
  expect(onRefineScope).toHaveBeenCalledTimes(1)
  expect(onRefineScope).toHaveBeenCalledWith({kind: 'page', id: null})
})

test('picking an option refines the scope to its id', async () => {
  await renderControls({kind: 'page', id: null})
  await openPagePicker()
  await act(async () => radios()[1]!.click())
  expect(onRefineScope).toHaveBeenCalledTimes(1)
  expect(onRefineScope).toHaveBeenCalledWith({kind: 'page', id: 'page:1'})
})

test('typing in the picker hands the kind and the text to onPickerQueryChange', async () => {
  await renderControls({kind: 'page', id: null})
  await openPagePicker()
  await act(async () => typeIntoInput(searchBox()!, 'road'))
  expect(onPickerQueryChange).toHaveBeenCalledTimes(1)
  expect(onPickerQueryChange).toHaveBeenCalledWith('page', 'road')
})

test('typing in the picker needs no onPickerQueryChange', async () => {
  await renderControls({kind: 'page', id: null}, false)
  await openPagePicker()
  await act(async () => typeIntoInput(searchBox()!, 'road'))
  expect(radios().map((radio) => radio.textContent)).toEqual(['RoadmapPlatform'])
  expect(onPickerQueryChange).not.toHaveBeenCalled()
})

test('a kind’s search max length caps that picker’s search box', async () => {
  await renderControls({kind: 'page', id: null}, true, {page: 200})
  await openPagePicker()
  expect(searchBox()!.getAttribute('maxlength')).toBe('200')
})

test('with no search max lengths the picker’s search box has no cap', async () => {
  await renderControls({kind: 'page', id: null})
  await openPagePicker()
  expect(searchBox()!.hasAttribute('maxlength')).toBe(false)
})
