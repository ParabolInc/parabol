import graphql from 'babel-plugin-relay/macro'
import {useRef} from 'react'
import {useFragment} from 'react-relay'
import type {PollCardMenu_poll$key} from '~/__generated__/PollCardMenu_poll.graphql'
import useAtmosphere from '~/hooks/useAtmosphere'
import {snackOnError} from '~/mutations/handlers/snackOnError'
import useDeletePollMutation from '~/mutations/useDeletePollMutation'
import {cn} from '~/ui/cn'
import {ContentCopy, DeleteOutline, Edit, Lock, MoreVert} from '~/ui/icons'
import {Menu} from '~/ui/Menu/Menu'
import {MenuContent} from '~/ui/Menu/MenuContent'
import {MENU_ITEM_ICON, MenuItem} from '~/ui/Menu/MenuItem'
import {MenuSeparator} from '~/ui/Menu/MenuSeparator'
import formatPollResults from '~/utils/polls/formatPollResults'
import type {PollCardActions} from '~/utils/polls/getPollCardActions'

interface Props {
  pollRef: PollCardMenu_poll$key
  actions: PollCardActions
  onEdit: () => void
  onClose: () => void
  isClosing: boolean
}

const PollCardMenu = (props: Props) => {
  const {pollRef, actions, onEdit, onClose, isClosing} = props
  const poll = useFragment(
    graphql`
      fragment PollCardMenu_poll on Poll {
        id
        title
        options {
          title
          voteCount
        }
        voters {
          id
        }
      }
    `,
    pollRef
  )
  const atmosphere = useAtmosphere()
  const [deletePoll] = useDeletePollMutation()
  const {id: pollId, title, options, voters} = poll
  const copyResults = () => {
    const results = formatPollResults(
      title,
      options.map((option) => ({title: option.title, voteCount: option.voteCount ?? null})),
      voters.length
    )
    navigator.clipboard.writeText(results).then(
      () => {
        atmosphere.eventEmitter.emit('addSnackbar', {
          key: `copyPollResults:${pollId}`,
          autoDismiss: 3,
          message: 'Copied the poll results'
        })
      },
      snackOnError(atmosphere, 'copyPollResultsError')
    )
  }
  const isEditChosenRef = useRef(false)
  const chooseEdit = () => {
    isEditChosenRef.current = true
    onEdit()
  }
  return (
    <Menu
      trigger={
        <button
          type='button'
          aria-label='Poll options'
          className='absolute top-1.5 right-1 flex size-8 cursor-pointer items-center justify-center rounded-md text-fg-secondary hover:bg-surface-hover data-[state=open]:bg-surface-hover md:top-2 md:right-1.5 md:size-7'
        >
          <MoreVert className='size-[18px]' />
        </button>
      }
    >
      <MenuContent
        align='end'
        aria-label='Poll options'
        className='min-w-[232px]'
        onCloseAutoFocus={(event) => {
          if (isEditChosenRef.current) event.preventDefault()
          isEditChosenRef.current = false
        }}
      >
        {actions.canEdit && (
          <MenuItem className='min-h-8 md:min-h-7' onSelect={chooseEdit}>
            <Edit className={MENU_ITEM_ICON} />
            Edit poll
          </MenuItem>
        )}
        {actions.canClose && (
          <MenuItem className='min-h-8 md:min-h-7' isDisabled={isClosing} onSelect={onClose}>
            <Lock className={MENU_ITEM_ICON} />
            Close poll
          </MenuItem>
        )}
        <MenuItem className='min-h-8 md:min-h-7' onSelect={copyResults}>
          <ContentCopy className={MENU_ITEM_ICON} />
          Copy results
        </MenuItem>
        {actions.canDelete && (
          <>
            <MenuSeparator />
            <MenuItem
              className='min-h-8 md:min-h-7'
              onSelect={() => deletePoll({variables: {pollId}})}
            >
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
