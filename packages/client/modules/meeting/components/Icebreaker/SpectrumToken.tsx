import Avatar from '../../../../components/Avatar/Avatar'
import {cn} from '../../../../ui/cn'

const SHIRT_COLORS = [
  'bg-tomato-500',
  'bg-gold-500',
  'bg-jade-500',
  'bg-aqua-500',
  'bg-sky-500',
  'bg-grape-500'
]

const shirtColorFor = (userId: string) => {
  const hash = [...userId].reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return SHIRT_COLORS[hash % SHIRT_COLORS.length]
}

interface Props {
  userId: string
  preferredName: string
  picture: string
  isFaint: boolean
  isViewer: boolean
}

const SpectrumToken = ({userId, preferredName, picture, isFaint, isViewer}: Props) => (
  <div className={cn('flex flex-col items-center', isFaint && 'opacity-50')}>
    <Avatar
      picture={picture}
      alt={preferredName}
      className={cn(
        'h-[4.5cqw] min-h-5 w-[4.5cqw] min-w-5 border-2 border-white',
        isViewer && 'outline-2 outline-accent outline-offset-1'
      )}
    />
    <div
      className={cn(
        '-mt-0.5 h-[1.6cqw] min-h-2 w-[3.2cqw] min-w-3.5 rounded-t-full',
        shirtColorFor(userId)
      )}
    />
  </div>
)

export default SpectrumToken
