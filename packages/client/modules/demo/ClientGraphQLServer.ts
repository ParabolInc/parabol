import {generateHTML, generateJSON, generateText, type JSONContent} from '@tiptap/core'
import EventEmitter from 'eventemitter3'
import {parse, stringify} from 'flatted'
import ms from 'ms'
import type {Variables} from 'relay-runtime'
import type StrictEventEmitter from 'strict-event-emitter-types'
import type {ReactableEnum} from '~/__generated__/AddReactjiToReactableMutation.graphql'
import type {DragReflectionDropTargetTypeEnum} from '~/__generated__/EndDraggingReflectionMutation.graphql'
import {PALETTE} from '~/styles/paletteV3'
import {getTagsFromTipTapTask} from '../../shared/tiptap/getTagsFromTipTapTask'
import {serverTipTapExtensions} from '../../shared/tiptap/serverTipTapExtensions'
import {splitTipTapContent} from '../../shared/tiptap/splitTipTapContent'
import {
  ExternalLinks,
  MeetingSettingsThreshold,
  RetroDemo,
  SubscriptionChannel
} from '../../types/constEnums'
import {DISCUSS, GROUP, REFLECT, VOTE} from '../../utils/constants'
import dndNoise from '../../utils/dndNoise'
import {getSimpleGroupTitle} from '../../utils/getSimpleGroupTitle'
import findStageById from '../../utils/meetings/findStageById'
import setStorageItem from '../../utils/setStorageItem'
import sleep from '../../utils/sleep'
import startStage_ from '../../utils/startStage_'
import unlockAllStagesForPhase from '../../utils/unlockAllStagesForPhase'
import unlockNextStages from '../../utils/unlockNextStages'
import getDemoTitles from './getDemoTitles'
import handleCompletedDemoStage from './handleCompletedDemoStage'
import initBotScript from './initBotScript'
import initDB, {
  DemoComment,
  DemoDiscussion,
  DemoThreadableEdge,
  demoTeamId,
  demoViewerId,
  JiraProjectKeyLookup,
  type RetroDemoDB
} from './initDB'
import type LocalAtmosphere from './LocalAtmosphere'

export type DemoReflection = {
  __typename: string
  createdAt: string | Date
  dragContext: any
  editorIds: any
  groupColor: string
  isEditing: any
  isHumanTouched: boolean
  isViewerCreator: boolean
  meeting: any
  prompt: any
  reactjis: any[]
  reflectionId: string
  retroReflectionGroup: DemoReflectionGroup
  updatedAt: string | Date
  content: string
  plaintextContent: string
  isActive: boolean
  reflectionGroupId: string
  id: string
  sortOrder: number
  promptId: string
}

export type DemoReflectionGroup = {
  __typename: string
  id: string
  isActive: boolean
  meetingId: string
  promptId: string
  sortOrder: number
  smartTitle: string | null
  summary: string | null
  title: string | null
  discussionPromptQuestion: string | null
  commentors: any
  createdAt: string | Date
  meeting: any
  prompt: any
  reflectionGroupId: string
  reflections: DemoReflection[]
  tasks: any
  thread: any
  titleIsUserDefined: boolean
  updatedAt: string | Date
  viewerVoteCount: number
  voteCount: number
  voterIds: string[]
}

type DiscussPhase = {
  id: string
  endAt: string | Date
  startAt: string | Date
  stages: DiscussStage[]
}

type DiscussStage = {
  id: string
  endAt: string | Date
  startAt: string | Date
  isComplete: boolean
  sortOrder: number
}

type NewMeetingPhase = {
  id: string
  endAt: string | Date
  startAt: string | Date
  stages: NewMeetingStage[]
  phaseType: string
}

type NewMeetingStage = {
  id: string
  endAt: string | Date
  startAt: string | Date
  phaseType: string
  stageType: string
  isComplete: boolean
  sortOrder: number
}

export type IDiscussPhase = DiscussPhase

export type IReflectPhase = {
  startAt: string | Date
  endAt: string | Date
  focusedPromptId: string | null
  reflectPrompts: any[]
}

export type IDiscussStage = Omit<DiscussStage, 'endAt' | 'startAt'> & {
  startAt: string | Date
  endAt: string | Date
}
export type INewMeetingStage = Omit<NewMeetingStage, 'endAt' | 'startAt'> & {
  startAt: string | Date
  endAt: string | Date
}
export type INewMeetingPhase = Omit<NewMeetingPhase, 'endAt' | 'startAt'> & {
  startAt: string | Date
  endAt: string | Date
}

export type DemoTask = {
  __typename: 'Task'
  __isThreadable: 'Comment'
  isActive: true
  createdAt: string
  updatedAt: string
  doneMeetingId: string | null
  replies: (DemoComment | DemoTask)[]
  tags: string[]
  content: string
  plaintextContent: string
  id: string
  sortOrder: number
  threadableId: string
  threadableType: string
  threadableEdge: DemoThreadableEdge
  userId: string
  dueDate: string | Date
  discussionId: string
  teamId: string
  status: string
}

interface Payload {
  __typename: string

  [key: string]: any
}

interface DemoEvents {
  task: Payload
  team: Payload
  meeting: Payload
  botsFinished: void
  startDemo: void
}

interface GQLDemoEmitter {
  new (): StrictEventEmitter<EventEmitter, DemoEvents>
}

const makeReflectionGroupThread = () => ({
  __typename: 'ThreadableConnection',
  edges: [],
  pageInfo: {
    __typename: 'PageInfo',
    startCursor: null,
    endCursor: null,
    hasNextPage: false,
    hasPreviousPage: false
  }
})

class ClientGraphQLServer extends (EventEmitter as GQLDemoEmitter) {
  atmosphere: LocalAtmosphere
  db: RetroDemoDB
  getTempId = (prefix: string) => `${prefix}${this.db._tempID++}`
  pendingBotTimeout: number | undefined
  pendingBotAction?: (() => any[]) | undefined
  constructor(atmosphere: LocalAtmosphere) {
    super()
    this.atmosphere = atmosphere
    const validDB = this.getValidDB()
    if (validDB) {
      this.db = validDB
      this.db._started && this.startBot()
    } else {
      this.db = initDB(initBotScript())
    }
  }

  private getValidDB(): RetroDemoDB | undefined {
    let validDB
    try {
      const demoDB = window.localStorage.getItem('retroDemo') || ''
      validDB = parse(demoDB)
    } catch {
      // noop
    }
    const isFresh = validDB && new Date(validDB._updatedAt).getTime() >= Date.now() - ms('5m')
    if (!isFresh) return

    return validDB
  }

