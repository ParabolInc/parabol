import type {ReactNode} from 'react'

interface Props {
  color: string
  title: ReactNode
  description: ReactNode
  // the editor puts its colour picker on the dot and its remove button in the corner
  dot?: ReactNode
  action?: ReactNode
  children?: ReactNode
}

// the Reflect phase's column, as PhaseItemColumn draws it
const RetroReflectColumn = (props: Props) => {
  const {color, title, description, dot, action, children} = props
  return (
    <div className='relative flex max-h-150 shrink-0 flex-col overflow-hidden rounded-lg border border-transparent bg-surface-column p-3 dark:border-hairline'>
      {dot ?? (
        <span
          className='absolute top-5 size-2 rounded-full shadow-[0_0_0_1px_var(--color-surface-app)]'
          style={{backgroundColor: color}}
        />
      )}
      {action && <div className='absolute top-2 right-2 z-2'>{action}</div>}
      <div className='flex w-74 flex-1 flex-col pb-1.5'>
        <div className='pb-3'>
          <div className='flex items-center font-semibold text-lg leading-6'>
            <span className='mr-2 size-2 shrink-0' />
            {title}
          </div>
          <div className='min-h-4 pl-4 text-fg-primary text-xs italic leading-4'>{description}</div>
        </div>
        {children}
      </div>
    </div>
  )
}

export default RetroReflectColumn
