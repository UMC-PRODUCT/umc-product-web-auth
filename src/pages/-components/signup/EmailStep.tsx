import {
  Button,
  TextFieldBox,
  TextInfoButton,
  VerificationCodeField,
} from "@umc-product/react"
import { type FormEvent, useState } from "react"

import { isAuthError } from "@/api/authStub"
import { ApiError } from "@/api/http"
import {
  resendRegisterEmailCode,
  sendRegisterEmailCode,
  verifyRegisterEmailCode,
} from "@/api/signup"
import { EMAIL_FORMAT_ERROR } from "@/lib/messages"
import { useCodeVerification } from "@/lib/useCodeVerification"
import { useServerErrorToast } from "@/lib/useServerErrorToast"
import { isValidEmail } from "@/lib/validation"

import { EmailCodeHelpDialog } from "../EmailCodeHelpDialog"

const EMAIL_TAKEN_ERROR = "이미 가입된 계정이 있어요"

type EmailStepProps = {
  defaultEmail: string
  onVerified: (result: {
    email: string
    emailVerificationToken: string
  }) => void
}

export function EmailStep({ defaultEmail, onVerified }: EmailStepProps) {
  const showServerError = useServerErrorToast()
  const [email, setEmail] = useState(defaultEmail)
  const [emailError, setEmailError] = useState<string | null>(null)
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [emailVerificationId, setEmailVerificationId] = useState<number | null>(
    null,
  )
  const verification = useCodeVerification(email)

  const isSent = verification.sentTarget !== null
  const isEmailValid = isValidEmail(email)
  const isSameAsSent =
    verification.sentTarget !== null && email === verification.sentTarget
  // 발송 후에는 이메일을 바꾼 경우에만 인증하기로 새 세션을 연다.
  const canAuthenticate =
    isSent && isEmailValid && !isSameAsSent && emailError !== EMAIL_TAKEN_ERROR
  const canSubmit = isSent
    ? verification.canVerify
    : email !== "" && emailError !== EMAIL_TAKEN_ERROR

  const showApiError = (error: unknown) => {
    showServerError(error instanceof ApiError ? error.message : undefined)
  }

  /** 최초 발송 또는 이메일 변경 후 새 인증 세션 시작 */
  const sendCode = async (targetEmail: string) => {
    try {
      await verification.send(targetEmail, async (sendTo) => {
        const result = await sendRegisterEmailCode(sendTo)
        setEmailVerificationId(result.emailVerificationId)
      })
    } catch (error) {
      if (isAuthError(error, "EMAIL_TAKEN")) {
        setEmailError(EMAIL_TAKEN_ERROR)
      } else {
        showApiError(error)
      }
    }
  }

  /** 같은 이메일·같은 ID로만 재전송. 저장된 이메일/ID는 바꾸지 않는다. */
  const resendCode = async () => {
    const sentTarget = verification.sentTarget
    if (emailVerificationId === null || sentTarget === null) {
      showServerError()
      return
    }
    try {
      await verification.send(sentTarget, async () => {
        await resendRegisterEmailCode(emailVerificationId)
      })
    } catch (error) {
      showApiError(error)
    }
  }

  const verify = async () => {
    if (emailVerificationId === null) {
      showServerError()
      return
    }
    try {
      const result = await verification.verify((code) =>
        verifyRegisterEmailCode(emailVerificationId, code),
      )
      onVerified({
        email,
        emailVerificationToken: result.emailVerificationToken,
      })
    } catch (error) {
      if (!isAuthError(error, "CODE_MISMATCH")) showApiError(error)
    }
  }

  const validateEmail = () => {
    if (email !== "" && !isEmailValid) setEmailError(EMAIL_FORMAT_ERROR)
    return isEmailValid
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSent) {
      void verify()
      return
    }
    if (validateEmail()) void sendCode(email)
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-10"
    >
      <div className="flex w-full flex-col gap-4">
        <div className="flex min-h-[99px] items-start gap-1.5">
          <TextFieldBox
            label="이메일"
            placeholder="이메일을 적어주세요"
            clearable={!isSent}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              setEmailError(null)
            }}
            onBlur={validateEmail}
            invalid={emailError !== null}
            errorMessage={emailError}
            className="flex-1"
          />
          {isSent && (
            <Button
              type="button"
              variant="weak"
              color={canAuthenticate ? "brand" : "neutral"}
              size="md"
              disabled={!canAuthenticate}
              isLoading={verification.pendingAction === "send"}
              onClick={() => void sendCode(email)}
              className="mt-[27px] shrink-0"
            >
              인증하기
            </Button>
          )}
        </div>
        {isSent && (
          <VerificationCodeField
            label="인증 번호"
            placeholder="숫자 6자리"
            clearable={false}
            value={verification.code}
            onChange={(event) => verification.changeCode(event.target.value)}
            timer={verification.timer}
            invalid={verification.codeError !== null}
            errorMessage={verification.codeError}
            info={
              <TextInfoButton onClick={() => setIsHelpOpen(true)}>
                인증 메일이 안 왔나요?
              </TextInfoButton>
            }
          />
        )}
      </div>
      <Button
        type="submit"
        variant={canSubmit ? "fill" : "weak"}
        color="brand"
        size="md"
        className="w-full"
        disabled={!canSubmit}
        isLoading={
          verification.pendingAction === "verify" ||
          (!isSent && verification.pendingAction === "send")
        }
      >
        다음
      </Button>
      <EmailCodeHelpDialog
        open={isHelpOpen}
        onOpenChange={setIsHelpOpen}
        onResend={() => void resendCode()}
      />
    </form>
  )
}
