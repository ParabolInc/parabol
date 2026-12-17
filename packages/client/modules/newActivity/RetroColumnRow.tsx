import type {ReactNode} from 'react'

interface Props {
  children: ReactNode
}

// A retro's columns keep the meeting's widths, scrolling when they don't fit. They start at the
// left, so they stay put when editing hides the template column and widens the board
const RetroColumnRow = ({children}: Props) => (
  <div className='flex h-full w-max gap-4'>{children}</div>
)

export default RetroColumnRow
