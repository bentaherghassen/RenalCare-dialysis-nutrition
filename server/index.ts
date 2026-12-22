import { PORT } from './config/env.ts';
import './db/sqlite.ts';
import { createApp } from './app.ts';
import { runScheduledAutomationRulesSweep } from './modules/automations/automations.service.ts';
import { runScheduledFcmMedicationSweep } from './modules/notifications/fcm.service.ts';

async function bootstrap() {
  const app = await createApp();

  const schedulerHandle = setInterval(() => {
    void runScheduledFcmMedicationSweep();
    void runScheduledAutomationRulesSweep();
  }, 30_000);
  schedulerHandle.unref?.();

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RenalCare server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap();
