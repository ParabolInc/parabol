import {Menu} from '~/ui/Menu/Menu'
import {MenuContent} from '~/ui/Menu/MenuContent'
import {MenuItem} from '~/ui/Menu/MenuItem'
import {MenuLabelTrigger} from '~/ui/Menu/MenuLabelTrigger'
import type {PageRoleEnum} from '../../__generated__/useUpdatePageAccessMutation.graphql'
import {getPageRoleLabel} from './getPageRoleLabel'
import {pageRoleOptions} from './pageRoleOptions'

interface Props {
  canRemove?: boolean
  defaultRole: PageRoleEnum
  onClick: (role: PageRoleEnum | null) => void
  noOwner?: boolean
}

export const PageAccessComboboxControl = (props: Props) => {
  const {onClick, defaultRole, canRemove, noOwner} = props
  const roleLabel = getPageRoleLabel(defaultRole)
  return (
    <Menu
      trigger={
        <MenuLabelTrigger
          className='shrink-0 border border-hairline-field bg-surface-input'
          labelClassName='whitespace-nowrap pr-0 text-md font-medium text-fg-primary'
        >
          {roleLabel}
        </MenuLabelTrigger>
      }
      className='group'
    >
      <MenuContent align='end' sideOffset={4} className='max-h-80'>
        {pageRoleOptions.map(({value, label, description}) => {
          if (noOwner && value === 'owner') return null
          return (
            <MenuItem
              key={value}
              onSelect={() => {
                onClick(value)
              }}
            >
              <div className='flex flex-col'>
                <div className='text-fg-primary'>{label}</div>
                <div className='font-semibold text-fg-secondary text-xs'>{description}</div>
              </div>
            </MenuItem>
          )
        })}
        {canRemove && (
          <>
            <hr className={'my-1 h-0.25 bg-hairline-strong'}></hr>
            <MenuItem
              className={'hover:text-tomato-700'}
              key={'remove'}
              onSelect={() => {
                onClick(null)
              }}
            >
              <div className='flex flex-col font-bold'>
                <div>{'Remove'}</div>
              </div>
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  )
}
