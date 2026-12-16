import type {GraphQLResolveInfo} from 'graphql'
import {sql} from 'kysely'
import ReactDOMServer from 'react-dom/server'
import type {InternalContext} from '../graphql/graphql'
import isValid from '../graphql/isValid'
import getKysely from '../postgres/getKysely'
import getMailManager from './getMailManager'
import {makeSummaryEmailV2} from './makeSummaryEmailV2'

export const sendSummaryEmail = async (
  meetingId: string,
  pageId: number,
  context: InternalContext,
  info: GraphQLResolveInfo
) => {
  const {dataLoader} = context
  const [MeetingSummaryV2, meeting] = await Promise.all([
    makeSummaryEmailV2(meetingId, pageId, context, info),
    dataLoader.get('newMeetings').loadNonNull(meetingId)
  ])
  if (!MeetingSummaryV2) return
  const rawHTML = ReactDOMServer.renderToStaticMarkup(<MeetingSummaryV2 />)
  const doctype =
    '<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">'
  const html = `${doctype}${rawHTML.replace(/<!DOCTYPE.*?>/, '')}`
  const {teamId, name: meetingName} = meeting
  const [team, teamMembers] = await Promise.all([
    dataLoader.get('teams').loadNonNull(teamId),
    dataLoader.get('teamMembersByTeamId').load(teamId),
    getKysely()
      .updateTable('NewMeeting')
      .set({summarySentAt: sql`CURRENT_TIMESTAMP`})
      .where('id', '=', meetingId)
      .execute()
  ])
  const userIds = teamMembers.map(({userId}) => userId)
  const users = await dataLoader.get('users').loadMany(userIds)
  const {orgId, name: teamName} = team
  const organization = await dataLoader.get('organizations').loadNonNull(orgId)
  const {tier, name: orgName} = organization
  const waysByUser = await Promise.all(
    userIds.map((userId) =>
      dataLoader.get('notificationWays').load({userId, teamId, event: 'meetingEnd'})
    )
  )
  const emailAddresses = users
    .filter((_user, idx) => waysByUser[idx]!.includes('email'))
    .filter(isValid)
    .map(({email}) => email)

  if (!emailAddresses.length) return
  const mailManager = await getMailManager()
  await mailManager.sendEmail({
    to: emailAddresses,
    subject: `${teamName} ${meetingName} Summary`,
    body: `Hello, ${teamName}. Here is your ${meetingName} summary`,
    html,
    tags: [
      'type:meetingSummaryPages',
      `tier:${tier}`,
      `team:${teamName}:${orgName}:${teamId}:${orgId}`
    ]
  })
}
