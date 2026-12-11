import {expressionBuilder, sql} from 'kysely'
import getKysely from '../../postgres/getKysely'
import type {ReportMeasureQuery} from '../reportMeasureTypes'
import {isAnyOf, readingSteps, readReportRows} from '../reportQueries'

// A default login counts on each of its user's teams and any other login where it is assigned.
// Slack keeps its own table. A disconnected integration is dated by its last update
const selectConnections = () =>
  getKysely()
    .selectFrom('Integration')
    .innerJoin('TeamMember', 'TeamMember.userId', 'Integration.userId')
    .innerJoin('Team', 'Team.id', 'TeamMember.teamId')
    .select(({cast}) => [
      'Integration.userId',
      'TeamMember.teamId',
      cast<string>('Integration.service', 'text').as('service'),
      'Integration.createdAt',
      'Integration.isActive',
      'Integration.updatedAt'
    ])
    .where('TeamMember.isNotRemoved', '=', true)
    .where(({eb, or, exists, selectFrom}) =>
      or([
        eb('Integration.isDefault', '=', true),
        exists(
          selectFrom('IntegrationAssignment')
            .select('IntegrationAssignment.id')
            .whereRef('IntegrationAssignment.integrationId', '=', 'Integration.id')
            .where(({eb, or, ref}) =>
              or([
                eb('IntegrationAssignment.teamId', '=', ref('Team.id')),
                eb('IntegrationAssignment.orgId', '=', ref('Team.orgId'))
              ])
            )
        )
      ])
    )
    .unionAll(
      getKysely()
        .selectFrom('SlackAuth')
        .select([
          'userId',
          'teamId',
          sql.lit<string>('slack').as('service'),
          'createdAt',
          'isActive',
          'updatedAt'
        ])
    )

const readUserIntegrations = (query: ReportMeasureQuery) => {
  const from = getKysely()
    .selectFrom(readingSteps(query.readAt))
    .crossJoin(selectConnections().as('c'))
  const eb = expressionBuilder(from)
  return readReportRows(query, from, {
    where: [isAnyOf(eb.ref('c.teamId'), query.teamIds)],
    isPresentAt: (at) =>
      eb.and([
        eb('c.createdAt', '<=', at),
        eb.or([eb.ref('c.isActive'), eb('c.updatedAt', '>', at)])
      ]),
    dimensions: {
      TEAM: eb.ref('c.teamId'),
      INTEGRATION: eb.ref('c.service')
    },
    value: eb.cast<number>(eb.fn.count(eb.refTuple('c.userId', 'c.service')).distinct(), 'integer')
  })
}

export default readUserIntegrations
