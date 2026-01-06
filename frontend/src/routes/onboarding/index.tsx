import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'

export const Route = createFileRoute('/onboarding/')({
  component: RouteComponent,
})

function RouteComponent() {
  const [role, setRole] = useState<string | null>(null)
  const [workFunction, setWorkFunction] = useState<string | null>(null)
  const [useCase, setUseCase] = useState<string | null>(null)

  const roles = [
    'Executive',
    'Manager',
    'Team Lead',
    'Member',
    'Student',
    'Other',
  ]

  const functions = [
    'Engineering',
    'Product Management',
    'Design',
    'Marketing',
    'Sales',
    'Operations',
    'Human Resources',
    'Finance',
    'Customer Support',
    'Other',
  ]

  const useCases = [
    'Project Management',
    'Task Tracking',
    'Team Collaboration',
    'Goal Setting',
    'Portfolio Management',
    'Process Management',
    'Personal Productivity',
    'Other',
  ]

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="space-y-8">
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold text-foreground">
              Tell us about your work
            </h1>
            <p className="text-muted-foreground text-sm">
              This will help us tailor Asana for you. We may also reach out to help you
              find the right Asana products for your team.
            </p>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="role" className="text-sm font-normal text-foreground">
                What's your role?
              </Label>
              <Select value={role} onValueChange={(value) => setRole(value || null)}>
                <SelectTrigger
                  id="role"
                  size="default"
                  className="w-full h-11 text-base bg-background border-border hover:border-ring"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="w-[--trigger-width]">
                  {roles.map((roleOption) => (
                    <SelectItem key={roleOption} value={roleOption}>
                      {roleOption}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="function" className="text-sm font-normal text-foreground">
                Which function best describes your work?
              </Label>
              <Select
                value={workFunction}
                onValueChange={(value) => setWorkFunction(value || null)}
              >
                <SelectTrigger
                  id="function"
                  size="default"
                  className="w-full h-11 text-base bg-background border-border hover:border-ring"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="w-[--trigger-width]">
                  {functions.map((func) => (
                    <SelectItem key={func} value={func}>
                      {func}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="usecase" className="text-sm font-normal text-foreground">
                What do you want to use TeamSync Pro for?
              </Label>
              <Select
                value={useCase}
                onValueChange={(value) => setUseCase(value || null)}
              >
                <SelectTrigger
                  id="usecase"
                  size="default"
                  className="w-full h-11 text-base bg-background border-border hover:border-ring"
                >
                  <SelectValue/>
                </SelectTrigger>
                <SelectContent className="w-[--trigger-width]">
                  {useCases.map((use) => (
                    <SelectItem key={use} value={use}>
                      {use}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div>
              <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90 mt-4" size="lg">
                Next
              </Button>
              </div>
            </div>
          </div>
        </div>
      </div> 
    </div>
  )
}
