import {type ReactNode, useContext} from 'react'
import DemoMeetingBar from './DemoMeetingBar'
import DemoPhaseContext from './DemoPhaseContext'

interface Props {
  action?: ReactNode
  children: ReactNode
}

const EditorStage = ({action, children}: Props) => {
  const phase = useContext(DemoPhaseContext)
  return (
    <div className='absolute inset-0 flex flex-col'>
      <DemoMeetingBar title={phase?.label} description={phase?.description} action={action} />
      <div className='relative min-h-0 flex-1'>
        <div className='absolute inset-0 overflow-hidden'>{children}</div>
      </div>
    </div>
  )
}

export default EditorStage
