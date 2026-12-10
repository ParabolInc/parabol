import type {ReactNode} from 'react'

interface Props {
  children: ReactNode
}

const SupportThreadFoot = ({children}: Props) => (
  <div className='-mb-12 sidebar-left:-mb-16 sticky bottom-0 z-10 mt-4 ml-[calc(50%-50cqw)] w-[100cqw] border-hairline border-t bg-surface-card pt-3 pb-4'>
    <div className='mx-auto w-full max-w-180 px-4 sidebar-left:px-8'>{children}</div>
  </div>
)

export default SupportThreadFoot
