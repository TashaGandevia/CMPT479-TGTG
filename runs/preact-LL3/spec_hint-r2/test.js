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

/**
 * Create a fake component. setState marks the component dirty by default,
 * mimicking a real component enqueueing a rerender.
 */
function makeComponent({
	gdsfe,
	didCatch,
	markDirty = true,
	bits = 0,
	noCtor = false
} = {}) {
	const component = {
		_bits: bits,
		constructor: noCtor ? undefined : {},
		setState: vi.fn(() => {
			if (markDirty) component._bits |= COMPONENT_DIRTY;
		})
	};
	if (gdsfe) component.constructor.getDerivedStateFromError = gdsfe;
	if (didCatch) component.componentDidCatch = didCatch;
	return component;
}

function makeVNode(component, parent) {
	return { _component: component, _parent: parent };
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('rethrows the error and resets the render count when there is no parent', () => {
		const error = new Error('boom');
		const vnode = makeVNode(null, null);
		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('rethrows when no ancestor has a component', () => {
		const error = new Error('no boundary');
		const root = makeVNode(null, null);
		const mid = makeVNode(null, root);
		const child = makeVNode(null, mid);
		expect(() => _catchError(error, child, {})).toThrow(error);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not consider the component of the passed vnode itself, only parents', () => {
		const error = new Error('self');
		const own = makeComponent({ gdsfe: vi.fn(() => ({ e: 1 })) });
		const vnode = makeVNode(own, null);
		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(own.setState).not.toHaveBeenCalled();
		expect(own._bits & COMPONENT_FORCE).toBe(0);
	});

	it('handles the error with getDerivedStateFromError and returns without throwing', () => {
		const error = new Error('gdsfe');
		const gdsfe = vi.fn(() => ({ failed: true }));
		const boundary = makeComponent({ gdsfe });
		const parent = makeVNode(boundary, null);
		const child = makeVNode(null, parent);

		const result = _catchError(error, child, {});

		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(error);
		expect(boundary.setState).toHaveBeenCalledWith({ failed: true });
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles the error with componentDidCatch and passes errorInfo', () => {
		const error = new Error('didCatch');
		const info = { componentStack: 'stack' };
		let boundary;
		const didCatch = vi.fn(() => {
			boundary._bits |= COMPONENT_DIRTY;
		});
		boundary = makeComponent({ didCatch });
		const child = makeVNode(null, makeVNode(boundary, null));

		expect(() => _catchError(error, child, {}, info)).not.toThrow();
		expect(didCatch).toHaveBeenCalledWith(error, info);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('passes an empty object to componentDidCatch when errorInfo is not provided', () => {
		const error = new Error('noinfo');
		let boundary;
		const didCatch = vi.fn(() => {
			boundary._bits |= COMPONENT_DIRTY;
		});
		boundary = makeComponent({ didCatch });
		const child = makeVNode(null, makeVNode(boundary, null));

		_catchError(error, child, {});
		expect(didCatch).toHaveBeenCalledWith(error, {});
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const error = new Error('both');
		const gdsfe = vi.fn(() => ({ s: 1 }));
		const didCatch = vi.fn();
		const boundary = makeComponent({ gdsfe, didCatch });
		const child = makeVNode(null, makeVNode(boundary, null));

		expect(() => _catchError(error, child, {})).not.toThrow();
		expect(gdsfe).toHaveBeenCalledTimes(1);
		expect(didCatch).toHaveBeenCalledWith(error, {});
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('does not treat the error as handled if the component did not become dirty', () => {
		const error = new Error('not dirty');
		const gdsfe = vi.fn(() => ({}));
		const boundary = makeComponent({ gdsfe, markDirty: false });
		const child = makeVNode(null, makeVNode(boundary, null));

		expect(() => _catchError(error, child, {})).toThrow(error);
		expect(gdsfe).toHaveBeenCalled();
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBe(0);
		// FORCE is still set on attempted boundaries
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('ignores components that are not error boundaries but still sets the force flag', () => {
		const error = new Error('plain');
		const plain = makeComponent();
		const child = makeVNode(null, makeVNode(plain, null));

		expect(() => _catchError(error, child, {})).toThrow(error);
		expect(plain.setState).not.toHaveBeenCalled();
		expect(plain._bits & COMPONENT_FORCE).toBeTruthy();
		expect(plain._bits & COMPONENT_PENDING_ERROR).toBe(0);
	});

	it('skips components that are already processing an exception', () => {
		const error = new Error('skip');
		const gdsfe = vi.fn(() => ({}));
		const busy = makeComponent({
			gdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const child = makeVNode(null, makeVNode(busy, null));

		expect(() => _catchError(error, child, {})).toThrow(error);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(busy.setState).not.toHaveBeenCalled();
		expect(busy._bits & COMPONENT_FORCE).toBe(0);
	});

	it('skips a busy boundary and is handled by a higher boundary', () => {
		const error = new Error('bubble');
		const busyGdsfe = vi.fn(() => ({}));
		const outerGdsfe = vi.fn(() => ({ outer: true }));
		const busy = makeComponent({
			gdsfe: busyGdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const outer = makeComponent({ gdsfe: outerGdsfe });
		const outerV = makeVNode(outer, null);
		const busyV = makeVNode(busy, outerV);
		const child = makeVNode(null, busyV);

		expect(() => _catchError(error, child, {})).not.toThrow();
		expect(busyGdsfe).not.toHaveBeenCalled();
		expect(outerGdsfe).toHaveBeenCalledWith(error);
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('stops at the nearest handling boundary and does not call outer ones', () => {
		const error = new Error('nearest');
		const innerGdsfe = vi.fn(() => ({ inner: true }));
		const outerGdsfe = vi.fn(() => ({ outer: true }));
		const inner = makeComponent({ gdsfe: innerGdsfe });
		const outer = makeComponent({ gdsfe: outerGdsfe });
		const outerV = makeVNode(outer, null);
		const innerV = makeVNode(inner, outerV);
		const child = makeVNode(null, innerV);

		_catchError(error, child, {});
		expect(innerGdsfe).toHaveBeenCalled();
		expect(outerGdsfe).not.toHaveBeenCalled();
		expect(outer._bits & COMPONENT_FORCE).toBe(0);
	});

	it('propagates to the next boundary when the first one cannot handle it', () => {
		const error = new Error('propagate');
		const inner = makeComponent({
			gdsfe: vi.fn(() => ({})),
			markDirty: false
		});
		const outerGdsfe = vi.fn(() => ({ ok: true }));
		const outer = makeComponent({ gdsfe: outerGdsfe });
		const outerV = makeVNode(outer, null);
		const innerV = makeVNode(inner, outerV);
		const child = makeVNode(null, innerV);

		expect(() => _catchError(error, child, {})).not.toThrow();
		expect(outerGdsfe).toHaveBeenCalledWith(error);
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('replaces the error with one thrown inside a boundary and passes it up', () => {
		const original = new Error('original');
		const replacement = new Error('replacement');
		const inner = makeComponent({
			gdsfe: vi.fn(() => {
				throw replacement;
			})
		});
		const outerGdsfe = vi.fn(() => ({}));
		const outer = makeComponent({ gdsfe: outerGdsfe });
		const outerV = makeVNode(outer, null);
		const innerV = makeVNode(inner, outerV);
		const child = makeVNode(null, innerV);

		expect(() => _catchError(original, child, {})).not.toThrow();
		expect(outerGdsfe).toHaveBeenCalledWith(replacement);
	});

	it('throws the replacement error if no outer boundary handles it', () => {
		const original = new Error('original');
		const replacement = new Error('replacement');
		const didCatch = vi.fn(() => {
			throw replacement;
		});
		const boundary = makeComponent({ didCatch });
		const child = makeVNode(null, makeVNode(boundary, null));

		expect(() => _catchError(original, child, {})).toThrow(replacement);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('skips components without a constructor', () => {
		const error = new Error('noctor');
		const comp = makeComponent({ noCtor: true });
		const child = makeVNode(null, makeVNode(comp, null));

		expect(() => _catchError(error, child, {})).toThrow(error);
		expect(comp.setState).not.toHaveBeenCalled();
	});

	it('can throw non-Error values unchanged', () => {
		const child = makeVNode(null, makeVNode(null, null));
		let thrown;
		try {
			_catchError('a string', child, {});
		} catch (e) {
			thrown = e;
		}
		expect(thrown).toBe('a string');
	});
});
