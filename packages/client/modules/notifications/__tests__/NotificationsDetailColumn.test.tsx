import '../../../tiptap/extensions/__tests__/installHappyDom'
import {act, createRef} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import NotificationsDetailColumn from '../NotificationsDetailColumn'

const paneRef = createRef<HTMLDivElement>()

let root: Root
let container: HTMLElement

const renderColumn = (selectedId: string | null) => {
  act(() =>
    root.render(
      <NotificationsDetailColumn
        paneRef={paneRef}
        selectedId={selectedId}
        isOpen={selectedId !== null}
        backLink={null}
        hint={null}
        emptyState={null}
      >
        <p>{selectedId}</p>
      </NotificationsDetailColumn>
    )
  )
}

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

test('a new selection opens the detail column at the top', () => {
  renderColumn('supportThread:long')
  paneRef.current!.scrollTop = 1315
  renderColumn('notification:joinOrg')
  expect(paneRef.current!.scrollTop).toBe(0)
})

test("a re-render with the same selection keeps the reader's place", () => {
  renderColumn('notification:joinOrg')
  paneRef.current!.scrollTop = 74
  renderColumn('notification:joinOrg')
  expect(paneRef.current!.scrollTop).toBe(74)
})
