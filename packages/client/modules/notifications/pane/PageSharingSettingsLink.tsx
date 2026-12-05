import {Link} from '@tanstack/react-router'
import hrefOptions from '../../../routing/hrefOptions'
import getPagePath from '../../../tiptap/getPagePath'
import {Button} from '../../../ui/Button/Button'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'

interface Props {
  pageId: string
  title: string | null | undefined
}

const PageSharingSettingsLink = ({pageId, title}: Props) => (
  <Button asChild variant='outline' size='md' className={focusOutlineClassName}>
    <Link {...hrefOptions(`${getPagePath(pageId, title).path}?share`)} preload={false}>
      Sharing settings
    </Link>
  </Button>
)

export default PageSharingSettingsLink
