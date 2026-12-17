import {AnimatePresence, motion} from 'motion/react'
import TeamHealthResponseCardHeader from '../../components/TeamHealth/TeamHealthResponseCardHeader'
import useTypedText from '../../hooks/useTypedText'
import {Button} from '../../ui/Button/Button'
import {ArrowForward} from '../../ui/icons'
import DemoHealthComment from './DemoHealthComment'
import DemoHealthScale from './DemoHealthScale'
import {DEMO_HEALTH_COMMENT, DEMO_HEALTH_PICKED_SCORES} from './demoHealthSampleData'

interface Props {
  questions: readonly {category: string; question: string}[]
  step: number
}

const PICK_STEP = 1
const COMMENT_STEP = 2
const NEXT_QUESTION_STEP = 3
const SECOND_PICK_STEP = 4

const DemoHealthRespondScene = ({questions, step}: Props) => {
  const [typedComment] = useTypedText(step >= COMMENT_STEP ? DEMO_HEALTH_COMMENT : '', {
    initialText: ''
  })
  const shownIndex = Math.min(step >= NEXT_QUESTION_STEP ? 1 : 0, questions.length - 1)
  const shown = questions[shownIndex]
  if (!shown) return null
  const isFirst = shownIndex === 0
  const isPicked = step >= (isFirst ? PICK_STEP : SECOND_PICK_STEP)
  const categories = questions.map(({category}) => category)
  return (
    <div className='mx-auto flex h-full w-full max-w-2xl flex-col items-center justify-center px-6'>
      <div className='w-full max-w-2xl rounded-2xl bg-surface-card p-8 shadow-card'>
        <AnimatePresence mode='wait' initial={false}>
          <motion.div
            key={shownIndex}
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.15}}
          >
            <TeamHealthResponseCardHeader
              categoryId={shown.category}
              categoryName={shown.category}
              orderedCategoryIds={categories}
              stageIndex={shownIndex}
              stageCount={questions.length}
            />
            <h2 className='m-0 mt-6 flex min-h-[2lh] items-center justify-center text-center font-bold text-2xl text-fg-primary'>
              {shown.question}
            </h2>
            <div className='mt-8'>
              <DemoHealthScale
                pickedScore={isPicked ? (DEMO_HEALTH_PICKED_SCORES[shownIndex] ?? null) : null}
              />
            </div>
            <DemoHealthComment
              comment={isFirst && step >= COMMENT_STEP ? typedComment : ''}
              isFocused={isFirst && step === COMMENT_STEP}
            />
            <div className='mt-6 flex items-center justify-between'>
              <Button asChild variant='primary' size='md' className='order-2 cursor-default gap-1'>
                <span>
                  {shownIndex === questions.length - 1 ? 'Submit' : 'Next'}
                  <ArrowForward className='size-5' />
                </span>
              </Button>
              {isFirst ? (
                <div className='order-1' />
              ) : (
                <Button asChild variant='ghost' size='md' className='order-1 cursor-default'>
                  <span>Back</span>
                </Button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

export default DemoHealthRespondScene
