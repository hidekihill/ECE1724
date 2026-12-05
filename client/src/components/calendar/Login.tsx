import { Button } from "@/components/ui/button"
import { useState, type FormEvent } from "react"
import { authClient } from "@/lib/auth-client"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function Login() {

    const [signingUp, setSigningUp] = useState(false);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setError("")
        setSubmitting(true)

        const formData = new FormData(event.currentTarget)
        const email = String(formData.get("email"))
        const password = String(formData.get("password"))

        try {
            const result = signingUp
                ? await authClient.signUp.email({
                    name: String(formData.get("name")),
                    email,
                    password,
                })
                : await authClient.signIn.email({ email, password })

            if (result.error) {
                setError(result.error.message ?? "Authentication failed")
            }
        } catch {
            setError("Could not reach the server. Check that it is running.")
        } finally {
            setSubmitting(false)
        }
    }
        return (
            <Card className="">

                <form onSubmit={handleSubmit}>

                    <CardHeader>
                        <CardTitle>{signingUp ? "Sign up" : "Log in"}</CardTitle>
                    </CardHeader>
                    {/*If creating new account sign up, add name to log in card*/}
                    <CardContent className="p-3">
                        {signingUp && (
                            <div className="">
                                <Label className="p-2" htmlFor="name">Name</Label>
                                <Input id="name" name="name" autoComplete="name" required />
                            </div>
                        )}
                        <div className="">
                            <Label className="p-2" htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                placeholder="m@example.com"
                                required
                            />
                        </div>
                        <div className="">
                            <Label className="p-2" htmlFor="password">Password</Label>
                            <Input
                                id="password"
                                name="password"
                                type="password"
                                autoComplete={signingUp ? "new-password" : "current-password"}
                                required
                            />
                        </div>
                        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                    </CardContent>

                    <CardFooter className="flex-col p-3">
                        <Button type="submit" className="w-full" disabled={submitting}>
                            {submitting ? "Please wait…" : signingUp ? "Sign up" : "Login"}
                        </Button>
                        {/* type="button" so switching modes never submits the form */}
                        <Button type="button" variant="link" onClick={() => {
                                setError("")
                                setSigningUp((value) => !value)
                            }}>
                            {signingUp ? "Click to log in." : "Click to sign up."}
                        </Button>
                    </CardFooter>
                </form>

            </Card>
        )
    }
