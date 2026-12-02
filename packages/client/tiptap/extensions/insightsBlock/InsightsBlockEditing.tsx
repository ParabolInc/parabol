import type {NodeViewProps} from '@tiptap/react'
import graphql from 'babel-plugin-relay/macro'
import type {GraphQLError} from 'graphql'
import {marked} from 'marked'
import {useState} from 'react'
import {getRequest} from 'relay-runtime'
import Ellipsis from '../../../components/Ellipsis/Ellipsis'
import {useIsAuthenticated} from '../../../components/IsAuthenticatedProvider'
import {MeetingDatePicker} from '../../../components/MeetingDatePicker'
import {MeetingTypePickerCombobox} from '../../../components/MeetingTypePickerCombobox'
import {SpecificMeetingPickerRoot} from '../../../components/SpecificMeetingPickerRoot'
import {TeamPickerComboboxRoot} from '../../../components/TeamPickerComboboxRoot'
import useAtmosphere from '../../../hooks/useAtmosphere'
import useMutationProps from '../../../hooks/useMutationProps'
import {quickHash} from '../../../shared/utils/quickHash'
import {Button} from '../../../ui/Button/Button'
import type {InsightsBlockAttrs} from './InsightsBlock'
import {InsightsBlockPromptRoot} from './InsightsBlockPromptRoot'

marked.use({
  gfm: true,
  breaks: true,
  renderer: {
    listitem({text}) {
      // TipTap does not like empty list items
      const nextItem = text || '<p></p>'
      return `<li>${nextItem}</li>`
    }
  }
})
export interface ExecutionResult<TData = any, TExtensions = any> {
  incremental?: ReadonlyArray<{
    path?: ReadonlyArray<string | number>
    items?: TData | null
    errors?: ReadonlyArray<GraphQLError>
  }>
  data?: TData | null
  errors?: ReadonlyArray<GraphQLError>
  hasNext?: boolean
  extensions?: TExtensions
  label?: string
  path?: ReadonlyArray<string | number>
  items?: TData | null
}

const hasMessage = (error: unknown): error is {message: string} =>
  typeof error === 'object' &&
  error !== null &&
  'message' in error &&
  typeof error.message === 'string'

const queryNode = graphql`
  query InsightsBlockEditingQuery($meetingIds: [ID!]!, $prompt: String!) {
    viewer {
      pageInsights(meetingIds: $meetingIds, prompt: $prompt) @stream_HACK
    }
  }
`

export const InsightsBlockEditing = (props: NodeViewProps) => {
  const {editor, getPos, node, updateAttributes} = props
  const attrs = node.attrs as InsightsBlockAttrs
  const {after, before, meetingTypes, teamIds, meetingIds, hash, title, prompt} = attrs
  const atmosphere = useAtmosphere()
  const canQueryMeetings = teamIds.length > 0 && meetingTypes.length > 0 && after && before
  const {submitting, submitMutation, onCompleted, onError} = useMutationProps()
  // meetingIds live in the shared doc, so only send the ones this viewer's picker lists and shows checked
  const [listedMeetingIds, setListedMeetingIds] = useState<string[]>([])
  const selectedMeetingIds = canQueryMeetings
    ? meetingIds.filter((id) => listedMeetingIds.includes(id))
    : []
  const disabled = submitting || selectedMeetingIds.length < 1
  const isLoggedIn = useIsAuthenticated()

  const generateInsights = async () => {
    if (disabled) return
    const resultsHash = await quickHash([...selectedMeetingIds, prompt])
    if (resultsHash === hash) {
      updateAttributes({editing: false})
      return
    }
    submitMutation()
    let first = true
    const request = getRequest(queryNode).params
    const {id, name} = request
    let buffer = `# ${title}\n`
    const showError = (message: string | undefined) => {
      atmosphere.eventEmitter.emit('addSnackbar', {
        key: 'insightsBlockGenError',
        message: message || 'Error generating insights',
        autoDismiss: 5
      })
    }
    const sink = {
      error: (err: unknown) => {
        if (!Array.isArray(err)) console.error(err)
        const firstError = Array.isArray(err) ? err[0] : err
        onError({
          message: hasMessage(firstError) ? firstError.message : 'Error generating insights'
        })
      },
      next: (val: ExecutionResult) => {
        try {
          const chunk = val?.incremental?.flatMap((i) => i.items).join('')
          if (!chunk) {
            const error = val?.incremental?.flatMap((e) => e.errors)[0] || val?.errors?.[0]
            // the server logs the errors it didn't expect, and the rest, like a short prompt, are the viewer's to fix
            if (error) showError(error.message)
            return
          }
          buffer += chunk
          const pos = getPos()
          if (pos === undefined) return
          const freshNode = editor.state.doc.nodeAt(pos)
          if (freshNode?.type.name !== 'insightsBlock') return
          if (first) {
            first = false
            updateAttributes({editing: false, hash: resultsHash})
          }
          const bufferFragment = marked.parse(buffer)
          editor.commands.insertContentAt(
            {from: pos + 1, to: pos + freshNode.nodeSize - 1},
            bufferFragment
          )
        } catch (e) {
          sink.error('message' in (e as Error) ? e : new Error((e as string) || 'Unkonwn error'))
        }
      },
      complete: () => {
        onCompleted()
      }
    }

    atmosphere.getSubscriptionClient().subscribe(
      {
        operationName: name,
        docId: id,
        query: '',
        variables: {
          meetingIds: selectedMeetingIds,
          prompt
        }
      } as any,
      sink
    )
  }
  if (!isLoggedIn) {
    return (
      <div className='font-semibold text-fg-primary text-sm'>Please login to generate insights</div>
    )
  }
  return (
    <div contentEditable={false}>
      <input
        className='bg-inherit p-4 text-lg outline-0 ring-0'
        onChange={(e) => {
          updateAttributes({title: e.target.value})
        }}
        value={title}
      />
      <div className='grid grid-cols-[auto_1fr] gap-4 py-4'>
        {/* Row 1 */}
        <label className='self-center font-semibold'>Teams</label>
        <TeamPickerComboboxRoot updateAttributes={updateAttributes} attrs={attrs} />
        {/* Row 2 */}
        <label className='self-center font-semibold'>Type</label>
        <MeetingTypePickerCombobox updateAttributes={updateAttributes} attrs={attrs} />
        {/* Row 3 */}
        <label className='self-center font-semibold'>Meetings started between</label>
        <MeetingDatePicker updateAttributes={updateAttributes} attrs={attrs} />
      </div>
      {canQueryMeetings && (
        <SpecificMeetingPickerRoot
          updateAttributes={updateAttributes}
          attrs={attrs}
          onListedMeetingIds={setListedMeetingIds}
        />
      )}
      <InsightsBlockPromptRoot updateAttributes={updateAttributes} attrs={attrs} />
      <div className='flex select-none justify-end p-4'>
        <Button variant='secondary' size='md' onClick={generateInsights} disabled={disabled}>
          Generate Insights
          {submitting ? <Ellipsis /> : undefined}
        </Button>
      </div>
    </div>
  )
}
