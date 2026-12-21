import { AppController } from './controllers/AppController.js';
import { isLoaded, t } from './lib/i18n.js';

new AppController().start().catch((err) => {
  console.error(err);
  document.getElementById('view').textContent = isLoaded()
    ? t('common.startFailed', { message: err.message })
    : `Fizexte failed to start: ${err.message}`; // the dictionary itself could not be loaded
});
