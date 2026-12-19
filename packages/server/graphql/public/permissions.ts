import {allow, and, not, or} from 'graphql-shield'
import {redactUnless, type ShieldRule} from '../composeResolvers'
import type {Resolvers} from './resolverTypes'
import {forAssetScope} from './rules/forAssetScope'
import {forSearchType} from './rules/forSearchType'
import {hasOrgRole} from './rules/hasOrgRole'
import {hasPageAccess} from './rules/hasPageAccess'
import {hasReachableDuplicatePlacement} from './rules/hasReachableDuplicatePlacement'
import {hasScope} from './rules/hasScope'
import {hasSearchTypeScope} from './rules/hasSearchTypeScope'
import {hasTokenAudience} from './rules/hasTokenAudience'
import {hasUnrestrictedGrant} from './rules/hasUnrestrictedGrant'
import isAuthenticated from './rules/isAuthenticated'
import isEnvVarTrue from './rules/isEnvVarTrue'
import {isMeetingFacilitator} from './rules/isMeetingFacilitator'
import {isMeetingMember} from './rules/isMeetingMember'
import {isNotFormerTeamMember} from './rules/isNotFormerTeamMember'
import {isNotImpersonating} from './rules/isNotImpersonating'
import {isNotificationOwner} from './rules/isNotificationOwner'
import {isNull} from './rules/isNull'
import {isOrgTier} from './rules/isOrgTier'
import {isOwnStaffSupportMessage} from './rules/isOwnStaffSupportMessage'
import {isPollAuthorOrFacilitator} from './rules/isPollAuthorOrFacilitator'
import {isPollMeetingMember} from './rules/isPollMeetingMember'
import {isReactableInMeeting} from './rules/isReactableInMeeting'
import {isReportTeamHealthCheck} from './rules/isReportTeamHealthCheck'
import {isRestoringOwnTrashedPage} from './rules/isRestoringOwnTrashedPage'
import {isSet} from './rules/isSet'
import isSuperUser from './rules/isSuperUser'
import {isSupportMessageVisible} from './rules/isSupportMessageVisible'
import {isSupportNoteUploader} from './rules/isSupportNoteUploader'
import {isSupportThreadMember} from './rules/isSupportThreadMember'
import {isTaskVisibleToViewer} from './rules/isTaskVisibleToViewer'
import {isTeamMember} from './rules/isTeamMember'
import {isTeamMemberOfMeeting} from './rules/isTeamMemberOfMeeting'
import {isTeamMemberOrOrgLeader} from './rules/isTeamMemberOrOrgLeader'
import {isTrue} from './rules/isTrue'
import {isUser} from './rules/isUser'
import {isUserAssetUploadViewer} from './rules/isUserAssetUploadViewer'
import {isUserOnSupportThreadOrg} from './rules/isUserOnSupportThreadOrg'
import {isUserViewer} from './rules/isUserViewer'
import {isViewerBillingLeader} from './rules/isViewerBillingLeader'
import {isViewerOnOrg} from './rules/isViewerOnOrg'
import {isViewerTeamLead} from './rules/isViewerTeamLead'
import {isVisibleSupportMessageInThread} from './rules/isVisibleSupportMessageInThread'
import rateLimit from './rules/rateLimit'
import {sharesOrgWithViewer} from './rules/sharesOrgWithViewer'

type Wildcard = {
  '*': ShieldRule
}

type FieldMap<T> =
  | Wildcard
  | {
      [P in keyof T]: ShieldRule
    }

export type PermissionMap<T> = {
  [P in keyof T]?: FieldMap<T[P]>
}

const isUserSelf = isUserViewer<'User.id'>('source.id')
const isNotificationRecipient = isUserViewer<'Notification.userId'>('source.userId')
const isRecipientWithUnrestrictedGrant = and(isNotificationRecipient, hasUnrestrictedGrant)
const isOnUserOrg = redactUnless(
  or(isSuperUser, isUserSelf, sharesOrgWithViewer<'User.id'>('source.id'))
)
const isOnTeamOrg = redactUnless(
  or(isSuperUser, isTeamMember<'Team.id'>('source.id'), isViewerOnOrg<'Team.orgId'>('source.orgId'))
)
const hasNotLeftPrivateTeam = or(
  isTrue<'Team.isPublic'>('source.isPublic'),
  isNotFormerTeamMember<'Team.id'>('source.id')
)
const isOnTeamOrgUnlessLeft = redactUnless(
  or(
    isSuperUser,
    isTeamMember<'Team.id'>('source.id'),
    and(isViewerOnOrg<'Team.orgId'>('source.orgId'), hasNotLeftPrivateTeam)
  )
)
const canReadTeamScales = redactUnless(
  or(isSuperUser, isTeamMember<'Team.id'>('source.id'), hasNotLeftPrivateTeam)
)
const canAdministerTeam = or(
  isSuperUser,
  isTeamMember<'Team.id'>('source.id'),
  isViewerBillingLeader<'Team.orgId'>('source.orgId')
)
const canReadSummaryPage = redactUnless(
  or(
    hasUnrestrictedGrant,
    hasPageAccess<'NewMeeting.summaryPage'>('source.summaryPageId', 'viewer')
  )
)
const isSupportChatEnabled = isEnvVarTrue('SUPPORT_CHAT_ENABLED')
const canReadSupportThreads = and(isSupportChatEnabled, isUserSelf, hasTokenAudience(['action']))
const canReadSupportInbox = and(canReadSupportThreads, isSuperUser)
const canWriteSupportThreads = and(
  isSupportChatEnabled,
  isAuthenticated,
  hasTokenAudience(['action']),
  isNotImpersonating
)

