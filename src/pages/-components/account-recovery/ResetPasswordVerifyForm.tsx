import {
  Button,
  TextFieldBox,
  TextInfoButton,
  VerificationCodeField,
} from "@umc-product/react"
import { type FormEvent, useState } from "react"

import {
  resendPasswordResetCode,
  sendPasswordResetCode,
  verifyPasswordResetCode,
} from "@/api/account-recovery"
import { isAuthError } from "@/api/authStub"
import { ApiError } from "@/api/http"
import { EMAIL_FORMAT_ERROR } from "@/lib/messages"
import { useCodeVerification } from "@/lib/useCodeVerification"
import { useServerErrorToast } from "@/lib/useServerErrorToast"
import { isValidEmail } from "@/lib/validation"

import { EmailCodeHelpDialog } from "../EmailCodeHelpDialog"
import { RecoveryFormActions } from "./RecoveryFormActions"

export type RecoveryUser = {
  email: string
  emailVerificationToken: string
}

type ResetPasswordVerifyFormProps = {
  defaultEmail?: string
  onVerified: (user: RecoveryUser) => void
}

export function ResetPasswordVerifyForm({
  defaultEmail = "",
  onVerified,
}: ResetPasswordVerifyFormProps) {
  const showServerError = useServerErrorToast()
  const [name, setName] = useState("")
  const [email, setEmail] = useState(defaultEmail)
  const [hasEmailError, setHasEmailError] = useState(false)
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  // 서버 인증 세션 ID. sentTarget·sentName과 항상 같은 발송을 가리켜야 한다.
  // 입력란만 수정할 때는 지우지 않는다. 새 발송 성공 시에만 갱신한다.
  const [emailVerificationId, setEmailVerificationId] = useState<number | null>(
    null,
  )
  const [sentName, setSentName] = useState<string | null>(null)
  const verification = useCodeVerification(email)

  const trimmedName = name.trim()
  const isSent = verification.sentTarget !== null
  const isEmailValid = isValidEmail(email)
  const isSameAsSent =
    verification.sentTarget !== null &&
    email === verification.sentTarget &&
    sentName !== null &&
    trimmedName === sentName
  const isSending = verification.pendingAction === "send"

  /**
   * 인증하기 버튼 활성 조건
   * - 이름(공백 제거)과 이메일이 모두 있어야 한다. 새 발송 API가 name·email을 함께 받는다.
   * - 발송 전: 즉시 활성 → 누르면 최초 발송(send).
   * - 이름 또는 이메일을 발송 값과 다르게 바꾼 경우: 즉시 활성 → 누르면 새 발송(send).
   * - 이름·이메일이 발송 값과 같은 경우: needsNewCode 일 때만 활성 → 누르면 재전송(resend).
   */
  const canAuthenticate =
    trimmedName !== "" &&
    isEmailValid &&
    (!isSent || !isSameAsSent || verification.needsNewCode)

  // 발송 중에는 검증을 시작하지 않는다. 대기 중인 발송이 끝나면 sentTarget·ID가 바뀔 수 있다.
  const canGoNext = isSameAsSent && verification.canVerify && !isSending
  const codeUnlocked = isSameAsSent

  const showApiError = (error: unknown) => {
    showServerError(error instanceof ApiError ? error.message : undefined)
  }

  /** 최초 발송 또는 이메일 변경 후 새 인증 세션. sentTarget·emailVerificationId를 함께 갱신한다. */
  const sendCode = async (targetEmail: string) => {
    try {
      await verification.send(targetEmail, async (sendTo) => {
        const result = await sendPasswordResetCode({
          name: trimmedName,
          email: sendTo,
        })
        setEmailVerificationId(result.emailVerificationId)
        setSentName(trimmedName)
      })
    } catch (error) {
      showApiError(error)
    }
  }

  /**
   * 같은 이메일·같은 ID로만 재전송.
   * sentTarget·emailVerificationId는 바꾸지 않는다.
   * 새 발송과 겹치면 ID/발송 대상이 어긋날 수 있어, 발송 중에는 호출하지 않는다.
   */
  const resendCode = async () => {
    if (isSending) return
    const sentTarget = verification.sentTarget
    if (emailVerificationId === null || sentTarget === null) {
      showServerError()
      return
    }
    try {
      await verification.send(sentTarget, async () => {
        await resendPasswordResetCode(emailVerificationId)
      })
    } catch (error) {
      showApiError(error)
    }
  }

  /** 인증하기: 이름·이메일이 같으면 재전송, 하나라도 다르면 새 발송. */
  const handleAuthenticate = () => {
    if (!canAuthenticate) return
    if (isSameAsSent) void resendCode()
    else void sendCode(email)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canGoNext) return
    if (emailVerificationId === null) {
      showServerError()
      return
    }
    try {
      const result = await verification.verify((code) =>
        verifyPasswordResetCode(emailVerificationId, code),
      )
      if (!result) return
      onVerified({
        email,
        emailVerificationToken: result.emailVerificationToken,
      })
    } catch (error) {
      if (!isAuthError(error, "CODE_MISMATCH")) showApiError(error)
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      className="flex w-full flex-col gap-3"
    >
      <div className="flex w-full flex-col gap-5">
        <TextFieldBox
          label="이름"
          placeholder="이름을 적어주세요"
          autoComplete="name"
          clearable={false}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <div className="flex items-start gap-1.5">
          <TextFieldBox
            label="이메일"
            type="email"
            autoComplete="email"
            placeholder="이메일을 적어주세요"
            clearable={false}
            value={email}
            onChange={(event) => {
              // 입력만 바꿀 때는 emailVerificationId를 유지한다.
              // 원래 발송 주소로 되돌리면 기존 코드·ID로 검증할 수 있다.
              setEmail(event.target.value)
              setHasEmailError(false)
            }}
            onBlur={() => setHasEmailError(email !== "" && !isEmailValid)}
            invalid={hasEmailError}
            errorMessage={hasEmailError ? EMAIL_FORMAT_ERROR : undefined}
            className="flex-1"
          />
          <Button
            type="button"
            variant="weak"
            color={canAuthenticate ? "brand" : "neutral"}
            size="md"
            disabled={!canAuthenticate}
            isLoading={isSending}
            onClick={handleAuthenticate}
            className="mt-[27px] shrink-0"
          >
            인증하기
          </Button>
        </div>
        <VerificationCodeField
          label="인증 번호"
          placeholder="숫자 6자리"
          clearable={false}
          disabled={!codeUnlocked}
          value={verification.code}
          onChange={(event) => verification.changeCode(event.target.value)}
          timer={codeUnlocked ? verification.timer : undefined}
          invalid={codeUnlocked && verification.codeError !== null}
          errorMessage={codeUnlocked ? verification.codeError : undefined}
          info={
            codeUnlocked && (
              <TextInfoButton
                onClick={() => {
                  // 발송 중 도움말 재전송과 새 발송이 겹치지 않도록 진입을 막는다.
                  if (isSending) return
                  setIsHelpOpen(true)
                }}
              >
                인증 메일이 안 왔나요?
              </TextInfoButton>
            )
          }
          className="min-h-[122px]"
        />
      </div>
      <RecoveryFormActions
        submitLabel="다음"
        canSubmit={canGoNext}
        isSubmitting={verification.pendingAction === "verify"}
      />
      <EmailCodeHelpDialog
        open={isHelpOpen}
        onOpenChange={setIsHelpOpen}
        onResend={() => void resendCode()}
        resendDisabled={isSending}
      />
    </form>
  )
}
