import { connection } from 'next/server';
import { Suspense } from 'react';
import { SurveyApp } from '@/components/survey/SurveyApp';
import { StatusPage } from '@/components/survey/StatusPage';
import { getSettings } from '@/lib/settings';
import { surveyStatus } from '@/lib/settings/status';

// Pilot link (R-16, R-18): same flow plus FV1–FV3, stored as mode = PILOT (R-17).
// Draft and "already filled" marker use the PILOT keys, separate from the official survey.
export default function Pilot() {
  return (
    <main
      id="konten"
      tabIndex={-1}
      className="survey mx-auto min-h-svh w-full max-w-6xl flex-1 px-4 pt-6 outline-none sm:px-6 sm:pt-8"
    >
      <Suspense fallback={null}>
        <PilotGate />
      </Suspense>
    </main>
  );
}

async function PilotGate() {
  await connection(); // per request: switching pilot off takes effect immediately
  const settings = await getSettings();
  return surveyStatus(settings, 'PILOT', new Date()) === 'open' ? (
    <SurveyApp mode="PILOT" randomizeA8A10={settings.randomizeA8A10} />
  ) : (
    <StatusPage kind="pilotOff" />
  );
}
