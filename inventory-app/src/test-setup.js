import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => cleanup());
// Most tests use the Add form straight away; the tests of the "Add an item" button turn this off.
globalThis.INV_ADD_OPEN = true;
