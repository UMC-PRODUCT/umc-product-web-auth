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
  const [emailVerificationId, setEmailVerificationId] = useState<number | null>(
    null,
  )
  const verification = useCodeVerification(email)

  const isEmailValid = isValidEmail(email)
  const canSend = isEmailValid && verification.needsNewCode
  const canGoNext = name.trim() !== "" && verification.canVerify
  const codeUnlocked = verification.sentTarget === email

  const showApiError = (error: unknown) => {
    showServerError(error instanceof ApiError ? error.message : undefined)
  }

  const sendCode = async (targetEmail: string) => {
    try {
      await verification.send(targetEmail, async (sendTo) => {
        const result = await sendPasswordResetCode(sendTo)
        setEmailVerificationId(result.emailVerificationId)
      })
    } catch (error) {
      showApiError(error)
    }
  }

  const resendCode = async () => {
    const targetEmail = verification.sentTarget ?? email
    if (emailVerificationId === null || targetEmail !== email) {
      await sendCode(email)
      return
    }
    try {
      await verification.send(targetEmail, async () => {
        await resendPasswordResetCode(emailVerificationId)
      })
    } catch (error) {
      showApiError(error)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (emailVerificationId === null) {
      showServerError()
      return
    }
    try {
      const result = await verification.verify((code) =>
        verifyPasswordResetCode(emailVerificationId, code),
      )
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
      onSubmit={handleSubmit}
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
              setEmail(event.target.value)
              setHasEmailError(false)
              setEmailVerificationId(null)
              verification.reset()
            }}
            onBlur={() => setHasEmailError(email !== "" && !isEmailValid)}
            invalid={hasEmailError}
            errorMessage={hasEmailError ? EMAIL_FORMAT_ERROR : undefined}
            className="flex-1"
          />
          <Button
            type="button"
            variant="weak"
            color={canSend ? "brand" : "neutral"}
            size="md"
            disabled={!canSend}
            isLoading={verification.pendingAction === "send"}
            onClick={() => sendCode(email)}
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
              <TextInfoButton onClick={() => setIsHelpOpen(true)}>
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
        resendDisabled={verification.pendingAction === "send"}
      />
    </form>
  )
}
