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
  // 서버 인증 세션 ID. sentTarget(발송한 이메일)과 항상 같은 발송을 가리켜야 한다.
  // 입력란만 수정할 때는 지우지 않는다. 새 발송 성공 시에만 갱신한다.
  const [emailVerificationId, setEmailVerificationId] = useState<number | null>(
    null,
  )
  const verification = useCodeVerification(email)

  const isSent = verification.sentTarget !== null
  const isEmailValid = isValidEmail(email)
  const isSameAsSent =
    verification.sentTarget !== null && email === verification.sentTarget
  const isSending = verification.pendingAction === "send"

  /**
   * 인증하기 버튼 활성 조건
   * - 이미 한 번 이상 발송된 뒤에만 노출·판정한다.
   * - 이메일 형식이 유효하고, 기가입(EMAIL_TAKEN) 에러가 아니어야 한다.
   * - 이메일을 발송 주소와 다르게 바꾼 경우: 즉시 활성 → 누르면 새 발송(send).
   * - 이메일이 발송 주소와 같은 경우: needsNewCode 일 때만 활성 → 누르면 재전송(resend).
   *   needsNewCode = 재전송 쿨다운(3분) 만료 또는 인증번호 타이머(10분) 만료.
   */
  const canAuthenticate =
    isSent &&
    isEmailValid &&
    emailError !== EMAIL_TAKEN_ERROR &&
    (!isSameAsSent || verification.needsNewCode)

  /**
   * 다음 버튼 활성 조건
   * - 발송 전: 이메일이 비어 있지 않고 기가입 에러가 아니면 활성 → 최초 발송.
   * - 발송 후: 입력 이메일이 sentTarget과 같고, 6자리 코드·타이머가 유효할 때만 활성 → 검증.
   *   새 발송·재전송이 진행 중이면 막는다. 끝나면 sentTarget·ID가 바뀔 수 있다.
   */
  const canSubmit = isSent
    ? verification.canVerify && !isSending
    : email !== "" && emailError !== EMAIL_TAKEN_ERROR

  const showApiError = (error: unknown) => {
    showServerError(error instanceof ApiError ? error.message : undefined)
  }

  /** 최초 발송 또는 이메일 변경 후 새 인증 세션. sentTarget·emailVerificationId를 함께 갱신한다. */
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
        await resendRegisterEmailCode(emailVerificationId)
      })
    } catch (error) {
      showApiError(error)
    }
  }

  /** 인증하기: 같은 이메일이면 재전송, 다른 이메일이면 새 발송. */
  const handleAuthenticate = () => {
    if (isSameAsSent) void resendCode()
    else void sendCode(email)
  }

  const verify = async () => {
    if (!canSubmit) return
    if (emailVerificationId === null) {
      showServerError()
      return
    }
    try {
      const result = await verification.verify((code) =>
        verifyRegisterEmailCode(emailVerificationId, code),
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

  const validateEmail = () => {
    if (email !== "" && !isEmailValid) setEmailError(EMAIL_FORMAT_ERROR)
    return isEmailValid
  }

  /** 발송 전이면 최초 발송, 발송 후면 코드 검증. */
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
              // 입력만 바꿀 때는 emailVerificationId를 유지한다.
              // 원래 발송 주소로 되돌리면 기존 코드·ID로 검증할 수 있다.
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
              onClick={handleAuthenticate}
              className="mt-[27px] shrink-0"
            >
              인증하기
            </Button>
          )}
        </div>
        {isSent && (
          // 입력 이메일이 발송 주소와 다르면 잠근다. 원래 주소로 되돌리면 다시 열린다.
          <VerificationCodeField
            label="인증 번호"
            placeholder="숫자 6자리"
            clearable={false}
            disabled={!isSameAsSent}
            value={verification.code}
            onChange={(event) => verification.changeCode(event.target.value)}
            timer={isSameAsSent ? verification.timer : undefined}
            invalid={isSameAsSent && verification.codeError !== null}
            errorMessage={isSameAsSent ? verification.codeError : undefined}
            info={
              isSameAsSent && (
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
        resendDisabled={isSending}
      />
    </form>
  )
}
