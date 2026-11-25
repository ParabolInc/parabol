import useFeatureLaunch from '../../hooks/useFeatureLaunch'
import LaunchNavGlow from './LaunchNavGlow'

interface Props {
  hasMet: boolean
}

const ReportsLaunchNavGlow = ({hasMet}: Props) => {
  const [reportsLaunch] = useFeatureLaunch('reports', hasMet)
  return <LaunchNavGlow status={reportsLaunch} />
}

export default ReportsLaunchNavGlow
