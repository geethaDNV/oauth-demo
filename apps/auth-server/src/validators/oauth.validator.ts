import { z } from 'zod';

export const authorizeSchema = z.object({
  client_id: z.string().min(1, 'client_id is required'),
  redirect_uri: z.string().url('redirect_uri must be a valid URL'),
  response_type: z.literal('code', {
    errorMap: () => ({ message: 'response_type must be "code"' }),
  }),
  code_challenge: z.string().min(43).max(128, 'code_challenge must be 43-128 characters'),
  code_challenge_method: z.literal('S256', {
    errorMap: () => ({ message: 'code_challenge_method must be "S256"' }),
  }),
  state: z.string().min(1, 'state is required'),
});

export const loginSchema = z.object({
  username: z.string().min(1, 'username is required'),
  password: z.string().min(1, 'password is required'),
});

export const tokenAuthCodeSchema = z.object({
  grant_type: z.literal('authorization_code'),
  code: z.string().min(1, 'code is required'),
  code_verifier: z.string().min(43).max(128, 'code_verifier must be 43-128 characters'),
  client_id: z.string().min(1, 'client_id is required'),
  redirect_uri: z.string().url('redirect_uri must be a valid URL'),
});

export const tokenRefreshSchema = z.object({
  grant_type: z.literal('refresh_token'),
  client_id: z.string().min(1, 'client_id is required'),
});

export const introspectSchema = z.object({
  token: z.string().min(1, 'token is required'),
});

export type AuthorizeParams = z.infer<typeof authorizeSchema>;
export type LoginBody = z.infer<typeof loginSchema>;
export type TokenAuthCodeBody = z.infer<typeof tokenAuthCodeSchema>;
export type TokenRefreshBody = z.infer<typeof tokenRefreshSchema>;
export type IntrospectBody = z.infer<typeof introspectSchema>;
