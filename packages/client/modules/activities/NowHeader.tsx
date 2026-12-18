import sectionHeadingClassName from './sectionHeadingClassName'

interface Props {
  isNowQuiet: boolean
}

const NowHeader = (props: Props) => {
  const {isNowQuiet} = props
  return (
    <div className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-4'>
      <h2 className={sectionHeadingClassName}>In progress</h2>
      {isNowQuiet && (
        <span className='text-fg-secondary text-sm leading-5'>Nothing is happening right now.</span>
      )}
    </div>
  )
}

export default NowHeader
