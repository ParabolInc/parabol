import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {TemplateGroups_templates$key} from '../../__generated__/TemplateGroups_templates.graphql'
import FEATURED_TEMPLATE_IDS from './featuredTemplateIds'
import TemplateRow from './TemplateRow'
import {getTemplateGroups} from './templateSelection'

interface Props {
  type: MeetingTypeEnum
  templatesRef: TemplateGroups_templates$key
  pickedTemplateId: string | undefined
  onPickTemplate: (templateId: string) => void
}

const TemplateGroups = (props: Props) => {
  const {type, templatesRef, pickedTemplateId, onPickTemplate} = props
  const templates = useFragment(
    graphql`
      fragment TemplateGroups_templates on MeetingTemplate @relay(plural: true) {
        id
        scope
        teamId
        orgId
        lastUsedAt
        updatedAt
        ...TemplateRow_template
      }
    `,
    templatesRef
  )
  const featuredIds = FEATURED_TEMPLATE_IDS[type] ?? []
  const {yours, parabol} = getTemplateGroups(templates, featuredIds, pickedTemplateId)
  const groups = [
    {label: 'Yours', templates: yours},
    {label: 'Parabol', templates: parabol}
  ].filter((group) => group.templates.length > 0)
  return (
    <div className='flex flex-col gap-1.5'>
      {groups.map((group) => (
        <div key={group.label} className='flex flex-col gap-0.5'>
          <span className='px-2.5 py-1 font-semibold text-fg-muted text-xs'>{group.label}</span>
          {group.templates.map((template) => (
            <TemplateRow
              key={template.id}
              type={type}
              templateRef={template}
              isPicked={template.id === pickedTemplateId}
              onPick={() => onPickTemplate(template.id)}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

export default TemplateGroups
