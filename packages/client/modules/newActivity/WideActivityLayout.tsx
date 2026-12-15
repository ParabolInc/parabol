import type {ReactNode} from 'react'
import {cn} from '../../ui/cn'

interface Props {
  center: ReactNode
  templateSection: ReactNode
  settingsSection: ReactNode
  startBar: ReactNode
  isAsideHidden: boolean
}

const WideActivityLayout = (props: Props) => {
  const {center, templateSection, settingsSection, startBar, isAsideHidden} = props
  return (
    <div className='flex min-w-0 flex-1'>
      <div className='flex min-w-0 flex-1 flex-col'>{center}</div>
      <aside
        aria-label='Template and settings'
        className={cn(
          'flex w-80 shrink-0 flex-col border-hairline border-l',
          isAsideHidden && 'hidden'
        )}
      >
        <div className='flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4'>
          {templateSection}
          <div className='flex flex-col gap-3 border-hairline border-t pt-4'>{settingsSection}</div>
        </div>
        {startBar}
      </aside>
    </div>
  )
}

export default WideActivityLayout
