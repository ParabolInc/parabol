import type {CSSProperties} from 'react'
import {SCENE_WIDTH, type SpectrumScene} from './spectrumScenes'

const toPercentStyle = (position: Partial<Record<string, number>>) =>
  Object.fromEntries(
    Object.entries(position).map(([side, percent]) => [side, `${percent}%`])
  ) as CSSProperties

interface Props {
  scene: SpectrumScene
  ends: [string, string]
}

// most pictures label their ends with chips, and the trail writes them on its signposts
const SpectrumEnds = ({scene, ends}: Props) => {
  const {labelPositions, signposts} = scene
  if (signposts) {
    return (
      <>
        {[signposts.start, signposts.end].map(([x, y], idx) => (
          <div
            key={idx}
            className='-translate-x-1/2 absolute flex flex-col items-center'
            style={{left: `${(x / SCENE_WIDTH) * 100}%`, top: `${(y / scene.height) * 100}%`}}
          >
            <span className='max-w-[22cqw] truncate rounded-sm border-2 border-terra-700 bg-gold-100 px-2 py-0.5 font-bold text-[1.8cqw] text-slate-800'>
              {ends[idx] || '…'}
            </span>
            <span className='h-[5cqw] w-[0.8cqw] bg-terra-700' />
          </div>
        ))}
      </>
    )
  }
  if (!labelPositions) return null
  return (
    <>
      {[labelPositions.start, labelPositions.end].map((position, idx) => (
        <span
          key={idx}
          className='absolute rounded-full bg-white/95 px-2 py-0.5 font-bold text-[1.8cqw] text-slate-800 leading-tight'
          style={toPercentStyle(position)}
        >
          {ends[idx]}
        </span>
      ))}
    </>
  )
}

export default SpectrumEnds
