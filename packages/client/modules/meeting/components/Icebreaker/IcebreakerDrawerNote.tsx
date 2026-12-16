import type {ReactNode} from 'react'

interface Props {
  icon: ReactNode
  title: string
  children: ReactNode
}

// a word in Your answer about when the answer shows, so nobody wonders why the stage hasn't changed
const IcebreakerDrawerNote = ({icon, title, children}: Props) => (
  <div className='flex items-start gap-3 rounded-md bg-surface-well p-3 text-fg-primary'>
    <span className='flex shrink-0 text-xl'>{icon}</span>
    <div className='flex flex-col gap-1 text-sm'>
      <p className='m-0 font-semibold'>{title}</p>
      <p className='m-0 text-fg-secondary'>{children}</p>
    </div>
  </div>
)

export default IcebreakerDrawerNote
