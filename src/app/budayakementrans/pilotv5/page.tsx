import { connection } from 'next/server';
import { Suspense } from 'react';
import { SurveyApp } from '@/components/survey/SurveyApp';
import { PilotFinished } from '@/components/survey/PilotFinished';
import { getSettings } from '@/lib/settings';
import { surveyStatus } from '@/lib/settings/status';

// Pilot V5 link (R-16, R-18): retest of the OCAI V5 sliders/scoring, opened by the admin pilot toggle.
// Same flow plus FV1–FV3, stored as mode = PILOT (R-17); /budayakementrans/pilot stays the finished V4 pilot.
// Draft and "already filled" marker use the PILOT keys, separate from the official survey.
export default function PilotV5() {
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
    <PilotFinished />
  );
}
