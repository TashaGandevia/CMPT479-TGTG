// Self-test: a missing module, so the file should never load.
import { test } from 'vitest';
import missing from '../src/does-not-exist';

test('never runs', () => {});