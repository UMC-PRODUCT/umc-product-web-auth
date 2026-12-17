import { AuthError } from "./authStub"
import { ApiError, apiRequest } from "./http"

export type SignupTermType = "SERVICE" | "PRIVACY" | "MARKETING" | "LOCATION"

export type SignupTerm = {
  termsId: number
  type: SignupTermType
  typeDescription: string
  link: string | null
  isMandatory: boolean
}

export type TermAgreement = {
  termsId: number
  isAgreed: boolean
}

export type RegisterByEmailInput = {
  rawPassword: string
  name: string
  nickname: string
  emailVerificationToken: string
  schoolId: number
  termsAgreements: TermAgreement[]
}

export type RegisterByEmailResult = {
  memberId: number
  accessToken?: string
  refreshToken?: string
}

type SendEmailVerificationResponse = {
  // OpenAPI는 int64지만 실제 응답은 문자열로 내려오는 경우가 있다.
  emailVerificationId?: number | string
}

function readEmailVerificationId(value: unknown) {
  const id = Number(value)
  if (!Number.isFinite(id)) {
    throw new ApiError("이메일 인증 ID를 받지 못했습니다.", 500)
  }
  return id
}

type CompleteEmailVerificationResponse = {
  emailVerificationToken?: string
}

type EmailAvailabilityResponse = {
  email?: string
  available?: boolean
}

type NicknameAvailabilityResponse = {
  available?: boolean
}

type ActiveTermsResponse = {
  terms?: Array<{
    id?: number | string
    type?: string
    typeDescription?: string
    link?: string
    isMandatory?: boolean
  }>
}

type RegisterResponse = {
  memberId?: number | string
  accessToken?: string
  refreshToken?: string
}

const SIGNUP_TERM_ORDER: SignupTermType[] = [
  "SERVICE",
  "PRIVACY",
  "MARKETING",
  "LOCATION",
]

const SIGNUP_TERM_TYPES = new Set<string>(SIGNUP_TERM_ORDER)

export async function assertEmailAvailable(email: string) {
  const result = await apiRequest<EmailAvailabilityResponse>(
    `/api/v1/auth/email/availability?email=${encodeURIComponent(email)}`,
    { method: "GET" },
  )
  if (result.available === false) {
    throw new AuthError("EMAIL_TAKEN")
  }
}

export async function sendRegisterEmailCode(email: string) {
  await assertEmailAvailable(email)
  const result = await apiRequest<SendEmailVerificationResponse>(
    "/api/v1/auth/email-verification",
    {
      body: JSON.stringify({
        email,
        purpose: "REGISTER",
      }),
      method: "POST",
    },
  )
  return {
    emailVerificationId: readEmailVerificationId(result.emailVerificationId),
  }
}

export function resendRegisterEmailCode(emailVerificationId: number) {
  return apiRequest<void>("/api/v1/auth/email-verification/resend", {
    body: JSON.stringify({ emailVerificationId }),
    method: "POST",
  })
}

export async function verifyRegisterEmailCode(
  emailVerificationId: number,
  verificationCode: string,
) {
  try {
    const result = await apiRequest<CompleteEmailVerificationResponse>(
      "/api/v1/auth/email-verification/code",
      {
        body: JSON.stringify({
          emailVerificationId,
          verificationCode,
        }),
        method: "POST",
      },
    )
    if (!result.emailVerificationToken) {
      throw new ApiError("이메일 인증 토큰을 받지 못했습니다.", 500)
    }
    return { emailVerificationToken: result.emailVerificationToken }
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      throw new AuthError("CODE_MISMATCH")
    }
    throw error
  }
}

export async function checkNicknameAvailability(input: {
  schoolId: number
  nickname: string
}) {
  const params = new URLSearchParams({
    schoolId: String(input.schoolId),
    nickname: input.nickname,
  })
  const result = await apiRequest<NicknameAvailabilityResponse>(
    `/api/v1/member/nicknames/availability?${params.toString()}`,
    { method: "GET" },
  )
  if (result.available !== true) {
    throw new AuthError("NICKNAME_TAKEN")
  }
}

let activeTermsCache: SignupTerm[] | null = null
let activeTermsRequest: Promise<SignupTerm[]> | null = null

/** 이미 받아 둔 약관. 아직 없으면 null. */
export function peekActiveTerms() {
  return activeTermsCache
}

/** 약관을 한 번만 요청하고, 이후에는 캐시를 재사용한다. 실패하면 다음 호출에서 다시 요청한다. */
export function listActiveTerms() {
  if (activeTermsCache) return Promise.resolve(activeTermsCache)
  if (!activeTermsRequest) {
    activeTermsRequest = fetchActiveTerms()
      .then((terms) => {
        activeTermsCache = terms
        return terms
      })
      .catch((error) => {
        activeTermsRequest = null
        throw error
      })
  }
  return activeTermsRequest
}

async function fetchActiveTerms(): Promise<SignupTerm[]> {
  const result = await apiRequest<ActiveTermsResponse>("/api/v1/terms", {
    method: "GET",
  })
  const terms = (result.terms ?? []).flatMap((term) => {
    const termsId = Number(term.id)
    if (!Number.isFinite(termsId) || typeof term.type !== "string") return []
    if (!SIGNUP_TERM_TYPES.has(term.type)) return []
    return [
      {
        termsId,
        type: term.type as SignupTermType,
        typeDescription:
          typeof term.typeDescription === "string" ? term.typeDescription : "",
        link: typeof term.link === "string" ? term.link : null,
        isMandatory: term.isMandatory === true,
      } satisfies SignupTerm,
    ]
  })

  return SIGNUP_TERM_ORDER.flatMap((type) => {
    const match = terms.find((term) => term.type === type)
    return match ? [match] : []
  })
}

export async function registerByEmail(
  input: RegisterByEmailInput,
): Promise<RegisterByEmailResult> {
  const result = await apiRequest<RegisterResponse>(
    "/api/v1/member/register/email",
    {
      body: JSON.stringify({
        rawPassword: input.rawPassword,
        name: input.name,
        nickname: input.nickname,
        emailVerificationToken: input.emailVerificationToken,
        schoolId: input.schoolId,
        termsAgreements: input.termsAgreements,
      }),
      method: "POST",
    },
  )
  const memberId = Number(result.memberId)
  if (!Number.isFinite(memberId)) {
    throw new ApiError("회원가입 결과가 올바르지 않습니다.", 500)
  }
  return {
    memberId,
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
  }
}
