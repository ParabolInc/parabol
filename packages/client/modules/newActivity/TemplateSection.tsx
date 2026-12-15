import graphql from 'babel-plugin-relay/macro'
import {useState} from 'react'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {TemplateSection_teams$key} from '../../__generated__/TemplateSection_teams.graphql'
import type {TemplateSection_templates$key} from '../../__generated__/TemplateSection_templates.graphql'
import TeamPickerModal from '../../components/ActivityLibrary/TeamPickerModal'
import TemplateGroups from './TemplateGroups'
import TemplatePicture from './TemplatePicture'
import useCreateTemplate from './useCreateTemplate'

interface Props {
  type: MeetingTypeEnum
  templatesRef: TemplateSection_templates$key
  teamsRef: TemplateSection_teams$key
  pickedTemplateId: string | undefined
  runningTeamId: string | undefined
  onPickTemplate: (templateId: string) => void
  onBrowseAll: () => void
  onEditTemplate: (templateId: string, isCopy: boolean) => void
}

// A template the viewer's team owns opens in the editor; any other is copied to a team first
const TemplateSection = (props: Props) => {
  const {type, templatesRef, teamsRef, pickedTemplateId, runningTeamId} = props
  const {onPickTemplate, onBrowseAll, onEditTemplate} = props
  const templates = useFragment(
    graphql`
      fragment TemplateSection_templates on MeetingTemplate @relay(plural: true) {
        id
        category
        viewerLowestScope
        ...TemplatePicture_template
        ...TemplateGroups_templates
      }
    `,
    templatesRef
  )
  const teams = useFragment(
    graphql`
      fragment TemplateSection_teams on Team @relay(plural: true) {
        ...TeamPickerModal_teams
      }
    `,
    teamsRef
  )
  const [isCopyOpen, setIsCopyOpen] = useState(false)
  const [createTemplate] = useCreateTemplate()
  const pickedTemplate = templates.find(({id}) => id === pickedTemplateId)
  const openInEditor = (templateId: string, isCopy: boolean) => {
    onPickTemplate(templateId)
    onEditTemplate(templateId, isCopy)
  }
  const editPickedTemplate = () => {
    if (!pickedTemplate) return
    if (pickedTemplate.viewerLowestScope === 'TEAM') onEditTemplate(pickedTemplate.id, false)
    else setIsCopyOpen(true)
  }
  const newTemplate = () => {
    if (runningTeamId)
      createTemplate(type, runningTeamId, (templateId) => openInEditor(templateId, false))
  }
  return (
    <>
      {pickedTemplate && <TemplatePicture templateRef={pickedTemplate} />}
      {type === 'action' ? (
        <p className='m-0 text-fg-secondary text-sm leading-6'>
          Team Check-in runs the same way every week: an icebreaker, Solo Updates and the Team
          Agenda.
        </p>
      ) : (
        <TemplateGroups
          type={type}
          templatesRef={templates}
          pickedTemplateId={pickedTemplateId}
          onPickTemplate={onPickTemplate}
          onEditPickedTemplate={editPickedTemplate}
          onNewTemplate={newTemplate}
          onBrowseAll={onBrowseAll}
        />
      )}
      {isCopyOpen && pickedTemplate && (
        <TeamPickerModal
          teamsRef={teams}
          category={pickedTemplate.category}
          parentTemplateId={pickedTemplate.id}
          preferredTeamId={runningTeamId}
          type={type}
          isOpen
          closeModal={() => setIsCopyOpen(false)}
          onCreated={(templateId) => openInEditor(templateId, true)}
        />
      )}
    </>
  )
}

export default TemplateSection
