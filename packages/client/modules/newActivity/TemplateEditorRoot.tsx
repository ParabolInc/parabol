import {Suspense} from 'react'
import templateEditorQuery, {
  type TemplateEditorQuery
} from '../../__generated__/TemplateEditorQuery.graphql'
import useQueryLoaderNow from '../../hooks/useQueryLoaderNow'
import TemplateEditor from './TemplateEditor'

interface Props {
  templateId: string
  isCopy: boolean
  onDone: () => void
  onDeleted: () => void
}

// the editors read every column, dimension or question bank, so they load when Edit is clicked
const TemplateEditorRoot = (props: Props) => {
  const {templateId, isCopy, onDone, onDeleted} = props
  const queryRef = useQueryLoaderNow<TemplateEditorQuery>(templateEditorQuery, {templateId})
  if (!queryRef) return null
  return (
    <Suspense fallback={null}>
      <TemplateEditor queryRef={queryRef} isCopy={isCopy} onDone={onDone} onDeleted={onDeleted} />
    </Suspense>
  )
}

export default TemplateEditorRoot
