interface Props {
  autoEndsAt: string | null | undefined
  endedAt: string | null | undefined
}

const isMeetingEndingSoon = ({autoEndsAt, endedAt}: Props) => !!autoEndsAt && !endedAt

export default isMeetingEndingSoon
