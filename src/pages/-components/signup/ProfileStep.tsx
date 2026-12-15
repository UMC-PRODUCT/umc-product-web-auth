import {
  Button,
  Select,
  type SelectOption,
  TextFieldBox,
} from "@umc-product/react"
import { type FormEvent, useMemo, useState } from "react"

import {
  isValidName,
  isValidNickname,
  NAME_INPUT_MAX_LENGTH,
  NICKNAME_INPUT_MAX_LENGTH,
} from "@/lib/validation"

const NICKNAME_RULE = "공백 없이 한글 1-4자"

/** UI 전용 mock. API 연동 시 schools/all 로 교체한다. */
const MOCK_SCHOOLS = [
  { schoolId: "1", schoolName: "가천대" },
  { schoolId: "2", schoolName: "가톨릭대" },
  { schoolId: "3", schoolName: "광운대" },
  { schoolId: "4", schoolName: "단국대" },
  { schoolId: "5", schoolName: "덕성여대" },
  { schoolId: "6", schoolName: "한양대 ERICA" },
] as const

export type SignupProfile = {
  schoolId: string
  schoolName: string
  name: string
  nickname: string
}

type ProfileStepProps = {
  defaultProfile?: SignupProfile | null
  onDone: (profile: SignupProfile) => void
}

export function ProfileStep({
  defaultProfile = null,
  onDone,
}: ProfileStepProps) {
  const [schoolId, setSchoolId] = useState<string | null>(
    defaultProfile?.schoolId ?? null,
  )
  const [name, setName] = useState(defaultProfile?.name ?? "")
  const [nickname, setNickname] = useState(defaultProfile?.nickname ?? "")
  const [nicknameChecked, setNicknameChecked] = useState(
    defaultProfile !== null,
  )
  const [isCheckingNickname, setIsCheckingNickname] = useState(false)

  const schoolOptions: SelectOption[] = useMemo(
    () =>
      MOCK_SCHOOLS.map((school) => ({
        value: school.schoolId,
        label: school.schoolName,
      })),
    [],
  )

  const hasValidName = isValidName(name)
  const hasValidNickname = isValidNickname(nickname)
  const canCheckNickname = hasValidNickname && schoolId !== null
  const canSubmit =
    schoolId !== null && hasValidName && hasValidNickname && nicknameChecked

  const selectedSchool = MOCK_SCHOOLS.find(
    (school) => school.schoolId === schoolId,
  )

  const handleNicknameChange = (value: string) => {
    setNickname(value.normalize("NFC").slice(0, NICKNAME_INPUT_MAX_LENGTH))
    setNicknameChecked(false)
  }

  const handleCheckNickname = () => {
    if (!canCheckNickname) return
    // UI only: API 연동 전이라 성공으로 간주한다.
    setIsCheckingNickname(true)
    window.setTimeout(() => {
      setNicknameChecked(true)
      setIsCheckingNickname(false)
    }, 300)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmit || !selectedSchool) return
    onDone({
      schoolId: selectedSchool.schoolId,
      schoolName: selectedSchool.schoolName,
      name: name.trim(),
      nickname: nickname.normalize("NFC"),
    })
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-10"
    >
      <div className="flex w-full flex-col gap-4">
        <Select
          label="학교"
          placeholder="학교를 선택해주세요"
          options={schoolOptions}
          value={schoolId}
          onValueChange={(value) => {
            setSchoolId(value)
            setNicknameChecked(false)
          }}
          searchable
        />
        <TextFieldBox
          label="이름"
          placeholder="이름을 적어주세요"
          autoComplete="name"
          clearable={false}
          maxLength={NAME_INPUT_MAX_LENGTH}
          value={name}
          onChange={(event) =>
            setName(event.target.value.slice(0, NAME_INPUT_MAX_LENGTH))
          }
        />
        <div className="flex min-h-[99px] flex-col gap-1">
          <div className="flex items-start gap-1.5">
            <TextFieldBox
              label="닉네임"
              placeholder="닉네임을 적어주세요"
              clearable={false}
              maxLength={NICKNAME_INPUT_MAX_LENGTH}
              value={nickname}
              onChange={(event) => handleNicknameChange(event.target.value)}
              caption={NICKNAME_RULE}
              captionSize="lg"
              captionColor={hasValidNickname ? "success" : "neutral"}
              className="flex-1"
            />
            <Button
              type="button"
              variant="weak"
              color={canCheckNickname ? "brand" : "neutral"}
              size="md"
              disabled={!canCheckNickname || nicknameChecked}
              isLoading={isCheckingNickname}
              onClick={handleCheckNickname}
              className="mt-[27px] shrink-0"
            >
              중복 확인
            </Button>
          </div>
        </div>
      </div>
      <Button
        type="submit"
        variant={canSubmit ? "fill" : "weak"}
        color="brand"
        size="md"
        className="w-full"
        disabled={!canSubmit}
      >
        다음
      </Button>
    </form>
  )
}
