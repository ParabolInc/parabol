import type {useIsActivitiesEnabled_viewer$key} from '../../__generated__/useIsActivitiesEnabled_viewer.graphql'
import useIsActivitiesEnabled from '../../hooks/useIsActivitiesEnabled'

interface Props {
  viewerRef: useIsActivitiesEnabled_viewer$key | null
}

const MeetingsNavLabel = (props: Props) => {
  const {viewerRef} = props
  return useIsActivitiesEnabled(viewerRef) ? 'Activities' : 'Meetings'
}

export default MeetingsNavLabel