const permissionMap: PermissionMap<Resolvers> = {
  Mutation: {
    '*': isAuthenticated,
    acceptTeamInvitation: and(
      isAuthenticated,
      hasUnrestrictedGrant,
      rateLimit({perMinute: 50, perHour: 100})
    ),
    askReportQuestion: and(
      or(isSuperUser, isViewerOnOrg<'Mutation.askReportQuestion'>('args.orgId')),
      rateLimit({perMinute: 10, perHour: 100, cache: 'no_cache'})
    ),
    pinReport: and(
      or(isSuperUser, isViewerBillingLeader<'Mutation.pinReport'>('args.orgId')),
      rateLimit({perMinute: 30, perHour: 300})
    ),
    unpinReport: or(isSuperUser, isViewerBillingLeader<'Mutation.unpinReport'>('args.orgId')),
    setOrgStructure: or(
      isSuperUser,
      isViewerBillingLeader<'Mutation.setOrgStructure'>('args.orgId')
    ),
    placeTeam: or(isSuperUser, isViewerBillingLeader<'Mutation.placeTeam'>('args.teamId', 'teams')),
    movePinnedReport: or(
      isSuperUser,
      isViewerBillingLeader<'Mutation.movePinnedReport'>('args.orgId')
    ),
    logReportQuestionUse: and(
      or(isSuperUser, isViewerOnOrg<'Mutation.logReportQuestionUse'>('args.orgId')),
      rateLimit({perMinute: 60, perHour: 600})
    ),
    rateReportQuestion: and(
      or(isSuperUser, isViewerOnOrg<'Mutation.rateReportQuestion'>('args.orgId')),
      rateLimit({perMinute: 60, perHour: 600})
    ),
    addAgendaItem: isTeamMember<'Mutation.addAgendaItem'>('args.newAgendaItem.teamId'),
    addApprovedOrganizationDomains: or(
      isSuperUser,
      and(
        isViewerBillingLeader<'Mutation.addApprovedOrganizationDomains'>('args.orgId'),
        isOrgTier<'Mutation.addApprovedOrganizationDomains'>('args.orgId', 'enterprise')
      )
    ),
    addComment: isMeetingMember<'Mutation.addComment'>('args.comment.discussionId', 'discussions'),
    signUsageReport: and(
      or(isSuperUser, isViewerBillingLeader<'Mutation.signUsageReport'>('args.orgId')),
      rateLimit({perMinute: 5, perHour: 30})
    ),
    addOrg: and(
      hasUnrestrictedGrant,
      not(and(isEnvVarTrue('IS_SINGLE_ORG'), isEnvVarTrue('IS_ENTERPRISE'))),
      rateLimit({perMinute: 2, perHour: 5})
    ),
    addPokerTemplate: isTeamMember<'Mutation.addPokerTemplate'>('args.teamId'),
    addPokerTemplateDimension: isTeamMember<'Mutation.addPokerTemplateDimension'>(
      'args.templateId',
      'meetingTemplates'
    ),
    addPokerTemplateScale: isTeamMember<'Mutation.addPokerTemplateScale'>('args.teamId'),
    addPokerTemplateScaleValue: isTeamMember<'Mutation.addPokerTemplateScaleValue'>(
      'args.scaleId',
      'templateScales'
    ),
    addReactjiToReactable: and(
      isMeetingMember<'Mutation.addReactjiToReactable'>('args.meetingId'),
      isReactableInMeeting
    ),
    addPromptTemplate: isTeamMember<'Mutation.addPromptTemplate'>('args.teamId'),
    addTemplatePrompt: isTeamMember<'Mutation.addTemplatePrompt'>(
      'args.templateId',
      'meetingTemplates'
    ),
    addTeam: and(
      isViewerOnOrg<'Mutation.addTeam'>('args.newTeam.orgId'),
      rateLimit({perMinute: 15, perHour: 50})
    ),
    addTeamHealthTemplate: isTeamMember<'Mutation.addTeamHealthTemplate'>('args.teamId'),
    addTeamHealthTemplateQuestion: isTeamMember<'Mutation.addTeamHealthTemplateQuestion'>(
      'args.templateId',
      'meetingTemplates'
    ),
    addPushSubscription: and(isAuthenticated, hasTokenAudience(['action'])),
    addIntegration: and(
      hasTokenAudience(['action']),
      or(
        isNull<'Mutation.addIntegration'>('args.teamId'),
        isTeamMember<'Mutation.addIntegration'>('args.teamId')
      )
    ),
    addTranscriptionBot: isTeamMemberOfMeeting<'Mutation.addTranscriptionBot'>('args.meetingId'),
    archiveOrganization: or(
      isSuperUser,
      isViewerBillingLeader<'Mutation.archiveOrganization'>('args.orgId')
    ),
    archivePage: and(
      isAuthenticated,
      or(hasPageAccess<'Mutation.archivePage'>('args.pageId', 'owner'), isRestoringOwnTrashedPage)
    ),
    archiveTeam: or(
      isSuperUser,
      isViewerTeamLead<'Mutation.archiveTeam'>('args.teamId'),
      isViewerBillingLeader<'Mutation.archiveTeam'>('args.teamId', 'teams')
    ),
    changeTaskTeam: and(
      isTeamMember<'Mutation.changeTaskTeam'>('args.teamId'),
      isTeamMember<'Mutation.changeTaskTeam'>('args.taskId', 'tasks'),
      isTaskVisibleToViewer<'Mutation.changeTaskTeam'>('args.taskId')
    ),
    createImposterToken: isSuperUser,
    createOAuth1AuthorizeUrl: isTeamMember<'Mutation.createOAuth1AuthorizeUrl'>('args.teamId'),
    createOAuthAPICode: and(isAuthenticated, hasTokenAudience(['action'])),
    createPersonalAccessToken: and(
      isAuthenticated,
      hasTokenAudience(['action']),
      rateLimit({perMinute: 10, perHour: 50})
    ),
    updatePersonalAccessToken: and(
      isAuthenticated,
      hasTokenAudience(['action']),
      rateLimit({perMinute: 10, perHour: 50})
    ),
    createPage: and(
      isAuthenticated,
      or(
        and(
          isNull<'Mutation.createPage'>('args.teamId'),
          or(hasUnrestrictedGrant, isSet<'Mutation.createPage'>('args.parentPageId'))
        ),
        isTeamMember<'Mutation.createPage'>('args.teamId')
      ),
      hasPageAccess<'Mutation.createPage'>('args.parentPageId', 'editor')
    ),
    duplicatePage: and(
      isAuthenticated,
      hasPageAccess<'Mutation.duplicatePage'>('args.pageId', 'viewer', {ignorePublicLink: true}),
      hasPageAccess<'Mutation.duplicatePage'>('args.parentPageId', 'editor'),
      hasReachableDuplicatePlacement,
      rateLimit({perMinute: 10, perHour: 50})
    ),
    createPoll: isMeetingMember<'Mutation.createPoll'>('args.newPoll.discussionId', 'discussions'),
    votePoll: isPollMeetingMember<'Mutation.votePoll'>('args.pollId'),
    closePoll: and(
      isPollMeetingMember<'Mutation.closePoll'>('args.pollId'),
      isPollAuthorOrFacilitator<'Mutation.closePoll'>('args.pollId')
    ),
    deletePoll: and(
      isPollMeetingMember<'Mutation.deletePoll'>('args.pollId'),
      isPollAuthorOrFacilitator<'Mutation.deletePoll'>('args.pollId')
    ),
    suggestPoll: and(
      hasScope('comments:read'),
      isMeetingMember<'Mutation.suggestPoll'>('args.discussionId', 'discussions'),
      rateLimit({perMinute: 10, perHour: 60, cache: 'no_cache'})
    ),
    createReflection: isTeamMemberOfMeeting<'Mutation.createReflection'>('args.input.meetingId'),
    createStripeSubscription: and(
      isViewerOnOrg<'Mutation.createStripeSubscription'>('args.orgId'),
      not(isOrgTier<'Mutation.createStripeSubscription'>('args.orgId', 'enterprise'))
    ),
    createTask: isTeamMember<'Mutation.createTask'>('args.newTask.teamId'),
    createTaskIntegration: isTeamMember<'Mutation.createTaskIntegration'>('args.taskId', 'tasks'),
    deleteComment: isMeetingMember<'Mutation.deleteComment'>('args.meetingId'),
    deleteTask: isTeamMember<'Mutation.deleteTask'>('args.taskId', 'tasks'),
    deleteTeamHealthQuestion: isUserViewer<'Mutation.deleteTeamHealthQuestion'>(
      'args.questionId',
      'teamHealthQuestions',
      'createdBy'
    ),
    deleteUser: and(isAuthenticated, hasTokenAudience(['action'])),
    denyPushInvitation: rateLimit({perMinute: 10, perHour: 20}),
    disconnectSAML: hasOrgRole<'Mutation.disconnectSAML'>('args.samlId', 'ORG_ADMIN', 'saml'),
    downgradeToStarter: or(
      isSuperUser,
      and(
        isViewerBillingLeader<'Mutation.downgradeToStarter'>('args.orgId'),
        not(isOrgTier<'Mutation.downgradeToStarter'>('args.orgId', 'enterprise'))
      )
    ),
    dragDiscussionTopic: isTeamMemberOfMeeting<'Mutation.dragDiscussionTopic'>('args.meetingId'),
    dragTeamHealthResultStage:
      isTeamMemberOfMeeting<'Mutation.dragTeamHealthResultStage'>('args.meetingId'),
    dragEstimatingTask: isTeamMemberOfMeeting<'Mutation.dragEstimatingTask'>('args.meetingId'),
    editCommenting: isMeetingMember<'Mutation.editCommenting'>('args.discussionId', 'discussions'),
    editPageContent: and(
      isAuthenticated,
      hasPageAccess<'Mutation.editPageContent'>('args.pageId', 'editor')
    ),
    editReflection: isTeamMemberOfMeeting<'Mutation.editReflection'>('args.meetingId'),
    editTask: isTeamMember<'Mutation.editTask'>('args.taskId', 'tasks'),
    editTeamHealthQuestion: isUserViewer<'Mutation.editTeamHealthQuestion'>(
      'args.questionId',
      'teamHealthQuestions',
      'createdBy'
    ),
    emailPasswordReset: rateLimit({perMinute: 5, perHour: 50}),
    endCheckIn: or(isTeamMemberOfMeeting<'Mutation.endCheckIn'>('args.meetingId'), isSuperUser),
    endDraggingReflection: isMeetingMember<'Mutation.endDraggingReflection'>(
      'args.reflectionId',
      'retroReflections'
    ),
    endRetrospective: or(
      isTeamMemberOfMeeting<'Mutation.endRetrospective'>('args.meetingId'),
      isSuperUser
    ),
    endSprintPoker: or(
      isTeamMemberOfMeeting<'Mutation.endSprintPoker'>('args.meetingId'),
      isSuperUser
    ),
    endTeamPrompt: or(
      isTeamMemberOfMeeting<'Mutation.endTeamPrompt'>('args.meetingId'),
      isSuperUser
    ),
    endTeamHealth: or(
      isTeamMemberOfMeeting<'Mutation.endTeamHealth'>('args.meetingId'),
      isSuperUser
    ),
    flagReadyToAdvance: isMeetingMember<'Mutation.flagReadyToAdvance'>('args.meetingId'),
    generateInspirationItems:
      isMeetingMember<'Mutation.generateInspirationItems'>('args.input.meetingId'),
    // Not facilitator-only: any team member can already dragReflection, ungroupReflection, and
    // resetReflectionGroups, so restricting this while leaving drag open would protect nothing.
    // The rate limit is what guards the LLM cost of regenerating with a custom instruction.
    acceptSuggestedGroups: and(
      isMeetingFacilitator<'Mutation.acceptSuggestedGroups'>('args.meetingId'),
      rateLimit({perMinute: 10, perHour: 60, cache: 'no_cache'})
    ),
    generateSuggestedGroups: and(
      isTeamMemberOfMeeting<'Mutation.generateSuggestedGroups'>('args.meetingId'),
      rateLimit({perMinute: 10, perHour: 60, cache: 'no_cache'})
    ),
    invalidateSessions: and(isAuthenticated, hasTokenAudience(['action'])),
    inviteToTeam: and(
      or(isTeamMember<'Mutation.inviteToTeam'>('args.teamId'), isSuperUser),
      rateLimit({perMinute: 10, perHour: 100})
    ),
    joinMeeting: isTeamMemberOfMeeting<'Mutation.joinMeeting'>('args.meetingId'),
    joinTeam: isViewerOnOrg<'Mutation.joinTeam'>('args.teamId', 'teams'),
    linkMattermostChannel: isTeamMember<'Mutation.linkMattermostChannel'>('args.teamId'),
    loginWithGoogle: and(
      not(isEnvVarTrue('AUTH_GOOGLE_DISABLED')),
      rateLimit({perMinute: 50, perHour: 500})
    ),
    loginWithMicrosoft: and(
      not(isEnvVarTrue('AUTH_MICROSOFT_DISABLED')),
      rateLimit({perMinute: 50, perHour: 500})
    ),
    loginWithPassword: and(
      not(isEnvVarTrue('AUTH_INTERNAL_DISABLED')),
      rateLimit({perMinute: 50, perHour: 500})
    ),
    markWhatsNewRead: and(isAuthenticated, hasUnrestrictedGrant),
    modifyCheckInQuestion: and(
      isMeetingFacilitator<'Mutation.modifyCheckInQuestion'>('args.meetingId'),
      rateLimit({perMinute: 30, perHour: 300, cache: 'no_cache'})
    ),
    movePokerTemplateDimension: isTeamMember<'Mutation.movePokerTemplateDimension'>(
      'args.dimensionId',
      'templateDimensions'
    ),
    movePokerTemplateScaleValue: isTeamMember<'Mutation.movePokerTemplateScaleValue'>(
      'args.scaleId',
      'templateScales'
    ),
    moveTemplatePrompt: isTeamMember<'Mutation.moveTemplatePrompt'>(
      'args.promptId',
      'templatePrompts'
    ),
    moveTeamToOrg: or(
      isSuperUser,
      and(
        isViewerBillingLeader<'Mutation.moveTeamToOrg'>('args.orgId'),
        isViewerBillingLeader<'Mutation.moveTeamToOrg'>('args.teamIds', 'teams')
      )
    ),
    navigateMeeting: isMeetingFacilitator<'Mutation.navigateMeeting'>('args.meetingId'),
    nextIcebreakerQuestion: and(
      isMeetingFacilitator<'Mutation.nextIcebreakerQuestion'>('args.meetingId'),
      rateLimit({perMinute: 30, perHour: 300, cache: 'no_cache'})
    ),
    patchPageContent: and(
      isAuthenticated,
      hasPageAccess<'Mutation.patchPageContent'>('args.pageId', 'editor'),
      rateLimit({perMinute: 60, perHour: 600})
    ),
    persistIntegrationSearchQuery:
      isTeamMember<'Mutation.persistIntegrationSearchQuery'>('args.teamId'),
    pokerAnnounceDeckHover:
      isTeamMemberOfMeeting<'Mutation.pokerAnnounceDeckHover'>('args.meetingId'),
    pokerResetDimension: isMeetingFacilitator<'Mutation.pokerResetDimension'>('args.meetingId'),
    pokerRevealVotes: isMeetingFacilitator<'Mutation.pokerRevealVotes'>('args.meetingId'),
    pokerTemplateDimensionUpdateDescription:
      isTeamMember<'Mutation.pokerTemplateDimensionUpdateDescription'>(
        'args.dimensionId',
        'templateDimensions'
      ),
    promoteToTeamLead: or(
      isSuperUser,
      isViewerTeamLead<'Mutation.promoteToTeamLead'>('args.teamId'),
      isViewerBillingLeader<'Mutation.promoteToTeamLead'>('args.teamId', 'teams')
    ),
    pushInvitation: and(hasUnrestrictedGrant, rateLimit({perMinute: 10, perHour: 20})),
    refreshSession: and(isAuthenticated, hasTokenAudience(['action'])),
    removeAgendaItem: isTeamMember<'Mutation.removeAgendaItem'>('args.agendaItemId', 'agendaItems'),
    removeApprovedOrganizationDomains: or(
      isSuperUser,
      isViewerBillingLeader<'Mutation.removeApprovedOrganizationDomains'>('args.orgId')
    ),
    removePushSubscription: and(isAuthenticated, hasTokenAudience(['action'])),
    removeIntegration: and(
      hasTokenAudience(['action']),
      isUserViewer<'Mutation.removeIntegration'>('args.integrationId', 'integrations')
    ),
    removeIntegrationSearchQuery: and(
      isUserViewer<'Mutation.removeIntegrationSearchQuery'>('args.id', 'integrationSearchQueries'),
      isTeamMember<'Mutation.removeIntegrationSearchQuery'>('args.teamId')
    ),
    removePokerTemplate: or(
      isViewerBillingLeader<'Mutation.removePokerTemplate'>('args.templateId', 'meetingTemplates'),
      isTeamMember<'Mutation.removePokerTemplate'>('args.templateId', 'meetingTemplates')
    ),
    removePokerTemplateDimension: isTeamMember<'Mutation.removePokerTemplateDimension'>(
      'args.dimensionId',
      'templateDimensions'
    ),
    removePokerTemplateScale: isTeamMember<'Mutation.removePokerTemplateScale'>(
      'args.scaleId',
      'templateScales'
    ),
    removePokerTemplateScaleValue: isTeamMember<'Mutation.removePokerTemplateScaleValue'>(
      'args.scaleId',
      'templateScales'
    ),
    removePromptTemplate: or(
      isViewerBillingLeader<'Mutation.removePromptTemplate'>('args.templateId', 'meetingTemplates'),
      isTeamMember<'Mutation.removePromptTemplate'>('args.templateId', 'meetingTemplates')
    ),
    removeTemplatePrompt: isTeamMember<'Mutation.removeTemplatePrompt'>(
      'args.promptId',
      'templatePrompts'
    ),
    removeReflection: and(
      isUser<'Mutation.removeReflection'>('args.reflectionId', 'retroReflections', 'creatorId'),
      isTeamMemberOfMeeting<'Mutation.removeReflection'>('args.reflectionId', 'retroReflections')
    ),
    removeTeamHealthTemplateQuestion: isTeamMember<'Mutation.removeTeamHealthTemplateQuestion'>(
      'args.templateId',
      'meetingTemplates'
    ),
    removeTeamMember: or(
      and(
        isUser<'Mutation.removeTeamMember'>('args.userId'),
        isTeamMember<'Mutation.removeTeamMember'>('args.teamId')
      ),
      isViewerTeamLead<'Mutation.removeTeamMember'>('args.teamId'),
      isViewerBillingLeader<'Mutation.removeTeamMember'>('args.teamId', 'teams')
    ),
    removeTeamMemberIntegrationAuth:
      isTeamMember<'Mutation.removeTeamMemberIntegrationAuth'>('args.teamId'),
    renameMeeting: isMeetingFacilitator<'Mutation.renameMeeting'>('args.meetingId'),
    renameMeetingTemplate: or(
      isViewerBillingLeader<'Mutation.renameMeetingTemplate'>(
        'args.templateId',
        'meetingTemplates'
      ),
      isTeamMember<'Mutation.renameMeetingTemplate'>('args.templateId', 'meetingTemplates')
    ),
    renamePokerTemplateDimension: isTeamMember<'Mutation.renamePokerTemplateDimension'>(
      'args.dimensionId',
      'templateDimensions'
    ),
    renamePokerTemplateScale: isTeamMember<'Mutation.renamePokerTemplateScale'>(
      'args.scaleId',
      'templateScales'
    ),
    renameTemplatePrompt: isTeamMember<'Mutation.renameTemplatePrompt'>(
      'args.promptId',
      'templatePrompts'
    ),
    requestSAMLMetadataChange: hasOrgRole<'Mutation.requestSAMLMetadataChange'>(
      'args.samlId',
      'ORG_ADMIN',
      'saml'
    ),
    resetPassword: rateLimit({perMinute: 10, perHour: 100}),
    resetReflectionGroups:
      isTeamMemberOfMeeting<'Mutation.resetReflectionGroups'>('args.meetingId'),
    resetRetroMeetingToGroupStage:
      isMeetingFacilitator<'Mutation.resetRetroMeetingToGroupStage'>('args.meetingId'),
    restoreIcebreakerRound:
      isMeetingFacilitator<'Mutation.restoreIcebreakerRound'>('args.meetingId'),
    revealTeamHealthVotes: isMeetingFacilitator<'Mutation.revealTeamHealthVotes'>('args.meetingId'),
    revokeOAuthAPIGrant: and(
      isAuthenticated,
      hasTokenAudience(['action']),
      isUserViewer<'Mutation.revokeOAuthAPIGrant'>('args.grantId', 'oauthAPIGrants')
    ),
    selectTemplate: isTeamMember<'Mutation.selectTemplate'>('args.teamId'),
    sendIcebreakerReaction: and(
      isMeetingMember<'Mutation.sendIcebreakerReaction'>('args.meetingId'),
      rateLimit({perMinute: 120, perHour: 1200})
    ),
    setJiraDisplayFieldIds: isTeamMember<'Mutation.setJiraDisplayFieldIds'>('args.teamId'),
    setMeetingMusic: isMeetingFacilitator<'Mutation.setMeetingMusic'>('args.meetingId'),
    setMeetingSettings: isTeamMember<'Mutation.setMeetingSettings'>(
      'args.settingsId',
      'meetingSettings'
    ),
    setNotificationChannel: and(
      hasTokenAudience(['action']),
      or(
        and(
          isSet<'Mutation.setNotificationChannel'>('args.teamId'),
          isNull<'Mutation.setNotificationChannel'>('args.orgId'),
          isTeamMember<'Mutation.setNotificationChannel'>('args.teamId')
        ),
        and(
          isNull<'Mutation.setNotificationChannel'>('args.teamId'),
          isViewerOnOrg<'Mutation.setNotificationChannel'>('args.orgId')
        )
      )
    ),
    setNotificationStatus: and(
      isAuthenticated,
      hasUnrestrictedGrant,
      isNotImpersonating,
      or(
        isNull<'Mutation.setNotificationStatus'>('args.notificationId'),
        isNotificationOwner<'Mutation.setNotificationStatus'>('args.notificationId')
      )
    ),
    setNotificationWay: and(
      hasTokenAudience(['action']),
      or(
        isNull<'Mutation.setNotificationWay'>('args.teamId'),
        isTeamMember<'Mutation.setNotificationWay'>('args.teamId')
      )
    ),
    setOrgUserRole: or(isSuperUser, isViewerBillingLeader<'Mutation.setOrgUserRole'>('args.orgId')),
    setPhaseFocus: isMeetingFacilitator<'Mutation.setPhaseFocus'>('args.meetingId'),
    setPokerSpectate: isMeetingMember<'Mutation.setPokerSpectate'>('args.meetingId'),
    setStageTimer: isMeetingFacilitator<'Mutation.setStageTimer'>('args.meetingId'),
    setTaskEstimate: and(
      isTeamMember<'Mutation.setTaskEstimate'>('args.taskEstimate.taskId', 'tasks'),
      isTeamMemberOfMeeting<'Mutation.setTaskEstimate'>('args.taskEstimate.meetingId')
    ),
    setTaskHighlight: and(
      isTeamMember<'Mutation.setTaskHighlight'>('args.meetingId', 'newMeetings'),
      isUser<'Mutation.setTaskHighlight'>('args.taskId', 'tasks')
    ),
    setTeamHealthVote: isTeamMember<'Mutation.setTeamHealthVote'>('args.meetingId', 'newMeetings'),
    setTeamHealthResponse: isTeamMember<'Mutation.setTeamHealthResponse'>(
      'args.meetingId',
      'newMeetings'
    ),
    // not facilitator-only: spectating is a choice each member makes for themselves
    setTeamHealthSpectate: isMeetingMember<'Mutation.setTeamHealthSpectate'>('args.meetingId'),
    shareTeamPromptResponses:
      isMeetingMember<'Mutation.shareTeamPromptResponses'>('args.meetingId'),
    shareTopic: isTeamMember<'Mutation.shareTopic'>('args.meetingId', 'newMeetings'),
    signOut: allow,
    signUpWithPassword: and(
      not(isEnvVarTrue('AUTH_INTERNAL_DISABLED')),
      rateLimit({perMinute: 50, perHour: 500})
    ),
    startCheckIn: isTeamMember<'Mutation.startCheckIn'>('args.teamId'),
    startDraggingReflection: isMeetingMember<'Mutation.startDraggingReflection'>(
      'args.reflectionId',
      'retroReflections'
    ),
    // startMeetingSeriesNow: auth lives in the resolver (args.meetingSeriesId is a global ID
    // that the resolver unwraps via MeetingSeriesId.split before any dataloader lookup).
    startRetrospective: isTeamMember<'Mutation.startRetrospective'>('args.teamId'),
    startSprintPoker: isTeamMember<'Mutation.startSprintPoker'>('args.teamId'),
    startTeamHealth: and(
      isTeamMemberOrOrgLeader<'Mutation.startTeamHealth'>('args.teamIds'),
      or(
        isNull<'Mutation.startTeamHealth'>('args.retroMeetingId'),
        isMeetingFacilitator<'Mutation.startTeamHealth'>('args.retroMeetingId')
      )
    ),
    startTeamPrompt: isTeamMember<'Mutation.startTeamPrompt'>('args.teamId'),
    // no isAuthenticated: errors can occur pre-auth (parity with the legacy Google Form flow)
    submitErrorFeedback: rateLimit({perMinute: 5, perHour: 20}),
    toggleAIFeatures: or(
      isSuperUser,
      isViewerBillingLeader<'Mutation.toggleAIFeatures'>('args.orgId')
    ),
    toggleTeamDrawer: isTeamMember<'Mutation.toggleTeamDrawer'>('args.teamId'),
    toggleTeamPrivacy: or(
      isViewerBillingLeader<'Mutation.toggleTeamPrivacy'>('args.teamId', 'teams'),
      isViewerTeamLead<'Mutation.toggleTeamPrivacy'>('args.teamId')
    ),
    unlinkMattermostChannel: isTeamMember<'Mutation.unlinkMattermostChannel'>('args.teamId'),
    updateAgendaItem: isTeamMember<'Mutation.updateAgendaItem'>(
      'args.updatedAgendaItem.id',
      'agendaItems'
    ),
    updateCommentContent: isMeetingMember<'Mutation.updateCommentContent'>('args.meetingId'),
    updateCreditCard: and(
      isViewerBillingLeader<'Mutation.updateCreditCard'>('args.orgId'),
      not(isOrgTier<'Mutation.updateCreditCard'>('args.orgId', 'enterprise'))
    ),
    // A drag update is a broadcast that must not touch Postgres or a dataloader, so this checks
    // only the teams in the auth token, not that meetingId belongs to teamId. A user who knows
    // another team's meetingId can broadcast fake drag positions into that meeting. The payload is
    // only coordinates, so nothing is read or changed, and the risk is worth it: checking the
    // meeting (isTeamMemberOfMeeting, #14104) loaded it on each of ~2,400 updates a minute during
    // a retro of ~35 people on 2026-11-13 and grew each production web server by ~1 GiB.
    updateDragLocation: isTeamMember<'Mutation.updateDragLocation'>('args.input.teamId'),
    updateFacilitatorRotation:
      isTeamMemberOfMeeting<'Mutation.updateFacilitatorRotation'>('args.meetingId'),
    updateIntegration: and(
      hasTokenAudience(['action']),
      isUserViewer<'Mutation.updateIntegration'>('args.integrationId', 'integrations')
    ),
    updateIntegrationRepoAccess:
      isTeamMember<'Mutation.updateIntegrationRepoAccess'>('args.teamId'),
    updateIntegrationDimensionField: isTeamMember<'Mutation.updateIntegrationDimensionField'>(
      'args.meetingId',
      'newMeetings'
    ),
    updateIcebreakerResponse:
      isMeetingMember<'Mutation.updateIcebreakerResponse'>('args.meetingId'),
    updateNewCheckInQuestion: and(
      isMeetingFacilitator<'Mutation.updateNewCheckInQuestion'>('args.meetingId'),
      rateLimit({perMinute: 30, perHour: 300})
    ),
    updateOrg: isViewerBillingLeader<'Mutation.updateOrg'>('args.updatedOrg.id'),
    exportPagesToConfluence: and(
      isAuthenticated,
      hasPageAccess<'Mutation.exportPagesToConfluence'>('args.pageId', 'viewer'),
      isTeamMember<'Mutation.exportPagesToConfluence'>('args.teamId'),
      rateLimit({perMinute: 10, perHour: 100})
    ),
    requestPageAccess: and(
      isAuthenticated,
      hasUnrestrictedGrant,
      rateLimit({perMinute: 5, perHour: 20})
    ),
    requestToJoinDomain: and(isAuthenticated, hasUnrestrictedGrant),
    createSupportThread: and(
      canWriteSupportThreads,
      or(
        and(
          not(isTrue<'Mutation.createSupportThread'>('args.isStaffStarted')),
          isViewerOnOrg<'Mutation.createSupportThread'>('args.orgId')
        ),
        and(isTrue<'Mutation.createSupportThread'>('args.isStaffStarted'), isSuperUser)
      ),
      rateLimit({perMinute: 5, perHour: 20})
    ),
    addSupportMessage: and(
      canWriteSupportThreads,
      or(isSupportThreadMember<'Mutation.addSupportMessage'>('args.threadId'), isSuperUser),
      or(not(isTrue<'Mutation.addSupportMessage'>('args.isInternal')), isSuperUser),
      rateLimit({perMinute: 30, perHour: 300})
    ),
    updateSupportMessage: and(
      canWriteSupportThreads,
      isSuperUser,
      isOwnStaffSupportMessage<'Mutation.updateSupportMessage'>('args.messageId'),
      rateLimit({perMinute: 30, perHour: 300})
    ),
    setSupportThreadStatus: and(
      canWriteSupportThreads,
      or(isSupportThreadMember<'Mutation.setSupportThreadStatus'>('args.threadId'), isSuperUser)
    ),
    setSupportThreadSeen: and(
      canWriteSupportThreads,
      isSupportThreadMember<'Mutation.setSupportThreadSeen'>('args.threadId'),
      isVisibleSupportMessageInThread<'Mutation.setSupportThreadSeen'>(
        'args.messageId',
        'args.threadId'
      )
    ),
    addSupportThreadMember: and(
      canWriteSupportThreads,
      or(isSupportThreadMember<'Mutation.addSupportThreadMember'>('args.threadId'), isSuperUser),
      isUserOnSupportThreadOrg<'Mutation.addSupportThreadMember'>('args.userId', 'args.threadId'),
      rateLimit({perMinute: 10, perHour: 50})
    ),
    setSupportTyping: and(
      canWriteSupportThreads,
      or(isSupportThreadMember<'Mutation.setSupportTyping'>('args.threadId'), isSuperUser),
      or(not(isTrue<'Mutation.setSupportTyping'>('args.isInternal')), isSuperUser),
      rateLimit({perMinute: 60, perHour: 1200})
    ),
    uploadUserAsset: and(
      isAuthenticated,
      forAssetScope(
        'Support',
        and(
          canWriteSupportThreads,
          or(isSupportThreadMember<'Mutation.uploadUserAsset'>('args.scopeKey'), isSuperUser)
        )
      ),
      forAssetScope('SupportNote', and(canWriteSupportThreads, isSupportNoteUploader))
    ),
    createUserAssetUpload: and(
      isAuthenticated,
      hasPageAccess<'Mutation.createUserAssetUpload'>('args.pageId', 'commenter'),
      rateLimit({perMinute: 30, perHour: 300})
    ),
    finishUserAssetUpload: and(
      isAuthenticated,
      isUserAssetUploadViewer<'Mutation.finishUserAssetUpload'>('args.token'),
      rateLimit({perMinute: 60, perHour: 600})
    ),
    embedUserAsset: and(
      isAuthenticated,
      forAssetScope(
        'Support',
        and(
          canWriteSupportThreads,
          or(isSupportThreadMember<'Mutation.embedUserAsset'>('args.scopeKey'), isSuperUser)
        )
      ),
      forAssetScope('SupportNote', and(canWriteSupportThreads, isSupportNoteUploader))
    ),
    updatePage: and(isAuthenticated, hasPageAccess<'Mutation.updatePage'>('args.pageId', 'viewer')),
    updatePageAccess: and(
      isAuthenticated,
      hasPageAccess<'Mutation.updatePageAccess'>('args.pageId', 'viewer'),
      // limit looking up users by email
      rateLimit({perMinute: 50, perHour: 100})
    ),
    updatePageParentLink: and(
      isAuthenticated,
      hasPageAccess<'Mutation.updatePageParentLink'>('args.pageId', 'owner')
    ),
    unsyncSyncedBlock: and(
      isAuthenticated,
      hasPageAccess<'Mutation.unsyncSyncedBlock'>('args.pageId', 'owner')
    ),
    updatePokerScope: isTeamMember<'Mutation.updatePokerScope'>('args.meetingId', 'newMeetings'),
    updatePokerTemplateDimensionScale: isTeamMember<'Mutation.updatePokerTemplateDimensionScale'>(
      'args.dimensionId',
      'templateDimensions'
    ),
    updatePokerTemplateScaleValue: isTeamMember<'Mutation.updatePokerTemplateScaleValue'>(
      'args.scaleId',
      'templateScales'
    ),
    updateRecurrenceSettings: isTeamMember<'Mutation.updateRecurrenceSettings'>(
      'args.meetingId',
      'newMeetings'
    ),
    // updateMeetingSeries: auth lives in the resolver (args.meetingSeriesId is a global ID
    // that the resolver unwraps via MeetingSeriesId.split before any dataloader lookup).
    updateReflectionContent: isMeetingMember<'Mutation.updateReflectionContent'>(
      'args.reflectionId',
      'retroReflections'
    ),
    updateReflectionGroupTitle: isMeetingMember<'Mutation.updateReflectionGroupTitle'>(
      'args.reflectionGroupId',
      'retroReflectionGroups'
    ),
    updateRetroMaxVotes: isMeetingMember<'Mutation.updateRetroMaxVotes'>('args.meetingId'),
    updateSCIM: hasOrgRole<'Mutation.updateSCIM'>('args.samlId', 'ORG_ADMIN', 'saml'),
    updateTask: isTeamMember<'Mutation.updateTask'>('args.updatedTask.id', 'tasks'),
    updateTaskDueDate: isTeamMember<'Mutation.updateTaskDueDate'>('args.taskId', 'tasks'),
    updateTeamName: isTeamMember<'Mutation.updateTeamName'>('args.updatedTeam.id'),
    updateTeamNotificationPreference: and(
      hasTokenAudience(['action']),
      isTeamMember<'Mutation.updateTeamNotificationPreference'>('args.teamId')
    ),
    updateTeamSortOrder: isTeamMember<'Mutation.updateTeamSortOrder'>('args.teamId'),
    updateTemplateCategory: isTeamMember<'Mutation.updateTemplateCategory'>(
      'args.templateId',
      'meetingTemplates'
    ),
    updateTemplatePromptDescription: isTeamMember<'Mutation.updateTemplatePromptDescription'>(
      'args.promptId',
      'templatePrompts'
    ),
    updateTemplatePromptGroupColor: isTeamMember<'Mutation.updateTemplatePromptGroupColor'>(
      'args.promptId',
      'templatePrompts'
    ),
    uploadIdPMetadata: hasOrgRole<'Mutation.uploadIdPMetadata'>('args.samlId', 'ORG_ADMIN', 'saml'),
    uploadOrgImage: isViewerBillingLeader<'Mutation.uploadOrgImage'>('args.orgId'),
    upsertTeamHealthQuestionCategory: isUserViewer<'Mutation.upsertTeamHealthQuestionCategory'>(
      'args.questionId',
      'teamHealthQuestions',
      'createdBy'
    ),
    upsertTeamPromptResponse:
      isMeetingMember<'Mutation.upsertTeamPromptResponse'>('args.meetingId'),
    verifyEmail: rateLimit({perMinute: 50, perHour: 100}),
    voteForPokerStory: isMeetingMember<'Mutation.voteForPokerStory'>('args.meetingId'),
    voteForReflectionGroup: isMeetingMember<'Mutation.voteForReflectionGroup'>(
      'args.reflectionGroupId',
      'retroReflectionGroups'
    )
  },
  Query: {
    '*': isAuthenticated,
    getDemoGroupTitle: rateLimit({perMinute: 15, perHour: 150, cache: 'no_cache'}),
    massInvitation: rateLimit({perMinute: 60, perHour: 1800}),
    public: rateLimit({perMinute: 20, perHour: 100}),
    resolveEmbedUrl: and(isAuthenticated, rateLimit({perMinute: 30, perHour: 300})),
    SAMLIdP: rateLimit({perMinute: 120, perHour: 3600}),
    verifiedInvitation: rateLimit({perMinute: 60, perHour: 1800})
  },
  Subscription: {
    supportSubscription: and(isSupportChatEnabled, hasTokenAudience(['action']), isSuperUser)
  },
  PublicRoot: {
    page: and(
      rateLimit({perMinute: 20, perHour: 100}),
      hasPageAccess<'User.page'>('args.pageId', 'viewer')
    )
  },
  // A viewer outside the org (e.g. one who sees it in a page's access list) gets its identity
  // plus their own viewer-relative fields
  Organization: {
    '*': redactUnless(or(isSuperUser, isViewerOnOrg<'Organization.id'>('source.id'))),
    activeUserCounts: or(isSuperUser, isViewerOnOrg<'Organization.activeUserCounts'>('source.id')),
    id: allow,
    isBillingLeader: allow,
    isOrgAdmin: allow,
    name: allow,
    picture: allow,
    report: and(
      or(isSuperUser, isViewerOnOrg<'Organization.report'>('source.id')),
      rateLimit({perMinute: 120, perHour: 3000})
    ),
    reportTeamHealthStage: and(
      or(isSuperUser, isViewerOnOrg<'Organization.reportTeamHealthStage'>('source.id')),
      isReportTeamHealthCheck<'Organization.reportTeamHealthStage'>('source.id', 'args.meetingId'),
      rateLimit({perMinute: 120, perHour: 3000})
    ),
    pinnedReports: or(isSuperUser, isViewerOnOrg<'Organization.pinnedReports'>('source.id')),
    recentReportQuestions: or(
      isSuperUser,
      isViewerOnOrg<'Organization.recentReportQuestions'>('source.id')
    ),
    samls: and(
      isViewerOnOrg<'Organization.samls'>('source.id'),
      isOrgTier<'Organization.samls'>('source.id', 'enterprise')
    ),
    viewerOrganizationUser: allow
  },
  OrgIntegrationProviders: {
    mattermost: redactUnless(
      hasOrgRole<'OrgIntegrationProviders.mattermost'>('source.orgId', 'ORG_ADMIN')
    )
  },
  IntegrationProviderSharedSecret: {
    serverBaseUrl: redactUnless(
      hasOrgRole<'IntegrationProviderSharedSecret.serverBaseUrl'>('source.orgId', 'ORG_ADMIN')
    )
  },
  PinnedReport: {
    report: rateLimit({perMinute: 120, perHour: 3000})
  },
  Comment: {
    '*': hasScope('comments:read'),
    id: allow
  },
  Task: {
    '*': hasScope('tasks:read'),
    id: allow
  },
  Poll: {
    '*': hasScope('comments:read'),
    id: allow
  },
  PollOption: {
    '*': hasScope('comments:read'),
    id: allow
  },
  RetroReflectionGroup: {
    smartTitle: isSuperUser,
    voterIds: isSuperUser
  },
  // Anyone handed a Team gets its identity and whether they are on it, lead it or are its org admin.
  // The rest of the org also gets the billing basics, and an org leader can administer its members.
  // Everything that describes how the team works is for the team. So is viewerTeamMember, because it
  // leads to the team's tasks and meetings. scale/scales stay readable off MeetingTemplate.team for
  // org- & public-scoped templates, except to someone who left a private team, who also doesn't get
  // when it last met; those fields blank out, so the team still loads.
  Team: {
    '*': redactUnless(or(isSuperUser, isTeamMember<'Team.id'>('source.id'))),
    autoJoin: isOnTeamOrg,
    billingTier: isOnTeamOrg,
    createdAt: isOnTeamOrg,
    id: allow,
    isArchived: allow,
    isOrgAdmin: allow,
    isPublic: isOnTeamOrg,
    isViewerLead: allow,
    isViewerOnTeam: allow,
    lastMetAt: isOnTeamOrgUnlessLeft,
    massInvitation: or(
      // TODO or rules run in parallel, make it go in serial since org_admin check is rare
      isTeamMember<'Team.massInvitation'>('source.id'),
      hasOrgRole<'Team.massInvitation'>('source.orgId', 'ORG_ADMIN')
    ),
    name: allow,
    orgId: allow,
    organization: isViewerOnOrg<'Team.organization'>('source.orgId'),
    scale: canReadTeamScales,
    scales: canReadTeamScales,
    tasks: canAdministerTeam,
    teamLead: or(
      isTeamMember<'Team.teamLead'>('source.id'),
      isViewerBillingLeader<'Team.teamLead'>('source.orgId')
    ),
    teamMembers: redactUnless(canAdministerTeam),
    teamMembersCount: or(
      isTeamMember<'Team.teamMembersCount'>('source.id'),
      isViewerBillingLeader<'Team.teamMembersCount'>('source.orgId'),
      isSuperUser,
      // anyone on the org can join a public team and see who is on it
      and(
        isTrue<'Team.teamMembersCount'>('source.isPublic'),
        isViewerOnOrg<'Team.teamMembersCount'>('source.orgId')
      )
    ),
    tier: isOnTeamOrg
  },
  ActionMeeting: {
    summaryPage: canReadSummaryPage
  },
  PokerMeeting: {
    summaryPage: canReadSummaryPage
  },
  RetrospectiveMeeting: {
    viewerInspirationIssues:
      isMeetingMember<'RetrospectiveMeeting.viewerInspirationIssues'>('source.id'),
    teamHealthMeeting: isTeamMemberOfMeeting<'RetrospectiveMeeting.teamHealthMeeting'>('source.id'),
    summaryPage: canReadSummaryPage
  },
  TeamHealthMeeting: {
    summaryPage: canReadSummaryPage
  },
  TeamPromptMeeting: {
    summaryPage: canReadSummaryPage
  },
  // Votes are anonymous, and either field could link a vote to the person who cast it
  RetrospectiveMeetingMember: {
    updatedAt: redactUnless(isUserViewer<'RetrospectiveMeetingMember.updatedAt'>('source.userId')),
    votesRemaining: redactUnless(
      isUserViewer<'RetrospectiveMeetingMember.votesRemaining'>('source.userId')
    )
  },
  TeamMember: {
    integrations: and(
      isUserViewer<'TeamMember.integrations'>('source.userId'),
      isTeamMember<'TeamMember.integrations'>('source.teamId')
    ),
    meetingMember: redactUnless(
      or(isSuperUser, isTeamMemberOfMeeting<'TeamMember.meetingMember'>('args.meetingId'))
    ),
    prevUsedRepoIntegrations: isTeamMember<'TeamMember.prevUsedRepoIntegrations'>('source.teamId'),
    repoIntegrations: and(
      isUserViewer<'TeamMember.repoIntegrations'>('source.userId'),
      isTeamMember<'TeamMember.repoIntegrations'>('source.teamId')
    ),
    services: and(
      isUserViewer<'TeamMember.services'>('source.userId'),
      isTeamMember<'TeamMember.services'>('source.teamId')
    ),
    tasks: redactUnless(or(isSuperUser, isTeamMember<'TeamMember.tasks'>('source.teamId')))
  },
  // Reports reach a result stage without going through its meeting, so the fields that lead into the
  // meeting stay with the team: org leaders read the results, never the meeting or its discussion
  TeamHealthResultStage: {
    meeting: isTeamMemberOfMeeting<'TeamHealthResultStage.meeting'>('source.meetingId'),
    phase: isTeamMemberOfMeeting<'TeamHealthResultStage.phase'>('source.meetingId'),
    discussion: isTeamMemberOfMeeting<'TeamHealthResultStage.discussion'>('source.meetingId'),
    readyUserIds: isTeamMemberOfMeeting<'TeamHealthResultStage.readyUserIds'>('source.meetingId')
  },
  IntegrationService: {
    auth: isUserViewer<'IntegrationService.auth'>('source.userId'),
    expiredAt: isUserViewer<'IntegrationService.expiredAt'>('source.userId'),
    grantedScopes: isUserViewer<'IntegrationService.grantedScopes'>('source.userId'),
    repos: isUserViewer<'IntegrationService.repos'>('source.userId'),
    searchQueries: isUserViewer<'IntegrationService.searchQueries'>('source.userId')
  },
  AzureDevOpsIntegrationService: {
    repoAccess: isUserViewer<'AzureDevOpsIntegrationService.repoAccess'>('source.userId'),
    availableRepos: isUserViewer<'AzureDevOpsIntegrationService.availableRepos'>('source.userId')
  },
  AzureDevOpsIntegration: {
    workItems: isUserViewer<'AzureDevOpsIntegration.workItems'>('source.userId')
  },
  ClickUpIntegration: {
    tasks: isUserViewer<'ClickUpIntegration.tasks'>('source.userId')
  },
  JiraServerIntegration: {
    issues: isUserViewer<'JiraServerIntegration.issues'>('source.userId')
  },
  NotifyKickedOut: {
    organization: isRecipientWithUnrestrictedGrant
  },
  NotifyPageMentioned: {
    excerpt: and(
      isRecipientWithUnrestrictedGrant,
      hasPageAccess<'NotifyPageMentioned.excerpt'>('source.pageId', 'viewer'),
      rateLimit({perMinute: 100, perHour: 1000, cache: 'strict'})
    )
  },
  NotifyPaymentRejected: {
    brand: isRecipientWithUnrestrictedGrant,
    last4: isRecipientWithUnrestrictedGrant
  },
  NotifyPromptToJoinOrg: {
    domainJoinRequest: isRecipientWithUnrestrictedGrant
  },
  NotifyRequestToJoinOrg: {
    domainJoinRequest: isRecipientWithUnrestrictedGrant
  },
  NotifyTeamArchived: {
    completedMeetingsCount: isRecipientWithUnrestrictedGrant
  },
  // Another user's User object is a public profile, plus their presence for anyone in one of their orgs.
  // Everything else is for the user themself
  User: {
    '*': redactUnless(or(isSuperUser, isUserSelf)),
    archivedTasks: and(isUserSelf, isTeamMember<'User.archivedTasks'>('args.teamId')),
    invoices: and(isUserSelf, isViewerBillingLeader<'User.invoices'>('args.orgId')),
    archivedTasksCount: and(isUserSelf, isTeamMember<'User.archivedTasksCount'>('args.teamId')),
    company: isSuperUser,
    discussion: and(isUserSelf, isTeamMember<'User.discussion'>('args.id', 'discussions')),
    domainJoinRequest: and(isUserSelf, hasUnrestrictedGrant),
    domains: or(isSuperUser, isUserSelf),
    email: allow,
    freeCustomRetroTemplatesRemaining: isUserSelf,
    freeCustomPokerTemplatesRemaining: isUserSelf,
    freeCustomStandupTemplatesRemaining: isUserSelf,
    id: allow,
    inactive: isOnUserOrg,
    integrations: and(isUserSelf, hasTokenAudience(['action'])),
    integrationProviders: and(isUserSelf, hasTokenAudience(['action'])),
    notificationSettings: and(isUserSelf, hasTokenAudience(['action'])),
    isConnected: isOnUserOrg,
    lastSeenAt: isOnUserOrg,
    meeting: and(isUserSelf, isTeamMemberOfMeeting<'User.meeting'>('args.meetingId')),
    organization: or(
      and(isUserSelf, isViewerOnOrg<'User.organization'>('args.orgId')),
      isSuperUser
    ),
    organizationUser: or(
      isSuperUser,
      and(isUserSelf, isViewerOnOrg<'User.organizationUser'>('args.orgId'))
    ),
    notificationList: and(isUserSelf, hasUnrestrictedGrant),
    history: and(isUserSelf, hasTokenAudience(['action'])),
    historyTeams: and(isUserSelf, hasTokenAudience(['action'])),
    historyPages: and(isUserSelf, hasTokenAudience(['action'])),
    timelineEvent: and(isUserSelf, hasTokenAudience(['action'])),
    unreadNotificationCount: and(isUserSelf, hasUnrestrictedGrant),
    notification: and(isUserSelf, hasUnrestrictedGrant),
    notifications: and(isUserSelf, hasUnrestrictedGrant),
    whatsNew: and(isUserSelf, hasUnrestrictedGrant),
    oauthAuthorizationRequest: and(isUserSelf, hasTokenAudience(['action'])),
    oauthGrants: and(isUserSelf, hasTokenAudience(['action'])),
    personalAccessTokens: and(isUserSelf, hasTokenAudience(['action'])),
    picture: allow,
    preferredName: allow,
    rasterPicture: allow,
    search: and(
      or(isSuperUser, isUserSelf),
      forSearchType(
        'organization',
        and(canReadSupportInbox, rateLimit({perMinute: 60, perHour: 600, cache: 'strict'}))
      ),
      hasSearchTypeScope
    ),
    supportThreads: redactUnless(canReadSupportThreads),
    supportThread: redactUnless(
      and(
        canReadSupportThreads,
        or(isSupportThreadMember<'User.supportThread'>('args.id'), isSuperUser)
      )
    ),
    supportInbox: redactUnless(canReadSupportInbox),
    meetingMember: and(isUserSelf, isTeamMemberOfMeeting<'User.meetingMember'>('args.meetingId')),
    similarReflectionGroups: and(
      isUserSelf,
      isMeetingMember<'User.similarReflectionGroups'>(
        'args.reflectionGroupId',
        'retroReflectionGroups'
      )
    ),
    teamInvitation: and(or(isSuperUser, isUserSelf), hasUnrestrictedGrant),
    team: or(
      isSuperUser,
      and(
        isUserSelf,
        or(
          isTeamMember<'User.team'>('args.teamId'),
          isViewerBillingLeader<'User.team'>('args.teamId', 'teams')
        )
      )
    ),
    teamMember: and(isUserSelf, isTeamMember<'User.teamMember'>('args.teamId'))
  },
  SupportThread: {
    '*': and(
      isSupportChatEnabled,
      hasTokenAudience(['action']),
      or(isSupportThreadMember<'SupportThread.id'>('source.id'), isSuperUser)
    ),
    id: allow
  },
  SupportAuthor: {
    userId: redactUnless(or(isSuperUser, not(isTrue<'SupportAuthor.isStaff'>('source.isStaff')))),
    email: redactUnless(isSuperUser),
    orgRole: redactUnless(isSuperUser)
  },
  SupportMessage: {
    '*': isSupportMessageVisible
  },
  // Anyone handed a Page (an ancestor in a breadcrumb, a notification) gets the fields to show and
  // link to it, plus their own access to it. A synced block page's title is withheld unless the viewer can open it
  Page: {
    '*': redactUnless(hasPageAccess<'Page.id'>('source.id', 'viewer')),
    access: allow,
    content: and(
      hasPageAccess<'Page.content'>('source.id', 'viewer'),
      rateLimit({perMinute: 100, perHour: 1000, cache: 'strict'})
    ),
    id: allow,
    isSyncedBlock: allow,
    team: allow,
    teamId: allow,
    title: redactUnless(
      or(
        not(isTrue<'Page.title'>('source.isSyncedBlock')),
        hasPageAccess<'Page.title'>('source.id', 'viewer')
      )
    )
  },
  // Who has access is for those granted access. Anyone with a public link only sees what the link grants
  PageAccess: {
    guests: redactUnless(
      hasPageAccess<'PageAccess.guests'>('source.id', 'viewer', {ignorePublicLink: true})
    ),
    organizations: redactUnless(
      hasPageAccess<'PageAccess.organizations'>('source.id', 'viewer', {ignorePublicLink: true})
    ),
    pendingRequests: redactUnless(
      hasPageAccess<'PageAccess.pendingRequests'>('source.id', 'owner')
    ),
    teams: redactUnless(
      hasPageAccess<'PageAccess.teams'>('source.id', 'viewer', {ignorePublicLink: true})
    ),
    users: redactUnless(
      hasPageAccess<'PageAccess.users'>('source.id', 'viewer', {ignorePublicLink: true})
    )
  }
}

export default permissionMap
