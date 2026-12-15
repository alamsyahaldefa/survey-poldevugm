import type { Metadata } from 'next';
import { LockKeyhole } from 'lucide-react';
import { Suspense } from 'react';
import { BrandLogo } from '@/components/BrandLogo';
import { LoginForm } from '@/components/admin/LoginForm';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';

// Distinct titles: Next's route announcer reads the title on navigation.
export const metadata: Metadata = { title: 'Masuk — Panel admin' };

export default function LoginPage() {
  return (
    <main
      id="konten"
      tabIndex={-1}
      className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top,#e8ecf6,transparent_60%)] p-4 outline-none"
    >
      <Card className="w-full max-w-md gap-6 py-8">
        <CardHeader className="flex flex-col items-center gap-4 text-center">
          <BrandLogo priority />
          <div className="flex flex-col items-center gap-1">
            <span className="flex size-10 items-center justify-center rounded-full bg-accent">
              <LockKeyhole className="size-5 text-primary" aria-hidden="true" />
            </span>
            {/* h2, not h1: after login Next keeps this route mounted (hidden) before the panel page,
                and its route announcer reads the first h1 in the document. */}
            <h2 className="text-xl font-bold">Masuk panel admin</h2>
            <CardDescription className="text-center">
              Survei Budaya Organisasi Kementerian Transmigrasi 2026
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <Suspense fallback={null}>
            <LoginForm />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
