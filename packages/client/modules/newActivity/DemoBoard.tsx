import graphql from 'babel-plugin-relay/macro'
import {MotionConfig} from 'motion/react'
import {useFragment} from 'react-relay'
import type {DemoBoard_template$key} from '../../__generated__/DemoBoard_template.graphql'
import DemoAgendaScene from './DemoAgendaScene'
import DemoHealthRespondScene from './DemoHealthRespondScene'
import DemoHealthResultsScene from './DemoHealthResultsScene'
import DemoIcebreakerScene from './DemoIcebreakerScene'
import DemoPokerEstimateScene from './DemoPokerEstimateScene'
import DemoPokerScopeScene from './DemoPokerScopeScene'
import DemoRetroDiscussScene from './DemoRetroDiscussScene'
import DemoRetroGroupScene from './DemoRetroGroupScene'
import DemoRetroReflectScene from './DemoRetroReflectScene'
import DemoStandupScene from './DemoStandupScene'
import DemoStandupSummaryScene from './DemoStandupSummaryScene'
import DemoTaskListScene from './DemoTaskListScene'
import type {DemoPhase} from './demoPhases'
import {DEMO_HEALTH_QUESTIONS} from './demoSampleData'

interface Props {
  templateRef: DemoBoard_template$key | null
  phase: DemoPhase | undefined
  step: number
}

const DemoBoard = (props: Props) => {
  const {templateRef, phase, step} = props
  const template = useFragment(
    graphql`
      fragment DemoBoard_template on MeetingTemplate {
        ... on PromptTemplate {
          prompts {
            id
            question
            description
            groupColor
          }
        }
        ... on PokerTemplate {
          dimensions {
            id
            name
            selectedScale {
              id
              values {
                label
                color
              }
            }
          }
        }
        ... on TeamHealthTemplate {
          questions {
            id
            question
            category {
              id
              name
            }
          }
        }
      }
    `,
    templateRef
  )
  const healthQuestions = template?.questions?.length
    ? [...new Map(template.questions.map((q) => [q.category.id, q])).values()].map(
        ({question, category}) => ({category: category.name, question})
      )
    : DEMO_HEALTH_QUESTIONS
  const prompts = (template?.prompts ?? []).map(({id, question, description, groupColor}) => ({
    id,
    question,
    description,
    color: groupColor
  }))
  const columns = prompts.slice(0, 4)
  const firstDimension = template?.dimensions?.[0]
  const scene = (() => {
    switch (phase?.key) {
      case 'checkin':
        return <DemoIcebreakerScene step={step} />
      case 'reflect':
        return <DemoRetroReflectScene columns={columns} step={step} />
      case 'group':
      case 'vote':
        return <DemoRetroGroupScene columns={columns} isVoting={phase.key === 'vote'} step={step} />
      case 'discuss':
        return <DemoRetroDiscussScene columns={columns} step={step} />
      case 'reviewTasks':
      case 'soloUpdates':
        return <DemoTaskListScene step={step} />
      case 'agenda':
        return <DemoAgendaScene step={step} />
      case 'scope':
        return <DemoPokerScopeScene step={step} />
      case 'estimate':
        return (
          <DemoPokerEstimateScene
            dimensionName={firstDimension?.name ?? ''}
            scaleValues={firstDimension?.selectedScale.values ?? []}
            step={step}
          />
        )
      case 'responses':
        return <DemoStandupScene questions={prompts} step={step} />
      case 'summary':
        return <DemoStandupSummaryScene questions={prompts} step={step} />
      case 'respond':
      case 'teamHealthCheck':
        return <DemoHealthRespondScene questions={healthQuestions} step={step} />
      case 'results':
        return <DemoHealthResultsScene questions={healthQuestions} step={step} />
      default:
        return (
          <div className='flex h-full items-center justify-center text-fg-muted text-sm'>
            {phase?.label}
          </div>
        )
    }
  })()
  return (
    <MotionConfig reducedMotion='user'>
      <div className='absolute inset-0 overflow-hidden'>{scene}</div>
    </MotionConfig>
  )
}

export default DemoBoard
