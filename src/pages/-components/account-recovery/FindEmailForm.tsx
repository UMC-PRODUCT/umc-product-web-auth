import { Select, type SelectOption, TextFieldBox } from "@umc-product/react"
import { type FormEvent, useRef, useState } from "react"

import {
  type FoundAccount,
  findEmail,
  listSchools,
  type School,
} from "@/api/account-recovery"
import { isAuthError } from "@/api/authStub"
import { ApiError } from "@/api/http"
import { useServerErrorToast } from "@/lib/useServerErrorToast"
import { isValidNickname } from "@/lib/validation"

import { AccountNotFoundDialog } from "./AccountNotFoundDialog"
import { RecoveryFormActions } from "./RecoveryFormActions"

const NICKNAME_RULE = "공백 없이 한글 1-4자"

type FindEmailFormProps = {
  onFound: (account: FoundAccount) => void
}

export function FindEmailForm({ onFound }: FindEmailFormProps) {
  const showServerError = useServerErrorToast()
  const [schools, setSchools] = useState<School[]>([])
  const [schoolId, setSchoolId] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [nickname, setNickname] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isNotFoundOpen, setIsNotFoundOpen] = useState(false)
  const schoolsRequested = useRef(false)

  const showApiError = (error: unknown) => {
    showServerError(error instanceof ApiError ? error.message : undefined)
  }

  const ensureSchools = () => {
    if (schoolsRequested.current) return
    schoolsRequested.current = true
    listSchools()
      .then(setSchools)
      .catch((error) => {
        schoolsRequested.current = false
        showApiError(error)
      })
  }

  const schoolOptions: SelectOption[] = schools.map((school) => ({
    value: String(school.schoolId),
    label: school.schoolName,
  }))
  const hasValidNickname = isValidNickname(nickname)
  const canFind = schoolId !== null && name.trim() !== "" && hasValidNickname

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (schoolId === null || !canFind) return
    const school = schools.find((item) => String(item.schoolId) === schoolId)
    if (!school) return
    setIsSubmitting(true)
    try {
      onFound(
        await findEmail({
          schoolId: school.schoolId,
          name: name.trim(),
          nickname: nickname.normalize("NFC"),
          schoolName: school.schoolName,
        }),
      )
    } catch (error) {
      if (isAuthError(error, "ACCOUNT_NOT_FOUND")) {
        setIsNotFoundOpen(true)
      } else {
        showApiError(error)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-3"
    >
      <div className="flex w-full flex-col gap-5">
        <div
          onPointerDownCapture={ensureSchools}
          onFocusCapture={ensureSchools}
        >
          <Select
            label="학교"
            placeholder="학교를 선택해주세요"
            options={schoolOptions}
            value={schoolId}
            onValueChange={setSchoolId}
            searchable
          />
        </div>
        <TextFieldBox
          label="이름"
          placeholder="이름을 적어주세요"
          autoComplete="name"
          clearable={false}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <TextFieldBox
          label="닉네임"
          placeholder="닉네임을 적어주세요"
          clearable={false}
          maxLength={4}
          value={nickname}
          onChange={(event) =>
            setNickname(event.target.value.normalize("NFC").slice(0, 4))
          }
          caption={NICKNAME_RULE}
          captionSize="lg"
          captionColor={hasValidNickname ? "success" : "neutral"}
        />
      </div>
      <RecoveryFormActions
        submitLabel="이메일 찾기"
        canSubmit={canFind}
        isSubmitting={isSubmitting}
      />
      <AccountNotFoundDialog
        open={isNotFoundOpen}
        onClose={() => setIsNotFoundOpen(false)}
      />
    </form>
  )
}
