import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { TextButton } from "@umc-product/react"
import { useState } from "react"

import { EmailStep } from "./-components/signup/EmailStep"
import { PasswordStep } from "./-components/signup/PasswordStep"

export const Route = createFileRoute("/signup")({
  component: SignupPage,
})

type SignupStep = "email" | "password"

function SignupPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<SignupStep>("email")
  const [email, setEmail] = useState("")

  return (
    <section className="flex w-full max-w-[400px] flex-col items-center gap-10 pt-8 pb-[120px]">
      <h1 className="text-heading-1-semibold text-neutral-default-900">
        회원가입
      </h1>
      <div className="flex w-full flex-col items-center gap-3.5">
        {step === "email" && (
          <EmailStep
            defaultEmail={email}
            onVerified={(verifiedEmail) => {
              setEmail(verifiedEmail)
              setStep("password")
            }}
          />
        )}
        {step === "password" && (
          <PasswordStep
            email={email}
            onDone={() => {
              // TODO: register/email 연동 후 로그인으로 이동
              void navigate({ to: "/login" })
            }}
          />
        )}
        <TextButton
          color="neutral"
          size="xs"
          onClick={() => navigate({ to: "/login" })}
        >
          이미 계정이 있어요
        </TextButton>
      </div>
    </section>
  )
}
