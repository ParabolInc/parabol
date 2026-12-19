import {useRef} from 'react'
import IcebreakerAnswerCard from '../meeting/components/Icebreaker/IcebreakerAnswerCard'
import IcebreakerSpeaker from '../meeting/components/Icebreaker/IcebreakerSpeaker'
import DemoIcebreakerBalloons from './DemoIcebreakerBalloons'
import DemoIcebreakerQuestionCard from './DemoIcebreakerQuestionCard'
import DemoIcebreakerReactionRow from './DemoIcebreakerReactionRow'
import DemoIcebreakerSpeakerHeader from './DemoIcebreakerSpeakerHeader'
import {DEMO_ICEBREAKER_TURNS} from './demoIcebreakerSampleData'
import useDemoFitScale from './useDemoFitScale'

interface Props {
  step: number
}

const HOVER_STEP = 2
const PRESS_STEP = 3
const NEXT_TURN_STEP = 4
// the height the stage needs above the reaction row
const SCENE_HEIGHT_PX = 500

// you facilitate: Priya talks and sends a short answer (1) as Sam and Jordan react (1, 2),
// your pointer claps for her (2, 3), then Sam has the floor (4) and sends his (5), once her reactions have floated away
const DemoIcebreakerScene = ({step}: Props) => {
  const sceneRef = useRef<HTMLDivElement>(null)
  const {fitStyle} = useDemoFitScale(sceneRef, SCENE_HEIGHT_PX)
  const isNextTurn = step >= NEXT_TURN_STEP
  const {speaker, answer} = DEMO_ICEBREAKER_TURNS[isNextTurn ? 1 : 0]!
  const isAnswerSent = step > (isNextTurn ? NEXT_TURN_STEP : 0)
  const reactionInteraction =
    step >= PRESS_STEP ? 'pressed' : step >= HOVER_STEP ? 'hovered' : 'idle'
  return (
    <div ref={sceneRef} className='relative h-full w-full overflow-hidden text-fg-primary'>
      <div className='absolute top-0 left-0 origin-top-left' style={fitStyle}>
        <div className='mx-auto flex w-full max-w-[44rem] flex-col items-center gap-5 px-4 pt-12'>
          <DemoIcebreakerSpeakerHeader key={speaker.initials} speaker={speaker} />
          <DemoIcebreakerQuestionCard canEdit={step === 0} />
          <IcebreakerAnswerCard className='min-h-[70px] max-w-[30rem] justify-center'>
            <IcebreakerSpeaker
              key={speaker.initials}
              isViewerSpeaking={false}
              shortAnswer={isAnswerSent ? answer : null}
              preferredName={speaker.name}
            />
          </IcebreakerAnswerCard>
        </div>
        <DemoIcebreakerBalloons
          sentCount={step > NEXT_TURN_STEP ? 0 : Math.min(step, PRESS_STEP)}
        />
        <DemoIcebreakerReactionRow interaction={reactionInteraction} />
      </div>
    </div>
  )
}

export default DemoIcebreakerScene
