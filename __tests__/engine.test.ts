let mockApple = 'unsupported';
jest.mock('@/modules/on-device-ai', () => ({
  __esModule: true,
  default: { systemModelStatus: () => mockApple },
}));
let mockModel = 'none';
jest.mock('../services/guide/model', () => ({ modelState: () => ({ status: mockModel }) }));

import { needsSetUp } from '../services/guide/engine';

test.each([
  // Nothing on the phone to reply with yet.
  ['unsupported', 'none', true],
  ['unsupported', 'downloading', true],
  ['unsupported', 'paused', true],
  ['off', 'none', true],
  // Something to reply with.
  ['available', 'none', false],
  ['unsupported', 'ready', false],
  ['off', 'ready', false],
  // Apple's is on its way, or the phone cannot run any.
  ['preparing', 'none', false],
  ['unsupported', 'unsupported', false],
])('Apple %s, download %s: must set up %s', (apple, model, expected) => {
  mockApple = apple as string;
  mockModel = model as string;
  expect(needsSetUp()).toBe(expected);
});
