import {GraphQLError} from 'graphql'
import type {Transaction} from 'kysely'
import ms from 'ms'
import toTeamMemberId from 'parabol-client/utils/relay/toTeamMemberId'
import {isValidEmail, normalizeEmail} from '../../../../client/shared/emailAddress'
import {SubscriptionChannel} from '../../../../client/types/constEnums'
import makeAppURL from '../../../../client/utils/makeAppURL'
import appOrigin from '../../../appOrigin'
import getMailManager from '../../../email/getMailManager'
import pageSharedEmailCreator from '../../../email/pageSharedEmailCreator'
import generateUID from '../../../generateUID'
import insertAndPublishNotifications from '../../../notifications/insertAndPublishNotifications'
import getKysely from '../../../postgres/getKysely'
import {getUserByEmail} from '../../../postgres/queries/getUsersByEmails'
import {selectDescendantPages} from '../../../postgres/select'
import type {DB} from '../../../postgres/types/pg'
import {updatePageAccessTable} from '../../../postgres/updatePageAccessTable'
import {getUserId, isUserInOrg} from '../../../utils/authorization'
import {CipherId} from '../../../utils/CipherId'
import publish from '../../../utils/publish'
import {publishPageNotification} from '../../../utils/publishPageNotification'
import {revalidateYjsConnections} from '../../../utils/tiptap/revalidateYjsConnections'
import {DataLoaderWorker} from '../../graphql'
import type {MutationResolvers, PageRoleEnum, PageSubjectEnum} from '../resolverTypes'
import {PAGE_ROLES} from '../rules/hasPageAccess'

const utmParams = {
  utm_source: 'shared page email',
  utm_medium: 'email',
  utm_campaign: 'invitations'
}

const isTrustworthy = async (dataLoader: DataLoaderWorker, userId: string) => {
  const [viewer, highestTier] = await Promise.all([
    dataLoader.get('users').loadNonNull(userId),
    dataLoader.get('highestTierForUserId').load(userId)
  ])
  if (!highestTier) return false
  if (highestTier !== 'starter') return true

  if (viewer.createdAt > new Date(Date.now() - ms('30d'))) return false

  const meetingMembers = await dataLoader.get('meetingMembersByUserId').load(userId)
  if (meetingMembers.length < 3) return false

  const pg = getKysely()
  const colleagues = await pg
    .selectFrom('TeamMember as ut')
    .innerJoin('TeamMember as ot', 'ut.teamId', 'ot.teamId')
    .where('ut.userId', '=', userId)
    .where('ot.userId', '!=', userId)
    .select('ot.userId')
    .distinct()
    .execute()
  if (colleagues.length < 4) return false

  return true
}

const getNextIsPrivate = async (
  trx: Transaction<DB>,
  pageId: number,
  isPrivate: boolean,
  role: PageRoleEnum | null,
  viewerId: string,
  subjectType: PageSubjectEnum,
  subjectId: string
) => {
  if (isPrivate && role) {
    return subjectType !== 'user' || subjectId !== viewerId ? false : undefined
  }
  if (isPrivate || role) return undefined
  // only need to do the expensive query if removing access on a public page might make it private
  const willBePrivateRes = await trx
    .selectNoFrom(({and, not, exists, selectFrom}) => [
      and([
        selectFrom('PageUserAccess')
          .select(({eb, fn}) => eb(fn.countAll(), '<=', 1).as('val'))
          .where('pageId', '=', pageId)
          .limit(2),
        not(exists(selectFrom('PageTeamAccess').select('pageId').where('pageId', '=', pageId))),
        not(
          exists(selectFrom('PageOrganizationAccess').select('pageId').where('pageId', '=', pageId))
        ),
        not(exists(selectFrom('PageExternalAccess').select('pageId').where('pageId', '=', pageId)))
      ]).as('isPrivate')
    ])
    .executeTakeFirstOrThrow()
  return willBePrivateRes.isPrivate ? true : undefined
}

