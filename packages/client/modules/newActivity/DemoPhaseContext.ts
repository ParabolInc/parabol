import {createContext} from 'react'
import type {DemoPhase} from './demoPhases'

// the phase the demo is showing, so an editor laid over it keeps the same top bar
const DemoPhaseContext = createContext<DemoPhase | null>(null)

export default DemoPhaseContext