  private async updateReflectionGroupTitle(
    reflectionGroup: DemoReflectionGroup,
    reflectionsContent: string[],
    titleIsUserDefined = false
  ) {
    const loadingTitle = ''
    reflectionGroup.smartTitle = loadingTitle
    if (!titleIsUserDefined) {
      reflectionGroup.title = loadingTitle
    }

    try {
      const aiTitle = await getDemoTitles(reflectionsContent)
      if (aiTitle && aiTitle !== loadingTitle) {
        reflectionGroup.smartTitle = aiTitle
        if (!titleIsUserDefined) {
          reflectionGroup.title = aiTitle
        }
        this.emit(SubscriptionChannel.MEETING, {
          __typename: 'UpdateReflectionGroupTitlePayload',
          meetingId: RetroDemo.MEETING_ID,
          reflectionGroupId: reflectionGroup.id,
          reflectionGroup: reflectionGroup
        })
      }
    } catch (err) {
      console.error('Error generating AI title:', err)
    }
  }

  private removeReflectionFromGroup(reflection: DemoReflection) {
    const reflectionGroups = this.db.reflectionGroups
    const oldReflectionGroup = reflectionGroups.find(
      (group) => group.id === reflection.reflectionGroupId
    )!
    const oldReflections = oldReflectionGroup.reflections
    if (oldReflections.length < 2) return
    const now = new Date().toJSON()
    const columnGroups = reflectionGroups.filter((group) => group.promptId === reflection.promptId)
    const nextGroup = columnGroups[columnGroups.indexOf(oldReflectionGroup) + 1]
    const sortOrder = nextGroup
      ? (oldReflectionGroup.sortOrder + nextGroup.sortOrder) / 2 + dndNoise()
      : oldReflectionGroup.sortOrder + 1 + dndNoise()
    const reflectionGroupId = this.getTempId('group')
    const reflectionGroup = {
      __typename: 'RetroReflectionGroup',
      id: reflectionGroupId,
      reflectionGroupId,
      smartTitle: null,
      title: null,
      commentors: null,
      voteCount: 0,
      viewerVoteCount: 0,
      createdAt: now,
      isActive: true,
      meetingId: RetroDemo.MEETING_ID,
      meeting: this.db.newMeeting,
      prompt: reflection.prompt,
      promptId: reflection.promptId,
      reflections: [reflection],
      sortOrder,
      summary: null,
      discussionPromptQuestion: null,
      tasks: [],
      thread: makeReflectionGroupThread(),
      titleIsUserDefined: false,
      updatedAt: now,
      voterIds: []
    } as DemoReflectionGroup
    reflectionGroups.splice(reflectionGroups.indexOf(oldReflectionGroup) + 1, 0, reflectionGroup)
    this.db.discussions.push(new DemoDiscussion(reflectionGroupId))
    oldReflections.splice(
      oldReflections.findIndex(({id}) => id === reflection.id),
      1
    )
    Object.assign(reflection, {
      sortOrder: 0,
      reflectionGroupId,
      retroReflectionGroup: reflectionGroup,
      updatedAt: now
    })
    const titleIsUserDefined = oldReflectionGroup.smartTitle !== oldReflectionGroup.title
    this.updateReflectionGroupTitle(reflectionGroup, [reflection.content])
    this.updateReflectionGroupTitle(
      oldReflectionGroup,
      oldReflections.map(({content}) => content),
      titleIsUserDefined
    )
  }

  startDemo() {
    this.startBot()
    this.db._started = true
    setStorageItem('localStorage', 'retroDemo', stringify(this.db))
  }

  getUnlockedStages(stageIds: string[]) {
    const unlockedStages = [] as INewMeetingStage[]
    this.db.newMeeting.phases!.forEach((phase) => {
      ;(phase.stages as any[]).forEach((stage) => {
        if (stageIds.includes(stage.id)) {
          unlockedStages.push(stage)
        }
      })
    })
    return unlockedStages
  }

  startBot = () => {
    const facilitatorStageId = this.db.newMeeting
      .facilitatorStageId as keyof typeof this.db._botScript
    const mutations = this.db._botScript[facilitatorStageId]
    const nextMutaton = mutations.shift()
    if (!nextMutaton) {
      this.emit('botsFinished')
      return
    }
    const {delay, op, variables, botId} = nextMutaton
    this.pendingBotAction = () => {
      const ops = this.ops
      ops[op as keyof typeof ops](variables, botId)
      return mutations
    }

    this.pendingBotTimeout = window.setTimeout(() => {
      this.pendingBotTimeout = undefined
      if (this.pendingBotAction) {
        this.pendingBotAction()
        this.pendingBotAction = undefined
      }
      this.startBot()
    }, delay)
  }

  isBotFinished = () => {
    return !this.pendingBotAction
  }

  finishBotActions = async () => {
    window.clearTimeout(this.pendingBotTimeout)
    this.pendingBotTimeout = undefined
    if (!this.pendingBotAction) return
    const mutationsToFlush = this.pendingBotAction()
    if (this.db.newMeeting.facilitatorStageId !== RetroDemo.GROUP_STAGE_ID) {
      mutationsToFlush.forEach((mutation) => {
        this.ops[mutation.op as keyof typeof this.ops](mutation.variables, mutation.botId)
      })
      mutationsToFlush.length = 0
      this.pendingBotAction = undefined
    }
  }

