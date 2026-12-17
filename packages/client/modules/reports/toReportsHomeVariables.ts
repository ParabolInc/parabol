import {parseReportPeriodParam} from './reportPeriodParam'

const toReportsHomeVariables = (orgId: string, searchStr: string) => ({
  orgId,
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  pagePeriod: parseReportPeriodParam(new URLSearchParams(searchStr).get('period'))
})

export default toReportsHomeVariables
