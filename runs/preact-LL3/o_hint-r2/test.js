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
	markDirty = true,
	bits = 0
} = {}) {
	const component = {
		_bits: bits,
		constructor: gdsfe ? { getDerivedStateFromError: gdsfe } : {},
		setState: vi.fn(function () {
			if (markDirty) component._bits |= COMPONENT_DIRTY;
		})
	};
	if (didCatch) component.componentDidCatch = didCatch;
	return component;
}

function chain(...components) {
	// components[0] is the closest parent; returns the child vnode
	let parent = null;
	for (let i = components.length - 1; i >= 0; i--) {
		parent = { _parent: parent, _component: components[i] };
	}
	return { _parent: parent, _component: null };
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('rethrows the error and resets render count when there is no parent', () => {
		const err = new Error('boom');
		expect(() => _catchError(err, { _parent: null })).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('rethrows when no ancestor is an error boundary', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		const vnode = chain(comp, null);
		expect(() => _catchError(err, vnode)).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
		expect(comp.setState).not.toHaveBeenCalled();
	});

	it('handles error with getDerivedStateFromError and marks pending error', () => {
		const err = new Error('boom');
		const state = { error: true };
		const gdsfe = vi.fn(() => state);
		const comp = makeComponent({ gdsfe });
		const vnode = chain(comp);

		expect(_catchError(err, vnode)).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(comp.setState).toHaveBeenCalledWith(state);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error with componentDidCatch and passes errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const didCatch = vi.fn();
		const comp = makeComponent({ didCatch });
		// componentDidCatch alone does not mark dirty; simulate it doing so
		didCatch.mockImplementation(() => {
			comp._bits |= COMPONENT_DIRTY;
		});
		const vnode = chain(comp);

		_catchError(err, vnode, null, info);
		expect(didCatch).toHaveBeenCalledWith(err, info);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('defaults errorInfo to an empty object', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		comp.componentDidCatch = vi.fn(() => {
			comp._bits |= COMPONENT_DIRTY;
		});
		_catchError(err, chain(comp));
		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('does not treat the boundary as handled if it is not dirty after setState', () => {
		const err = new Error('boom');
		const comp = makeComponent({ gdsfe: () => ({}), markDirty: false });
		expect(() => _catchError(err, chain(comp))).toThrow(err);
		expect(comp.setState).toHaveBeenCalled();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		// force bit was still set
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('skips components currently processing an exception', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const comp = makeComponent({
			gdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		expect(() => _catchError(err, chain(comp))).toThrow(err);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(comp.setState).not.toHaveBeenCalled();
		expect(comp._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('does not consult the erroring vnode itself, only ancestors', () => {
		const err = new Error('boom');
		const selfComp = makeComponent({ gdsfe: vi.fn(() => ({})) });
		const parentComp = makeComponent({ gdsfe: vi.fn(() => ({})) });
		const vnode = chain(parentComp);
		vnode._component = selfComp;

		_catchError(err, vnode);
		expect(selfComp.setState).not.toHaveBeenCalled();
		expect(parentComp.setState).toHaveBeenCalled();
	});

	it('walks up to the first ancestor that handles the error', () => {
		const err = new Error('boom');
		const unhandled = makeComponent();
		const boundary = makeComponent({ gdsfe: () => ({ e: 1 }) });
		const outer = makeComponent({ gdsfe: vi.fn(() => ({})) });
		const vnode = chain(unhandled, null, boundary, outer);

		_catchError(err, vnode);
		expect(boundary.setState).toHaveBeenCalledWith({ e: 1 });
		expect(outer.setState).not.toHaveBeenCalled();
	});

	it('passes along a new error thrown by a boundary to the next boundary', () => {
		const err = new Error('original');
		const newErr = new Error('from boundary');
		const inner = makeComponent({
			gdsfe: () => {
				throw newErr;
			}
		});
		const outerGdsfe = vi.fn(() => ({}));
		const outer = makeComponent({ gdsfe: outerGdsfe });

		_catchError(err, chain(inner, outer));
		expect(outerGdsfe).toHaveBeenCalledWith(newErr);
		expect(inner._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('throws the latest error if boundary throws and nothing else handles it', () => {
		const err = new Error('original');
		const newErr = new Error('from boundary');
		const inner = makeComponent({
			didCatch: () => {
				throw newErr;
			}
		});
		let thrown;
		try {
			_catchError(err, chain(inner));
		} catch (e) {
			thrown = e;
		}
		expect(thrown).toBe(newErr);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('ignores undefined/null getDerivedStateFromError', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		comp.constructor = { getDerivedStateFromError: null };
		expect(() => _catchError(err, chain(comp))).toThrow(err);
		expect(comp.setState).not.toHaveBeenCalled();
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const err = new Error('boom');
		const didCatch = vi.fn();
		const gdsfe = vi.fn(() => ({ x: 1 }));
		const comp = makeComponent({ gdsfe, didCatch });

		_catchError(err, chain(comp), null, { componentStack: 's' });
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(didCatch).toHaveBeenCalledWith(err, { componentStack: 's' });
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});
});
