import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthState } from "./AuthProvider";
import { signInWithPassword } from "./auth";

export function AuthPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuthState();

  useEffect(() => {
    // Se já estiver logado, redireciona para home
    if (user?.id) {
      navigate("/", { replace: true });
    }
  }, [navigate, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await signInWithPassword(email, password);

    if (result.success) {
      navigate("/", { replace: true });
    } else {
      setError(result.error || "E-mail ou senha incorretos.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <div className="bg-card/80 rounded-xl p-8 w-full max-w-md border">
        <h2 className="text-center text-2xl font-bold text-foreground mb-6">
          Acesso à Aptabase
        </h2>

        {error && (
          <div className="mb-4 p-3 rounded bg-destructive/20 text-destructive/60 text-sm">
            {error}
          </div>
        )}

        {loading && (
          <div className="mb-4 p-3 rounded bg-primary/20 text-primary/60 text-sm">
            Entrando...
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-foreground/60 mb-2">
              E-mail
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-foreground/60 mb-2">
              Senha
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 rounded bg-primary text-white font-medium hover:bg-primary/90 transition-colors">
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>

        <p className="text-center text-sm text-foreground/40 mt-4">
          <Link to="/">Não tem uma conta? {""}</Link>{" "}{" "}
        </p>
      </div>
    </div>
  );
}