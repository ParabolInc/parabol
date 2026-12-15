import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {TemplateGroups_templates$key} from '../../__generated__/TemplateGroups_templates.graphql'
import {cn} from '../../ui/cn'
import {Add} from '../../ui/icons'
import FEATURED_TEMPLATE_IDS from './featuredTemplateIds'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'
import TemplateRow from './TemplateRow'
import {getTemplateGroups} from './templateSelection'

interface Props {
  type: MeetingTypeEnum
  templatesRef: TemplateGroups_templates$key
  pickedTemplateId: string | undefined
  onPickTemplate: (templateId: string) => void
  onEditPickedTemplate: (() => void) | undefined
  onNewTemplate: (() => void) | undefined
  onBrowseAll: () => void
}

const TemplateGroups = (props: Props) => {
  const {type, templatesRef, pickedTemplateId, onPickTemplate, onBrowseAll} = props
  const {onEditPickedTemplate, onNewTemplate} = props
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
  const {yours, parabol, unlistedCount} = getTemplateGroups(
    templates,
    featuredIds,
    pickedTemplateId
  )
  const {ink} = MEETING_TYPE_INFO[type]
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
              onEdit={onEditPickedTemplate}
            />
          ))}
        </div>
      ))}
      <div className='flex flex-wrap gap-x-1 px-1'>
        {onNewTemplate && (
          <button
            type='button'
            onClick={onNewTemplate}
            className={cn(
              'flex min-h-9 cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent px-1.5 font-semibold text-sm hover:bg-surface-hover',
              ink
            )}
          >
            <Add className='text-base' />
            New template
          </button>
        )}
        {unlistedCount > 0 && (
          <button
            type='button'
            onClick={onBrowseAll}
            className={cn(
              'min-h-9 cursor-pointer rounded-md border-0 bg-transparent px-1.5 font-semibold text-sm hover:bg-surface-hover',
              ink
            )}
          >
            All {templates.length} templates
          </button>
        )}
      </div>
    </div>
  )
}

export default TemplateGroups
