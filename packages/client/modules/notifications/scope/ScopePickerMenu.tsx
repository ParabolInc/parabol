import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {forwardRef, type KeyboardEvent, useRef} from 'react'
import {EmptyDropdownMenuItemLabel} from '../../../components/EmptyDropdownMenuItemLabel'
import useSearchFilter from '../../../hooks/useSearchFilter'
import {cn} from '../../../ui/cn'
import {MenuContent} from '../../../ui/Menu/MenuContent'
import {MenuRadioItem} from '../../../ui/Menu/MenuRadioItem'
import {MenuSearch} from '../../../ui/Menu/MenuSearch'
import {MENU_SEARCH_THRESHOLD} from '../../../ui/Menu/menuSearchThreshold'
import menuSectionTitleClass from '../../../ui/Menu/menuSectionTitleClass'
import pickerMenuContentClassName from '../../../ui/Menu/pickerMenuContentClassName'
import useFocusAfterMenuAutoFocus from '../../../ui/Menu/useFocusAfterMenuAutoFocus'
import type {ScopeKind, ScopeOption} from './ScopeFilterValue'
import SCOPE_KIND_COPY from './scopeKindCopy'

interface Props {
  kind: ScopeKind
  options: readonly ScopeOption[]
  pickedId: string | null
  shouldFocusFirstItem: boolean
  onPick: (id: string | null) => void
}

const ScopePickerMenu = forwardRef<HTMLDivElement, Props>((props, ref) => {
  const {kind, options, pickedId, shouldFocusFirstItem, onPick} = props
  const {allLabel, menuLabel, menuHeading, searchPlaceholder, noMatchLabel} = SCOPE_KIND_COPY[kind]
  const {query, filteredItems, onQueryChange} = useSearchFilter(options, (option) => option.name)
  const hasSearch = kind === 'page' || options.length > MENU_SEARCH_THRESHOLD
  const allItemRef = useRef<HTMLDivElement>(null)
  const firstMatchRef = useRef<HTMLDivElement>(null)
  useFocusAfterMenuAutoFocus(allItemRef, !hasSearch && shouldFocusFirstItem)
  const pickFirstMatch = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' || !query || !(e.target instanceof HTMLInputElement)) return
    if (e.nativeEvent.isComposing) return
    e.preventDefault()
    firstMatchRef.current?.click()
  }
  return (
    <MenuContent
      ref={ref}
      aria-label={menuLabel}
      align='start'
      sideOffset={4}
      className={pickerMenuContentClassName}
      onKeyDown={pickFirstMatch}
    >
      <div className={cn(menuSectionTitleClass, 'shrink-0')}>{menuHeading}</div>
      {hasSearch && (
        <MenuSearch
          className='my-1 shrink-0'
          placeholder={searchPlaceholder}
          onChange={onQueryChange}
          value={query}
        />
      )}
      <DropdownMenu.RadioGroup
        value={pickedId ?? ''}
        onValueChange={(value) => onPick(value || null)}
        className='min-h-0 overflow-auto py-1'
      >
        {!query && (
          <MenuRadioItem ref={allItemRef} value=''>
            {allLabel}
          </MenuRadioItem>
        )}
        {filteredItems.length === 0 && (
          <EmptyDropdownMenuItemLabel>{noMatchLabel}</EmptyDropdownMenuItemLabel>
        )}
        {filteredItems.map(({id, name}, index) => (
          <MenuRadioItem key={id} ref={index === 0 ? firstMatchRef : undefined} value={id}>
            <span className='min-w-0 truncate'>{name}</span>
          </MenuRadioItem>
        ))}
      </DropdownMenu.RadioGroup>
    </MenuContent>
  )
})

export default ScopePickerMenu
