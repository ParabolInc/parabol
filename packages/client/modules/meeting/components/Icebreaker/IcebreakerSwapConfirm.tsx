import * as Popover from '@radix-ui/react-popover'
import {type ReactElement, useState} from 'react'
import Avatar from '../../../../components/Avatar/Avatar'
import {Button} from '../../../../ui/Button/Button'
import plural from '../../../../utils/plural'
import type {CheckInTurn} from './CheckInTurn'
import {CHECK_IN_CARD_KINDS, type CheckInCardKind} from './checkInCardKinds'

interface Props {
  kind: CheckInCardKind
  answeredTurns: CheckInTurn[]
  firstTurn: CheckInTurn
  viewerId: string
  onConfirm: () => void
  children: ReactElement
}

const IcebreakerSwapConfirm = (props: Props) => {
  const {kind, answeredTurns, firstTurn, viewerId, onConfirm, children} = props
  const kindLabel = kind === 'question' ? '' : `${CHECK_IN_CARD_KINDS[kind].label} `
  const [isOpen, setIsOpen] = useState(false)
  const answerCount = answeredTurns.length
  const firstName = firstTurn.userId === viewerId ? 'you' : firstTurn.preferredName
  const confirm = () => {
    setIsOpen(false)
    onConfirm()
  }
  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger asChild>{children}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side='bottom'
          align='start'
          sideOffset={6}
          collisionPadding={8}
          className='z-50 w-80 max-w-[calc(100vw-16px)] rounded-lg border border-hairline bg-surface-raised p-4 text-fg-primary shadow-lg'
        >
          <h3 className='m-0 font-semibold text-sm'>{`Give everyone a new ${kindLabel}question?`}</h3>
          <p className='m-0 mt-1 text-fg-secondary text-sm'>
            {`Everyone answers the new one, so this clears ${answerCount} ${plural(answerCount, 'answer')} and the round starts over with ${firstName}. You can undo right after.`}
          </p>
          <div className='mt-3 flex items-center gap-2'>
            <div className='-space-x-1.5 flex shrink-0'>
              {answeredTurns.map(({stageId, picture, preferredName}) => (
                <Avatar
                  key={stageId}
                  picture={picture}
                  alt={preferredName}
                  className='h-6 w-6 border-2 border-surface-raised'
                />
              ))}
            </div>
            <span className='truncate text-fg-secondary text-xs'>
              {answeredTurns.map(({preferredName}) => preferredName).join(', ')}
            </span>
          </div>
          <div className='mt-4 flex justify-end gap-2'>
            <Popover.Close asChild>
              <Button variant='outline' size='sm'>
                Cancel
              </Button>
            </Popover.Close>
            <Button variant='primary' size='sm' onClick={confirm}>
              Clear answers and swap
            </Button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export default IcebreakerSwapConfirm
