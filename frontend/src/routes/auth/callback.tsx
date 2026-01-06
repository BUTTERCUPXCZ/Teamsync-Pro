import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useAuth } from '@/hooks/useAuth'

export const Route = createFileRoute('/auth/callback')({
  component: CallbackPage,
  validateSearch: (search: Record<string, unknown>) => ({
    code: (search.code as string) || '',
  }),
})

function CallbackPage() {
  const navigate = useNavigate()
  const { handleOAuthCallback } = useAuth()
  const { code } = Route.useSearch()

  useEffect(() => {
    if (code) {
      handleOAuthCallback(code)
        .then(() => {
          // Redirect handled by the mutation in useAuth
        })
        .catch((error) => {
          console.error('OAuth callback failed:', error)
          navigate({ to: '/auth/login' })
        })
    } else {
      navigate({ to: '/auth/login' })
    }
  }, [code, handleOAuthCallback, navigate])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-muted border-t-primary"></div>
          <h1 className="text-xl font-semibold text-foreground">
            Completing sign in...
          </h1>
          <p className="text-sm text-muted-foreground">
            Please wait while we set up your account
          </p>
        </div>
      </div>
    </div>
  )
}
