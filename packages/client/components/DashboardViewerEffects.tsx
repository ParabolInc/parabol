import useNewFeatureSnackbar from '~/hooks/useNewFeatureSnackbar'
import useSnackNag from '~/hooks/useSnackNag'
import useSnacksForNewMeetings from '~/hooks/useSnacksForNewMeetings'
import type {DashboardQuery} from '../__generated__/DashboardQuery.graphql'
import ThemeSync from './ThemeSync'

interface Props {
  viewer: DashboardQuery['response']['viewer']
}

const DashboardViewerEffects = ({viewer}: Props) => {
  const activeMeetings = viewer.teams.flatMap((team) => team.activeMeetings).filter(Boolean)
  useSnackNag(viewer.overLimitCopy)
  useSnacksForNewMeetings(activeMeetings)
  useNewFeatureSnackbar(viewer)
  return <ThemeSync theme={viewer.theme} />
}

export default DashboardViewerEffects
