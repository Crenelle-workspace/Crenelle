import { z } from 'zod'

export const signupSchema = z.object({
  email: z.string().email('INVALID_EMAIL_ADDRESS'),
  password: z
    .string()
    .min(8, 'PASSWORD_MIN_8_CHARACTERS')
    .regex(/[A-Z]/, 'PASSWORD_NEED_UPPERCASE')
    .regex(/[a-z]/, 'PASSWORD_NEED_LOWERCASE')
    .regex(/[0-9]/, 'PASSWORD_NEED_NUMBER')
    .regex(/[^A-Za-z0-9]/, 'PASSWORD_NEED_SPECIAL_CHARACTER'),
  confirm: z.string()
}).refine((data) => data.password === data.confirm, {
  message: "PASSWORDS_DO_NOT_MATCH",
  path: ["confirm"],
})

export const loginSchema = z.object({
  email: z.email('INVALID_EMAIL_ADDRESS'),
  password: z.string().min(1, 'PASSWORD_REQUIRED'),
})

export type SignupInput = z.infer<typeof signupSchema>
export type LoginInput = z.infer<typeof loginSchema>

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_ADDRESS: 'Please enter a valid email address.',
  PASSWORD_MIN_8_CHARACTERS: 'Password must be at least 8 characters long.',
  PASSWORD_NEED_UPPERCASE: 'Password must include at least one uppercase letter.',
  PASSWORD_NEED_LOWERCASE: 'Password must include at least one lowercase letter.',
  PASSWORD_NEED_NUMBER: 'Password must include at least one number.',
  PASSWORD_NEED_SPECIAL_CHARACTER: 'Password must include at least one special character (e.g. !@#$).',
  PASSWORDS_DO_NOT_MATCH: 'Your passwords do not match. Please re-enter them.',
  PASSWORD_REQUIRED: 'Please enter your password.',
  VALIDATION_FAILED: 'Please check your details and try again.',
}

export function formatAuthError(message: string): string {
  return AUTH_ERROR_MESSAGES[message] ?? message
}
