import { Button, CheckButton, Checkbox, Divider } from "@umc-product/react"
import { type FormEvent, useState } from "react"

import { type SignupProfile } from "./ProfileStep"
import { SignupCompleteDialog } from "./SignupCompleteDialog"

type TermsStepProps = {
  profile: SignupProfile
  onDone: () => void
}

type TermKey = "service" | "privacy" | "marketing"

const TERMS: Array<{
  key: TermKey
  required: boolean
  label: string
}> = [
  { key: "service", required: true, label: "서비스 이용약관 동의" },
  { key: "privacy", required: true, label: "개인정보 처리 방침 동의" },
  { key: "marketing", required: false, label: "마케팅 정보 수신 동의" },
]

export function TermsStep({ profile, onDone }: TermsStepProps) {
  const [agreements, setAgreements] = useState<Record<TermKey, boolean>>({
    service: false,
    privacy: false,
    marketing: false,
  })
  const [isCompleteOpen, setIsCompleteOpen] = useState(false)

  const requiredAgreed = TERMS.filter((term) => term.required).every(
    (term) => agreements[term.key],
  )
  const allAgreed = TERMS.every((term) => agreements[term.key])

  const setAll = (checked: boolean) => {
    setAgreements({
      service: checked,
      privacy: checked,
      marketing: checked,
    })
  }

  const setOne = (key: TermKey, checked: boolean) => {
    setAgreements((prev) => ({ ...prev, [key]: checked }))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!requiredAgreed) return
    // UI only: API 연동 전이라 완료 Dialog 만 표시한다.
    setIsCompleteOpen(true)
  }

  return (
    <>
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex w-full flex-col gap-12"
      >
        <div className="flex w-full flex-col gap-8">
          <div className="flex h-[54px] w-full items-center justify-center gap-2 overflow-hidden rounded-[12px] bg-fill-primary-weaker-50 px-2 text-center">
            <span className="font-semibold text-brand-default-600 text-title-3-medium">
              {profile.nickname}
            </span>
            <span className="text-brand-default-600 text-title-2-medium">
              /
            </span>
            <span className="font-semibold text-brand-default-600 text-title-3-medium">
              {profile.name}
            </span>
            <span className="text-neutral-medium-600 text-title-3-medium">
              {profile.schoolName}
            </span>
          </div>

          <div className="flex w-full flex-col gap-4">
            <Checkbox
              color="brand"
              size="lg"
              checked={allAgreed}
              onCheckedChange={setAll}
              labelPlacement="end"
            >
              <span className="text-neutral-default-900 text-title-3-medium">
                모두 동의합니다.
              </span>
            </Checkbox>
            <Divider />
            <div className="flex flex-col gap-3">
              {TERMS.map((term) => {
                const termLabel = `(${term.required ? "필수" : "선택"}) ${term.label}`
                return (
                  <div key={term.key} className="flex items-center gap-2">
                    <CheckButton
                      checked={agreements[term.key]}
                      onCheckedChange={(checked) => setOne(term.key, checked)}
                      aria-label={termLabel}
                    />
                    <button
                      type="button"
                      className="text-left text-body-1-regular text-neutral-medium-600"
                      onClick={() => setOne(term.key, !agreements[term.key])}
                    >
                      {termLabel}
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <Button
          type="submit"
          variant={requiredAgreed ? "fill" : "weak"}
          color="brand"
          size="md"
          className="w-full"
          disabled={!requiredAgreed}
        >
          동의하고 시작하기
        </Button>
      </form>

      <SignupCompleteDialog open={isCompleteOpen} onConfirm={onDone} />
    </>
  )
}
