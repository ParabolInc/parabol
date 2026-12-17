import * as RadixDialog from '@radix-ui/react-dialog'
import {AnimatePresence, motion} from 'motion/react'
import {Dialog} from '../../ui/Dialog/Dialog'
import {DialogOverlay} from '../../ui/Dialog/DialogOverlay'
import SeriesCalendarRoot from './SeriesCalendarRoot'

interface Props {
  // a series, and any scheduled with it on other teams
  seriesIds: readonly string[]
  isOpen: boolean
  onClose: () => void
}

// Edit recurrence settings where New Activity is on: the calendar fills the window, the whole
// screen on a phone, so the grid has room for its fortnight
const SeriesCalendarDialog = ({seriesIds, isOpen, onClose}: Props) => (
  <Dialog isOpen={isOpen} onClose={onClose}>
    <AnimatePresence>
      {isOpen && (
        <RadixDialog.Portal forceMount>
          <DialogOverlay className='z-10' />
          <RadixDialog.Content
            forceMount
            asChild
            aria-describedby={undefined}
            onOpenAutoFocus={(e) => e.preventDefault()}
          >
            <motion.div
              className='fixed inset-0 z-20 mx-auto flex max-w-[1180px] flex-col overflow-hidden bg-surface-card text-fg-primary shadow-dialog focus:outline-hidden md:inset-8 md:rounded-lg dark:border dark:border-hairline-strong'
              initial={{opacity: 0, y: 8}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -8, transition: {duration: 0.15, ease: 'easeOut'}}}
              transition={{duration: 0.25, ease: 'easeIn'}}
            >
              <SeriesCalendarRoot seriesIds={seriesIds} />
            </motion.div>
          </RadixDialog.Content>
        </RadixDialog.Portal>
      )}
    </AnimatePresence>
  </Dialog>
)

export default SeriesCalendarDialog
