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
}

const PastMeetingMoreMenu = ({timelineEventId, teamName}: Props) => {
  const atmosphere = useAtmosphere()
  const [archiveTimelineEvent, submitting] = useArchiveTimelineEventMutation()
  const archive = () => {
    if (submitting) return
    archiveTimelineEvent({
      variables: {timelineEventId},
      onError: snackOnError(atmosphere)
    })
  }
  return (
    <Menu
      trigger={
        <Button
          variant='outline'
          size='md'
          shape='icon'
          aria-label='More'
          className={cn(
            focusOutlineClassName,
            'h-auto min-h-9 self-stretch p-0 data-[state=open]:border-accent'
          )}
        >
          <MoreVert className='text-xl' />
        </Button>
      }
    >
      <MenuContent align='end'>
        <MenuItem aria-disabled={submitting} isDisabled={submitting} onSelect={archive}>
          <Archive className={MENU_ITEM_ICON} />
          Archive for {teamName}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

export default PastMeetingMoreMenu
