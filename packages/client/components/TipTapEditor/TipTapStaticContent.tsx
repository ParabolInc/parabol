import {getSchema, type JSONContent} from '@tiptap/core'
import {DOMSerializer, Fragment, type Node} from '@tiptap/pm/model'
import {useLayoutEffect, useRef} from 'react'
import {isEqualWhenSerialized} from '../../shared/isEqualWhenSerialized'
import {serverTipTapExtensions} from '../../shared/tiptap/serverTipTapExtensions'
import {cn} from '../../ui/cn'

const schema = getSchema(serverTipTapExtensions)
const serializer = DOMSerializer.fromSchema(schema)
const paragraph = schema.nodes.paragraph!
const hardBreak = schema.nodes.hardBreak!

// useTipTapEditorSync rewrites content that an editor would serialize differently, & TrailingNode then ends it with a paragraph
const toEditorDoc = (content: JSONContent) => {
  const doc = schema.nodeFromJSON(content)
  const isRewritten = !isEqualWhenSerialized(doc.toJSON(), content)
  return isRewritten && doc.lastChild?.type !== paragraph
    ? doc.copy(doc.content.addToEnd(paragraph.create()))
    : doc
}

// ProseMirror's view adds a <br> to a line that is empty or doesn't end in text, which keeps an empty line's height
const withTrailingBreaks = (node: Node): Node => {
  if (node.isTextblock) {
    const {lastChild} = node
    return lastChild?.isText && !lastChild.text?.endsWith('\n')
      ? node
      : node.copy(node.content.addToEnd(hardBreak.create()))
  }
  const children: Node[] = []
  node.forEach((child) => children.push(withTrailingBreaks(child)))
  return node.copy(Fragment.from(children))
}

export type FocusPoint = {left: number; top: number}

interface Props {
  className?: string
  content: string
  editable: boolean
  // asks the editor that replaces this content to take focus, at the point pressed if there is one
  onFocusRequest: (focusPoint?: FocusPoint) => void
}

// Draws content as TipTapEditor would, without the cost of building an editor
export const TipTapStaticContent = (props: Props) => {
  const {className, content, editable, onFocusRequest} = props
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const doc = withTrailingBreaks(toEditorDoc(JSON.parse(content)))
    ref.current?.replaceChildren(serializer.serializeFragment(doc.content))
  }, [content])
  return (
    <div className={cn('min-h-6 text-sm', className)}>
      {/* An editor brings TipTap's base styles, so they're repeated here for a page that has none yet. A mention is an uneditable node in an editor, which TipTap styles as white-space: normal */}
      <div
        ref={ref}
        className='tiptap ProseMirror wrap-break-word relative whitespace-break-spaces outline-none [font-variant-ligatures:none] [&_[data-type=mention]]:whitespace-normal [&_pre]:whitespace-pre-wrap'
        tabIndex={editable ? 0 : undefined}
        onPointerDown={(e) => {
          if (!editable) return
          // keeps the press from focusing this or starting a drag, since the editor replacing it takes the focus
          e.preventDefault()
          onFocusRequest({left: e.clientX, top: e.clientY})
        }}
        onFocus={() => onFocusRequest()}
      />
    </div>
  )
}
