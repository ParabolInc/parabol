import graphql from 'babel-plugin-relay/macro'
import {type PreloadedQuery, usePreloadedQuery} from 'react-relay'
import type {TemplateEditorQuery} from '../../__generated__/TemplateEditorQuery.graphql'
import {Button} from '../../ui/Button/Button'
import {ArrowBack} from '../../ui/icons'
import EditableTemplateName from '../meeting/components/EditableTemplateName'
import {UnstyledTemplateSharing} from '../meeting/components/TemplateSharing'
import ActivityFrame from './ActivityFrame'
import DeleteTemplateButton from './DeleteTemplateButton'
import TemplateEditorBody from './TemplateEditorBody'

interface Props {
  queryRef: PreloadedQuery<TemplateEditorQuery>
  onDone: () => void
  onDeleted: () => void
}

// Every change saves as it's made, so Done only closes the editor
const TemplateEditor = (props: Props) => {
  const {queryRef, onDone, onDeleted} = props
  const data = usePreloadedQuery<TemplateEditorQuery>(
    graphql`
      query TemplateEditorQuery($templateId: ID!) {
        viewer {
          activity(activityId: $templateId) {
            id
            name
            type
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
  const {id: templateId, name, type} = template
  const sharing = type !== 'teamHealth' && (
    <div className='flex h-9 w-max items-center rounded-md border border-hairline-strong bg-surface-card pl-3'>
      <UnstyledTemplateSharing isOwner template={template} readOnly={false} />
    </div>
  )
  return (
    <section aria-label='Edit template' className='flex min-h-0 min-w-0 flex-1 flex-col'>
      <ActivityFrame
        type={type}
        leading={
          <button
            type='button'
            aria-label='Back'
            onClick={onDone}
            className='flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-fg-secondary hover:bg-surface-hover md:hidden'
          >
            <ArrowBack className='text-[20px]' />
          </button>
        }
        templateName={
          <EditableTemplateName
            className='font-normal text-fg-secondary leading-7'
            name={name}
            templateId={templateId}
            isOwner
          />
        }
        actions={
          <>
            {sharing && <div className='hidden xl:flex'>{sharing}</div>}
            {type !== 'teamHealth' && (
              <DeleteTemplateButton templateId={templateId} type={type} onDeleted={onDeleted} />
            )}
            <Button variant='primary' size='md' onClick={onDone} className='hidden md:flex'>
              Done
            </Button>
          </>
        }
        board={
          <div className='absolute inset-0 overflow-auto p-4'>
            {sharing && <div className='mb-4 xl:hidden'>{sharing}</div>}
            <TemplateEditorBody templateRef={template} />
          </div>
        }
      />
    </section>
  )
}

export default TemplateEditor
