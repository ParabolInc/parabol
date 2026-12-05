import {SyncedBlockPanel} from '../../../tiptap/extensions/pageLinkBlock/SyncedBlockPanel'
import Lock from '../../../ui/icons/Lock'

interface Props {
  title: string | null | undefined
}

const PageNoAccessNotice = ({title}: Props) => (
  <SyncedBlockPanel icon={Lock}>
    <b className='font-semibold text-fg-primary'>{title || '<Untitled>'}</b> · You no longer have
    access to this Page
  </SyncedBlockPanel>
)

export default PageNoAccessNotice
