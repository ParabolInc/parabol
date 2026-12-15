import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {DemoBoard_template$key} from '../../__generated__/DemoBoard_template.graphql'
import type {DemoPhase} from './demoPhases'

interface Props {
  templateRef: DemoBoard_template$key | null
  phase: DemoPhase | undefined
  step: number
}

const DemoBoard = (props: Props) => {
  const {templateRef, phase} = props
  useFragment(
    graphql`
      fragment DemoBoard_template on MeetingTemplate {
        id
      }
    `,
    templateRef
  )
  return (
    <div className='flex h-full items-center justify-center text-fg-muted text-sm'>
      {phase?.label}
    </div>
  )
}

export default DemoBoard
