import { connection } from 'next/server';
import { Suspense } from 'react';
import { SurveyApp } from '@/components/survey/SurveyApp';
import { StatusPage } from '@/components/survey/StatusPage';
import { getSettings } from '@/lib/settings';
import { surveyStatus } from '@/lib/settings/status';

// Official survey link. Status is read per request (R-15): when the survey is not open the
// form is not rendered at all. "Already filled" (R-13) is a browser marker checked in SurveyApp.
export default function Home() {
  return (
    <main
      id="konten"
      tabIndex={-1}
      className="survey mx-auto min-h-svh w-full max-w-6xl flex-1 px-4 pt-6 outline-none sm:px-6 sm:pt-8"
    >
      <Suspense fallback={null}>
        <SurveyGate />
      </Suspense>
    </main>
  );
}

async function SurveyGate() {
  await connection(); // per request, never prerendered (cacheComponents)
  const settings = await getSettings();
  const status = surveyStatus(settings, 'OFFICIAL', new Date());
  return status === 'open' ? (
    <SurveyApp mode="OFFICIAL" randomizeA8A10={settings.randomizeA8A10} />
  ) : (
    <StatusPage kind={status} />
  );
}
