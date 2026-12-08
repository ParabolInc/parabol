import {useRef} from 'react'
import useAtmosphere from '../../../hooks/useAtmosphere'
import {snackOnError} from '../../../mutations/handlers/snackOnError'
import useArchiveTimelineEventMutation from '../../../mutations/useArchiveTimelineEventMutation'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import {Archive, MoreVert} from '../../../ui/icons'
import {Menu} from '../../../ui/Menu/Menu'
import {MenuContent} from '../../../ui/Menu/MenuContent'
import {MENU_ITEM_ICON, MenuItem} from '../../../ui/Menu/MenuItem'

interface Props {
  timelineEventId: string
  teamName: string
  onArchived: () => void
  onArchiveRefused?: () => void
}

const PastMeetingMoreMenu = ({timelineEventId, teamName, onArchived, onArchiveRefused}: Props) => {
  const atmosphere = useAtmosphere()
  const [archiveTimelineEvent, submitting] = useArchiveTimelineEventMutation()
  const hasChosenArchiveRef = useRef(false)
  const moreButtonRef = useRef<HTMLButtonElement>(null)
  const archive = () => {
    if (submitting) return
    hasChosenArchiveRef.current = true
    archiveTimelineEvent({
      variables: {timelineEventId},
      onCompleted: () => onArchived(),
      onError: (error) => {
        hasChosenArchiveRef.current = false
        snackOnError(atmosphere)(error)
        moreButtonRef.current?.focus()
        onArchiveRefused?.()
      }
    })
  }
  return (
    <Menu
      trigger={
        <Button
          ref={moreButtonRef}
          variant='outline'
          size='md'
          shape='icon'
          aria-label='More'
          className={cn(focusOutlineClassName, 'p-0 data-[state=open]:border-accent')}
        >
          <MoreVert className='text-xl' />
        </Button>
      }
    >
      <MenuContent
        align='end'
        onCloseAutoFocus={(event) => {
          if (hasChosenArchiveRef.current) event.preventDefault()
        }}
      >
        <MenuItem aria-disabled={submitting} isDisabled={submitting} onSelect={archive}>
          <Archive className={MENU_ITEM_ICON} />
          Archive for {teamName}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

export default PastMeetingMoreMenu
