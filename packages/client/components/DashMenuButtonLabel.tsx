import useFeatureLaunch from '../hooks/useFeatureLaunch'
import LaunchMenuGlow from './LaunchMenuGlow'

interface Props {
  hasMet: boolean
  // the open sidebar shows the launch on Reports itself
  isLaunchHidden?: boolean
  glowClassName?: string
}

const DashMenuButtonLabel = (props: Props) => {
  const {hasMet, isLaunchHidden, glowClassName} = props
  const [reportsLaunch] = useFeatureLaunch('reports', hasMet)
  const status = isLaunchHidden ? 'off' : reportsLaunch
  return (
    <>
      <LaunchMenuGlow status={status} className={glowClassName} />
      <span className='sr-only'>
        {status === 'new' ? 'Toggle dashboard menu. New: Reports' : 'Toggle dashboard menu'}
      </span>
    </>
  )
}

export default DashMenuButtonLabel
