import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {MeetingTypeEnum} from '../../__generated__/ActivityDetailsQuery.graphql'
import type {TemplateRow_template$key} from '../../__generated__/TemplateRow_template.graphql'
import {cn} from '../../ui/cn'
import {MEETING_TYPE_INFO} from './meetingTypeInfo'

interface Props {
  type: MeetingTypeEnum
  templateRef: TemplateRow_template$key
  isPicked: boolean
  onPick: () => void
  // from xl the demo's Edit template button takes its place
  onEdit: (() => void) | undefined
}

const TemplateRow = (props: Props) => {
  const {type, templateRef, isPicked, onPick, onEdit} = props
  const template = useFragment(
    graphql`
      fragment TemplateRow_template on MeetingTemplate {
        name
        ... on PromptTemplate {
          prompts {
            id
            groupColor
          }
        }
        ... on PokerTemplate {
          dimensions {
            id
            selectedScale {
              id
              values {
                color
              }
            }
          }
        }
      }
    `,
    templateRef
  )
  const {tint, radio, ink} = MEETING_TYPE_INFO[type]
  const hasEdit = isPicked && !!onEdit
  // a retro shows its columns' colors, a poker template its first scale's first cards
  const colors =
    template.prompts?.map(({groupColor}) => groupColor) ??
    template.dimensions?.[0]?.selectedScale.values.slice(0, 3).map(({color}) => color) ??
    []
  return (
    <div className={cn('flex w-full items-center rounded-md', isPicked && tint)}>
      <button
        type='button'
        aria-pressed={isPicked}
        onClick={onPick}
        className={cn(
          'flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md border-0 bg-transparent px-2.5 text-left text-fg-primary text-sm hover:bg-surface-hover md:min-h-9',
          isPicked && 'font-semibold hover:bg-transparent'
        )}
      >
        <span
          className={cn(
            'size-4 shrink-0 rounded-full border-[1.5px] border-hairline-strong border-solid',
            isPicked && cn('border-[5px]', radio)
          )}
        />
        <span className='min-w-0 flex-1 py-1.5 leading-5'>{template.name}</span>
        <span className={cn('flex shrink-0 gap-[3px]', hasEdit && 'hidden xl:flex')}>
          {colors.slice(0, 5).map((color, idx) => (
            <span key={idx} className='size-1.5 rounded-full' style={{backgroundColor: color}} />
          ))}
        </span>
      </button>
      {hasEdit && (
        <button
          type='button'
          onClick={onEdit}
          className={cn(
            'flex min-h-11 shrink-0 cursor-pointer items-center rounded-md border-0 bg-transparent px-2.5 font-semibold text-sm hover:bg-surface-hover md:min-h-9 xl:hidden',
            ink
          )}
        >
          Edit
        </button>
      )}
    </div>
  )
}

export default TemplateRow