const updatePageAccess: MutationResolvers['updatePageAccess'] = async (
  _source,
  {pageId, subjectType, subjectId, role, unlinkApproved},
  {authToken, dataLoader, socketId: mutatorId, resourceGrants}
) => {
  const viewerId = getUserId(authToken)
  const pg = getKysely()
  const operationId = dataLoader.share()
  const subOptions = {operationId, mutatorId}
  const [dbPageId, pageSlug] = CipherId.fromClient(pageId)
  const userRole = await dataLoader
    .get('pageAccessByPageIdUserId')
    .load({pageId: dbPageId, userId: viewerId})
  if (!userRole) {
    throw new GraphQLError(`Insufficient permission. User role: 'None'. Role required: 'owner'`, {
      extensions: {code: 'FORBIDDEN'}
    })
  }

  if (userRole !== 'owner') {
    // check to see if the page is an orphan
    const userRoles = await dataLoader.get('pageAccessByPageId').load(dbPageId)
    dataLoader.get('pageAccessByPageId').clear(dbPageId)
    const owner = userRoles.find(({role}) => role === 'owner')
    // anyone the page was shared with may claim it, but not someone who only has the public link
    const hasOwnAccess = userRoles.some(({userId}) => userId === viewerId)
    const isValidOwnerClaim =
      !owner && hasOwnAccess && subjectType === 'user' && subjectId === viewerId && role === 'owner'
    if (!isValidOwnerClaim) {
      throw new GraphQLError(
        `Insufficient permission. User role: ${userRole}. Role required: 'owner'`,
        {extensions: {code: 'FORBIDDEN'}}
      )
    }
  }
  const tableMap = {
    user: 'PageUserAccess',
    team: 'PageTeamAccess',
    organization: 'PageOrganizationAccess',
    external: 'PageExternalAccess'
  } as const
  const subjectMap = {
    user: 'userId',
    team: 'teamId',
    organization: 'orgId',
    external: 'email'
  } as const

  if (role && subjectType === 'external') {
    if (subjectId === '*' && role === 'owner') {
      throw new GraphQLError('A public link cannot grant ownership', {
        extensions: {code: 'BAD_USER_INPUT'}
      })
    }
    if (subjectId !== '*' && !isValidEmail(normalizeEmail(subjectId))) {
      throw new GraphQLError('Invalid email address', {extensions: {code: 'BAD_USER_INPUT'}})
    }
  }
  if (role && subjectType === 'team') {
    const teamMember = await dataLoader.get('teamMembers').load(toTeamMemberId(subjectId, viewerId))
    const isTeamGranted = !resourceGrants || (await resourceGrants.hasTeam(subjectId))
    if (!teamMember?.isNotRemoved || !isTeamGranted) {
      throw new GraphQLError('You can only share with your own teams', {
        extensions: {code: 'FORBIDDEN'}
      })
    }
  }
  if (role && subjectType === 'organization') {
    const isOrgGranted = !resourceGrants || (await resourceGrants.hasOrg(subjectId))
    if (!isOrgGranted || !(await isUserInOrg(viewerId, subjectId, dataLoader))) {
      throw new GraphQLError('You can only share with your own organizations', {
        extensions: {code: 'FORBIDDEN'}
      })
    }
  }

  let nextSubjectType = subjectType
  const isEmailShare = !!role && subjectType === 'external' && subjectId !== '*'
  let nextSubjectId = isEmailShare ? normalizeEmail(subjectId) : subjectId
  let newUser = false
  if (isEmailShare) {
    const existingUser = await getUserByEmail(nextSubjectId)
    if (existingUser) {
      nextSubjectType = 'user'
      nextSubjectId = existingUser.id
      dataLoader.get('users').prime(existingUser.id, existingUser)
    } else {
      const MAX_UNACCEPTED_INVITES = 20
      // see how many outstanding email invites exist right now
      const outstandingInvites = await pg
        .selectFrom('PageExternalAccess')
        .select((eb) => eb.fn.count('email').distinct().as('count'))
        .where('invitedBy', '=', viewerId)
        .where('email', '!=', '*')
        .executeTakeFirstOrThrow()
      if (Number(outstandingInvites.count) > MAX_UNACCEPTED_INVITES) {
        throw new GraphQLError('Too many pending invitations sent', {
          extensions: {code: 'TOO_MANY_REQUESTS'}
        })
      }
      newUser = true
    }
  }
  const table = tableMap[nextSubjectType]
  const typeId = subjectMap[nextSubjectType]

  let unlinkFromParent = false
  const page = await dataLoader.get('pages').load(dbPageId)
  if (!page) throw new GraphQLError('Page not found', {extensions: {code: 'NOT_FOUND'}})
  if (page.deletedAt) {
    throw new GraphQLError('Restore this page from the trash before changing who can access it', {
      extensions: {code: 'CONFLICT'}
    })
  }
  const {parentPageId, isParentLinked} = page
  if (parentPageId && isParentLinked) {
    // get the existing role for this
    const parentRoleRes = await pg
      .selectFrom(pg.dynamic.table(table).as('t'))
      .select('role')
      .where('pageId', '=', parentPageId)
      .where(pg.dynamic.ref(typeId), '=', nextSubjectId)
      .executeTakeFirst()
    if (parentRoleRes) {
      const isMoreRestrictive =
        !role || PAGE_ROLES.indexOf(role) > PAGE_ROLES.indexOf(parentRoleRes.role)
      if (isMoreRestrictive) {
        if (!unlinkApproved) {
          throw new GraphQLError('This will unlink the page permissions from the parent', {
            extensions: {
              code: 'UNAPPROVED_UNLINK'
            }
          })
        }
        unlinkFromParent = true
      }
    }
  }

  await pg.transaction().execute(async (trx) => {
    if (!role) {
      const isUserUnlistedOnPage =
        nextSubjectType === 'user' &&
        !(await trx
          .selectFrom('PageUserAccess')
          .select('role')
          .where('pageId', '=', dbPageId)
          .where('userId', '=', nextSubjectId)
          .executeTakeFirst())
      if (!isUserUnlistedOnPage) {
        await selectDescendantPages(trx, dbPageId)
          .deleteFrom(trx.dynamic.table(table).as('t'))
          .where('pageId', 'in', (qb) => qb.selectFrom('descendants').select('id'))
          .where(trx.dynamic.ref(typeId), '=', nextSubjectId)
          .execute()
      }
    } else {
      let query = selectDescendantPages(trx, dbPageId).insertInto(table)

      if (table === 'PageExternalAccess') {
        query = query
          // log the invitedBy to prevent mass unsolicited invites from a single user
          .columns(['pageId', typeId as any, 'role', 'invitedBy'])
          .expression((eb) =>
            eb
              .selectFrom('descendants')
              .select(({val, ref}) => [
                ref('id').as('pageId'),
                val(nextSubjectId).as(typeId),
                val(role).as('role'),
                val(viewerId).as('invitedBy')
              ])
          )
      } else {
        query = query
          .columns(['pageId', typeId as any, 'role'])
          .expression((eb) =>
            eb
              .selectFrom('descendants')
              .select(({val, ref}) => [
                ref('id').as('pageId'),
                val(nextSubjectId).as(typeId),
                val(role).as('role')
              ])
          )
      }
      await query
        .onConflict((oc) =>
          oc
            .columns(['pageId', typeId])
            .doUpdateSet({role})
            .whereRef(`${table}.role`, '!=', 'excluded.role')
        )
        .execute()
    }

    if (nextSubjectType === 'user') {
      // remove pending requests for this user
      await trx
        .deleteFrom('PageAccessRequest')
        .where('pageId', '=', dbPageId)
        .where('userId', '=', nextSubjectId)
        .execute()
    }

    await updatePageAccessTable(trx, dbPageId)
    const strongestRole = await trx
      .selectFrom('PageAccess')
      .select(({fn}) => fn.min('role').as('role'))
      // since all children will have identical access, no need to query descendants
      .where('pageId', '=', dbPageId)
      .executeTakeFirst()

    if (!strongestRole || strongestRole.role !== 'owner') {
      throw new GraphQLError('A Page must have at least one owner', {
        extensions: {code: 'CONFLICT'}
      })
    }

    const willBePrivate = await getNextIsPrivate(
      trx,
      dbPageId,
      page.isPrivate,
      role || null,
      viewerId,
      nextSubjectType,
      nextSubjectId
    )

    if (willBePrivate !== undefined || unlinkFromParent) {
      await trx
        .updateTable('Page')
        .set({
          isParentLinked: unlinkFromParent ? false : undefined,
          isPrivate: willBePrivate
        })
        .where('id', '=', dbPageId)
        .execute()
    }
  })
  dataLoader.get('pages').clear(dbPageId)
  // the payload's PageAccess.viewer and PageAccess.public read the access just written. pageAccessByPageIdUserId keeps
  // the viewer's role from before the change, so the payload still shows a page they just left
  dataLoader.get('pageRolesByPageIdUserId').clearAll()
  await revalidateYjsConnections({pageTreeIds: [dbPageId]})

  // notifications
  if (role) {
    let invitationEmail = newUser ? nextSubjectId : null
    if (nextSubjectType === 'user') {
      const [user, ways] = await Promise.all([
        dataLoader.get('users').load(nextSubjectId),
        // a page belongs to no team, so only the choice for all teams applies
        dataLoader
          .get('notificationWays')
          .load({userId: nextSubjectId, teamId: null, event: 'PAGE_SHARED'}),
        insertAndPublishNotifications(
          [
            {
              id: generateUID(),
              type: 'PAGE_ACCESS_GRANTED',
              userId: nextSubjectId,
              ownerId: viewerId,
              pageId: dbPageId,
              role
            }
          ],
          mutatorId
        )
      ])
      if (user && ways.includes('email')) {
        invitationEmail = user.email
      }
    }
    if (invitationEmail) {
      const viewer = await dataLoader.get('users').loadNonNull(viewerId)
      const trustworthy = await isTrustworthy(dataLoader, viewerId)
      const pageLink = makeAppURL(appOrigin, `pages/${pageSlug}`, {
        searchParams: {
          ...utmParams,
          ...(newUser ? {email: invitationEmail} : {})
        }
      })
      const {html, subject, body} = pageSharedEmailCreator({
        ownerName: trustworthy ? viewer.preferredName : null,
        ownerEmail: viewer.email,
        ownerAvatar: viewer.picture.startsWith('/')
          ? `${appOrigin}${viewer.picture}`
          : viewer.picture,
        pageName: trustworthy ? (page.title ?? 'Untitled') : null,
        pageLink,
        role,
        newUser
      })
      const mailManager = await getMailManager()
      await mailManager.sendEmail({
        to: invitationEmail,
        html,
        subject,
        body,
        tags: ['type:pageSharedInvitation']
      })
    }
  }

  const data = {pageId: dbPageId, userId: nextSubjectId}

  const lockedOutUserIds = [] as string[]
  if (!role) {
    if (nextSubjectType === 'user') {
      lockedOutUserIds.push(nextSubjectId)
    } else if (nextSubjectType === 'team') {
      const users = await dataLoader.get('teamMembersByTeamId').load(nextSubjectId)
      lockedOutUserIds.push(...users.map(({userId}) => userId))
    } else if (nextSubjectType === 'organization') {
      const users = await dataLoader.get('organizationUsersByOrgId').load(nextSubjectId)
      lockedOutUserIds.push(...users.map(({userId}) => userId))
    }
  }
  await publishPageNotification(dbPageId, 'UpdatePageAccessPayload', data, subOptions, dataLoader)
  for (const userId of lockedOutUserIds) {
    publish(SubscriptionChannel.NOTIFICATION, userId, 'UpdatePageAccessPayload', data, subOptions)
  }
  return data
}

export default updatePageAccess
