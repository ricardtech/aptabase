import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { registerWithPassword } from "./auth";
import { useOAuthProviders } from "./useOAuthProviders";
import { SignInWithGitHub } from "./SignInWithGitHub";
import { SignInWithGoogle } from "./SignInWithGoogle";
import { Logo } from "./Logo";
import { Page } from "@components/Page";
import { Button } from "@components/Button";
import { TextInput } from "@components/TextInput";

Component.displayName = "RegisterPage";
export function Component() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const providers = useOAuthProviders();
  const showOAuth = providers.github || providers.google;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    const result = await registerWithPassword(name, email, password);
    if (result.success) {
      if (result.user) {
        queryClient.setQueryData(["me"], result.user);
      } else {
        await queryClient.invalidateQueries({ queryKey: ["me"] });
      }
      await queryClient.invalidateQueries({ queryKey: ["apps"] });
      navigate("/", { replace: true });
      return;
    }

    setErrorMessage(result.error || "Erro ao criar conta.");
    setLoading(false);
  };

  return (
    <Page title="Criar Conta">
      <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-background px-4 py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[36rem] -translate-x-1/2 rounded-full bg-[#f02e65]/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-1/4 h-72 w-72 rounded-full bg-[#f02e65]/5 blur-3xl"
        />

        <div className="relative w-full max-w-[420px]">
          <div className="rounded-2xl border border-border bg-card/80 p-8 shadow-2xl backdrop-blur-sm">
            <div className="mb-7 flex flex-col items-center text-center">
              <Logo className="h-10 w-auto text-[#f02e65]" />
              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
                Criar uma nova conta
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Comece a acompanhar seus aplicativos em minutos.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
              >
                {errorMessage}
              </div>
            )}

            {showOAuth && (
              <>
                <div className="space-y-2">
                  {providers.github && <SignInWithGitHub />}
                  {providers.google && <SignInWithGoogle />}
                </div>
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">ou</span>
                  </div>
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <TextInput
                id="name"
                label="Nome completo"
                name="name"
                placeholder="Seu nome"
                autoComplete="name"
                value={name}
                required={true}
                onChange={(e) => setName(e.target.value)}
              />
              <TextInput
                id="email"
                label="E-mail"
                name="email"
                type="email"
                placeholder="voce@empresa.com"
                autoComplete="email"
                value={email}
                required={true}
                onChange={(e) => setEmail(e.target.value)}
              />
              <TextInput
                id="password"
                label="Senha"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                autoComplete="new-password"
                value={password}
                required={true}
                onChange={(e) => setPassword(e.target.value)}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    aria-pressed={showPassword}
                    title={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="flex h-8 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <Button
                type="submit"
                loading={loading}
                className="h-11 w-full bg-[#f02e65] text-white hover:bg-[#d81b52] focus-visible:ring-[#f02e65]"
              >
                Criar conta
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              Já tem uma conta?{" "}
              <Link to="/auth" className="font-medium text-[#f02e65] hover:underline">
                Entrar
              </Link>
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground/70">
            Ricard Tech &middot; Telemetria &amp; Métricas
          </p>
        </div>
      </div>
    </Page>
  );
}
