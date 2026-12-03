import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component.js', () => ({
	resetRenderCount: vi.fn()
}));

import { _catchError } from '../src/diff/catch-error.js';
import { resetRenderCount } from '../src/component.js';
import {
	COMPONENT_DIRTY,
	COMPONENT_PENDING_ERROR,
	COMPONENT_PROCESSING_EXCEPTION,
	COMPONENT_FORCE
} from '../src/constants.js';

function makeComponent({
	gdsfe,
	didCatch,
	bits = 0,
	markDirty = true
} = {}) {
	const comp = {
		_bits: bits,
		constructor: {},
		setState: vi.fn(() => {
			if (markDirty) comp._bits |= COMPONENT_DIRTY;
		})
	};
	if (gdsfe) comp.constructor.getDerivedStateFromError = gdsfe;
	if (didCatch) {
		comp.componentDidCatch = didCatch;
		// make setState-less dirty marking possible through didCatch
	}
	return comp;
}

function chain(...components) {
	// components[0] is the closest ancestor; returns the child vnode
	let parent = null;
	for (let i = components.length - 1; i >= 0; i--) {
		parent = { _component: components[i], _parent: parent };
	}
	return { _component: null, _parent: parent };
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('throws the original error and resets render count when there is no parent', () => {
		const err = new Error('boom');
		const vnode = { _parent: null };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('throws when no ancestor has a component', () => {
		const err = new Error('boom');
		const vnode = {
			_parent: { _component: null, _parent: { _parent: null } }
		};
		let thrown;
		try {
			_catchError(err, vnode, {});
		} catch (e) {
			thrown = e;
		}
		expect(thrown).toBe(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('handles the error with getDerivedStateFromError and marks pending error', () => {
		const err = new Error('boom');
		const state = { failed: true };
		const gdsfe = vi.fn(() => state);
		const comp = makeComponent({ gdsfe });
		const vnode = chain(comp);

		const result = _catchError(err, vnode, {});

		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(comp.setState).toHaveBeenCalledWith(state);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('does not look at the vnode itself, only its parents', () => {
		const err = new Error('boom');
		const own = makeComponent({ gdsfe: vi.fn(() => ({})) });
		const vnode = { _component: own, _parent: null };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(own.setState).not.toHaveBeenCalled();
		expect(own._bits).toBe(0);
	});

	it('throws if getDerivedStateFromError does not leave the component dirty', () => {
		const err = new Error('boom');
		const comp = makeComponent({
			gdsfe: vi.fn(() => ({})),
			markDirty: false
		});
		expect(() => _catchError(err, chain(comp), {})).toThrow(err);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('calls componentDidCatch with error and errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const comp = makeComponent({
			didCatch: vi.fn(function () {
				comp._bits |= COMPONENT_DIRTY;
			})
		});

		_catchError(err, chain(comp), {}, info);

		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, info);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('passes an empty object to componentDidCatch when errorInfo is missing', () => {
		const err = new Error('boom');
		const comp = makeComponent({
			didCatch: vi.fn(function () {
				comp._bits |= COMPONENT_DIRTY;
			})
		});

		_catchError(err, chain(comp), {});

		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({ a: 1 }));
		const comp = makeComponent({ gdsfe, didCatch: vi.fn() });

		_catchError(err, chain(comp), {});

		expect(gdsfe).toHaveBeenCalledTimes(1);
		expect(comp.componentDidCatch).toHaveBeenCalledTimes(1);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('skips components that are already processing an exception', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const comp = makeComponent({
			gdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});

		expect(() => _catchError(err, chain(comp), {})).toThrow(err);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(comp.setState).not.toHaveBeenCalled();
		expect(comp._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('skips non-boundary components and finds a boundary further up', () => {
		const err = new Error('boom');
		const plain = makeComponent();
		const boundary = makeComponent({ gdsfe: vi.fn(() => ({})) });

		_catchError(err, chain(plain, boundary), {});

		expect(plain.setState).not.toHaveBeenCalled();
		expect(plain._bits & COMPONENT_FORCE).toBeTruthy();
		expect(plain._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('stops at the nearest boundary that handles the error', () => {
		const err = new Error('boom');
		const inner = makeComponent({ gdsfe: vi.fn(() => ({})) });
		const outer = makeComponent({ gdsfe: vi.fn(() => ({})) });

		_catchError(err, chain(inner, outer), {});

		expect(inner.setState).toHaveBeenCalled();
		expect(outer.setState).not.toHaveBeenCalled();
	});

	it('propagates a new error thrown by a boundary to the next boundary', () => {
		const err = new Error('first');
		const err2 = new Error('second');
		const inner = makeComponent({
			gdsfe: vi.fn(() => {
				throw err2;
			})
		});
		const outerGdsfe = vi.fn(() => ({}));
		const outer = makeComponent({ gdsfe: outerGdsfe });

		_catchError(err, chain(inner, outer), {});

		expect(outerGdsfe).toHaveBeenCalledWith(err2);
		expect(inner._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('throws the replacement error if no boundary handles an error thrown by a handler', () => {
		const err = new Error('first');
		const err2 = new Error('second');
		const comp = makeComponent({
			didCatch: vi.fn(() => {
				throw err2;
			})
		});

		let thrown;
		try {
			_catchError(err, chain(comp), {});
		} catch (e) {
			thrown = e;
		}
		expect(thrown).toBe(err2);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('ignores a constructor whose getDerivedStateFromError is undefined', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		comp.constructor.getDerivedStateFromError = undefined;

		expect(() => _catchError(err, chain(comp), {})).toThrow(err);
		expect(comp.setState).not.toHaveBeenCalled();
	});
});
