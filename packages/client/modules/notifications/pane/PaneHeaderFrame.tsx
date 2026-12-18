import type {ReactNode, RefObject} from 'react'
import useFocusOnNarrowMount from '../useFocusOnNarrowMount'

interface Props {
  leading: ReactNode
  heading: ReactNode
  subline: ReactNode
  headingRef?: RefObject<HTMLHeadingElement | null>
}

const PaneHeaderFrame = ({leading, heading, subline, headingRef: givenHeadingRef}: Props) => {
  const headingRef = useFocusOnNarrowMount<HTMLHeadingElement>(givenHeadingRef)
  return (
    <div className='flex items-start gap-4'>
      {leading}
      <div className='min-w-0 flex-1'>
        <h2
          ref={headingRef}
          tabIndex={-1}
          className='wrap-break-word m-0 font-normal text-fg-primary text-lg leading-6 outline-none'
        >
          {heading}
        </h2>
        <p className='wrap-break-word mt-0.5 mb-0 text-fg-secondary text-sm'>{subline}</p>
      </div>
    </div>
  )
}

export default PaneHeaderFrame
