// Better Auth client: talks to the Better Auth routes on our Express server (/api/auth/*).
// Same pattern as Lecture 10 "Create an Auth Client". No baseURL is needed because the
// Vite proxy (vite.config.ts) serves the frontend and /api from the same address.
//
// It provides:
//   authClient.signUp.email({ name, email, password })  -> POST /api/auth/sign-up/email
//   authClient.signIn.email({ email, password })        -> POST /api/auth/sign-in/email
//   authClient.signOut()                                -> POST /api/auth/sign-out
//   authClient.useSession()                             -> { data, isPending } in components
// Each call returns { data, error }. Show error.message to the user when it fails.
import { createAuthClient } from 'better-auth/react'

export const authClient = createAuthClient()
