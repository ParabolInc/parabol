import {useEffect, useRef, useState} from 'react'
import useAtmosphere from '../../../../hooks/useAtmosphere'
import getReactji from '../../../../utils/getReactji'
import IcebreakerFloatingReaction, {
  type FloatingIcebreakerReaction
} from './IcebreakerFloatingReaction'
import {type IcebreakerReactionSent, QUICK_REACTIONS} from './icebreakerReactions'

const MAX_FLOATING = 30

const firstName = (name: string) => name.split(' ')[0] || name

const toEmoji = (reactji: string) => {
  const quickReaction = QUICK_REACTIONS.find((reaction) => reaction.reactji === reactji)
  if (quickReaction) return quickReaction.emoji
  try {
    return getReactji(reactji).native
  } catch {
    return null
  }
}

// reactions from everyone, the viewer's own included, rise over the stage and are gone
const IcebreakerFloatingReactions = () => {
  const atmosphere = useAtmosphere()
  const layerRef = useRef<HTMLDivElement>(null)
  const nextIdRef = useRef(0)
  const [floatingReactions, setFloatingReactions] = useState<FloatingIcebreakerReaction[]>([])
  useEffect(() => {
    const float = ({reactji, senderName, originX}: IcebreakerReactionSent) => {
      const layer = layerRef.current
      const emoji = toEmoji(reactji)
      if (!layer || !emoji) return
      const {left: layerLeft, width, height} = layer.getBoundingClientRect()
      const spread = Math.min(width * 0.5, 360)
      const floatingReaction = {
        id: nextIdRef.current++,
        emoji,
        senderName: firstName(senderName),
        left:
          originX === undefined ? width / 2 + (Math.random() - 0.5) * spread : originX - layerLeft,
        rise: Math.min(height * 0.55, 460),
        sway: (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 14),
        duration: 4.2 + Math.random() * 0.8
      }
      setFloatingReactions((current) => [...current.slice(1 - MAX_FLOATING), floatingReaction])
    }
    atmosphere.eventEmitter.on('icebreakerReaction', float)
    return () => {
      atmosphere.eventEmitter.off('icebreakerReaction', float)
    }
  }, [atmosphere])
  const remove = (id: number) =>
    setFloatingReactions((current) =>
      current.filter((floatingReaction) => floatingReaction.id !== id)
    )
  return (
    <div
      ref={layerRef}
      aria-hidden
      className='pointer-events-none absolute inset-0 overflow-hidden'
    >
      {floatingReactions.map((floatingReaction) => (
        <IcebreakerFloatingReaction
          key={floatingReaction.id}
          reaction={floatingReaction}
          onDone={remove}
        />
      ))}
    </div>
  )
}

export default IcebreakerFloatingReactions
