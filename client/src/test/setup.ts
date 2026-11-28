import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { setupIonicReact } from '@ionic/react';

setupIonicReact();

afterEach(() => {
  cleanup();
});
