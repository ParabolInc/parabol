import type {ReactNode} from 'react'

interface Props {
  title: string
  line: string
  templateSection: ReactNode
  settingsSection: ReactNode
  startBar: ReactNode
}

// below xl there's no room for the demo: the template and the settings share one scrolling column
const NarrowActivityLayout = (props: Props) => {
  const {title, line, templateSection, settingsSection, startBar} = props
  return (
    <div className='flex min-w-0 flex-1 flex-col'>
      <div className='min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-8 md:py-6'>
        <h2 className='m-0 font-semibold text-xl leading-7'>{title}</h2>
        <p className='m-0 mt-1 text-fg-secondary text-sm'>{line}</p>
        <div className='mt-5 flex flex-wrap gap-x-10 gap-y-6'>
          <section className='flex min-w-0 max-w-[440px] flex-[1_1_300px] flex-col gap-3'>
            {templateSection}
          </section>
          <section className='flex min-w-0 max-w-[440px] flex-[1_1_280px] flex-col gap-3'>
            {settingsSection}
          </section>
        </div>
      </div>
      {startBar}
    </div>
  )
}

export default NarrowActivityLayout
