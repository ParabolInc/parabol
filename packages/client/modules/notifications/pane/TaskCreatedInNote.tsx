import graphql from 'babel-plugin-relay/macro'
import {useFragment} from 'react-relay'
import type {TaskCreatedInNote_task$key} from '../../../__generated__/TaskCreatedInNote_task.graphql'
import History from '../../../ui/icons/History'
import NotificationPaneNote from './NotificationPaneNote'

interface Props {
  task: TaskCreatedInNote_task$key
}

const TaskCreatedInNote = ({task: taskRef}: Props) => {
  const {meeting, discussion} = useFragment(
    graphql`
      fragment TaskCreatedInNote_task on Task {
        meeting {
          name
        }
        discussion {
          stage {
            ... on RetroDiscussStage {
              reflectionGroup {
                title
              }
            }
          }
        }
      }
    `,
    taskRef
  )
  if (!meeting) return null
  const topicTitle = discussion?.stage?.reflectionGroup?.title
  return (
    <NotificationPaneNote icon={History} className='mt-6'>
      Created in <b>{meeting.name}</b>
      {topicTitle ? ` from the topic “${topicTitle}”` : null}.
    </NotificationPaneNote>
  )
}

export default TaskCreatedInNote
