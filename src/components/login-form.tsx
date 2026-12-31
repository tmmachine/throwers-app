"use client";

import { useActionState } from "react";
import { login } from "@/app/actions";
import { buttonPrimary, inputClass, labelClass } from "@/components/ui";

const initialState: { error: string | null } = { error: null };

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(login, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state.error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300"
        >
          {state.error}
        </p>
      ) : null}

      <div>
        <label className={labelClass} htmlFor="username">
          Usuario
        </label>
        <input
          id="username"
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          maxLength={200}
          className={inputClass}
        />
      </div>

      <div>
        <label className={labelClass} htmlFor="password">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={200}
          className={inputClass}
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className={`${buttonPrimary} w-full`}
      >
        {isPending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
