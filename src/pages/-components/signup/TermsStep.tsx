import { Button, CheckButton, Checkbox, Divider } from "@umc-product/react"
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react"

import { ApiError } from "@/api/http"
import {
  listActiveTerms,
  peekActiveTerms,
  registerByEmail,
  type SignupTerm,
} from "@/api/signup"
import { useServerErrorToast } from "@/lib/useServerErrorToast"

import { type SignupProfile } from "./ProfileStep"
import { SignupCompleteDialog } from "./SignupCompleteDialog"

type TermsStepProps = {
  profile: SignupProfile
  password: string
  emailVerificationToken: string
  /**
   * 가입 요청이 시작되면 true, 실패하면 false로 알린다. 성공하면 계정이 이미 생성된 것이므로
   * true를 유지한다. 부모는 이 값으로 "이전" 버튼을 막아 요청 중·완료 후 TermsStep이
   * 언마운트되어 완료 Dialog를 놓치지 않게 한다.
   */
  onRegisteringChange: (registering: boolean) => void
  onDone: () => void
}

function toInitialAgreements(terms: SignupTerm[]) {
  return Object.fromEntries(terms.map((term) => [term.termsId, false]))
}

const TERM_LABELS: Record<SignupTerm["type"], string> = {
  SERVICE: "서비스 이용약관 동의",
  PRIVACY: "개인정보 처리 방침 동의",
  MARKETING: "마케팅 정보 수신 동의",
  LOCATION: "위치정보 이용 동의",
}

export function TermsStep({
  profile,
  password,
  emailVerificationToken,
  onRegisteringChange,
  onDone,
}: TermsStepProps) {
  const showServerError = useServerErrorToast()
  // 프로필 단계에서 미리 받아 둔 약관이 있으면 첫 렌더부터 바로 그린다.
  const [terms, setTerms] = useState<SignupTerm[]>(
    () => peekActiveTerms() ?? [],
  )
  const [agreements, setAgreements] = useState<Record<number, boolean>>(() =>
    toInitialAgreements(peekActiveTerms() ?? []),
  )
  const [isLoadingTerms, setIsLoadingTerms] = useState(
    () => peekActiveTerms() === null,
  )
  const [termsLoadFailed, setTermsLoadFailed] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCompleteOpen, setIsCompleteOpen] = useState(false)
  const isMountedRef = useRef(true)

  // 최초 진입과 "다시 불러오기"에서 함께 쓴다. 언마운트 뒤에 도착한 응답은 무시한다.
  const loadTerms = useCallback(() => {
    // 실패 상태는 성공했을 때만 해제한다. 재시도 중에도 "다시 불러오기" 버튼이 로딩으로 남게 하기 위함.
    setIsLoadingTerms(true)
    listActiveTerms()
      .then((activeTerms) => {
        if (!isMountedRef.current) return
        setTermsLoadFailed(false)
        setTerms(activeTerms)
        setAgreements(toInitialAgreements(activeTerms))
      })
      .catch((error) => {
        if (!isMountedRef.current) return
        setTermsLoadFailed(true)
        showServerError(error instanceof ApiError ? error.message : undefined)
      })
      .finally(() => {
        if (isMountedRef.current) setIsLoadingTerms(false)
      })
  }, [showServerError])

  useEffect(() => {
    isMountedRef.current = true
    if (peekActiveTerms() === null) loadTerms()
    return () => {
      isMountedRef.current = false
    }
  }, [loadTerms])

  const requiredTerms = terms.filter((term) => term.isMandatory)
  const requiredAgreed = requiredTerms.every(
    (term) => agreements[term.termsId] === true,
  )
  const allAgreed =
    terms.length > 0 && terms.every((term) => agreements[term.termsId] === true)
  // 빈 목록이면 requiredAgreed가 항상 참이 되므로, 약관을 정상적으로 받은 경우에만 제출을 허용한다.
  const canSubmit = !isLoadingTerms && terms.length > 0 && requiredAgreed

  const setAll = (checked: boolean) => {
    setAgreements(
      Object.fromEntries(terms.map((term) => [term.termsId, checked])),
    )
  }

  const setOne = (termsId: number, checked: boolean) => {
    setAgreements((prev) => ({ ...prev, [termsId]: checked }))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canSubmit || isSubmitting) return
    setIsSubmitting(true)
    onRegisteringChange(true)
    try {
      await registerByEmail({
        rawPassword: password,
        name: profile.name,
        nickname: profile.nickname,
        emailVerificationToken,
        schoolId: Number(profile.schoolId),
        termsAgreements: terms.map((term) => ({
          termsId: term.termsId,
          isAgreed: agreements[term.termsId] === true,
        })),
      })
      setIsCompleteOpen(true)
    } catch (error) {
      onRegisteringChange(false)
      showServerError(error instanceof ApiError ? error.message : undefined)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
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
              disabled={isLoadingTerms || terms.length === 0}
            >
              <span className="text-neutral-default-900 text-title-3-medium">
                모두 동의합니다.
              </span>
            </Checkbox>
            <Divider />
            {termsLoadFailed && (
              <p
                role="alert"
                className="text-body-1-regular text-neutral-medium-600"
              >
                약관을 불러오지 못했어요. 다시 시도해 주세요.
              </p>
            )}
            <div className="flex flex-col gap-3">
              {terms.map((term) => {
                const label = `(${term.isMandatory ? "필수" : "선택"}) ${
                  TERM_LABELS[term.type] || term.typeDescription || term.type
                }`
                return (
                  <div key={term.termsId} className="flex items-center gap-2">
                    <CheckButton
                      checked={agreements[term.termsId] === true}
                      onCheckedChange={(checked) =>
                        setOne(term.termsId, checked)
                      }
                      aria-label={label}
                    />
                    {term.link ? (
                      <a
                        href={term.link}
                        target="_blank"
                        rel="noreferrer"
                        className="text-left text-body-1-regular text-neutral-medium-600 underline-offset-2 hover:underline"
                        onClick={(event) => event.stopPropagation()}
                      >
                        {label}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="text-left text-body-1-regular text-neutral-medium-600"
                        onClick={() =>
                          setOne(
                            term.termsId,
                            !(agreements[term.termsId] === true),
                          )
                        }
                      >
                        {label}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {termsLoadFailed ? (
          <Button
            type="button"
            variant="fill"
            color="brand"
            size="md"
            className="w-full"
            onClick={loadTerms}
            isLoading={isLoadingTerms}
          >
            약관 다시 불러오기
          </Button>
        ) : (
          <Button
            type="submit"
            variant={canSubmit ? "fill" : "weak"}
            color="brand"
            size="md"
            className="w-full"
            disabled={!canSubmit}
            isLoading={isSubmitting}
          >
            동의하고 시작하기
          </Button>
        )}
      </form>

      <SignupCompleteDialog open={isCompleteOpen} onConfirm={onDone} />
    </>
  )
}
