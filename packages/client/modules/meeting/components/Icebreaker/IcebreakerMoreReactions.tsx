import * as Popover from '@radix-ui/react-popover'
import {useState} from 'react'
import ReactjiPicker from '../../../../components/ReactjiPicker'
import {Button} from '../../../../ui/Button/Button'
import {MoreHoriz} from '../../../../ui/icons'

interface Props {
  onPick: (reactji: string, originX: number) => void
}

// any emoji at all, from the same picker reactions use everywhere else in the app
const IcebreakerMoreReactions = ({onPick}: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  const [originX, setOriginX] = useState(0)
  return (
    <Popover.Root open={isOpen} onOpenChange={setIsOpen} modal>
      <Popover.Trigger asChild>
        <Button
          variant='flat'
          shape='icon'
          aria-label='More reactions'
          onClick={(e) => {
            const {left, width} = e.currentTarget.getBoundingClientRect()
            setOriginX(left + width / 2)
          }}
          className='h-11 w-11 rounded-md text-fg-secondary focus:bg-transparent data-[state=open]:bg-surface-hover'
        >
          <MoreHoriz className='text-2xl' />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side='top'
          sideOffset={8}
          collisionPadding={8}
          className='z-20 data-[side=top]:animate-slide-up'
        >
          <ReactjiPicker
            onClick={(reactji) => {
              setIsOpen(false)
              onPick(reactji, originX)
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

export default IcebreakerMoreReactions
