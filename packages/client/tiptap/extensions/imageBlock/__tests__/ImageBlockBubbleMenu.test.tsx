import '../../__tests__/installHappyDom'
import {Provider as TooltipProvider} from '@radix-ui/react-tooltip'
import type {Editor} from '@tiptap/react'
import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {ImageBlockBubbleMenu} from '../ImageBlockBubbleMenu'

let root: Root

beforeEach(() => {
  root = createRoot(document.createElement('div'))
})

afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

const renderMenu = (compact: boolean) => {
  const editor = {} as Editor
  act(() => {
    root.render(
      <TooltipProvider>
        <ImageBlockBubbleMenu
          editor={editor}
          updateAttributes={() => {}}
          align='center'
          width={320}
          isFullWidth={false}
          isOpen
          isCompact={compact}
          onExpand={() => {}}
        />
      </TooltipProvider>
    )
  })
  return document.body.innerHTML
}

const getLabels = (markup: string) =>
  [...markup.matchAll(/aria-label="([^"]+)"/g)].map(([, label]) => label)

test('a compact image offers only Replace image, Download and Delete', () => {
  const labels = getLabels(renderMenu(true))
  expect(labels).toEqual(['Replace image', 'Download', 'Delete image'])
  expect(labels.sort()).toEqual(['Delete image', 'Download', 'Replace image'])
})

test('a full-size image keeps Expand, alignment and width', () => {
  const markup = renderMenu(false)
  expect(getLabels(markup).sort()).toEqual([
    'Align center',
    'Align left',
    'Align right',
    'Delete image',
    'Download',
    'Expand · Space',
    'Full width',
    'Replace image'
  ])
  expect(markup).toContain('320px')
})
