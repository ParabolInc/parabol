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
import DemoTaskListScene from './DemoTaskListScene'
import type {DemoPhase} from './demoPhases'
import {DEMO_HEALTH_QUESTIONS} from './demoSampleData'

interface Props {
  templateRef: DemoBoard_template$key | null
  phase: DemoPhase | undefined
  step: number
}

// Picks the scene for the phase and feeds it the template's own columns, dimensions or questions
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
  const columns = (template?.prompts ?? [])
    .slice(0, 4)
    .map(({id, question, description, groupColor}) => ({
      id,
      question,
      description,
      color: groupColor
    }))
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
        return <DemoRetroDiscussScene step={step} />
      case 'reviewTasks':
        return <DemoTaskListScene title='Last retro’s tasks' step={step} />
      case 'soloUpdates':
        return <DemoTaskListScene title='Solo Updates' step={step} />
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
        return (
          <DemoStandupScene
            questions={columns.map(({question, color}) => ({question, color}))}
            step={step}
          />
        )
      case 'respond':
      case 'teamHealthCheck':
        return <DemoHealthRespondScene questions={healthQuestions} step={step} />
      case 'results':
        return (
          <DemoHealthResultsScene
            categories={healthQuestions.slice(0, 5).map(({category}) => category)}
            step={step}
          />
        )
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
