import { PilotFinished } from '@/components/survey/PilotFinished';

// The V4 pilot is closed for good (R-16, R-18): this link only shows the
// "pilot finished" page. The V5 retest runs on /budayakementrans/pilotv5.
export default function Pilot() {
  return (
    <main
      id="konten"
      tabIndex={-1}
      className="survey mx-auto min-h-svh w-full max-w-6xl flex-1 px-4 pt-6 outline-none sm:px-6 sm:pt-8"
    >
      <PilotFinished />
    </main>
  );
}
