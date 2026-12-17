import { Dialog } from "@umc-product/react"

type EmailCodeHelpDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onResend: () => void
  /**
   * 인증 메일 발송 요청이 진행 중일 때 true.
   * 새 발송과 도움말 재전송이 동시에 돌면 sentTarget과 emailVerificationId가
   * 어긋날 수 있어, 이 동안에는 「다시 보내기」를 숨기고 「닫기」만 둔다.
   */
  resendDisabled?: boolean
}

export function EmailCodeHelpDialog({
  open,
  onOpenChange,
  onResend,
  resendDisabled = false,
}: EmailCodeHelpDialogProps) {
  const description = (
    <>
      인증 메일이 스팸 메일함에 있을 수 있어요.
      <br />
      확인한 뒤에도 메일이 없다면 다시 보내기를 눌러 주세요.
    </>
  )

  // 발송 중: 재전송 CTA를 제거해 레이스를 막는다.
  if (resendDisabled) {
    return (
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        title="인증 메일이 안 왔나요?"
        description={description}
        confirmLabel="닫기"
      />
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="인증 메일이 안 왔나요?"
      description={description}
      cancelLabel="닫기"
      confirmLabel="다시 보내기"
      onConfirm={onResend}
    />
  )
}