  ops = {
    ExportToCSVQuery: () => {
      return {
        viewer: {
          ...this.db.users[0],
          meeting: {
            ...this.db.newMeeting,
            reflectionGroups: (
              this.db.newMeeting as {reflectionGroups: any[]}
            ).reflectionGroups.filter((group) => group.voterIds.length > 0)
          }
        }
      }
    },
    TaskFooterIntegrateMenuQuery: () => {
      const user = this.db.users[0]
      return {
        viewer: {
          ...user,
          team: this.db.team,
          viewerTeamMember: this.db.teamMembers[0]
        }
      }
    },
    TaskSendControlQuery: () => {
      return {
        viewer: {
          ...this.db.users[0],
          team: this.db.team,
          teamMember: this.db.teamMembers[0]
        }
      }
    },
    tiptapMentionConfigQuery: () => {
      return {
        viewer: {
          ...this.db.users[0],
          team: {
            ...this.db.team,
            teamMembers: this.db.teamMembers
          }
        }
      }
    },
    NewMeetingSummaryQuery: () => {
      return {
        viewer: {
          ...this.db.users[0],
          meeting: {
            ...this.db.newMeeting,
            reflectionGroups: (
              this.db.newMeeting as {reflectionGroups: any[]}
            ).reflectionGroups.filter((group) => group.voterIds.length > 0),
            meetingMembers: (this.db.newMeeting.meetingMembers as any[]).map((member: any) => ({
              ...member,
              tasks: (member.tasks as DemoTask[]).filter((task) => !task.tags.includes('private'))
            }))
          }
        }
      }
    },
    TaskFooterUserAssigneeMenuQuery: () => {
      return {
        viewer: {
          ...this.db.users[0],
          teamMember: this.db.teamMembers[0],
          team: this.db.team
        }
      }
    },
    DemoMeetingRootQuery: () => {
      return {
        viewer: {
          ...this.db.users[0],
          meeting: this.db.newMeeting
        }
      }
    },
    DiscussionThreadQuery: ({discussionId}: {discussionId: string}) => {
      return {
        viewer: {
          ...this.db.users[0],
          discussion: this.db.discussions.find((discussion) => discussion.id === discussionId),
          meeting: {
            ...this.db.newMeeting
          }
        }
      }
    },
    SuggestMentionableUsersQuery: () => {
      return {
        viewer: {
          ...this.db.users[0],
          team: {
            ...this.db.team,
            teamMembers: this.db.team.teamMembers.filter((member) => member.userId !== demoViewerId)
          }
        }
      }
    },
    useAllIntegrationsQuery: () => {
      return {
        viewer: {
          ...this.db.users[0]
        }
      }
    },
    AddCommentMutation: ({comment}: {comment: any}, userId: string) => {
      const commentId = comment.id || this.getTempId('comment')
      const newComment = new DemoComment(
        {
          ...comment,
          id: commentId,
          userId
        },
        this.db
      )
      this.db.comments.push(newComment)
      const {threadParentId, discussionId} = newComment
      const discussion = this.db.discussions.find((discussion) => discussion.id === discussionId)!
      discussion.commentCount++
      if (threadParentId) {
        const threadParent =
          this.db.tasks.find(({id}) => id === threadParentId) ||
          this.db.comments.find(({id}) => id === threadParentId)!
        const replies = threadParent.replies as any[]
        replies.push(newComment)
      } else {
        const {thread} = discussion
        thread.edges.push(new DemoThreadableEdge(newComment))
      }
      const data = {
        __typename: 'AddCommentPayload',
        error: null,
        meetingId: RetroDemo.MEETING_ID,
        comment: newComment
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {addComment: data}
    },
    AddReactjiToReactableMutation: (
      {
        reactableId,
        reactableType,
        isRemove,
        reactji
      }: {
        reactableId: string
        reactableType: string
        isRemove: boolean
        reactji: string
      },
      userId: string
    ) => {
      const table =
        (reactableType as ReactableEnum) === 'REFLECTION' ? this.db.reflections : this.db.comments
      const reactable = (table as any[]).find(({id}) => id === reactableId)
      const user = this.db.users.find((user) => user.id === userId)
      if (!reactable || !user) return null
      const reactjiId = `${reactableId}:${reactji}`
      const reactjis = reactable.reactjis as any[]
      const existingReactjiIdx = reactjis.findIndex((agg) => agg.id === reactjiId)
      const existingReactji = reactjis[existingReactjiIdx]
      if (isRemove) {
        if (!existingReactji) return null
        if (existingReactji.count === 1) {
          reactjis.splice(existingReactjiIdx, 1)
        } else {
          existingReactji.count--
          existingReactji.isViewerReactji = false
          existingReactji.userIds = existingReactji.userIds.filter(
            ({id}: {id: string}) => id !== userId
          )
        }
      } else {
        if (!existingReactji) {
          reactjis.push({
            id: reactjiId,
            count: 1,
            isViewerReactji: userId === demoViewerId,
            users: [
              {
                __typename: 'user',
                id: userId,
                preferredName: user.preferredName
              }
            ]
          })
        } else {
          existingReactji.count++
          existingReactji.isViewerReactji =
            existingReactji.isViewerReactji || userId === demoViewerId
          existingReactji.users = [
            ...existingReactji.users,
            {
              __typename: 'user',
              id: userId,
              preferredName: user.preferredName
            }
          ]
        }
      }
      const data = {
        __typename: 'AddReactjiToReactablePayload',
        reactable
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {addReactjiToReactable: data}
    },
    CreateTaskIntegrationMutation: (
      {
        taskId,
        integrationRepoId,
        integrationProviderService
      }: {
        taskId: string
        integrationRepoId: string
        integrationProviderService: string
      },
      userId: string
    ) => {
      const task = this.db.tasks.find((task) => task.id === taskId)
      // if the human deleted the task, exit fast
      if (!task) return null
      const {content} = task
      const doc = JSON.parse(content)
      const {title, bodyContent} = splitTipTapContent(doc)
      const bodyHTML = bodyContent ? generateHTML(bodyContent, serverTipTapExtensions) : ''
      const now = new Date().toJSON()

      if (integrationProviderService === 'github') {
        Object.assign(task, {
          updatedAt: now,
          taskService: 'github',
          integration: {
            __typename: '_xGitHubIssue',
            id: `${taskId}:GitHub`,
            title,
            bodyHTML,
            repository: {
              __typename: '_xGitHubRepository',
              id: `repo:${integrationRepoId}`,
              nameWithOwner: integrationRepoId
            },
            number: this.getTempId('')
          }
        })
      }

      if (integrationProviderService === 'jira') {
        const project = JiraProjectKeyLookup[integrationRepoId as keyof typeof JiraProjectKeyLookup]
        const {cloudId, cloudName, name, avatar, key} = project
        const issueKey = this.getTempId(`${key}-`)

        Object.assign(task, {
          updatedAt: now,
          integrationHash: integrationRepoId,
          taskService: 'jira',
          integration: {
            __typename: 'JiraIssue',
            id: `jira:${taskId}`,
            issueKey,
            projectKey: key,
            cloudId,
            cloudName,
            descriptionHTML: bodyHTML,
            summary: title,
            url: ExternalLinks.INTEGRATIONS_JIRA,
            extraFields: [],
            project: {
              id: `${key}:id`,
              key,
              name,
              avatar,
              cloudId
            }
          }
        })
      }

      if (integrationProviderService === 'gitlab') {
        const fullPath = integrationRepoId
        const iid = this.getTempId('')
        const webPath = `/${fullPath}/-/issues/${iid}`

        Object.assign(task, {
          updatedAt: now,
          integrationHash: integrationRepoId,
          taskService: 'gitlab',
          integration: {
            __typename: '_xGitLabIssue',
            id: `gitlab:${taskId}`,
            iid,
            title,
            descriptionHtml: bodyHTML,
            webPath,
            webUrl: 'https://www.parabol.co/integrations/',
            state: 'opened'
          }
        })
      }

      const data = {
        __typename: 'CreateTaskIntegrationPayload',
        error: null,
        task
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.TASK, data)
      }
      return {createTaskIntegration: data}
    },
    CreateReflectionMutation: async (
      {
        input: {content, promptId, sortOrder, id, groupId}
      }: {
        input: {
          content: string
          promptId: string
          sortOrder: number
          id: string
          groupId: string
        }
      },
      userId: string
    ) => {
      const now = new Date().toJSON()
      const reflectPhase = this.db.newMeeting.phases!.find(
        (phase) => phase.phaseType === 'reflect'
      ) as unknown as IReflectPhase
      const prompt = reflectPhase.reflectPrompts.find((prompt) => prompt.id === promptId)
      const reflectionGroupId = groupId || this.getTempId('refGroup')
      const reflectionId = id || this.getTempId('ref')
      const normalizedContent = JSON.parse(content) as JSONContent
      const plaintextContent = generateText(normalizedContent, serverTipTapExtensions)

      const reflection = {
        __typename: 'RetroReflection',
        id: reflectionId,
        isHumanTouched: false,
        reflectionId,
        createdAt: now,
        creatorId: userId,
        creator: this.db.users.find((user) => user.id === userId),
        content: JSON.stringify(normalizedContent),
        groupColor: PALETTE.JADE_400,
        plaintextContent,
        dragContext: null,
        editorIds: [],
        isActive: true,
        isEditing: null,
        isViewerCreator: userId === demoViewerId,
        meetingId: RetroDemo.MEETING_ID,
        meeting: this.db.newMeeting,
        prompt,
        promptId,
        reactjis: [] as any[],
        reflectionGroupId,
        sortOrder: 0,
        updatedAt: now,
        retroReflectionGroup: undefined as any
      } as DemoReflection

      const smartTitle = getSimpleGroupTitle([{plaintextContent}])

      const reflectionGroup = {
        __typename: 'RetroReflectionGroup',
        id: reflectionGroupId,
        reflectionGroupId,
        smartTitle,
        title: smartTitle,
        commentors: null,
        voteCount: 0,
        viewerVoteCount: 0,
        createdAt: now,
        isActive: true,
        meetingId: RetroDemo.MEETING_ID,
        meeting: this.db.newMeeting,
        prompt,
        promptId,
        reflections: [reflection],
        sortOrder,
        summary: null,
        discussionPromptQuestion: null,
        tasks: [],
        thread: makeReflectionGroupThread(),
        titleIsUserDefined: false,
        updatedAt: now,
        voterIds: []
      } as DemoReflectionGroup

      reflection.retroReflectionGroup = reflectionGroup as any
      this.db.reflectionGroups.push(reflectionGroup)
      this.db.reflections.push(reflection)
      this.db.discussions.push(new DemoDiscussion(reflectionGroupId))
      const unlockedStageIds = unlockAllStagesForPhase(
        this.db.newMeeting.phases as any,
        'group',
        true
      )
      const unlockedStages = this.getUnlockedStages(unlockedStageIds)
      const data = {
        meetingId: RetroDemo.MEETING_ID,
        reflection,
        reflectionId: reflection.id,
        reflectionGroupId,
        reflectionGroup,
        unlockedStageIds,
        unlockedStages,
        __typename: 'CreateReflectionPayload'
      }

      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {createReflection: data}
    },
    EditCommentingMutation: (
      {isCommenting, discussionId}: {isCommenting: boolean; discussionId: string},
      userId: string
    ) => {
      const commentor = this.db.users.find((user) => user.id === userId)
      const discussion = this.db.discussions.find((discussion) => discussion.id === discussionId)
      if (!discussion || !commentor) return
      const {commentors} = discussion

      if (isCommenting) {
        commentors.push(commentor)
      } else {
        commentors.splice(
          commentors.findIndex((commentor) => commentor.id === userId),
          1
        )
      }

      const data = {
        discussionId,
        discussion,
        __typename: 'EditCommentingPayload'
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {editCommenting: data}
    },
    EditReflectionMutation: (
      {promptId, isEditing}: {promptId: string; isEditing: boolean},
      userId: string
    ) => {
      const data = {
        promptId,
        editorId: userId,
        isEditing,
        __typename: 'EditReflectionPayload'
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {editReflection: data}
    },
    FlagReadyToAdvanceMutation: (
      {stageId, isReady}: {stageId: string; isReady: boolean},
      userId: string
    ) => {
      const meeting = this.db.newMeeting
      const {phases} = meeting
      const stageRes = findStageById(phases, stageId)
      const {stage} = stageRes!
      const readyUserIds = (stage.readyUserIds ?? []) as readonly string[]
      stage.readyUserIds = isReady
        ? [...readyUserIds, userId]
        : readyUserIds.filter((id) => id !== userId)

      const data = {
        __typename: 'FlagReadyToAdvancePayload',
        stage,
        meeting
      }

      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {renameMeeting: data}
    },
    RemoveReflectionMutation: ({reflectionId}: {reflectionId: string}, userId: string) => {
      const reflection = this.db.reflections.find((reflection) => reflection.id === reflectionId)!
      reflection.isActive = false
      const group = this.db.reflectionGroups.find(
        (group) => group.id === reflection.reflectionGroupId
      )!
      if (group.reflections && group.reflections.length === 1) {
        group.isActive = false
      }
      const remainingReflections = this.db.reflections.filter((reflection) => reflection.isActive)
      const unlockedStageIds = remainingReflections.length
        ? unlockAllStagesForPhase(this.db.newMeeting.phases as any, 'group', true)
        : []

      const unlockedStages = this.getUnlockedStages(unlockedStageIds)
      const data = {
        meetingId: RetroDemo.MEETING_ID,
        meeting: this.db.newMeeting,
        reflectionId,
        reflection,
        unlockedStages,
        unlockedStageIds,
        __typename: 'RemoveReflectionMutation'
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {removeReflection: data}
    },
    UpdateReflectionContentMutation: async (
      {reflectionId, content}: {reflectionId: string; content: string},
      userId: string
    ) => {
      const reflection = this.db.reflections.find((reflection) => reflection.id === reflectionId)!
      reflection.content = content
      reflection.updatedAt = new Date().toJSON()
      const plaintextContent = generateText(JSON.parse(content), serverTipTapExtensions)
      reflection.plaintextContent = plaintextContent

      const reflectionsInGroup = this.db.reflections.filter(
        ({reflectionGroupId}) => reflectionGroupId === reflection.reflectionGroupId
      )
      const reflectionGroup = this.db.reflectionGroups.find(
        (group) => group.id === reflection.reflectionGroupId
      )

      if (reflectionGroup) {
        const titleIsUserDefined = reflectionGroup.smartTitle !== reflectionGroup.title
        if (!titleIsUserDefined) {
          const reflectionsContent = reflectionsInGroup.map((r) => r.content)
          // Set loading state
          const loadingTitle = ''
          reflectionGroup.smartTitle = loadingTitle
          reflectionGroup.title = loadingTitle

          getDemoTitles(reflectionsContent)
            .then((aiTitle) => {
              if (aiTitle && aiTitle !== loadingTitle) {
                reflectionGroup.smartTitle = aiTitle
                reflectionGroup.title = aiTitle
                this.emit(SubscriptionChannel.MEETING, {
                  __typename: 'UpdateReflectionGroupTitlePayload',
                  meetingId: RetroDemo.MEETING_ID,
                  reflectionGroupId: reflectionGroup.id,
                  reflectionGroup: reflectionGroup
                })
              }
            })
            .catch((err) => {
              console.error('Error generating AI title:', err)
            })
        }
      }

      const data = {
        error: null,
        meeting: this.db.newMeeting,
        reflection,
        __typename: 'UpdateReflectionContentMutation'
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {updateReflectionContent: data}
    },
    UpdateRetroMaxVotesMutation: async ({
      totalVotes,
      maxVotesPerGroup
    }: {
      totalVotes: number
      maxVotesPerGroup: number
    }) => {
      const {newMeeting: meeting, meetingMembers} = this.db
      if (
        totalVotes < MeetingSettingsThreshold.RETROSPECTIVE_TOTAL_VOTES_DEFAULT ||
        maxVotesPerGroup < MeetingSettingsThreshold.RETROSPECTIVE_MAX_VOTES_PER_GROUP_DEFAULT
      ) {
        throw new Error('Your team has already spent their votes')
      }
      const totalDiff = totalVotes - (meeting as any).totalVotes
      meeting.totalVotes = totalVotes
      meeting.maxVotesPerGroup = maxVotesPerGroup
      meetingMembers.forEach((member) => {
        member.votesRemaining += totalDiff
      })
      meeting.votesRemaining = meetingMembers.reduce(
        (sum, member) => sum + member.votesRemaining,
        0
      )
      const data = {
        __typename: 'UpdateRetroMaxVotesPayload',
        meeting
      }
      return {updateRetroMaxVotes: data}
    },
    NavigateMeetingMutation: async (
      {
        completedStageId,
        facilitatorStageId,
        meetingId
      }: {
        completedStageId: string
        facilitatorStageId: string
        meetingId: string
      },
      userId: string
    ) => {
      let phaseCompleteData: any
      let unlockedStageIds = [] as any[]
      const meeting = this.db.newMeeting
      const {phases} = meeting
      let runBot = false
      if (completedStageId) {
        const completedStageRes = findStageById(phases, completedStageId)
        const {stage} = completedStageRes! as any
        if (!stage.isComplete) {
          runBot = true
          stage.isComplete = true
          stage.endAt = new Date().toJSON()
          phaseCompleteData = await handleCompletedDemoStage(this.db, stage)
          const groupData = phaseCompleteData[GROUP]
          if (groupData) {
            Object.assign(groupData, {
              meeting: this.db.newMeeting
            })
          } else if (phaseCompleteData[VOTE]) {
            Object.assign(phaseCompleteData[VOTE], {
              meeting: this.db.newMeeting
            })
          }
        }
      }
      if (!phaseCompleteData || Object.keys(phaseCompleteData).length === 0) {
        phaseCompleteData = {[REFLECT]: null, [GROUP]: null, [VOTE]: null}
      }
      if (facilitatorStageId) {
        const facilitatorStageRes = findStageById(phases, facilitatorStageId)
        const {stage: facilitatorStage} = facilitatorStageRes!
        startStage_(facilitatorStage)

        // mutative! sets isNavigable and isNavigableByFacilitator
        unlockedStageIds = unlockNextStages(facilitatorStageId, phases!)
      }

      const oldFacilitatorStageId = this.db.newMeeting.facilitatorStageId!
      Object.assign(this.db.newMeeting, {
        facilitatorStageId,
        updatedAt: new Date().toJSON()
      })

      const data = {
        error: null,
        meetingId,
        meeting: this.db.newMeeting,
        oldFacilitatorStageId,
        oldFacilitatorStage: findStageById(phases, oldFacilitatorStageId)!.stage,
        facilitatorStageId,
        facilitatorStage: findStageById(phases, facilitatorStageId)!.stage,
        unlockedStageIds,
        unlockedStages: unlockedStageIds.map((stageId) => findStageById(phases, stageId)!.stage),
        phaseComplete: phaseCompleteData,
        __typename: 'NavigateMeetingMutation'
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      if (runBot) {
        this.startBot()
      }
      return {navigateMeeting: data}
    },
    RenameMeetingMutation: ({name}: {name: string}, userId: string) => {
      const meeting = this.db.newMeeting
      meeting.name = name
      const data = {
        __typename: 'RenameMeetingPayload',
        meeting
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {renameMeeting: data}
    },
    SetPhaseFocusMutation: ({focusedPromptId}: {focusedPromptId: string}, userId: string) => {
      const reflectPhase = this.db.newMeeting.phases!.find(
        (phase) => phase.phaseType === REFLECT
      ) as unknown as IReflectPhase
      ;(reflectPhase as any).focusedPromptId = focusedPromptId || null
      const data = {
        meetingId: RetroDemo.MEETING_ID,
        meeting: this.db.newMeeting,
        reflectPhase,
        __typename: 'SetPhaseFocusMutation'
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {setPhaseFocus: data}
    },
    SetSlackNotificationMutation: (
      {
        slackChannelId,
        slackNotificationEvents
      }: {slackChannelId: string; slackNotificationEvents: any},
      userId: string
    ) => {
      const teamMember = this.db.teamMembers.find((teamMember) => teamMember.userId === userId)!
      const {integrations} = teamMember
      const {slack} = integrations
      const {notifications} = slack
      const filteredNotifications = notifications.filter((notification) =>
        slackNotificationEvents.includes(notification.event)
      )
      filteredNotifications.forEach((notification) => {
        notification.channelId = slackChannelId
      })
      const slackNotificationIds = filteredNotifications.map(({id}) => id)
      const data = {
        __typename: 'SetSlackNotificationMutation',
        error: null,
        userId,
        user: this.db.users.find((user) => user.id === userId),
        slackNotificationIds
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.TEAM, data)
      }
      return {setSlackNotification: data}
    },
    SetStageTimerMutation: (
      {
        scheduledEndTime: newScheduledEndTime,
        timeRemaining
      }: {scheduledEndTime: any; timeRemaining: number},
      userId: string
    ) => {
      const {phases, facilitatorStageId} = this.db.newMeeting
      const stageRes = findStageById(phases, facilitatorStageId!)
      const {stage} = stageRes!

      if (newScheduledEndTime) {
        stage.scheduledEndTime = newScheduledEndTime
        stage.isAsync = !timeRemaining
        stage.timeRemaining = newScheduledEndTime - Date.now()
      } else {
        stage.isAsync = null
        stage.scheduledEndTime = null
        stage.timeRemaining = null
      }
      const data = {
        __typename: 'SetStageTimerMutation',
        error: null,
        meetingId: RetroDemo.MEETING_ID,
        meeting: this.db.newMeeting,
        stageId: facilitatorStageId,
        stage
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {setStageTimer: data}
    },
    SetMeetingMusicMutation: ({
      meetingId,
      trackSrc,
      isPlaying
    }: {
      meetingId: string
      trackSrc: string | null
      isPlaying: boolean
    }) => {
      return {
        setMeetingMusic: {
          __typename: 'SetMeetingMusicPayload',
          meetingId,
          trackSrc,
          isPlaying
        }
      }
    },
    StartDraggingReflectionMutation: (
      {reflectionId, dragId}: {reflectionId: string; dragId: string},
      userId: string
    ) => {
      const reflection = this.db.reflections.find((reflection) => reflection.id === reflectionId)!
      if (!reflection) return
      if (userId !== demoViewerId) {
        if (reflection.isHumanTouched) return
      } else {
        reflection.isHumanTouched = true
      }
      const user = this.db.users.find((user) => user.id === userId)
      const data = {
        error: null,
        teamId: demoTeamId,
        meetingId: RetroDemo.MEETING_ID,
        reflectionId,
        reflection,
        remoteDrag: {
          id: dragId,
          dragUserId: userId,
          dragUserName: user ? user.preferredName : 'A Ghost'
        },
        __typename: 'StartDraggingReflectionPayload'
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {startDraggingReflection: data}
    },
    EndDraggingReflectionMutation: (
      {
        reflectionId,
        dropTargetType,
        dropTargetId,
        dragId
      }: {
        reflectionId: string
        dropTargetType: any
        dropTargetId: string
        dragId: string
      },
      userId: string
    ) => {
      const now = new Date().toJSON()
      let newReflectionGroupId: string
      const reflection = this.db.reflections.find((reflection) => reflection.id === reflectionId)!
      if (userId !== demoViewerId) {
        if (!reflection || reflection.isHumanTouched) return undefined
      }
      const {reflectionGroupId: oldReflectionGroupId} = reflection
      const oldReflectionGroup = this.db.reflectionGroups.find(
        (group) => group.id === oldReflectionGroupId
      )!
      const oldReflections = oldReflectionGroup.reflections!
      let failedDrop = false

      if ((dropTargetType as DragReflectionDropTargetTypeEnum) === 'REFLECTION_GRID') {
        const {promptId} = reflection
        newReflectionGroupId = this.getTempId('group')
        const newReflectionGroup = {
          __typename: 'RetroReflectionGroup',
          id: newReflectionGroupId,
          reflectionGroupId: newReflectionGroupId,
          title: null,
          voteCount: 0,
          viewerVoteCount: 0,
          createdAt: now,
          isActive: true,
          meetingId: RetroDemo.MEETING_ID,
          meeting: this.db.newMeeting,
          prompt: reflection.prompt,
          promptId,
          reflections: [reflection],
          sortOrder: 0,
          tasks: [],
          thread: makeReflectionGroupThread(),
          updatedAt: now,
          voterIds: []
        } as any

        this.db.reflectionGroups.push(newReflectionGroup)
        this.db.discussions.push(new DemoDiscussion(newReflectionGroupId))
        oldReflections.splice(
          oldReflections.findIndex((r) => r.id === reflection.id),
          1
        )

        Object.assign(reflection, {
          sortOrder: 0,
          reflectionGroupId: newReflectionGroupId,
          updatedAt: now
        })
        const reflectionContent = (reflection as DemoReflection).content

        this.updateReflectionGroupTitle(newReflectionGroup, [reflectionContent])
      } else if (
        (dropTargetType as DragReflectionDropTargetTypeEnum) === 'REFLECTION_GROUP' &&
        dropTargetId
      ) {
        const reflectionGroup = this.db.reflectionGroups.find((group) => group.id === dropTargetId)!
        if (reflectionGroup) {
          newReflectionGroupId = dropTargetId
          const sortOrders = this.db.reflections
            .filter((r) => r.reflectionGroupId === newReflectionGroupId)
            .map((r) => (r && r.sortOrder) || 0)
          const maxSortOrder = Math.max(...sortOrders)
          Object.assign(reflection, {
            sortOrder: maxSortOrder + 1 + dndNoise(),
            reflectionGroupId: newReflectionGroupId,
            retroReflectionGroup: reflectionGroup as any,
            updatedAt: now
          })
          reflectionGroup.reflections.push(reflection as any)
          reflectionGroup.reflections.sort((a, b) => (a.sortOrder < b.sortOrder ? 1 : -1))
          oldReflections.splice(
            oldReflections.findIndex((r) => r.id === reflection.id),
            1
          )
          if (oldReflectionGroupId !== newReflectionGroupId) {
            const reflections = this.db.reflections
            const nextReflections = reflections.filter(
              (reflection) => reflection.reflectionGroupId === newReflectionGroupId
            )
            const oldReflectionsForGroup = reflections.filter(
              (reflection) => reflection.reflectionGroupId === oldReflectionGroupId
            )

            if (nextReflections.length > 0) {
              this.updateReflectionGroupTitle(
                reflectionGroup,
                nextReflections.map((r) => r.content)
              )
            }

            if (oldReflectionsForGroup.length > 0) {
              const titleIsUserDefined = oldReflectionGroup.smartTitle !== oldReflectionGroup.title
              this.updateReflectionGroupTitle(
                oldReflectionGroup,
                oldReflectionsForGroup.map((r) => r.content),
                titleIsUserDefined
              )
            } else {
              const meetingGroups = (this.db.newMeeting as any).reflectionGroups
              meetingGroups.splice(meetingGroups.indexOf(oldReflectionGroup as any), 1)
              oldReflectionGroup.isActive = false
              oldReflectionGroup.updatedAt = now
            }
          }
        } else {
          failedDrop = true
        }
      }
      const user = this.db.users.find((user) => user.id === userId)
      const data = {
        __typename: 'EndDraggingReflectionPayload',
        meetingId: RetroDemo.MEETING_ID,
        meeting: this.db.newMeeting,
        reflectionId,
        reflection,
        reflectionGroupId: newReflectionGroupId!,
        reflectionGroup: this.db.reflectionGroups.find(
          (group) => group.id === newReflectionGroupId
        ),
        oldReflectionGroupId,
        oldReflectionGroup,
        userId,
        dropTargetType: failedDrop ? null : dropTargetType,
        dropTargetId: failedDrop ? null : dropTargetId,
        remoteDrag: {
          id: dragId,
          dragUserId: userId,
          dragUserName: user ? user.preferredName : 'A Ghost'
        }
      }

      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {endDraggingReflection: data}
    },
    UngroupReflectionMutation: ({
      reflectionGroupId,
      reflectionId
    }: {
      reflectionGroupId?: string | null
      reflectionId?: string | null
    }) => {
      const reflectionsToUngroup = reflectionId
        ? this.db.reflections.filter(({id}) => id === reflectionId)
        : (this.db.reflectionGroups
            .find(({id}) => id === reflectionGroupId)
            ?.reflections.slice(1) ?? [])
      reflectionsToUngroup.forEach((reflection) => {
        reflection.isHumanTouched = true
        this.removeReflectionFromGroup(reflection)
      })
      return {
        ungroupReflection: {
          __typename: 'UngroupReflectionPayload',
          meeting: this.db.newMeeting
        }
      }
    },
    UpdateDragLocationMutation: ({input}: {input: any}, userId: string) => {
      const {teamId, ...inputData} = input
      const data = {
        drag: inputData,
        remoteDrag: inputData,
        userId,
        __typename: 'UpdateDragLocationPayload'
      }
      if (userId !== demoViewerId) {
        const {sourceId} = inputData
        const reflection = this.db.reflections.find((reflection) => reflection.id === sourceId)
        if (!reflection || reflection.isHumanTouched) return undefined
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {updateDragLocation: data}
    },
    UpdateReflectionGroupTitleMutation: (
      {reflectionGroupId, title}: {reflectionGroupId: string; title: string},
      userId: string
    ) => {
      const reflectionGroup = this.db.reflectionGroups.find(
        (group) => group.id === reflectionGroupId
      )!
      const now = new Date().toJSON()
      Object.assign(reflectionGroup, {
        title,
        titleIsUserDefined: true,
        updatedAt: now
      })
      const data = {
        __typename: 'UpdateReflectionGroupTitleMutation',
        error: null,
        meeting: this.db.newMeeting,
        meetingId: RetroDemo.MEETING_ID,
        reflectionGroupId,
        reflectionGroup
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {updateReflectionGroupTitle: data}
    },
    VoteForReflectionGroupMutation: (
      {isUnvote, reflectionGroupId}: {isUnvote: boolean; reflectionGroupId: string},
      userId: string
    ) => {
      const reflectionGroup =
        this.db.reflectionGroups.find((group) => group.id === reflectionGroupId) ||
        this.db.reflectionGroups.find((group) => Boolean(group.isActive))!
      if (!reflectionGroup) return null
      const meetingMember = this.db.meetingMembers.find((member) => member.userId === userId)!
      const {voterIds} = reflectionGroup
      const now = new Date().toJSON()
      if (isUnvote) {
        const idx = voterIds.indexOf(userId)
        if (idx === -1) {
          return {error: {message: 'no votes'}}
        }
        voterIds.splice(idx, 1)
        Object.assign(meetingMember, {
          votesRemaining: meetingMember.votesRemaining + 1,
          updatedAt: now
        })
        Object.assign(this.db.newMeeting, {
          votesRemaining: this.db.newMeeting.votesRemaining! + 1
        })
      } else {
        voterIds.push(userId)
        Object.assign(meetingMember, {
          votesRemaining: meetingMember.votesRemaining - 1,
          updatedAt: now
        })
        Object.assign(this.db.newMeeting, {
          votesRemaining: this.db.newMeeting.votesRemaining! - 1
        })
      }
      reflectionGroup.voteCount = voterIds.length
      reflectionGroup.viewerVoteCount = voterIds.filter((id) => id === demoViewerId).length
      const voteCount = this.db.reflectionGroups.reduce(
        (sum, group) => sum + group.voterIds.length,
        0
      )

      let isUnlock
      let unlockedStageIds: string[] | undefined
      if (voteCount === 0) {
        isUnlock = false
      } else if (voteCount === 1 && !isUnvote) {
        isUnlock = true
      }
      const phases = this.db.newMeeting.phases as any
      if (isUnlock !== undefined) {
        unlockedStageIds = unlockAllStagesForPhase(phases, 'discuss', true, isUnlock)
      }

      const data = {
        __typename: 'VoteForReflectionGroupPayload',
        error: null,
        meeting: this.db.newMeeting,
        meetingId: RetroDemo.MEETING_ID,
        meetingMember,
        userId,
        reflectionGroupId: reflectionGroup.id,
        reflectionGroup,
        unlockedStageIds,
        unlockedStages: unlockedStageIds
          ? unlockedStageIds.map((stageId) => findStageById(phases, stageId)!.stage)
          : []
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {voteForReflectionGroup: data}
    },
    CreateTaskMutation: async ({newTask}: {newTask: any}, userId: string) => {
      const now = new Date().toJSON()
      const taskId = newTask.id || this.getTempId('task')
      const {discussionId, threadParentId, threadSortOrder, sortOrder, status} = newTask
      const content =
        (newTask.content as string) ||
        JSON.stringify(generateJSON('<p></p>', serverTipTapExtensions))
      const doc = JSON.parse(content)
      const tags = getTagsFromTipTapTask(doc)
      const createdByUser = this.db.users.find((user) => user.id === userId)
      const ownerId = newTask.userId ?? userId
      const owner = this.db.users.find((user) => user.id === ownerId)
      const plaintextContent = generateText(doc, serverTipTapExtensions)
      const task = {
        __typename: 'Task',
        __isThreadable: 'Task',
        agendaItem: null,
        id: taskId,
        taskId,
        content,
        createdAt: now,
        createdBy: userId,
        createdByUser,
        doneMeetingId: null,
        dueDate: null,
        editors: [],
        integrationHash: null,
        integration: null,
        taskService: null,
        team: this.db.team,
        meetingId: RetroDemo.MEETING_ID,
        replies: [],
        discussionId,
        plaintextContent,
        title: plaintextContent,
        threadParentId: threadParentId || null,
        threadSortOrder,
        sortOrder: sortOrder || 0,
        status,
        taskStatus: status,
        tags,
        teamId: demoTeamId,
        updatedAt: now,
        userId: ownerId,
        user: owner
      }
      this.db.tasks.push(task as any)
      this.db.newMeeting.tasks!.push(task as any)
      const discussion = this.db.discussions.find((discussion) => discussion.id === discussionId)!
      const {thread} = discussion
      const {edges} = thread
      if (threadParentId) {
        const threadParent =
          this.db.comments.find(({id}) => id === threadParentId) ||
          this.db.tasks.find(({id}) => id === threadParentId)!
        const replies = threadParent.replies as any
        replies.push(task)
      } else {
        edges.push(new DemoThreadableEdge(task as any))
      }

      const meetingMember = this.db.meetingMembers.find((member) => member.userId === ownerId)
      meetingMember?.tasks.push(task)
      const data = {
        __typename: 'CreateTaskPayload',
        error: null,
        task,
        involvementNotification: null
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.TASK, data)
      }
      // a strange error occurs without sleep.
      // To reproduce, get to the discuss phase & quickly add a task before the bots do
      // the result is tasks == [undefined]
      // if a sleep is added, RetroDiscussPhase component is notified, but without, only MeetingAgendaCards is notified
      // (I removed MeetingAgendaCards, mentioned in the comment line above, as it's unused, TA)
      // Safe to test removing this now that MeetingAgendaCards is gone MK
      // honestly, no good idea what is going on here. don't even know if it's relay or react (or me)
      await sleep(100)
      return {createTask: data}
    },
    DeleteCommentMutation: ({commentId}: {commentId: string}, userId: string) => {
      const comment = this.db.comments.find(({id}) => id === commentId)
      if (!comment) return
      comment.updatedAt = new Date().toJSON()
      comment.isActive = false

      const {discussionId, threadParentId} = comment
      const discussion = this.db.discussions.find((discussion) => discussion.id === discussionId)!
      discussion.commentCount--
      if (comment.threadParentId) {
        const threadParent =
          this.db.tasks.find(({id}) => id === threadParentId) ||
          this.db.comments.find(({id}) => id === threadParentId)
        if (threadParent) {
          const {__typename, isActive, replies} = threadParent
          const idx = replies.findIndex((reply) => reply.id === commentId)
          replies.splice(idx, 1)
          if (__typename === 'Comment' && !isActive) {
            this.ops.DeleteCommentMutation({commentId: threadParent.id}, userId)
          }
        }
      } else if (comment.replies.length === 0) {
        // const reflectionGroup = this.db.reflectionGroups.find(({id}) => id === threadParentId)
        if (discussion) {
          const {thread} = discussion
          const {edges} = thread
          const idx = edges.findIndex((edge) => edge.node.id === commentId)
          edges.splice(idx, 1)
        }
      }
      const data = {
        __typename: 'DeleteCommentPayload',
        error: null,
        comment
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {deleteComment: data}
    },
    EditTaskMutation: (
      {taskId, isEditing}: {taskId: string; isEditing: boolean},
      userId: string
    ) => {
      const task = this.db.tasks.find((task) => task.id === taskId)!
      const data = {
        __typename: 'EditTaskMutation',
        error: null,
        task,
        editor: this.db.users.find((user) => user.id === userId),
        isEditing
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.TASK, data)
      }
      return {editTask: data}
    },
    UpdateTaskMutation: (
      {
        updatedTask
      }: {
        updatedTask: {
          content?: string
          status?: string
          sortOrder?: number
          id: string
          userId?: string
        }
      },
      userId: string
    ) => {
      const {content, status, sortOrder} = updatedTask
      const task = this.db.tasks.find((task) => task.id === updatedTask.id)
      // if the human deleted the task, exit fast
      if (!task) return null

      const taskUpdates = {
        content,
        status,
        tags: content ? getTagsFromTipTapTask(JSON.parse(content)) : undefined,
        teamId: demoTeamId,
        sortOrder,
        userId: updatedTask.userId || task.userId
      }

      if (updatedTask.userId) {
        const oldMeetingMember = this.db.meetingMembers.find(
          (member) => member.userId === task.userId
        )!
        oldMeetingMember.tasks.splice(oldMeetingMember.tasks.indexOf(task as any), 1)
        const newMeetingMember = this.db.meetingMembers.find(
          (member) => member.userId === taskUpdates.userId
        )
        if (newMeetingMember) {
          newMeetingMember.tasks.push(task as any)
        }
      }
      Object.assign(task, {
        content: taskUpdates.content || task.content,
        status: taskUpdates.status || task.status,
        tags: taskUpdates.tags || task.tags,
        teamId: taskUpdates.teamId || task.teamId,
        sortOrder: taskUpdates.sortOrder || task.sortOrder,
        userId: taskUpdates.userId || task.userId,
        user: this.db.users.find(({id}) => id === taskUpdates.userId)
      })

      const data = {
        __typename: 'UpdateTaskPayload',
        error: null,
        task,
        privatizedTaskId: null,
        addedNotification: null
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.TASK, data)
      }
      return {updateTask: data}
    },
    DeleteTaskMutation: ({taskId}: {taskId: string}, userId: string) => {
      const task = this.db.tasks.find((task) => task.id === taskId)!
      const {discussionId} = task
      const discussion = this.db.discussions.find((discussion) => discussion.id === discussionId)
      if (!discussion) return
      const {thread} = discussion
      const {edges} = thread
      edges.splice(
        edges.findIndex((edge) => edge.node === task),
        1
      )
      this.db.newMeeting.tasks = this.db.newMeeting.tasks!.filter(
        (meetingTask) => meetingTask !== task
      )
      const data = {
        __typename: 'DeleteTaskPayload',
        error: null,
        task,
        involvementNotification: null
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.TASK, data)
      }
      return {deleteTask: data}
    },
    UpdateTaskDueDateMutation: (
      {taskId, dueDate}: {taskId: string; dueDate: Date},
      userId: string
    ) => {
      const task = this.db.tasks.find((task) => task.id === taskId)!
      task.dueDate = dueDate

      const data = {
        __typename: 'UpdateTaskDueDatePayload',
        error: null,
        task
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.TASK, data)
      }
      return {updateTaskDueDate: data}
    },
    DragDiscussionTopicMutation: (
      {stageId, sortOrder}: {stageId: string; sortOrder: number},
      userId: string
    ) => {
      const discussPhase = this.db.newMeeting.phases!.find(
        (phase) => phase.phaseType === DISCUSS
      ) as unknown as IDiscussPhase
      const {stages} = discussPhase
      const draggedStage = stages.find((stage) => stage.id === stageId)!
      draggedStage.sortOrder = sortOrder
      stages.sort((a, b) => {
        return a.sortOrder > b.sortOrder ? 1 : -1
      })
      const data = {
        __typename: 'DragDiscussionTopicPayload',
        meeting: this.db.newMeeting,
        error: null,
        stage: draggedStage
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {dragDiscussionTopic: data}
    },
    EndRetrospectiveMutation: ({meetingId}: {meetingId: string}, userId: string) => {
      const phases = this.db.newMeeting.phases as INewMeetingPhase[]
      const lastPhase = phases[phases.length - 1]!
      const currentStage = lastPhase.stages.find(
        (stage) => stage.startAt && !stage.endAt
      ) as IDiscussStage
      const now = new Date().toJSON()
      if (currentStage) {
        currentStage.isComplete = true
        currentStage.endAt = now
      }

      this.db.newMeeting.endedAt = now

      const data = {
        error: null,
        meeting: this.db.newMeeting,
        meetingId,
        team: this.db.team,
        teamId: demoTeamId,
        isKill: !currentStage,
        removedTaskIds: [],
        removedSuggestedActionId: null,
        timelineEvent: null,
        updatedTasks: this.db.tasks,
        __typename: 'EndRetrospectivePayload'
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.TEAM, data)
      }
      return {endRetrospective: data}
    },
    useInviteToTeamMutation: ({invitees}: any) => {
      return {
        inviteToTeam: {
          invitees: (invitees as string[]).map((email) => ({
            email,
            status: 'sent',
            message: null,
            suggestedEmail: null
          })),
          removedSuggestedActionId: null
        }
      }
    },
    UpdateCommentContentMutation: (
      {commentId, content}: {commentId: string; content: string},
      userId: string
    ) => {
      const comment = this.db.comments.find((comment) => comment.id === commentId)!
      comment.content = content

      const data = {
        __typename: 'UpdateCommentContentPayload',
        error: null,
        comment
      }
      if (userId !== demoViewerId) {
        this.emit(SubscriptionChannel.MEETING, data)
      }
      return {updateCommentContent: data}
    }
  } as const

  fetch = async (opName: string, variables: Variables) => {
    const resolve = this.ops[opName as keyof typeof this.ops]
    if (!resolve) {
      console.error('op not found', opName)
      return {
        errors: [{message: `op not found ${opName}`}]
      }
    }
    return {
      data: await resolve(variables as any, demoViewerId)
    }
  }
}

export default ClientGraphQLServer
