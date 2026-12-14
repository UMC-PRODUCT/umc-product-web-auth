import { CheckCircleIcon } from "@umc-product/icons"
import { useToast } from "@umc-product/react"
import { useCallback } from "react"

import { SERVER_ERROR_MESSAGE } from "@/lib/messages"

export function useServerErrorToast() {
  const toast = useToast()
  return useCallback(
    (message?: string) =>
      toast.show({
        message: message ?? SERVER_ERROR_MESSAGE,
        color: "error",
        icon: <CheckCircleIcon />,
      }),
    [toast],
  )
}
