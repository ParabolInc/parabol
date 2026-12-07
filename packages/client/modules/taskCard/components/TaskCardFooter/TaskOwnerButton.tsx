import type {ComponentPropsWithRef} from 'react'
import {cn} from '~/ui/cn'
import {ArrowDropDown, AssignmentInd as AssignmentIndIcon} from '~/ui/icons'
import avatarUser from '../../../../styles/theme/images/avatar-user.svg'

interface Props extends ComponentPropsWithRef<'button'> {
  owner: {picture: string; preferredName: string} | null
  canAssign: boolean
  hasCaret: boolean
}

const TaskOwnerButton = (props: Props) => {
  const {owner, canAssign, hasCaret, ...buttonProps} = props
  const userImage = owner?.picture || avatarUser
  const preferredName = owner?.preferredName || 'Unassigned'
  return (
    <button
      aria-label='Assign this task to a teammate'
      {...buttonProps}
      className={cn(
        'flex h-6 max-w-full items-center border-0 bg-transparent p-0 text-inherit leading-inherit shadow-none outline-none hover:shadow-none focus:shadow-none [&:focus>div]:border-fg-primary [&:focus>div]:text-fg-primary [&:hover>div]:border-fg-primary [&:hover>div]:text-fg-primary',
        canAssign &&
          '-ml-1 rounded-sm pr-0.5 pl-1 hover:bg-surface-hover focus-visible:bg-surface-hover data-[state=open]:bg-surface-hover'
      )}
    >
      <div
        className={cn(
          'mr-1.5 h-6 w-6 rounded-full',
          owner ? 'bg-transparent text-transparent' : 'bg-slate-600'
        )}
      >
        {owner ? (
          <img className='mr-1 h-6 w-6 rounded-full' alt={preferredName} src={userImage} />
        ) : (
          <div className='relative top-px flex h-[22px] w-[22px] cursor-pointer items-center justify-center text-white [&_svg]:text-[22px]'>
            <AssignmentIndIcon />
          </div>
        )}
      </div>
      <div className='block min-w-0 max-w-full truncate break-words text-left font-semibold text-fg-secondary text-xs leading-6'>
        {preferredName}
      </div>
      {hasCaret && <ArrowDropDown className='h-4 w-4 flex-none text-fg-secondary' />}
    </button>
  )
}

export default TaskOwnerButton
