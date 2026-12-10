import {useId, useState} from 'react'
import BasicTextArea from '../../../components/InputField/BasicTextArea'
import {Button} from '../../../ui/Button/Button'
import paneActionButtonClassName from './paneActionButtonClassName'

interface Props {
  submitting: boolean
  onSend: (note: string) => void
  onCancel: () => void
}

const PageAccessRequestNoteForm = ({submitting, onSend, onCancel}: Props) => {
  const [note, setNote] = useState('')
  const noteId = useId()
  return (
    <div className='flex basis-full flex-col gap-2'>
      <label htmlFor={noteId} className='font-semibold text-fg-primary text-sm'>
        Add a note
      </label>
      <BasicTextArea
        id={noteId}
        autoFocus
        rows={3}
        maxLength={255}
        placeholder='Optional'
        className='resize-none px-3 py-2.5'
        value={note}
        onChange={(event) => setNote(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          onCancel()
        }}
      />
      <div className='flex gap-2'>
        <Button
          variant='outline'
          size='md'
          className={paneActionButtonClassName}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          variant='dialogPrimary'
          size='md'
          aria-disabled={submitting}
          className={paneActionButtonClassName}
          onClick={() => {
            if (!submitting) onSend(note)
          }}
        >
          Send request
        </Button>
      </div>
    </div>
  )
}

export default PageAccessRequestNoteForm
