import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TemplatePicture_template$key} from '../../__generated__/TemplatePicture_template.graphql'
import {ActivityCardImage} from '../../components/ActivityLibrary/ActivityCard'
import type {CategoryID} from '../../components/ActivityLibrary/Categories'

interface Props {
  templateRef: TemplatePicture_template$key
}

const TemplatePicture = (props: Props) => {
  const {templateRef} = props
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
    <div className='h-32 shrink-0 overflow-hidden rounded-lg bg-surface-well md:h-36'>
      <ActivityCardImage
        src={template.illustrationUrl}
        category={template.category as CategoryID}
        backgroundClassName='absolute inset-0 h-full w-full object-cover'
        illustrationClassName='p-3'
      />
    </div>
  )
}

export default TemplatePicture
