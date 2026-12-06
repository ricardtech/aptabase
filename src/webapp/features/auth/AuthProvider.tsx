import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { UserAccount, me } from "./auth";
import { LoadingState } from "@components/LoadingState";

type Props = {
  children: React.ReactNode;
};

type AuthContextType = {
  user: UserAccount | undefined;
  isLoading: boolean;
};

const AuthContext = createContext<AuthContextType>({ user: undefined, isLoading: true });

/**
 * Provê o usuário autenticado para toda a aplicação.
 *
 * Importante: este provider NÃO redireciona. A proteção de rota fica a cargo
 * do ConsoleLayout (que manda para /auth quando não há usuário). Manter o
 * redirecionamento aqui causaria loop ao visitar /auth sem sessão.
 */
export function AuthProvider(props: Props) {
  const { isLoading, data: user } = useQuery({
    queryKey: ["me"],
    queryFn: me,
    retry: 1,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 3000),
    staleTime: 1000 * 60 * 5,
  });

  if (isLoading) return <LoadingState size="lg" color="primary" delay={0} />;

  // Não bloqueia a aplicação com tela de erro: se o "me()" falhar (ex.: backend
  // indisponível / 502), tratamos como "não autenticado" e deixamos o usuário
  // chegar à tela de login, onde o erro real aparece ao tentar entrar.
  return (
    <AuthContext.Provider value={{ user: user ?? undefined, isLoading }}>
      {props.children}
    </AuthContext.Provider>
  );
}

export function useAuthState(): AuthContextType {
  return useContext(AuthContext);
}

export function useAuth(): UserAccount {
  const ctx = useAuthState();
  if (!ctx.user) {
    throw new Error("User is not authenticated");
  }

  return ctx.user;
}
