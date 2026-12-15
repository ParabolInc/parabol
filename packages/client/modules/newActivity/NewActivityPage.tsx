import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {NewActivityPage_viewer$key} from '../../__generated__/NewActivityPage_viewer.graphql'
import useDocumentTitle from '../../hooks/useDocumentTitle'
import MeetingTypeList from './MeetingTypeList'
import NewActivityHeader from './NewActivityHeader'
import NewActivityPanel from './NewActivityPanel'

interface Props {
  viewerRef: NewActivityPage_viewer$key
}

const NewActivityPage = (props: Props) => {
  const {viewerRef} = props
  const viewer = useFragment(
    graphql`
      fragment NewActivityPage_viewer on User {
        preferredTeamId
        teams {
          id
          lastMeetingType
          ...NewActivityPanel_teams
        }
        availableTemplates(first: 2000) @connection(key: "ActivityLibrary_availableTemplates") {
          edges {
            node {
              ...NewActivityPanel_templates
            }
          }
        }
      }
    `,
    viewerRef
  )
  useDocumentTitle('Start a meeting | Parabol', 'Start a meeting')
  const {preferredTeamId, teams, availableTemplates} = viewer
  const [type, setType] = useState<MeetingTypeEnum>(
    () => teams.find(({id}) => id === preferredTeamId)?.lastMeetingType ?? 'retrospective'
  )
  // a pick stays local until Start, so looking around never changes a team's template
  const [picks, setPicks] = useState<Partial<Record<MeetingTypeEnum, string>>>({})
  const [chosenTeamId, setChosenTeamId] = useState(preferredTeamId)
  const templates = availableTemplates.edges.map(({node}) => node)

  return (
    <div className='flex h-dvh flex-col bg-surface-card text-fg-primary'>
      <NewActivityHeader />
      <div className='flex min-h-0 flex-1'>
        <MeetingTypeList selectedType={type} onSelectType={setType} />
        <NewActivityPanel
          type={type}
          templatesRef={templates}
          teamsRef={teams}
          pickedTemplateId={picks[type]}
          onPickTemplate={(templateId) => setPicks((prev) => ({...prev, [type]: templateId}))}
          chosenTeamId={chosenTeamId}
          onChooseTeam={setChosenTeamId}
        />
      </div>
    </div>
  )
}

export default NewActivityPage
