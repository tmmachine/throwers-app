import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Iniciar sesión",
};

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500 text-lg font-black text-zinc-950">
            T
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
            Acceso al cuerpo técnico
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Introduce tus credenciales para acceder a los datos de
            entrenamiento.
          </p>
        </div>
        <Card>
          <LoginForm />
        </Card>
      </div>
    </main>
  );
}
