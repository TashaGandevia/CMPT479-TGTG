import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component', () => ({
	resetRenderCount: vi.fn()
}));

import { _catchError } from '../src/diff/catch-error.js';
import { resetRenderCount } from '../src/component';
import {
	COMPONENT_DIRTY,
	COMPONENT_PENDING_ERROR,
	COMPONENT_PROCESSING_EXCEPTION,
	COMPONENT_FORCE
} from '../src/constants';

function makeComponent({ gdsfe, didCatch, dirtyOnSetState = true } = {}) {
	const component = {
		_bits: 0,
		constructor: gdsfe ? { getDerivedStateFromError: gdsfe } : {},
		setState: vi.fn(() => {
			if (dirtyOnSetState) component._bits |= COMPONENT_DIRTY;
		})
	};
	if (didCatch) component.componentDidCatch = didCatch;
	return component;
}

function chain(...components) {
	// components[0] is the closest parent of the returned leaf vnode
	let parent = null;
	for (let i = components.length - 1; i >= 0; i--) {
		parent = { _component: components[i], _parent: parent };
	}
	return { _parent: parent };
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('throws the error and resets render count when there are no parents', () => {
		const err = new Error('boom');
		expect(() => _catchError(err, { _parent: null })).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('throws when parents have no component', () => {
		const err = new Error('boom');
		const vnode = { _parent: { _component: null, _parent: { _parent: null } } };
		expect(() => _catchError(err, vnode)).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not consider the vnode itself, only its ancestors', () => {
		const err = new Error('boom');
		const own = makeComponent({ gdsfe: () => ({}) });
		const vnode = { _component: own, _parent: null };
		expect(() => _catchError(err, vnode)).toThrow(err);
		expect(own.setState).not.toHaveBeenCalled();
	});

	it('handles error with getDerivedStateFromError', () => {
		const err = new Error('boom');
		const state = { error: true };
		const gdsfe = vi.fn(() => state);
		const boundary = makeComponent({ gdsfe });

		const result = _catchError(err, chain(boundary));

		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(boundary.setState).toHaveBeenCalledWith(state);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error with componentDidCatch and passes errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'x' };
		const boundary = makeComponent({
			didCatch: vi.fn(function () {
				boundary._bits |= COMPONENT_DIRTY;
			})
		});

		_catchError(err, chain(boundary), undefined, info);

		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, info);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('defaults errorInfo to an empty object', () => {
		const err = new Error('boom');
		const boundary = makeComponent({
			didCatch: vi.fn(() => {
				boundary._bits |= COMPONENT_DIRTY;
			})
		});

		_catchError(err, chain(boundary));

		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('calls both getDerivedStateFromError and componentDidCatch when present', () => {
		const err = new Error('boom');
		const boundary = makeComponent({
			gdsfe: () => ({ a: 1 }),
			didCatch: vi.fn()
		});

		_catchError(err, chain(boundary));

		expect(boundary.setState).toHaveBeenCalledTimes(1);
		expect(boundary.componentDidCatch).toHaveBeenCalledTimes(1);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('rethrows if componentDidCatch does not mark the component dirty', () => {
		const err = new Error('boom');
		const boundary = makeComponent({ didCatch: vi.fn() });

		expect(() => _catchError(err, chain(boundary))).toThrow(err);

		expect(boundary.componentDidCatch).toHaveBeenCalled();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not handle error for components without any handlers', () => {
		const err = new Error('boom');
		const plain = makeComponent();

		expect(() => _catchError(err, chain(plain))).toThrow(err);
		expect(plain.setState).not.toHaveBeenCalled();
		expect(plain._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('skips components that are already processing an exception', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const busy = makeComponent({ gdsfe });
		busy._bits |= COMPONENT_PROCESSING_EXCEPTION;

		expect(() => _catchError(err, chain(busy))).toThrow(err);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(busy.setState).not.toHaveBeenCalled();
	});

	it('walks up to the first ancestor that handles the error and stops', () => {
		const err = new Error('boom');
		const plain = makeComponent();
		const first = makeComponent({ gdsfe: () => ({}) });
		const second = makeComponent({ gdsfe: vi.fn(() => ({})) });

		_catchError(err, chain(plain, first, second));

		expect(first.setState).toHaveBeenCalled();
		expect(second.setState).not.toHaveBeenCalled();
		expect(second.constructor.getDerivedStateFromError).not.toHaveBeenCalled();
	});

	it('replaces the error when a handler throws and passes it to the next boundary', () => {
		const original = new Error('original');
		const replacement = new Error('replacement');
		const failing = makeComponent({
			gdsfe: () => {
				throw replacement;
			}
		});
		const gdsfe = vi.fn(() => ({ ok: true }));
		const outer = makeComponent({ gdsfe });

		_catchError(original, chain(failing, outer));

		expect(gdsfe).toHaveBeenCalledWith(replacement);
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(failing._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('throws the replacement error if no boundary handles it', () => {
		const original = new Error('original');
		const replacement = new Error('replacement');
		const failing = makeComponent({
			didCatch: () => {
				throw replacement;
			}
		});

		expect(() => _catchError(original, chain(failing))).toThrow(replacement);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});
});
