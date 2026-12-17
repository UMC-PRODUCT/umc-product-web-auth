import {
  Button,
  Select,
  type SelectOption,
  TextFieldBox,
} from "@umc-product/react"
import { type FormEvent, useEffect, useRef, useState } from "react"

import { listSchools, type School } from "@/api/account-recovery"
import { isAuthError } from "@/api/authStub"
import { ApiError } from "@/api/http"
import { checkNicknameAvailability, listActiveTerms } from "@/api/signup"
import { SERVER_ERROR_MESSAGE } from "@/lib/messages"
import { useServerErrorToast } from "@/lib/useServerErrorToast"
import {
  isValidName,
  isValidNickname,
  NAME_INPUT_MAX_LENGTH,
  NICKNAME_INPUT_MAX_LENGTH,
} from "@/lib/validation"

const NICKNAME_RULE = "공백 없이 한글 1-4자"
const NICKNAME_TAKEN_ERROR = "같은 학교에서 이미 사용중인 닉네임이에요"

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
  const showServerError = useServerErrorToast()
  const checkRequestIdRef = useRef(0)
  const [schools, setSchools] = useState<School[]>([])
  const [schoolId, setSchoolId] = useState<string | null>(
    defaultProfile?.schoolId ?? null,
  )
  const [name, setName] = useState(defaultProfile?.name ?? "")
  const [nickname, setNickname] = useState(defaultProfile?.nickname ?? "")
  const [nicknameChecked, setNicknameChecked] = useState(
    defaultProfile !== null,
  )
  const [nicknameError, setNicknameError] = useState<string | null>(null)
  const [isCheckingNickname, setIsCheckingNickname] = useState(false)

  const showApiError = (error: unknown) => {
    showServerError(error instanceof ApiError ? error.message : undefined)
  }

  // 진입 시 불러오기에 실패했을 때 Select 를 누르면 다시 시도한다.
  // listSchools 가 캐시·진행 중 요청을 공유하므로 중복 호출해도 요청은 한 번이다.
  const ensureSchools = () => {
    if (schools.length > 0) return
    listSchools().then(setSchools).catch(showApiError)
  }

  // 약관에서 이전으로 복원될 때도 Select 를 건드리지 않고 제출할 수 있게
  // 화면 진입 시 학교 목록을 채운다.
  useEffect(() => {
    let cancelled = false
    listSchools()
      .then((nextSchools) => {
        if (!cancelled) setSchools(nextSchools)
      })
      .catch((error) => {
        if (!cancelled) {
          showServerError(error instanceof ApiError ? error.message : undefined)
        }
      })
    return () => {
      cancelled = true
    }
  }, [showServerError])

  // 다음 단계(약관)에서 기다리지 않도록 미리 받아 둔다.
  // 실패해도 약관 단계에서 다시 요청하고 오류를 안내하므로 여기서는 알리지 않는다.
  useEffect(() => {
    listActiveTerms().catch(() => {})
  }, [])

  const schoolOptions: SelectOption[] = schools.map((school) => ({
    value: String(school.schoolId),
    label: school.schoolName,
  }))

  const hasValidName = isValidName(name)
  const hasValidNickname = isValidNickname(nickname)
  const canCheckNickname = hasValidNickname && schoolId !== null
  const selectedSchool = schools.find(
    (school) => String(school.schoolId) === schoolId,
  )
  // 목록이 아직 없으면 selectedSchool이 없어 제출이 막히므로, 로드 완료 후만 활성.
  const canSubmit =
    selectedSchool !== undefined &&
    hasValidName &&
    hasValidNickname &&
    nicknameChecked

  const invalidateNicknameCheck = () => {
    checkRequestIdRef.current += 1
    setNicknameChecked(false)
    setNicknameError(null)
    setIsCheckingNickname(false)
  }

  const handleNicknameChange = (value: string) => {
    setNickname(value.normalize("NFC").slice(0, NICKNAME_INPUT_MAX_LENGTH))
    invalidateNicknameCheck()
  }

  const handleCheckNickname = async () => {
    if (!canCheckNickname || schoolId === null) return
    const requestId = ++checkRequestIdRef.current
    const checkedNickname = nickname.normalize("NFC")
    setNicknameError(null)
    setIsCheckingNickname(true)
    try {
      await checkNicknameAvailability({
        schoolId: Number(schoolId),
        nickname: checkedNickname,
      })
      if (requestId !== checkRequestIdRef.current) return
      setNicknameError(null)
      setNicknameChecked(true)
    } catch (error) {
      if (requestId !== checkRequestIdRef.current) return
      if (isAuthError(error, "NICKNAME_TAKEN")) {
        setNicknameError(NICKNAME_TAKEN_ERROR)
      } else {
        setNicknameError(SERVER_ERROR_MESSAGE)
        showApiError(error)
      }
      setNicknameChecked(false)
    } finally {
      if (requestId === checkRequestIdRef.current) {
        setIsCheckingNickname(false)
      }
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmit || !selectedSchool) return
    onDone({
      schoolId: String(selectedSchool.schoolId),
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
        <div
          onPointerDownCapture={ensureSchools}
          onFocusCapture={ensureSchools}
        >
          <Select
            label="학교"
            placeholder="학교를 선택해주세요"
            options={schoolOptions}
            value={schoolId}
            onValueChange={(value) => {
              setSchoolId(value)
              invalidateNicknameCheck()
            }}
            searchable
          />
        </div>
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
              invalid={nicknameError !== null}
              errorMessage={nicknameError ?? undefined}
              caption={nicknameError !== null ? undefined : NICKNAME_RULE}
              captionSize="lg"
              captionColor="neutral"
              className="flex-1"
            />
            <Button
              type="button"
              variant="weak"
              color={canCheckNickname ? "brand" : "neutral"}
              size="md"
              disabled={!canCheckNickname || nicknameChecked}
              isLoading={isCheckingNickname}
              onClick={() => void handleCheckNickname()}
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
