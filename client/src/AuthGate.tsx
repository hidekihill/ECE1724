// Shows the app only to logged-in users; everyone else sees the login form.
// useSession() updates by itself after sign-in or sign-out, so this switches pages
// without a reload.
//
// This only controls what the UI shows. The real protection is on the server:
// every /api/projects route checks the session and project membership.
import Home from './Home'
import { CardDemo as Login } from './calendar/Login'
import { authClient } from './lib/auth-client'

export default function AuthGate() {
  const { data: session, isPending } = authClient.useSession()

  if (isPending) {
    return <p className="p-4">Loading...</p>
  }

  if (!session) {
    // TODO (Hideki): wire the Login form to authClient.signIn.email() and show
    // error.message on failure, and add a sign-up form using authClient.signUp.email().
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <Login />
      </main>
    )
  }

  return <Home />
}
