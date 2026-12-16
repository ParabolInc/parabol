import {forwardRef} from 'react'
import {Lock} from '../../../ui/icons'
import {MenuRadioItem} from '../../../ui/Menu/MenuRadioItem'
import type {ScopeOption} from './ScopeFilterValue'

interface Props {
  option: ScopeOption
}

const ScopePickerOption = forwardRef<HTMLDivElement, Props>(({option}, ref) => {
  const {id, name, detail, isLocked} = option
  return (
    <MenuRadioItem ref={ref} value={id}>
      {detail ? (
        <span className='flex min-w-0 flex-col'>
          <span className='truncate'>{name}</span>
          <span className='truncate text-fg-secondary text-xs'>{detail}</span>
        </span>
      ) : (
        <span className='min-w-0 truncate'>{name}</span>
      )}
      {isLocked && (
        <>
          <Lock className='ml-2 size-[18px] shrink-0 text-fg-secondary' />
          <span className='sr-only'>No access</span>
        </>
      )}
    </MenuRadioItem>
  )
})

export default ScopePickerOption
