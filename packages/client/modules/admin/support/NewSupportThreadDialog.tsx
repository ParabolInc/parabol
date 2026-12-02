import {useNavigate} from '@tanstack/react-router'
import {useEditorState} from '@tiptap/react'
import {useId, useState} from 'react'
import {TipTapEditor} from '../../../components/TipTapEditor/TipTapEditor'
import {useDebouncedSearch} from '../../../hooks/useDebouncedSearch'
import useCreateSupportThreadMutation from '../../../mutations/useCreateSupportThreadMutation'
import {Button} from '../../../ui/Button/Button'
import {Dialog} from '../../../ui/Dialog/Dialog'
import {DialogActions} from '../../../ui/Dialog/DialogActions'
import {DialogContent} from '../../../ui/Dialog/DialogContent'
import {DialogTitle} from '../../../ui/Dialog/DialogTitle'
import {Input} from '../../../ui/Input/Input'
import useSupportComposerEditor from '../../support/useSupportComposerEditor'
import NewSupportThreadOrgPreviewRoot from './NewSupportThreadOrgPreviewRoot'
import type {PickedSupportOrg} from './NewSupportThreadOrgResult'
import NewSupportThreadOrgSearchRoot from './NewSupportThreadOrgSearchRoot'

interface Props {
  isOpen: boolean
  onClose: () => void
}

const NewSupportThreadDialog = ({isOpen, onClose}: Props) => {
  const searchInputId = useId()
  const [searchInput, setSearchInput] = useState('')
  const {debouncedSearch} = useDebouncedSearch(searchInput)
  const [pickedOrg, setPickedOrg] = useState<PickedSupportOrg | null>(null)
  const [readyOrgId, setReadyOrgId] = useState<string | null>(null)
  const [execute, submitting] = useCreateSupportThreadMutation()
  const navigate = useNavigate()
  const isPickedOrgReady = !!pickedOrg && readyOrgId === pickedOrg.id
  const send = () => {
    if (!editor || editor.isEmpty || !pickedOrg || !isPickedOrgReady || submitting) return
    const content = JSON.stringify(editor.getJSON())
    execute(
      {variables: {orgId: pickedOrg.id, content, isStaffStarted: true}},
      {
        onSuccess: (threadId) => {
          editor.commands.clearOnSubmit()
          setSearchInput('')
          setPickedOrg(null)
          onClose()
          navigate({to: '/admin/support/$threadId', params: {threadId}, search: true})
        }
      }
    )
  }
  const {editor} = useSupportComposerEditor('Write a message', send)
  const isEmpty = useEditorState({editor, selector: ({editor}) => editor?.isEmpty ?? true})
  const searchText = debouncedSearch.trim()
  return (
    <Dialog isOpen={isOpen} onClose={onClose}>
      <DialogContent>
        <DialogTitle className='mb-4'>New thread</DialogTitle>
        <div className='flex flex-col gap-4'>
          <div className='flex flex-col gap-2'>
            <label htmlFor={searchInputId} className='font-semibold text-sm'>
              Organization
            </label>
            <Input
              id={searchInputId}
              type='search'
              placeholder='Search by name, domain or ID'
              maxLength={100}
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value)
                setPickedOrg(null)
              }}
            />
            {searchText && (
              <NewSupportThreadOrgSearchRoot
                search={searchText}
                pickedOrgId={pickedOrg?.id ?? null}
                onPick={setPickedOrg}
              />
            )}
          </div>
          {pickedOrg && (
            <NewSupportThreadOrgPreviewRoot
              key={pickedOrg.id}
              orgId={pickedOrg.id}
              onReadyChange={(isReady) => setReadyOrgId(isReady ? pickedOrg.id : null)}
            />
          )}
          {editor && (
            <div className='rounded-md border border-hairline-field bg-surface-input'>
              <TipTapEditor
                editor={editor}
                className='max-h-60 min-w-0 overflow-auto px-3 py-3 text-fg-primary'
              />
            </div>
          )}
        </div>
        <DialogActions>
          <Button variant='outline' size='md' onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant='dialogPrimary'
            size='md'
            disabled={!isPickedOrgReady || isEmpty || submitting}
            onClick={send}
          >
            Send
          </Button>
        </DialogActions>
      </DialogContent>
    </Dialog>
  )
}

export default NewSupportThreadDialog
