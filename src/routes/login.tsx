import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Wordmark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  authClient,
  authEnabled,
  GROK_PROVIDERS,
  oauthEnabled,
  signIn,
} from "@/lib/auth/client";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { credentialsSchema, fieldErrors } from "@/lib/taskflow/schemas";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Sign in · TaskFlow" }] }),
  component: LoginPage,
});

function LoginPage() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) {
    return (
      <main className="grid min-h-dvh place-items-center px-4">
        <div className="h-64 w-full max-w-md animate-pulse rounded-[1.75rem] bg-bg-2" />
      </main>
    );
  }
  if (user) return <RedirectToSignIn to="/app" />;
  return <LoginForm />;
}

function LoginForm() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("up");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    const parsed = credentialsSchema.safeParse({
      name: mode === "up" ? name : undefined,
      email,
      password,
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    if (mode === "up" && !name.trim()) {
      setErrors({ name: "Add your name" });
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    try {
      if (mode === "up") {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: parsed.data.email,
          password: parsed.data.password,
          callbackURL: "/app",
        });
        if (result.error) throw new Error(result.error.message ?? "Could not create the account");
      } else {
        const result = await authClient.signIn.email({
          email: parsed.data.email,
          password: parsed.data.password,
          callbackURL: "/app",
        });
        if (result.error) throw new Error(result.error.message ?? "Could not sign in");
      }
      await navigate({ to: "/app" });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Something went wrong");
      setPending(false);
    }
  };

  return (
    <main className="min-h-dvh bg-bg px-4 py-6">
      <div className="mx-auto flex max-w-md items-center justify-between">
        <Link to="/" aria-label="TaskFlow home">
          <Wordmark />
        </Link>
        <ThemeToggle />
      </div>
      <div className="mx-auto mt-10 w-full max-w-md">
        <p className="text-xs font-medium tracking-[0.16em] text-pine uppercase">
          {mode === "up" ? "Create an account" : "Welcome back"}
        </p>
        <h1 className="font-display mt-2 text-4xl">{mode === "up" ? "Start a board" : "Sign in"}</h1>
        <form
          className="mt-6 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {mode === "up" ? (
            <div className="space-y-1.5">
              <Label htmlFor="name">Name</Label>
              <Input id="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
              {errors.name ? <p className="text-sm text-clay">{errors.name}</p> : null}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
            />
            {errors.email ? <p className="text-sm text-clay">{errors.email}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "up" ? "new-password" : "current-password"}
            />
            {errors.password ? <p className="text-sm text-clay">{errors.password}</p> : null}
          </div>
          {formError ? <p className="text-sm text-clay">{formError}</p> : null}
          <Button type="submit" className="w-full" disabled={pending || !authEnabled}>
            {pending ? "Working…" : mode === "up" ? "Create account" : "Sign in"}
          </Button>
        </form>
        <button
          type="button"
          className="mt-4 text-sm text-muted hover:text-fg"
          onClick={() => {
            setMode(mode === "up" ? "in" : "up");
            setErrors({});
            setFormError(null);
          }}
        >
          {mode === "up" ? "Already have an account? Sign in" : "New here? Create an account"}
        </button>
        {authEnabled && oauthEnabled ? (
          <>
            <div className="my-6 flex items-center gap-3 text-xs tracking-wide text-muted uppercase">
              <span className="h-px flex-1 bg-line" />
              Or
              <span className="h-px flex-1 bg-line" />
            </div>
            <div className="space-y-2">
              {GROK_PROVIDERS.map((provider) => (
                <Button
                  key={provider.providerId}
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    void signIn(provider.providerId, { callbackURL: "/app" }).catch((error: unknown) => {
                      setFormError(error instanceof Error ? error.message : "Could not start sign-in");
                    });
                  }}
                >
                  Continue with {provider.label}
                </Button>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </main>
  );
}
