import { useEffect, useRef, useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/hooks/useAuth'

export const Route = createFileRoute('/auth/emailVerify')({
  component: EmailVerifyPage,
  validateSearch: (search: Record<string, unknown>) => ({
    email: (search.email as string) || '',
  }),
})

function EmailVerifyPage() {
  const { email } = Route.useSearch()
  const navigate = useNavigate()
  const { verifyOtp, verifyOtpMutation, resendOtp, resendOtpMutation } = useAuth()
  
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [resendCooldown, setResendCooldown] = useState(0)
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  // If no email provided, redirect to login
  useEffect(() => {
    if (!email) {
      navigate({ to: '/auth/login' })
    }
  }, [email, navigate])

  // Handle resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [resendCooldown])

  const handleOtpChange = (index: number, value: string) => {
    // Only allow digits
    if (value && !/^\d$/.test(value)) return

    const newOtp = [...otp]
    newOtp[index] = value
    setOtp(newOtp)
    setError(null)

    // Auto-focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    // Handle backspace
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (pastedData) {
      const newOtp = [...otp]
      for (let i = 0; i < pastedData.length; i++) {
        newOtp[i] = pastedData[i]
      }
      setOtp(newOtp)
      // Focus the next empty input or the last one
      const nextEmptyIndex = newOtp.findIndex(v => !v)
      inputRefs.current[nextEmptyIndex === -1 ? 5 : nextEmptyIndex]?.focus()
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const otpCode = otp.join('')
    
    if (otpCode.length !== 6) {
      setError('Please enter the complete 6-digit code')
      return
    }

    setError(null)
    try {
      await verifyOtp({ email, token: otpCode })
      // Navigation handled by the mutation's onSuccess
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message || err?.message || 'Verification failed'
      setError(errorMessage)
      // Clear OTP on error
      setOtp(['', '', '', '', '', ''])
      inputRefs.current[0]?.focus()
    }
  }

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return
    
    setError(null)
    setSuccessMessage(null)
    
    try {
      const response = await resendOtp(email)
      setSuccessMessage(response.message)
      setResendCooldown(60) // 60 second cooldown
      // Clear current OTP
      setOtp(['', '', '', '', '', ''])
      inputRefs.current[0]?.focus()
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message || err?.message || 'Failed to resend OTP'
      setError(errorMessage)
    }
  }

  if (!email) {
    return null
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm">
        <form onSubmit={handleSubmit} className="flex flex-col gap-6 text-foreground">
          <div className="flex flex-col items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-chart-4/10">
              <svg
                className="h-8 w-8 text-chart-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-center">
              Verify your email
            </h1>
            <div className="space-y-2 text-center">
              <p className="text-sm text-muted-foreground">
                We've sent a 6-digit verification code to
              </p>
              <p className="text-sm font-medium text-foreground">
                {email}
              </p>
            </div>
          </div>

          {/* OTP Input */}
          <div className="flex justify-center gap-2">
            {otp.map((digit, index) => (
              <Input
                key={index}
                ref={(el) => { inputRefs.current[index] = el }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleOtpChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={index === 0 ? handlePaste : undefined}
                className="w-12 h-12 text-center text-xl font-semibold"
                autoFocus={index === 0}
              />
            ))}
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20">
              <p className="text-sm text-destructive text-center">{error}</p>
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div className="p-3 rounded-md bg-green-500/10 border border-green-500/20">
              <p className="text-sm text-green-600 dark:text-green-400 text-center">{successMessage}</p>
            </div>
          )}

          <Button 
            type="submit" 
            className="w-full bg-chart-4 text-secondary-foreground hover:bg-chart-4/80" 
            size="lg"
            disabled={verifyOtpMutation.isPending || otp.join('').length !== 6}
          >
            {verifyOtpMutation.isPending ? (
              <div className="flex items-center gap-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Verifying...
              </div>
            ) : (
              'Verify Email'
            )}
          </Button>

          {/* Resend OTP */}
          <div className="text-center text-sm text-muted-foreground">
            Didn't receive the code?{' '}
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resendCooldown > 0 || resendOtpMutation.isPending}
              className="text-foreground underline underline-offset-4 hover:text-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {resendOtpMutation.isPending ? (
                'Sending...'
              ) : resendCooldown > 0 ? (
                `Resend in ${resendCooldown}s`
              ) : (
                'Resend code'
              )}
            </button>
          </div>

          <div className="pt-2">
            <Link to="/auth/login" className="block">
              <Button 
                type="button"
                variant="outline"
                className="w-full" 
                size="lg"
              >
                Back to Login
              </Button>
            </Link>
          </div>
        </form>
      </div>
    </div>
  )
}
