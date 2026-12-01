import graphql from 'babel-plugin-relay/macro'
import {useMemo} from 'react'
import {useFragment} from 'react-relay'
import type {
  IdleMeetings_viewer$data,
  IdleMeetings_viewer$key
} from '../../__generated__/IdleMeetings_viewer.graphql'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import getIdleMeetings from './getIdleMeetings'
import IdleMeetingsHeader from './IdleMeetingsHeader'

export type IdleMeeting = IdleMeetings_viewer$data['teams'][number]['activeMeetings'][number] & {
  idleDays: number
}

interface Props {
  viewerRef: IdleMeetings_viewer$key
}

const IdleMeetings = (props: Props) => {
  const {viewerRef} = props
  const viewer = useFragment(
    graphql`
      fragment IdleMeetings_viewer on User {
        teams {
          activeMeetings {
            id
            name
            meetingType
            updatedAt
            scheduledEndTime
            facilitatorStageId
            phases {
              phaseType
              stages {
                id
                isComplete
              }
            }
          }
        }
      }
    `,
    viewerRef
  )
  const idleMeetings = useMemo(() => getIdleMeetings(viewer.teams, Date.now()), [viewer.teams])
  useDocumentTitle('End idle meetings | Parabol', 'Activities')

  return (
    <div className='mx-auto flex w-full max-w-280 flex-col fuzzy-tablet:px-5 px-2 fuzzy-tablet:pb-16 pb-12'>
      <IdleMeetingsHeader idleMeetingCount={idleMeetings.length} />
    </div>
  )
}

export default IdleMeetings
