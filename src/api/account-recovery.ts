import { AuthError } from "./authStub"
import { ApiError, apiRequest } from "./http"

export type School = {
  schoolId: number
  schoolName: string
}

export type LinkedProvider = "kakao" | "apple" | "google"

export type FoundAccount = {
  name: string
  nickname: string
  schoolName: string
  maskedEmail: string
  joinedOn: string
  linkedProviders: LinkedProvider[]
}

type SchoolNameListResponse = {
  schools?: Array<{
    // OpenAPI는 int64지만 실제 응답은 문자열로 내려오는 경우가 있다.
    schoolId?: number | string
    schoolName?: string
  }>
}

type MemberEmailHintInfo = {
  maskedEmail?: string
  joinedOn?: string
  linkedProviders?: Array<"GOOGLE" | "APPLE" | "KAKAO">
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

const PROVIDER_FROM_API = {
  GOOGLE: "google",
  APPLE: "apple",
  KAKAO: "kakao",
} as const satisfies Record<string, LinkedProvider>

let schoolsCache: School[] | null = null
let schoolsRequest: Promise<School[]> | null = null

function fetchSchools() {
  return apiRequest<SchoolNameListResponse>("/api/v1/schools/all", {
    method: "GET",
  }).then((result) =>
    (result.schools ?? []).flatMap((school) => {
      const schoolId = Number(school.schoolId)
      if (!Number.isFinite(schoolId) || typeof school.schoolName !== "string") {
        return []
      }
      return [{ schoolId, schoolName: school.schoolName }]
    }),
  )
}

/** 학교 목록을 한 번만 요청하고, 이후에는 캐시를 재사용한다. */
export function listSchools() {
  if (schoolsCache) return Promise.resolve(schoolsCache)
  if (!schoolsRequest) {
    schoolsRequest = fetchSchools()
      .then((schools) => {
        schoolsCache = schools
        return schools
      })
      .catch((error) => {
        schoolsRequest = null
        throw error
      })
  }
  return schoolsRequest
}

export async function findEmail(input: {
  schoolId: number
  name: string
  nickname: string
  schoolName: string
}): Promise<FoundAccount> {
  try {
    const hint = await apiRequest<MemberEmailHintInfo>(
      "/api/v1/member/email-lookup",
      {
        body: JSON.stringify({
          schoolId: input.schoolId,
          name: input.name,
          nickname: input.nickname,
        }),
        method: "POST",
      },
    )
    if (!hint.maskedEmail || !hint.joinedOn) {
      throw new ApiError("가입 이메일 조회 결과가 올바르지 않습니다.", 500)
    }
    return {
      name: input.name,
      nickname: input.nickname,
      schoolName: input.schoolName,
      maskedEmail: hint.maskedEmail,
      joinedOn: hint.joinedOn,
      linkedProviders: (hint.linkedProviders ?? []).flatMap((provider) => {
        const mapped = PROVIDER_FROM_API[provider]
        return mapped ? [mapped] : []
      }),
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      throw new AuthError("ACCOUNT_NOT_FOUND")
    }
    throw error
  }
}

export function sendPasswordResetCode(input: { name: string; email: string }) {
  return apiRequest<SendEmailVerificationResponse>(
    "/api/v1/auth/password/reset/email-verification",
    {
      body: JSON.stringify({
        name: input.name.trim(),
        email: input.email,
      }),
      method: "POST",
    },
  ).then((result) => ({
    emailVerificationId: readEmailVerificationId(result.emailVerificationId),
  }))
}

export function resendPasswordResetCode(emailVerificationId: number) {
  return apiRequest<void>("/api/v1/auth/email-verification/resend", {
    body: JSON.stringify({ emailVerificationId }),
    method: "POST",
  })
}

export async function verifyPasswordResetCode(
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

export function resetPassword(input: {
  emailVerificationToken: string
  newPassword: string
}) {
  return apiRequest<void>("/api/v1/auth/password/reset", {
    body: JSON.stringify({
      emailVerificationToken: input.emailVerificationToken,
      newPassword: input.newPassword,
    }),
    method: "PATCH",
  })
}
