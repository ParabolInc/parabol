import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TemplatePicture_template$key} from '../../__generated__/TemplatePicture_template.graphql'
import {ActivityCardImage} from '../../components/ActivityLibrary/ActivityCard'
import type {CategoryID} from '../../components/ActivityLibrary/Categories'
import {cn} from '../../ui/cn'

interface Props {
  templateRef: TemplatePicture_template$key
  className?: string
  illustrationClassName?: string
}

const TemplatePicture = (props: Props) => {
  const {templateRef, className, illustrationClassName} = props
  const template = useFragment(
    graphql`
      fragment TemplatePicture_template on MeetingTemplate {
        illustrationUrl
        category
      }
    `,
    templateRef
  )
  return (
    <div
      className={cn('h-32 shrink-0 overflow-hidden rounded-lg bg-surface-well md:h-36', className)}
    >
      <ActivityCardImage
        src={template.illustrationUrl}
        category={template.category as CategoryID}
        backgroundClassName='absolute inset-0 h-full w-full object-cover'
        illustrationClassName={cn('p-3', illustrationClassName)}
      />
    </div>
  )
}

export default TemplatePicture
