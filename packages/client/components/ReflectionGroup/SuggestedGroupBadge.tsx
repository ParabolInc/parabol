import {motion} from 'motion/react'
import type {MouseEvent} from 'react'
import {AddToPhotos as AddToPhotosIcon} from '~/ui/icons'
import {cn} from '../../ui/cn'
import getMergePreviewColor from './getMergePreviewColor'

/** idle: the card belongs to a suggestion. match/source: that suggestion is being hovered */
export type SuggestedGroupBadgeState = 'idle' | 'match' | 'source'

interface Props {
  state: SuggestedGroupBadgeState
  /** The Group button is hovered, so the source and its matches all light up together */
  isGroupMatchArmed?: boolean
  /** Merge every matched group into this one. Only reachable from the source state */
  onGroup?: () => void
  /** Light the matches in the Group button's color, or show them when the resting hint is tapped */
  onHoverGroup?: () => void
  /** Pointer left the Group button, so the matches go back to their plain highlight */
  onLeaveGroup?: () => void
  /** Accept all is hovered: the group this one joins, shown in that group's color */
  mergeNumber?: number | null
}

// Wide enough to hold the icon, narrow enough that the arc clears the card's first line of text
const BADGE_SIZE = 20
// A quarter disc pinned to the card's top-right corner: the outer corner follows the card's own
// radius and the arc faces back into the card
const IDLE_RADII = {
  borderTopLeftRadius: 0,
  borderTopRightRadius: 4,
  borderBottomRightRadius: 0,
  borderBottomLeftRadius: BADGE_SIZE
}
// Half the pill's height is enough to round both ends, and it interpolates cleanly from the disc
const PILL_RADII = {
  borderTopLeftRadius: 12,
  borderTopRightRadius: 12,
  borderBottomRightRadius: 12,
  borderBottomLeftRadius: 12
}

/**
 * Advertises that a card belongs to a suggested group before anyone hovers it.
 *
 * At rest it's a quarter disc in the corner, mirroring the prompt's ColorBadge on the other side.
 * Hovering anywhere on the group promotes it in place — the same element grows into the pill (or
 * the Group button on the hovered group itself) and deepens in color, so the hint and the action
 * read as one affordance rather than two badges swapping.
 */
const SuggestedGroupBadge = (props: Props) => {
  const {state, isGroupMatchArmed, onGroup, onHoverGroup, onLeaveGroup, mergeNumber} = props
  const isIdle = state === 'idle'
  const isSource = state === 'source'
  const radii = isIdle ? IDLE_RADII : PILL_RADII
  // The button springs out of the hint in the corner, so mid-growth it passes under cursors the
  // settled button never covers. A layout animation only transforms, so the offset box is where it
  // settles, and only a pointer inside that box arms the merge
  const armOverSettledButton = (e: MouseEvent<HTMLButtonElement>) => {
    const {currentTarget: button, clientX, clientY} = e
    const parentRect = button.offsetParent?.getBoundingClientRect()
    const left = (parentRect?.left ?? 0) + button.offsetLeft
    const top = (parentRect?.top ?? 0) + button.offsetTop
    const isOverSettledButton =
      clientX >= left &&
      clientX < left + button.offsetWidth &&
      clientY >= top &&
      clientY < top + button.offsetHeight
    if (isOverSettledButton && !isGroupMatchArmed) onHoverGroup?.()
  }
  return (
    <motion.button
      type='button'
      layout
      // A tap has no hover to promote the hint with, so the badge itself is the promotion: the
      // first tap grows it into the Group button, the second one merges. Only tab-reachable once
      // it is that button, so a board of hints doesn't become a board of tab stops
      tabIndex={isSource ? 0 : -1}
      aria-label={isSource ? 'Group these reflections' : 'Show the suggested group'}
      initial={{opacity: 0, ...radii}}
      animate={{opacity: 1, ...radii}}
      exit={{opacity: 0}}
      transition={{
        type: 'spring',
        stiffness: 500,
        damping: 40,
        mass: 0.6,
        opacity: {duration: 0.15}
      }}
      onClick={isSource ? onGroup : onHoverGroup}
      onMouseEnter={armOverSettledButton}
      onMouseMove={armOverSettledButton}
      onMouseLeave={onLeaveGroup}
      className={cn(
        'absolute z-10 flex cursor-pointer overflow-hidden font-semibold text-white transition-colors duration-150',
        // Grape is categorical and doesn't flip with the theme, so the resting hint is a step
        // lighter than the lit state in light mode and a step dimmer in dark mode
        isIdle
          ? 'top-0 right-0 size-5 items-start justify-end bg-grape-500 p-0.5 dark:bg-grape-600/60'
          : '-top-2 right-2 items-center justify-center whitespace-nowrap px-2 py-0.5 text-xs leading-4 shadow',
        !isIdle &&
          (mergeNumber
            ? getMergePreviewColor(mergeNumber).badge
            : isGroupMatchArmed
              ? 'bg-grape-700 dark:bg-grape-500'
              : 'bg-grape-600'),
        // Darkening on hover reads as "pressed" on a light board but as fading into the surface on
        // a dark one, where lifting to grape-500 (the Suggest Groups fill) is the legible direction
        isSource && 'hover:bg-grape-700 dark:hover:bg-grape-500',
        // A mouse promotes the hint by hovering the group, and the hint grows out from under the
        // cursor as it does, so letting it take the pointer would arm the merge and disarm it
        // again in one motion. Only a coarse pointer, which has no hover, gets to hit it directly
        !isSource && 'pointer-events-none pointer-coarse:pointer-events-auto'
      )}
    >
      <motion.span layout='position' className='flex items-center gap-0.5'>
        {isSource ? (
          'Group ✨'
        ) : (
          <>
            <AddToPhotosIcon className='size-3' />
            {mergeNumber}
          </>
        )}
      </motion.span>
    </motion.button>
  )
}

export default SuggestedGroupBadge
