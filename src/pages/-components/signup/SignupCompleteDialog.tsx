import { Button, Dimmed } from "@umc-product/react"
import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"

type SignupCompleteDialogProps = {
  open: boolean
  onConfirm: () => void
}

/**
 * Figma Web/Dialog (Button Style=Fill, CTA 1개).
 * DS `Dialog`는 cancel 없이 confirm만 있으면 TextButton(weak)로 렌더되어
 * Figma Fill brand 「로그인하기」와 달라, 동일 dialog 토큰 + `Button` fill로 맞춘다.
 */
export function SignupCompleteDialog({
  open,
  onConfirm,
}: SignupCompleteDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    const focusConfirmButton = () => {
      dialogRef.current?.querySelector<HTMLElement>("button")?.focus()
    }
    focusConfirmButton()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onConfirm()
        return
      }
      if (event.key === "Tab") {
        event.preventDefault()
        focusConfirmButton()
      }
    }
    window.addEventListener("keydown", onKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKeyDown)
      previousFocus?.focus()
    }
  }, [open, onConfirm])

  if (!open || typeof document === "undefined") {
    return null
  }

  return createPortal(
    <>
      <Dimmed
        intensity="weak"
        className="umc-dialog__backdrop"
        onClick={onConfirm}
      />
      <div className="umc-dialog__viewport">
        <div
          ref={dialogRef}
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="signup-complete-title"
          aria-describedby="signup-complete-description"
          className="umc-dialog__popup"
          data-color="brand"
          data-button-style="fill"
        >
          <div className="umc-dialog__text">
            <div className="umc-dialog__heading">
              <h2 id="signup-complete-title" className="umc-dialog__title">
                가입이 완료됐어요
              </h2>
            </div>
            <p
              id="signup-complete-description"
              className="umc-dialog__description"
            >
              이제 UMC의 다양한 서비스를 이용할 수 있어요.
            </p>
          </div>
          <div
            className="umc-dialog__actions"
            data-variant="fill"
            data-color="brand"
          >
            <Button variant="fill" color="brand" size="xs" onClick={onConfirm}>
              로그인하기
            </Button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  )
}
