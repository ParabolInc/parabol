import {getTeamHealthCategoryColor} from '../../components/ActivityLibrary/TeamHealth/getTeamHealthCategoryColor'
import TeamHealthScoreDelta from '../../components/TeamHealth/TeamHealthScoreDelta'
import {Button} from '../../ui/Button/Button'
import {cn} from '../../ui/cn'
import {ArrowForward} from '../../ui/icons'
import DemoHealthResultCharts from './DemoHealthResultCharts'
import {DEMO_HEALTH_ARRIVING_SCORES, DEMO_HEALTH_SCORE_HISTORY} from './demoHealthSampleData'

interface Props {
  questions: readonly {category: string; question: string}[]
  step: number
}

const FIRST_ANSWER_COUNT = 3

const DemoHealthResultsScene = ({questions, step}: Props) => {
  const topic = questions[0]
  if (!topic) return null
  const answers = DEMO_HEALTH_ARRIVING_SCORES.slice(0, FIRST_ANSWER_COUNT + step)
  const score = answers.reduce((sum, answer) => sum + answer, 0) / answers.length
  const previousScore = DEMO_HEALTH_SCORE_HISTORY.at(-1)?.score
  return (
    <div className='h-full overflow-hidden'>
      <div className='mx-auto w-full max-w-3xl px-6 py-10'>
        <div className='w-full rounded-2xl bg-surface-card p-8 shadow-card'>
          <div className='flex items-center justify-between'>
            <span
              className={cn(
                'inline-flex whitespace-nowrap rounded-md px-2.5 py-1 font-semibold text-sm',
                getTeamHealthCategoryColor(
                  topic.category,
                  questions.map(({category}) => category)
                )
              )}
            >
              {topic.category}
            </span>
            <span className='font-semibold text-fg-muted text-sm'>
              Topic 1 of {questions.length}
            </span>
          </div>
          <h2 className='m-0 mt-6 font-bold text-2xl text-fg-primary'>{topic.question}</h2>
          <div className='mt-6 flex flex-wrap items-end gap-x-3 gap-y-1'>
            <span className='font-bold text-5xl text-fg-primary leading-none'>
              {score.toFixed(1)}
            </span>
            <span className='pb-1 text-fg-muted text-lg'>/ 5</span>
            <TeamHealthScoreDelta
              className='pb-1 text-sm'
              score={score}
              respondentCount={answers.length}
              previousScore={previousScore}
            />
            <span className='pb-1 text-fg-muted text-sm'>
              was {previousScore?.toFixed(1)} last cycle
            </span>
          </div>
          <DemoHealthResultCharts answers={answers} />
          <div className='mt-8 flex h-9 items-center justify-end'>
            {questions.length > 1 && (
              <Button asChild variant='primary' size='md' className='cursor-default gap-1'>
                <span>
                  Next topic
                  <ArrowForward className='size-5' />
                </span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default DemoHealthResultsScene
