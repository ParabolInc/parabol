import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {PollCardMenu_poll$key} from '~/__generated__/PollCardMenu_poll.graphql'
import useAtmosphere from '~/hooks/useAtmosphere'
import useClosePollMutation from '~/mutations/useClosePollMutation'
import useDeletePollMutation from '~/mutations/useDeletePollMutation'
import {cn} from '~/ui/cn'
import {ContentCopy, DeleteOutline, Edit, Lock, MoreVert} from '~/ui/icons'
import {Menu} from '~/ui/Menu/Menu'
import {MenuContent} from '~/ui/Menu/MenuContent'
import {MENU_ITEM_ICON, MenuItem} from '~/ui/Menu/MenuItem'
import {MenuSeparator} from '~/ui/Menu/MenuSeparator'
import formatPollResults from '~/utils/polls/formatPollResults'

interface Props {
  pollRef: PollCardMenu_poll$key
  canManage: boolean
  hasVotes: boolean
  isMeetingEnded: boolean
  onEdit: (() => void) | null
}

const PollCardMenu = (props: Props) => {
  const {pollRef, canManage, hasVotes, isMeetingEnded, onEdit} = props
  const poll = useFragment(
    graphql`
      fragment PollCardMenu_poll on Poll {
        id
        title
        closedAt
        options {
          title
          voteCount
        }
      }
    `,
    pollRef
  )
  const atmosphere = useAtmosphere()
  const [closePoll] = useClosePollMutation()
  const [deletePoll] = useDeletePollMutation()
  const {id: pollId, title, options} = poll
  const isOpen = !poll.closedAt && !isMeetingEnded
  const copyResults = () => {
    const results = formatPollResults(
      title,
      options.map((option) => ({title: option.title, voteCount: option.voteCount ?? null}))
    )
    navigator.clipboard.writeText(results).then(() => {
      atmosphere.eventEmitter.emit('addSnackbar', {
        key: `copyPollResults:${pollId}`,
        autoDismiss: 3,
        message: 'Copied the poll results'
      })
    })
  }
  const editPoll = () => {
    deletePoll({variables: {pollId}, onCompleted: () => onEdit?.()})
  }
  return (
    <Menu
      trigger={
        <button
          type='button'
          aria-label='Poll options'
          className='absolute top-2 right-1.5 flex size-7 cursor-pointer items-center justify-center rounded-md text-fg-secondary hover:bg-surface-hover data-[state=open]:bg-surface-hover'
        >
          <MoreVert className='size-[18px]' />
        </button>
      }
    >
      <MenuContent align='end' aria-label='Poll options' className='z-menu min-w-[232px]'>
        {canManage && isOpen && !hasVotes && onEdit && (
          <MenuItem onSelect={editPoll}>
            <Edit className={MENU_ITEM_ICON} />
            Edit poll
          </MenuItem>
        )}
        {canManage && isOpen && (
          <MenuItem onSelect={() => closePoll({variables: {pollId}})}>
            <Lock className={MENU_ITEM_ICON} />
            Close poll
          </MenuItem>
        )}
        <MenuItem onSelect={copyResults}>
          <ContentCopy className={MENU_ITEM_ICON} />
          Copy results
        </MenuItem>
        {canManage && (
          <>
            <MenuSeparator />
            <MenuItem onSelect={() => deletePoll({variables: {pollId}})}>
              <DeleteOutline className={cn(MENU_ITEM_ICON, 'text-fg-error')} />
              Delete poll
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  )
}

export default PollCardMenu
