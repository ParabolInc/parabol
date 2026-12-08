import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {happyWindow} from '../../../tiptap/extensions/__tests__/installHappyDom'
import getNotificationRowElementId from '../getNotificationRowElementId'
import useFocusOpenedRowOnReturn from '../useFocusOpenedRowOnReturn'

const emptyFocusId = 'list-tab'
const scrollIntoViewMock = jest.fn()
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView

interface ProbeProps {
  selectedId: string | null
  isWide: boolean
  listedRowIds: readonly string[]
  isRowIdsPassed: boolean
}

const ReturnFocusProbe = ({selectedId, isWide, listedRowIds, isRowIdsPassed}: ProbeProps) => {
  useFocusOpenedRowOnReturn(
    selectedId,
    isWide,
    isRowIdsPassed ? listedRowIds : undefined,
    isRowIdsPassed ? emptyFocusId : undefined
  )
  return (
    <>
      <button id={emptyFocusId} type='button'>
        History
      </button>
      {listedRowIds.map((rowId) => (
        <a key={rowId} id={getNotificationRowElementId(rowId)} href={`#${rowId}`}>
          {rowId}
        </a>
      ))}
    </>
  )
}

let root: Root
let container: HTMLElement
let shownProps: ProbeProps

beforeAll(() => {
  HTMLElement.prototype.scrollIntoView = scrollIntoViewMock
})

afterAll(async () => {
  HTMLElement.prototype.scrollIntoView = originalScrollIntoView
  await happyWindow.happyDOM.close()
})

beforeEach(() => {
  scrollIntoViewMock.mockClear()
  shownProps = {
    selectedId: null,
    isWide: false,
    listedRowIds: ['a', 'b', 'c'],
    isRowIdsPassed: true
  }
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

const render = async (props: Partial<ProbeProps>) => {
  shownProps = {...shownProps, ...props}
  await act(async () => root.render(<ReturnFocusProbe {...shownProps} />))
}

const getRow = (rowId: string) => document.getElementById(getNotificationRowElementId(rowId))

test('Back after the opened row left the list focuses the row that took its place', async () => {
  await render({})
  await render({selectedId: 'b'})
  await render({listedRowIds: ['a', 'c']})
  await render({selectedId: null})
  expect(document.activeElement).toBe(getRow('c'))
  expect(scrollIntoViewMock.mock.contexts).toEqual([getRow('c')])
})

test('Back after the last row left the list focuses the new last row', async () => {
  await render({selectedId: 'c'})
  await render({listedRowIds: ['a', 'b']})
  await render({selectedId: null})
  expect(document.activeElement).toBe(getRow('b'))
})

test('Back after every row left the list focuses the element named for an empty list', async () => {
  await render({selectedId: 'b'})
  await render({listedRowIds: []})
  await render({selectedId: null})
  expect(document.activeElement).toBe(document.getElementById(emptyFocusId))
})

test('Back from an id the list never had focuses the first row', async () => {
  await render({selectedId: 'linked'})
  await render({selectedId: null})
  expect(document.activeElement).toBe(getRow('a'))
})

test('Back to a row still listed focuses that row', async () => {
  await render({selectedId: 'b'})
  await render({listedRowIds: ['new', 'a', 'b', 'c']})
  await render({selectedId: null})
  expect(document.activeElement).toBe(getRow('b'))
})

test('at the wide layout nothing takes focus', async () => {
  await render({isWide: true, selectedId: 'b'})
  await render({listedRowIds: ['a', 'c']})
  await render({selectedId: null})
  expect(document.activeElement).toBe(document.body)
})

test('without row ids, Back focuses the opened row when it is there, as before', async () => {
  await render({isRowIdsPassed: false, selectedId: 'b'})
  await render({selectedId: null})
  expect(document.activeElement).toBe(getRow('b'))
})

test('without row ids, Back after the opened row left the list leaves focus alone, as before', async () => {
  await render({isRowIdsPassed: false, selectedId: 'b'})
  await render({listedRowIds: ['a', 'c']})
  await render({selectedId: null})
  expect(document.activeElement).toBe(document.body)
})
