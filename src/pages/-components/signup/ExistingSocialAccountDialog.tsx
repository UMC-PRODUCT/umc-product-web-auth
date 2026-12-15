import { Dialog } from "@umc-product/react"

import { type OAuthProvider } from "@/pages/-components/OAuthButton"

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
  kakao: "카카오",
  apple: "Apple",
  google: "Google",
}

type ExistingSocialAccountDialogProps = {
  open: boolean
  provider: OAuthProvider
  onGoToLogin: () => void
  onLinkAccount: () => void
}

export function ExistingSocialAccountDialog({
  open,
  provider,
  onGoToLogin,
  onLinkAccount,
}: ExistingSocialAccountDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onGoToLogin()
      }}
      title={`이미 ${PROVIDER_LABELS[provider]}로 가입한 계정이 있어요`}
      description="UMC 계정을 연결해 함께 사용할까요?"
      cancelLabel="로그인 화면으로"
      confirmLabel="계정 연결하기"
      onCancel={onGoToLogin}
      onConfirm={onLinkAccount}
    />
  )
}
