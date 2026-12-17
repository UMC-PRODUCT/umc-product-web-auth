import { useRef, useState } from "react"

import { isAuthError } from "@/api/authStub"
import { CODE_EXPIRED_ERROR, CODE_MISMATCH_ERROR } from "@/lib/messages"
import { formatMinutesSeconds, useCountdown } from "@/lib/useCountdown"
import { toDigits, VERIFICATION_CODE_LENGTH } from "@/lib/validation"

const CODE_VALID_SECONDS = 600
const RESEND_COOLDOWN_SECONDS = 180

type PendingAction = "send" | "verify"

export function useCodeVerification(target: string) {
  const codeCountdown = useCountdown()
  const resendCooldown = useCountdown()
  const [sentTarget, setSentTarget] = useState<string | null>(null)
  const [code, setCode] = useState("")
  const [hasCodeMismatch, setHasCodeMismatch] = useState(false)
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  // 렌더 사이의 연속 클릭까지 막기 위해 상태와 별도로 ref로 진행 여부를 잡는다.
  const inFlightRef = useRef(false)

  const codeError = codeCountdown.isExpired
    ? CODE_EXPIRED_ERROR
    : hasCodeMismatch
      ? CODE_MISMATCH_ERROR
      : null

  /**
   * 발송·재전송·검증은 한 번에 하나만 실행한다.
   * 겹치면 pendingAction이 덮어써지고, 늦게 끝난 요청이 발송 대상과 인증 세션 ID를 어긋나게 만든다.
   * 이미 진행 중이면 요청을 보내지 않고 undefined를 돌려준다.
   */
  const runPending = async <T>(
    action: PendingAction,
    request: () => Promise<T>,
  ): Promise<T | undefined> => {
    if (inFlightRef.current) return undefined
    inFlightRef.current = true
    setPendingAction(action)
    try {
      return await request()
    } finally {
      inFlightRef.current = false
      setPendingAction(null)
    }
  }

  const send = (
    sendTo: string,
    requestCode: (sendTo: string) => Promise<void>,
  ) =>
    runPending("send", async () => {
      await requestCode(sendTo)
      setSentTarget(sendTo)
      setCode("")
      setHasCodeMismatch(false)
      codeCountdown.start(CODE_VALID_SECONDS)
      resendCooldown.start(RESEND_COOLDOWN_SECONDS)
    })

  const verify = <T>(request: (code: string) => Promise<T>) =>
    runPending("verify", async () => {
      try {
        return await request(code)
      } catch (error) {
        if (isAuthError(error, "CODE_MISMATCH")) setHasCodeMismatch(true)
        throw error
      }
    })

  const reset = () => {
    setSentTarget(null)
    setCode("")
    setHasCodeMismatch(false)
    codeCountdown.clear()
    resendCooldown.clear()
  }

  return {
    code,
    codeError,
    sentTarget,
    pendingAction,
    timer: formatMinutesSeconds(codeCountdown.remainingSeconds),
    needsNewCode:
      target !== sentTarget ||
      codeCountdown.isExpired ||
      (sentTarget !== null && resendCooldown.isExpired),
    canVerify:
      target === sentTarget &&
      code.length === VERIFICATION_CODE_LENGTH &&
      codeError === null,
    changeCode: (value: string) => {
      setCode(toDigits(value, VERIFICATION_CODE_LENGTH))
      setHasCodeMismatch(false)
    },
    reset,
    send,
    verify,
  }
}
