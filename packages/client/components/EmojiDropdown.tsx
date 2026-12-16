import type {MentionNodeAttrs} from '@tiptap/extension-mention'
import type {SuggestionProps} from '@tiptap/suggestion'
import type React from 'react'
import {forwardRef, useEffect, useImperativeHandle, useRef, useState} from 'react'
import HighlightedText from './HighlightedText'

export default forwardRef(
  (props: SuggestionProps<{id: string; native: string}, MentionNodeAttrs>, ref) => {
    const {items, query, editor, range} = props
    const [selectedIndex, setSelectedIndex] = useState(0)
    const activeRef = useRef<HTMLDivElement>(null)
    const selectItem = (idx: number) => {
      const item = items[idx]
      if (!item) return
      editor.commands.insertContentAt(range, item.native + ' ')
    }

    const upHandler = () => {
      setSelectedIndex((selectedIndex + items.length - 1) % items.length)
    }

    const downHandler = () => {
      setSelectedIndex((selectedIndex + 1) % items.length)
    }

    const enterHandler = () => {
      selectItem(selectedIndex)
    }

    useEffect(() => setSelectedIndex(0), [items])
    useEffect(() => {
      activeRef.current?.scrollIntoView({block: 'nearest'})
    }, [activeRef.current])
    useImperativeHandle(ref, () => ({
      onKeyDown: ({event}: {event: React.KeyboardEvent}) => {
        if (items.length === 0) return false
        if (event.key === 'ArrowUp') {
          upHandler()
          return true
        }

        if (event.key === 'ArrowDown') {
          downHandler()
          return true
        }

        if (event.key === 'Enter' || event.key === 'Tab') {
          enterHandler()
          return true
        }
        return false
      }
    }))
    if (items.length === 0) return null
    return (
      <div className='z-10 max-h-56 in-data-[placement="bottom-start"]:animate-slide-down in-data-[placement="top-start"]:animate-slide-up overflow-auto rounded-md bg-surface-card py-1 shadow-[var(--shadow-card-raised)] outline-hidden'>
        {items.map((item, idx) => {
          const isActive = idx === selectedIndex
          return (
            <div
              ref={isActive ? activeRef : undefined}
              data-highlighted={isActive ? '' : undefined}
              className={
                'flex w-full cursor-pointer items-center rounded-md px-4 py-1 text-fg-primary text-sm leading-8 outline-hidden focus:bg-surface-hover data-highlighted:bg-surface-hover data-highlighted:text-fg-primary'
              }
              key={item.id}
              onClick={() => selectItem(idx)}
              onMouseMove={() => setSelectedIndex(idx)}
            >
              <span>{item.native}</span>
              <HighlightedText text={`:${item.id}:`} query={query} className='truncate pl-3' />
            </div>
          )
        })}
      </div>
    )
  }
)
