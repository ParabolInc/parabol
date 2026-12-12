import '../../__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import {getSchema} from '@tiptap/core'
import type {NodeViewProps} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {ImageBlockBase} from '../ImageBlockBase'
import {ImageBlockView} from '../ImageBlockView'

jest.mock('../../../../hooks/useAtmosphere', () => ({
  __esModule: true,
  default: () => ({authObj: {sub: 'viewer'}})
}))
jest.mock('../../../../hooks/useSignInAndReturn', () => ({useSignInAndReturn: () => () => {}}))

const schema = getSchema([StarterKit, ImageBlockBase])
const FIRST_SRC = 'https://parabol.test/assets/Support/abc/assets/first.png'
const SECOND_SRC = 'https://parabol.test/assets/Support/abc/assets/second.png'
const doc = schema.node('doc', null, [
  schema.nodes.imageBlock!.create({src: FIRST_SRC}),
  schema.nodes.imageBlock!.create({src: SECOND_SRC})
])
const SECOND_POS = doc.child(0).nodeSize

let root: Root
let container: HTMLElement
let selectedPositions: number[]

const render = async (src: string, pos: number, isEditable: boolean) => {
  const editor = {
    isEditable,
    state: {doc},
    on: () => {},
    off: () => {},
    extensionStorage: {fileUpload: {scopeKey: 'abc', assetScope: 'Support'}},
    storage: {imageBlock: {editorWidth: 300, editorHeight: 112, compact: true}},
    view: {dom: {getBoundingClientRect: () => ({width: 300})}},
    chain: () => ({
      focus: () => ({
        setNodeSelection: (pos: number) => ({run: () => selectedPositions.push(pos)})
      })
    })
  }
  const props = {
    editor,
    node: {attrs: {src, align: 'center', isFullWidth: false}},
    getPos: () => pos,
    updateAttributes: () => {},
    selected: false
  } as unknown as NodeViewProps
  await act(async () =>
    root.render(
      <TooltipProvider>
        <ImageBlockView {...props} />
      </TooltipProvider>
    )
  )
}

const lightboxImageSrcs = () =>
  Array.from(document.body.querySelectorAll('[role="dialog"] img')).map((img) =>
    img.getAttribute('src')
  )

beforeEach(() => {
  selectedPositions = []
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(async () => {
  await act(async () => root.unmount())
  container.remove()
})

test('clicking a compact image in a thread opens the lightbox on that image', async () => {
  await render(SECOND_SRC, SECOND_POS, false)
  expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  await act(async () => {
    container.querySelector('img')!.click()
  })
  expect(lightboxImageSrcs()).toEqual([SECOND_SRC])
})

test('clicking a compact image in a composer selects it instead of opening the lightbox', async () => {
  await render(SECOND_SRC, SECOND_POS, true)
  await act(async () => {
    container.querySelector('img')!.click()
  })
  expect(document.body.querySelector('[role="dialog"]')).toBeNull()
  expect(selectedPositions).toEqual([SECOND_POS])
})
