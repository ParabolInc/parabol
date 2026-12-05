import {SyncedBlockPanel} from '../../../tiptap/extensions/pageLinkBlock/SyncedBlockPanel'
import Lock from '../../../ui/icons/Lock'
import getPageDisplayTitle from '../../pages/getPageDisplayTitle'

interface Props {
  title: string | null | undefined
  isSyncedBlock: boolean
}

const PageNoAccessNotice = ({title, isSyncedBlock}: Props) => (
  <SyncedBlockPanel icon={Lock}>
    <b className='font-semibold text-fg-primary'>{getPageDisplayTitle(title, isSyncedBlock)}</b> ·
    You no longer have access to this Page
  </SyncedBlockPanel>
)

export default PageNoAccessNotice
