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

function makeComponent({
	bits = 0,
	gdsfe,
	didCatch,
	dirtyOnSetState = true
} = {}) {
	const component = {
		_bits: bits,
		constructor: gdsfe ? { getDerivedStateFromError: gdsfe } : {},
		setState: vi.fn(() => {
			if (dirtyOnSetState) component._bits |= COMPONENT_DIRTY;
		})
	};
	if (didCatch) {
		component.componentDidCatch = didCatch;
	}
	return component;
}

function makeVNode(component, parent = null) {
	return { _parent: parent, _component: component || null };
}

describe('_catchError', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('throws the error and resets render count when there is no parent', () => {
		const err = new Error('boom');
		const vnode = makeVNode(null, null);
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('throws the same error when no ancestor has a component', () => {
		const err = new Error('boom');
		const root = makeVNode(null);
		const mid = makeVNode(null, root);
		const leaf = makeVNode(null, mid);
		expect(() => _catchError(err, leaf, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not consult the component of the vnode itself, only its ancestors', () => {
		const didCatch = vi.fn();
		const own = makeComponent({ didCatch });
		const vnode = makeVNode(own, null);
		const err = new Error('x');
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(didCatch).not.toHaveBeenCalled();
		expect(own._bits & COMPONENT_FORCE).toBe(0);
	});

	it('handles error with getDerivedStateFromError when setState marks dirty', () => {
		const err = new Error('boom');
		const state = { failed: true };
		const gdsfe = vi.fn(() => state);
		const boundary = makeComponent({ gdsfe });
		const parent = makeVNode(boundary);
		const child = makeVNode(null, parent);

		const result = _catchError(err, child, {});

		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(boundary.setState).toHaveBeenCalledWith(state);
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error with componentDidCatch and passes errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const boundary = makeComponent({
			didCatch: vi.fn(function () {
				boundary._bits |= COMPONENT_DIRTY;
			})
		});
		const child = makeVNode(null, makeVNode(boundary));

		expect(() => _catchError(err, child, {}, info)).not.toThrow();
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, info);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('passes an empty object as errorInfo when none is provided', () => {
		const err = new Error('boom');
		const boundary = makeComponent({
			didCatch: vi.fn(function () {
				boundary._bits |= COMPONENT_DIRTY;
			})
		});
		const child = makeVNode(null, makeVNode(boundary));

		_catchError(err, child, {});
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({ e: 1 }));
		const didCatch = vi.fn();
		const boundary = makeComponent({ gdsfe, didCatch });
		const child = makeVNode(null, makeVNode(boundary));

		_catchError(err, child, {});
		expect(gdsfe).toHaveBeenCalledTimes(1);
		expect(didCatch).toHaveBeenCalledTimes(1);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('does not treat a component as handled if it is not dirty after handlers', () => {
		const err = new Error('boom');
		const didCatch = vi.fn(); // does not mark dirty
		const boundary = makeComponent({ didCatch });
		const child = makeVNode(null, makeVNode(boundary));

		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(didCatch).toHaveBeenCalled();
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBe(0);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not set pending error when component has no error handlers', () => {
		const err = new Error('boom');
		const plain = makeComponent();
		const child = makeVNode(null, makeVNode(plain));

		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(plain.setState).not.toHaveBeenCalled();
		expect(plain._bits & COMPONENT_PENDING_ERROR).toBe(0);
		// FORCE flag is still set on visited components
		expect(plain._bits & COMPONENT_FORCE).toBeTruthy();
	});

	it('skips components that are already processing an exception', () => {
		const err = new Error('boom');
		const didCatch = vi.fn();
		const busy = makeComponent({
			bits: COMPONENT_PROCESSING_EXCEPTION,
			didCatch
		});
		const child = makeVNode(null, makeVNode(busy));

		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(didCatch).not.toHaveBeenCalled();
		expect(busy.setState).not.toHaveBeenCalled();
		expect(busy._bits & COMPONENT_FORCE).toBe(0);
	});

	it('walks up to the next ancestor boundary when the nearest cannot handle it', () => {
		const err = new Error('boom');
		const inner = makeComponent({ didCatch: vi.fn() }); // not dirty -> unhandled
		const outer = makeComponent({
			didCatch: vi.fn(function () {
				outer._bits |= COMPONENT_DIRTY;
			})
		});
		const outerVNode = makeVNode(outer);
		const innerVNode = makeVNode(inner, outerVNode);
		const leaf = makeVNode(null, innerVNode);

		expect(() => _catchError(err, leaf, {})).not.toThrow();
		expect(inner.componentDidCatch).toHaveBeenCalledWith(err, {});
		expect(outer.componentDidCatch).toHaveBeenCalledWith(err, {});
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(inner._bits & COMPONENT_PENDING_ERROR).toBe(0);
	});

	it('stops at the first handling boundary and does not call outer ones', () => {
		const err = new Error('boom');
		const inner = makeComponent({
			didCatch: vi.fn(function () {
				inner._bits |= COMPONENT_DIRTY;
			})
		});
		const outerCatch = vi.fn();
		const outer = makeComponent({ didCatch: outerCatch });
		const leaf = makeVNode(null, makeVNode(inner, makeVNode(outer)));

		_catchError(err, leaf, {});
		expect(inner.componentDidCatch).toHaveBeenCalledTimes(1);
		expect(outerCatch).not.toHaveBeenCalled();
	});

	it('replaces the error with one thrown by a handler and passes it upward', () => {
		const original = new Error('original');
		const replaced = new Error('from handler');
		const inner = makeComponent({
			didCatch: vi.fn(() => {
				throw replaced;
			})
		});
		const outer = makeComponent({
			didCatch: vi.fn(function () {
				outer._bits |= COMPONENT_DIRTY;
			})
		});
		const leaf = makeVNode(null, makeVNode(inner, makeVNode(outer)));

		expect(() => _catchError(original, leaf, {})).not.toThrow();
		expect(outer.componentDidCatch).toHaveBeenCalledWith(replaced, {});
		expect(inner._bits & COMPONENT_PENDING_ERROR).toBe(0);
	});

	it('throws the handler error if no boundary handles it', () => {
		const original = new Error('original');
		const replaced = new Error('from handler');
		const boundary = makeComponent({
			gdsfe: () => {
				throw replaced;
			}
		});
		const leaf = makeVNode(null, makeVNode(boundary));

		let thrown;
		try {
			_catchError(original, leaf, {});
		} catch (e) {
			thrown = e;
		}
		expect(thrown).toBe(replaced);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('ignores getDerivedStateFromError when it is undefined on the constructor', () => {
		const err = new Error('boom');
		const boundary = makeComponent({
			didCatch: vi.fn(function () {
				boundary._bits |= COMPONENT_DIRTY;
			})
		});
		boundary.constructor = {};
		const leaf = makeVNode(null, makeVNode(boundary));

		expect(() => _catchError(err, leaf, {})).not.toThrow();
		expect(boundary.setState).not.toHaveBeenCalled();
	});
});
