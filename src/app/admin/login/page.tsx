import { Suspense } from 'react';
import { LoginForm } from '@/components/admin/LoginForm';

export default function LoginPage() {
  return (
    <section className="card admin-login">
      <h2>Masuk panel admin</h2>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </section>
  );
}
