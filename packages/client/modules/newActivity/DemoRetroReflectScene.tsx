import {motion} from 'motion/react'
import useTypedText from '../../hooks/useTypedText'
import DemoReflectChits from './DemoReflectChits'
import DemoReflectionCard from './DemoReflectionCard'
import DemoReflectionEditor from './DemoReflectionEditor'
import type {DemoRetroColumn} from './demoRetroColumns'
import {DEMO_RETRO} from './demoSampleData'
import RetroColumnRow from './RetroColumnRow'
import RetroReflectColumn from './RetroReflectColumn'

interface Props {
  columns: readonly DemoRetroColumn[]
  step: number
}

// [submitted, still being written] teammates' reflections in each column, step by step
const CHITS_BY_STEP: (readonly [number, number])[][] = [
  [
    [0, 0],
    [0, 1],
    [0, 0],
    [0, 0]
  ],
  [
    [0, 0],
    [0, 1],
    [0, 1],
    [0, 0]
  ],
  [
    [0, 1],
    [0, 1],
    [0, 1],
    [0, 0]
  ],
  [
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 1]
  ],
  [
    [1, 1],
    [2, 0],
    [1, 0],
    [0, 1]
  ],
  [
    [2, 0],
    [2, 1],
    [1, 1],
    [1, 0]
  ]
]

const DemoRetroReflectScene = ({columns, step}: Props) => {
  const isTyping = step === 1
  const [typed] = useTypedText(isTyping ? DEMO_RETRO.mine : '', {initialText: ''})
  const chits = CHITS_BY_STEP[Math.min(step, CHITS_BY_STEP.length - 1)]!
  return (
    <div className='h-full overflow-x-auto p-4'>
      <RetroColumnRow>
        {columns.map((column, columnIdx) => {
          const isFirst = columnIdx === 0
          const [count, writingCount] = chits[columnIdx % chits.length]!
          return (
            <RetroReflectColumn
              key={column.id}
              color={column.color}
              title={column.question}
              description={column.description}
            >
              <DemoReflectionEditor typed={typed} isTyping={isFirst && isTyping} />
              <div className='flex-1'>
                {isFirst && step >= 2 && (
                  <motion.div
                    initial={{opacity: 0, y: -24}}
                    animate={{opacity: 1, y: 0}}
                    transition={{duration: 0.5}}
                  >
                    <DemoReflectionCard text={DEMO_RETRO.mine} />
                  </motion.div>
                )}
              </div>
              <DemoReflectChits count={count} writingCount={writingCount} />
            </RetroReflectColumn>
          )
        })}
      </RetroColumnRow>
    </div>
  )
}

export default DemoRetroReflectScene
