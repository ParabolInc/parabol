import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TemplateHoverTeamHealth_template$key} from '../../__generated__/TemplateHoverTeamHealth_template.graphql'
import {TeamHealthCoverage} from '../../components/ActivityLibrary/TeamHealth/TeamHealthCoverage'

interface Props {
  templateRef: TemplateHoverTeamHealth_template$key
}

const TemplateHoverTeamHealth = ({templateRef}: Props) => {
  const template = useFragment(
    graphql`
      fragment TemplateHoverTeamHealth_template on TeamHealthTemplate {
        name
        ...TeamHealthCoverage_template
      }
    `,
    templateRef
  )
  return (
    <div className='flex flex-col'>
      <span className='font-semibold text-base leading-6'>{template.name}</span>
      <TeamHealthCoverage
        templateRef={template}
        className='pt-1'
        secondaryTextClassName='text-fg-secondary'
        dividerClassName='border-hairline'
      />
    </div>
  )
}

export default TemplateHoverTeamHealth
