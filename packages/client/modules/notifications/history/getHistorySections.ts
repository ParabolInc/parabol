import getHistoryDateGroup from './getHistoryDateGroup'
import type {HistoryRow, HistorySection} from './HistoryRow'

interface SectionInProgress {
  key: string
  label: string
  rows: HistoryRow[]
}

const getHistorySections = (
  rows: readonly HistoryRow[],
  now: number
): readonly HistorySection[] => {
  const sections: SectionInProgress[] = []
  const sectionCountsByLabel = new Map<string, number>()
  for (const row of rows) {
    const label = getHistoryDateGroup(row.createdAt, now)
    const latestSection = sections.at(-1)
    if (latestSection?.label === label) latestSection.rows.push(row)
    else {
      const labelOccurrence = sectionCountsByLabel.get(label) ?? 0
      sectionCountsByLabel.set(label, labelOccurrence + 1)
      sections.push({key: `${label}-${labelOccurrence}`, label, rows: [row]})
    }
  }
  return sections
}

export default getHistorySections
