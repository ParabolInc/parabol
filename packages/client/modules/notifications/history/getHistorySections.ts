import getHistoryDateGroup from './getHistoryDateGroup'
import type {HistoryRow, HistorySection} from './HistoryRow'

interface SectionInProgress {
  label: string
  rows: HistoryRow[]
}

const getHistorySections = (
  rows: readonly HistoryRow[],
  now: number
): readonly HistorySection[] => {
  const sections: SectionInProgress[] = []
  for (const row of rows) {
    const label = getHistoryDateGroup(row.createdAt, now)
    const latestSection = sections.at(-1)
    if (latestSection?.label === label) latestSection.rows.push(row)
    else sections.push({label, rows: [row]})
  }
  return sections
}

export default getHistorySections
