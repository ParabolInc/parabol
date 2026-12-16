import type * as React from 'react'
import {useEffect, useRef} from 'react'
import {Search} from '~/ui/icons'
import {cn} from '../cn'
import useFocusAfterMenuAutoFocus from './useFocusAfterMenuAutoFocus'

interface Props {
  placeholder: string
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  value: string
  className?: string
  maxLength?: number
}

// keys the menu or its caller may handle: let them bubble
const RADIX_KEYS = new Set(['Escape', 'Tab', 'Enter', 'ArrowUp', 'ArrowDown'])
const MENU_CONTENT_SELECTOR = '[data-radix-menu-content]'
const MENU_ITEM_SELECTOR = '[role^="menuitem"]:not([data-disabled])'

// radix roves only when a key lands on the menu or an item, never on this input, so it moves focus itself
const getItemsBelow = (input: HTMLInputElement) => {
  const content = input.closest(MENU_CONTENT_SELECTOR)
  if (!content) return []
  return Array.from(content.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR)).filter(
    (item) => (input.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
  )
}

export const MenuSearch = (props: Props) => {
  const {onChange, placeholder, value, className, maxLength} = props
  const inputRef = useRef<HTMLInputElement>(null)
  useFocusAfterMenuAutoFocus(inputRef)
  useEffect(() => {
    const input = inputRef.current
    const content = input?.closest<HTMLElement>(MENU_CONTENT_SELECTOR)
    if (!input || !content) return
    const returnToSearch = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowUp' || e.target !== getItemsBelow(input)[0]) return
      e.preventDefault()
      input.focus()
    }
    content.addEventListener('keydown', returnToSearch)
    return () => content.removeEventListener('keydown', returnToSearch)
  }, [])
  return (
    <div className={cn('relative mx-2 mb-2 flex items-center', className)}>
      <Search className='pointer-events-none absolute left-2 h-[18px] w-[18px] text-fg-secondary' />
      <input
        ref={inputRef}
        autoComplete='off'
        name='search'
        maxLength={maxLength}
        onChange={(e) => {
          if (maxLength !== undefined) e.target.value = e.target.value.slice(0, maxLength)
          onChange(e)
        }}
        onKeyDown={(e) => {
          if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.nativeEvent.isComposing) {
            const itemsBelow = getItemsBelow(e.currentTarget)
            const nextItem = e.key === 'ArrowDown' ? itemsBelow[0] : itemsBelow.at(-1)
            if (nextItem) {
              e.preventDefault()
              nextItem.focus()
            }
          }
          // radix menus type-ahead on printable keys, which would steal focus from this input
          if (!RADIX_KEYS.has(e.key)) e.stopPropagation()
        }}
        placeholder={placeholder}
        value={value}
        className='block w-full appearance-none rounded-[2px] border border-hairline-field bg-inherit py-[3px] pr-0 pl-[34px] text-sm leading-6 outline-none focus:border-accent focus:shadow-[0_0_1px_1px_var(--color-sky-300)]'
      />
    </div>
  )
}
