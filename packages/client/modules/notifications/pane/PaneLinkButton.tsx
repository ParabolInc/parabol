import {Link} from '@tanstack/react-router'
import hrefOptions from '../../../routing/hrefOptions'
import {Button} from '../../../ui/Button/Button'
import {cn} from '../../../ui/cn'
import focusOutlineClassName from '../../../ui/focusOutlineClassName'
import paneButtonLabelWrapClassName from './paneButtonLabelWrapClassName'

interface Props {
  label: string
  href: string
  onClick?: () => void
  wrapLabel?: boolean
}

const PaneLinkButton = ({label, href, onClick, wrapLabel}: Props) => (
  <Button
    asChild
    variant='dialogPrimary'
    size='md'
    className={cn(focusOutlineClassName, wrapLabel && paneButtonLabelWrapClassName)}
  >
    <Link {...hrefOptions(href)} preload={false} onClick={onClick}>
      {label}
    </Link>
  </Button>
)

export default PaneLinkButton
