import {AddReactionOutlined} from '../../ui/icons'

interface Props {
  questions: readonly {question: string; color: string}[]
  answers: readonly string[]
}

const DemoStandupAnswers = ({questions, answers}: Props) => (
  <>
    {questions.slice(0, answers.length).map(({question, color}, idx) => (
      <div key={question}>
        <div className='flex flex-col gap-1'>
          <div className='flex items-center gap-2 font-semibold text-[13px] text-fg-secondary'>
            <span className='size-2.5 shrink-0 rounded-full' style={{background: color}} />
            {question}
          </div>
          <div className='py-0.5 pl-[18px] text-sm leading-5'>{answers[idx]}</div>
        </div>
        <div className='flex pt-2 pr-2 pl-[18px]'>
          <span className='block size-6 py-0.75'>
            <AddReactionOutlined className='size-[18px]' />
          </span>
        </div>
      </div>
    ))}
  </>
)

export default DemoStandupAnswers
