import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { ChevronLeftIcon } from "@umc-product/icons"
import { Button, TextButton } from "@umc-product/react"
import { useState } from "react"

import { EmailStep } from "./-components/signup/EmailStep"
import { PasswordStep } from "./-components/signup/PasswordStep"
import {
  ProfileStep,
  type SignupProfile,
} from "./-components/signup/ProfileStep"
import { TermsStep } from "./-components/signup/TermsStep"

export const Route = createFileRoute("/signup")({
  component: SignupPage,
})

type SignupStep = "email" | "password" | "profile" | "terms"

const STEP_TITLE: Record<SignupStep, string> = {
  email: "회원가입",
  password: "회원가입",
  profile: "회원가입",
  terms: "계정 확인 및 약관 동의",
}

function SignupPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<SignupStep>("email")
  const [email, setEmail] = useState("")
  const [emailVerificationToken, setEmailVerificationToken] = useState("")
  const [password, setPassword] = useState("")
  const [profile, setProfile] = useState<SignupProfile | null>(null)
  // 가입 요청 중이거나 가입이 끝난 뒤에는 이전 단계로 돌아가지 못하게 한다.
  const [isRegistering, setIsRegistering] = useState(false)

  const showLoginLink = step === "email" || step === "password"

  const handleBack = () => {
    if (step === "email") void navigate({ to: "/login" })
    else if (step === "password") setStep("email")
    else if (step === "profile") setStep("password")
    else if (step === "terms") setStep("profile")
  }

  return (
    <>
      <Button
        type="button"
        variant="weak"
        color="white"
        size="md"
        leadingIcon={<ChevronLeftIcon size={16} />}
        onClick={handleBack}
        disabled={isRegistering}
        className="absolute top-10 left-8 z-10"
      >
        이전
      </Button>
      <section className="flex w-full max-w-[400px] flex-col items-center gap-10 pt-8 pb-[120px]">
        <h1 className="text-center text-heading-1-semibold text-neutral-default-900">
          {STEP_TITLE[step]}
        </h1>
        <div className="flex w-full flex-col items-center gap-3.5">
          {step === "email" && (
            <EmailStep
              defaultEmail={email}
              onVerified={({
                email: verifiedEmail,
                emailVerificationToken: token,
              }) => {
                setEmail(verifiedEmail)
                setEmailVerificationToken(token)
                setStep("password")
              }}
            />
          )}
          {step === "password" && (
            <PasswordStep
              email={email}
              defaultPassword={password}
              onDone={(nextPassword) => {
                setPassword(nextPassword)
                setStep("profile")
              }}
            />
          )}
          {step === "profile" && (
            <ProfileStep
              defaultProfile={profile}
              onDone={(nextProfile) => {
                setProfile(nextProfile)
                setStep("terms")
              }}
            />
          )}
          {step === "terms" && profile !== null && (
            <TermsStep
              profile={profile}
              password={password}
              emailVerificationToken={emailVerificationToken}
              onRegisteringChange={setIsRegistering}
              onDone={() => {
                void navigate({ to: "/login" })
              }}
            />
          )}
          {showLoginLink && (
            <TextButton
              color="neutral"
              size="xs"
              onClick={() => navigate({ to: "/login" })}
            >
              이미 계정이 있어요
            </TextButton>
          )}
        </div>
      </section>
    </>
  )
}
