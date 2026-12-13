// Local helper until the admin settings page exists (todo Minggu 3):
//   npm run survey:open            → isOpen = true, schedule cleared
//   npm run survey:open -- --close → isOpen = false
import 'dotenv/config';
import { prisma } from '../src/lib/db';

async function main() {
  const open = !process.argv.includes('--close');
  await prisma.surveySettings.upsert({
    where: { id: 1 },
    update: { isOpen: open, openAt: null, closeAt: null },
    create: { id: 1, isOpen: open },
  });
  console.log(`Survey is now ${open ? 'open' : 'closed'}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
