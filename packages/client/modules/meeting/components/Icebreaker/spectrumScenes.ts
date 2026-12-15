// Each spectrum stands between two drawings, one at each end of a line that people put their pins on.
// The line is the same in every picture, so the drawings come from one generator that also writes these points

import batteryImage from '../../../../../../static/images/icebreaker/battery.svg'
import beachOrMountainsImage from '../../../../../../static/images/icebreaker/beachOrMountains.svg'
import bestWorkImage from '../../../../../../static/images/icebreaker/bestWork.svg'
import decisionsImage from '../../../../../../static/images/icebreaker/decisions.svg'
import deskImage from '../../../../../../static/images/icebreaker/desk.svg'
import feedbackImage from '../../../../../../static/images/icebreaker/feedback.svg'
import focusImage from '../../../../../../static/images/icebreaker/focus.svg'
import foodImage from '../../../../../../static/images/icebreaker/food.svg'
import learningImage from '../../../../../../static/images/icebreaker/learning.svg'
import noiseImage from '../../../../../../static/images/icebreaker/noise.svg'
import pressureImage from '../../../../../../static/images/icebreaker/pressure.svg'
import rechargeImage from '../../../../../../static/images/icebreaker/recharge.svg'
import repliesImage from '../../../../../../static/images/icebreaker/replies.svg'
import stuckImage from '../../../../../../static/images/icebreaker/stuck.svg'
import surprisesImage from '../../../../../../static/images/icebreaker/surprises.svg'
import tripImage from '../../../../../../static/images/icebreaker/trip.svg'
import weatherImage from '../../../../../../static/images/icebreaker/weather.svg'
import weekendImage from '../../../../../../static/images/icebreaker/weekend.svg'

export type SpectrumPicture =
  | 'recharge'
  | 'decisions'
  | 'focus'
  | 'battery'
  | 'stuck'
  | 'feedback'
  | 'trip'
  | 'learning'
  | 'desk'
  | 'weather'
  | 'bestWork'
  | 'noise'
  | 'food'
  | 'replies'
  | 'surprises'
  | 'beachOrMountains'
  | 'weekend'
  | 'pressure'

export const SPECTRUM_IMAGES: Record<SpectrumPicture, string> = {
  recharge: rechargeImage,
  decisions: decisionsImage,
  focus: focusImage,
  battery: batteryImage,
  stuck: stuckImage,
  feedback: feedbackImage,
  trip: tripImage,
  learning: learningImage,
  desk: deskImage,
  weather: weatherImage,
  bestWork: bestWorkImage,
  noise: noiseImage,
  food: foodImage,
  replies: repliesImage,
  surprises: surprisesImage,
  beachOrMountains: beachOrMountainsImage,
  weekend: weekendImage,
  pressure: pressureImage
}

export const SCENE_WIDTH = 720
export const SCENE_HEIGHT = 200

export const TRACK_POINTS: readonly (readonly [number, number])[] = [
  [28.0, 186.6],
  [33.5, 186.9],
  [39.1, 187.2],
  [44.6, 187.5],
  [50.1, 187.7],
  [55.7, 187.9],
  [61.2, 188.0],
  [66.7, 188.1],
  [72.3, 188.2],
  [77.8, 188.1],
  [83.3, 188.1],
  [88.9, 187.9],
  [94.4, 187.8],
  [99.9, 187.6],
  [105.5, 187.4],
  [111.0, 187.3],
  [116.5, 187.1],
  [122.1, 186.9],
  [127.6, 186.8],
  [133.1, 186.7],
  [138.7, 186.6],
  [144.2, 186.6],
  [149.7, 186.6],
  [155.3, 186.6],
  [160.8, 186.6],
  [166.3, 186.7],
  [171.9, 186.8],
  [177.4, 186.9],
  [182.9, 186.9],
  [188.5, 187.0],
  [194.0, 187.0],
  [199.5, 186.9],
  [205.1, 186.9],
  [210.6, 186.8],
  [216.1, 186.6],
  [221.7, 186.4],
  [227.2, 186.2],
  [232.7, 185.9],
  [238.3, 185.6],
  [243.8, 185.3],
  [249.3, 185.0],
  [254.9, 184.7],
  [260.4, 184.4],
  [265.9, 184.2],
  [271.5, 184.0],
  [277.0, 183.9],
  [282.5, 183.8],
  [288.1, 183.7],
  [293.6, 183.7],
  [299.1, 183.8],
  [304.7, 183.9],
  [310.2, 184.1],
  [315.7, 184.3],
  [321.3, 184.5],
  [326.8, 184.7],
  [332.3, 184.9],
  [337.9, 185.1],
  [343.4, 185.2],
  [348.9, 185.4],
  [354.5, 185.5],
  [360.0, 185.6],
  [365.5, 185.6],
  [371.1, 185.6],
  [376.6, 185.6],
  [382.1, 185.6],
  [387.7, 185.5],
  [393.2, 185.4],
  [398.7, 185.4],
  [404.3, 185.3],
  [409.8, 185.3],
  [415.3, 185.3],
  [420.9, 185.4],
  [426.4, 185.4],
  [431.9, 185.6],
  [437.5, 185.7],
  [443.0, 186.0],
  [448.5, 186.2],
  [454.1, 186.5],
  [459.6, 186.8],
  [465.1, 187.1],
  [470.7, 187.3],
  [476.2, 187.6],
  [481.7, 187.8],
  [487.3, 188.0],
  [492.8, 188.2],
  [498.3, 188.3],
  [503.9, 188.3],
  [509.4, 188.3],
  [514.9, 188.3],
  [520.5, 188.2],
  [526.0, 188.0],
  [531.5, 187.8],
  [537.1, 187.6],
  [542.6, 187.4],
  [548.1, 187.1],
  [553.7, 186.9],
  [559.2, 186.7],
  [564.7, 186.5],
  [570.3, 186.4],
  [575.8, 186.3],
  [581.3, 186.2],
  [586.9, 186.2],
  [592.4, 186.1],
  [597.9, 186.2],
  [603.5, 186.2],
  [609.0, 186.3],
  [614.5, 186.3],
  [620.1, 186.4],
  [625.6, 186.4],
  [631.1, 186.4],
  [636.7, 186.4],
  [642.2, 186.3],
  [647.7, 186.2],
  [653.3, 186.1],
  [658.8, 185.9],
  [664.3, 185.7],
  [669.9, 185.5],
  [675.4, 185.2],
  [680.9, 184.9],
  [686.5, 184.6],
  [692.0, 184.4]
]
