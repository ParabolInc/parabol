import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {TemplateEditorQuery} from '../../__generated__/TemplateEditorQuery.graphql'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {ArrowBack} from '../../ui/icons'
import EditableTemplateName from '../meeting/components/EditableTemplateName'
import {UnstyledTemplateSharing} from '../meeting/components/TemplateSharing'
import DeleteTemplateButton from './DeleteTemplateButton'
import TemplateEditorBody from './TemplateEditorBody'

interface Props {
  queryRef: PreloadedQuery<TemplateEditorQuery>
  isCopy: boolean
  onDone: () => void
  onDeleted: () => void
}

// Every change saves as it's made, so Done only closes the editor
const TemplateEditor = (props: Props) => {
  const {queryRef, isCopy, onDone, onDeleted} = props
  const data = usePreloadedQuery<TemplateEditorQuery>(
    graphql`
      query TemplateEditorQuery($templateId: ID!) {
        viewer {
          activity(activityId: $templateId) {
            id
            name
            type
            team {
              name
            }
            ...TemplateSharing_template
            ...TemplateEditorBody_template
          }
        }
      }
    `,
    queryRef
  )
  const template = data.viewer.activity
  if (!template) return null
  const {id: templateId, name, type, team} = template
  return (
    <section aria-label='Edit template' className='flex min-h-0 min-w-0 flex-1 flex-col'>
      <div className='flex min-h-14 shrink-0 items-center gap-2 border-hairline border-b px-2 py-2 md:px-6'>
        <button
          type='button'
          aria-label='Back'
          onClick={onDone}
          className='flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-secondary hover:bg-surface-hover md:hidden'
        >
          <ArrowBack className='text-[20px]' />
        </button>
        <div className='min-w-0 flex-1'>
          <EditableTemplateName
            className='font-semibold text-lg'
            name={name}
            templateId={templateId}
            isOwner
          />
        </div>
        {type !== 'teamHealth' && (
          <DeleteTemplateButton templateId={templateId} type={type} onDeleted={onDeleted} />
        )}
        <Button variant='dialogPrimary' size='md' onClick={onDone} className='hidden md:flex'>
          Done
        </Button>
      </div>
      <div className='min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-8'>
        <div
          className={cn(
            'flex max-w-2xl flex-col gap-4',
            type === 'retrospective' && 'xl:max-w-none'
          )}
        >
          <p className='m-0 text-fg-secondary text-sm'>
            {isCopy ? `This copy belongs to ${team.name}. ` : ''}Changes save as you make them.
          </p>
          {type !== 'teamHealth' && (
            <div className='w-max rounded-md border border-hairline-strong pl-3'>
              <UnstyledTemplateSharing isOwner template={template} readOnly={false} />
            </div>
          )}
          <TemplateEditorBody templateRef={template} />
        </div>
      </div>
    </section>
  )
}

export default TemplateEditor
