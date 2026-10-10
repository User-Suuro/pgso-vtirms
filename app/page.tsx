import { LoginForm } from "@/components/login/login-form";

export default function Home() {
  return (
    <main className="min-h-screen bg-primary flex flex-col items-center justify-center p-4 sm:p-6">
      <LoginForm />
    </main>
  );
}

