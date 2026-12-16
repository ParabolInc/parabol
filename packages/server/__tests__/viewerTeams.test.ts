import TeamMemberId from 'parabol-client/shared/gqlIds/TeamMemberId'
import getKysely from '../postgres/getKysely'
import {sendOverSocket, sendPublic, signUp, subscribeToNotifications} from './common'

const VIEWER_TEAMS_QUERY = `
  query ViewerTeams {
    viewer {
      teams {
        id
        sortOrder
      }
    }
  }
`

const toCookieHeader = (setCookie: string) =>
  `__Host-Http-authToken=${setCookie.split('__Host-Http-authToken=')[1]!.split(';')[0]}`

test('A socket that never heard the viewer joined a team lists the teams its token covers', async () => {
  const [owner, member] = await Promise.all([signUp(), signUp()])
  const staleCookie = toCookieHeader(member.cookie)
  const openSocket = await subscribeToNotifications(
    staleCookie.split('=')[1]!,
    'subscription ViewerTeams { notificationSubscription { fieldName } }'
  )
  // joining tells the viewer's sockets, so only a membership no event announced leaves a socket's token behind
  await getKysely()
    .insertInto('TeamMember')
    .values({
      id: TeamMemberId.join(owner.teamId, member.userId),
      teamId: owner.teamId,
      userId: member.userId,
      isLead: false
    })
    .execute()

  const staleSocket = await sendOverSocket(openSocket, VIEWER_TEAMS_QUERY)
  openSocket.socket.close()
  expect(staleSocket.errors).toBeUndefined()
  expect(staleSocket.data.viewer.teams.map(({id}: {id: string}) => id)).toEqual([member.teamId])

  const httpSession = await sendPublic({query: VIEWER_TEAMS_QUERY, cookie: staleCookie})
  expect(httpSession.errors).toBeUndefined()
  expect(httpSession.data.viewer.teams.map(({id}: {id: string}) => id).sort()).toEqual(
    [member.teamId, owner.teamId].sort()
  )
})
