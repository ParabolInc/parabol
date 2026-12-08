import {SyncedBlockPanel} from '../../../tiptap/extensions/pageLinkBlock/SyncedBlockPanel'
import Lock from '../../../ui/icons/Lock'
import getPageDisplayTitle from '../../pages/getPageDisplayTitle'

interface Props {
  title: string | null | undefined
  isSyncedBlock: boolean
  message?: string
}

const PageNoAccessNotice = ({
  title,
  isSyncedBlock,
  message = 'You no longer have access to this Page'
}: Props) => (
  <SyncedBlockPanel icon={Lock}>
    <b className='font-semibold text-fg-primary'>{getPageDisplayTitle(title, isSyncedBlock)}</b>
    {` · ${message}`}
  </SyncedBlockPanel>
)

export default PageNoAccessNotice
