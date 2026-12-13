import { prisma } from '../src/lib/db';

async function main() {
  await prisma.surveySettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  console.log('SurveySettings id=1 ready');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
