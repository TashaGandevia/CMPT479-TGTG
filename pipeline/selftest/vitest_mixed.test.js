// Self-test for run_tests.py: one test per outcome, to check the categories.
import { test, expect } from 'vitest';

test('passes', () => { expect(1).toBe(1); });
test('fails an assertion', () => { expect(1).toBe(2); });
test('throws a runtime error', () => { const x = null; x.foo(); });
test('times out', () => new Promise(() => {}), 500);