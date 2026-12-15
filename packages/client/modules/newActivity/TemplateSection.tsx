import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {TemplateSection_templates$key} from '../../__generated__/TemplateSection_templates.graphql'
import TemplateGroups from './TemplateGroups'
import TemplatePicture from './TemplatePicture'

interface Props {
  type: MeetingTypeEnum
  templatesRef: TemplateSection_templates$key
  pickedTemplateId: string | undefined
  onPickTemplate: (templateId: string) => void
  onBrowseAll: () => void
  onEditPickedTemplate: (() => void) | undefined
  onNewTemplate: (() => void) | undefined
}

const TemplateSection = (props: Props) => {
  const {type, templatesRef, pickedTemplateId, onPickTemplate, onBrowseAll} = props
  const {onEditPickedTemplate, onNewTemplate} = props
  const templates = useFragment(
    graphql`
      fragment TemplateSection_templates on MeetingTemplate @relay(plural: true) {
        id
        ...TemplatePicture_template
        ...TemplateGroups_templates
      }
    `,
    templatesRef
  )
  const pickedTemplate = templates.find(({id}) => id === pickedTemplateId)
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
          onEditPickedTemplate={onEditPickedTemplate}
          onNewTemplate={onNewTemplate}
          onBrowseAll={onBrowseAll}
        />
      )}
    </>
  )
}

export default TemplateSection
