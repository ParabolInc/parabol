import {useRef} from 'react'
import useMarkWhatsNewReadMutation from '../../../mutations/useMarkWhatsNewReadMutation'
import useVisibleDwell from '../pane/useVisibleDwell'

interface WhatsNewEntryReadState {
  id: string
  readAt: string | null
}

const useMarkWhatsNewReadAfterDwell = ({id, readAt}: WhatsNewEntryReadState) => {
  const [execute] = useMarkWhatsNewReadMutation()
  const sentIdsRef = useRef<ReadonlySet<string>>(new Set())
  useVisibleDwell(readAt === null ? id : '', () => {
    if (sentIdsRef.current.has(id)) return
    sentIdsRef.current = new Set([...sentIdsRef.current, id])
    execute({variables: {entryId: id}})
  })
}

export default useMarkWhatsNewReadAfterDwell
