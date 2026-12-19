import Tune from '../../ui/icons/Tune'
import {Menu} from '../../ui/Menu/Menu'
import {MenuContent} from '../../ui/Menu/MenuContent'
import {MenuItemCheckbox} from '../../ui/Menu/MenuItemCheckbox'
import type {PollDraftValues} from '../../utils/polls/getPollDraftError'

interface Props {
  draft: PollDraftValues
  onChange: (draft: PollDraftValues) => void
}

const PollSettingsMenu = (props: Props) => {
  const {draft, onChange} = props
  const {allowMultiple, isAnonymous, hideResults} = draft
  return (
    <Menu
      trigger={
        <button
          type='button'
          className='inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 font-semibold text-fg-secondary text-xs hover:bg-surface-hover data-[state=open]:bg-surface-hover'
        >
          <Tune className='h-4 w-4' />
          Settings
        </button>
      }
    >
      <MenuContent
        align='start'
        side='top'
        aria-label='Poll settings'
        className='z-menu min-w-[240px]'
      >
        <MenuItemCheckbox
          checked={allowMultiple}
          onCheckedChange={(isChecked) => onChange({...draft, allowMultiple: isChecked === true})}
        >
          Let people pick more than one
        </MenuItemCheckbox>
        <MenuItemCheckbox
          checked={isAnonymous}
          onCheckedChange={(isChecked) => onChange({...draft, isAnonymous: isChecked === true})}
        >
          Anonymous votes
        </MenuItemCheckbox>
        <MenuItemCheckbox
          checked={!isAnonymous && hideResults}
          disabled={isAnonymous}
          onCheckedChange={(isChecked) => onChange({...draft, hideResults: isChecked === true})}
        >
          Hide results until I close it
        </MenuItemCheckbox>
      </MenuContent>
    </Menu>
  )
}

export default PollSettingsMenu
