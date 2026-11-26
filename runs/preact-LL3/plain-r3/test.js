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
	getDerivedStateFromError,
	componentDidCatch,
	bits = 0,
	markDirty = true
} = {}) {
	class C {}
	if (getDerivedStateFromError) {
		C.getDerivedStateFromError = getDerivedStateFromError;
	}
	const comp = new C();
	comp._bits = bits;
	comp.setState = vi.fn(() => {
		if (markDirty) comp._bits |= COMPONENT_DIRTY;
	});
	if (componentDidCatch) {
		comp.componentDidCatch = componentDidCatch;
	}
	return comp;
}

function vnodeWith(component, parent = null) {
	return { _parent: parent, _component: component };
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('rethrows the error and resets render count when there are no parents', () => {
		const err = new Error('boom');
		const vnode = vnodeWith(null, null);
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('rethrows when no ancestor has a component', () => {
		const err = new Error('boom');
		const root = vnodeWith(null, null);
		const mid = vnodeWith(null, root);
		const child = vnodeWith(null, mid);
		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not consider the component of the vnode itself, only parents', () => {
		const err = new Error('boom');
		const own = makeComponent({ componentDidCatch: vi.fn() });
		const child = vnodeWith(own, null);
		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(own.componentDidCatch).not.toHaveBeenCalled();
	});

	it('handles error via getDerivedStateFromError', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({ failed: true }));
		const boundary = makeComponent({ getDerivedStateFromError: gdsfe });
		const parent = vnodeWith(boundary, null);
		const child = vnodeWith(null, parent);

		let result;
		expect(() => {
			result = _catchError(err, child, {});
		}).not.toThrow();
		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(boundary.setState).toHaveBeenCalledWith({ failed: true });
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error via componentDidCatch and passes errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const boundary = makeComponent({
			componentDidCatch: vi.fn(function () {
				this._bits |= COMPONENT_DIRTY;
			})
		});
		const parent = vnodeWith(boundary, null);
		const child = vnodeWith(null, parent);

		expect(() => _catchError(err, child, {}, info)).not.toThrow();
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, info);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('passes an empty object as errorInfo when not provided', () => {
		const err = new Error('boom');
		const boundary = makeComponent({
			componentDidCatch: vi.fn(function () {
				this._bits |= COMPONENT_DIRTY;
			})
		});
		const child = vnodeWith(null, vnodeWith(boundary, null));

		_catchError(err, child, {});
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const err = new Error('boom');
		const order = [];
		const boundary = makeComponent({
			getDerivedStateFromError: vi.fn(() => {
				order.push('gdsfe');
				return { e: 1 };
			}),
			componentDidCatch: vi.fn(() => {
				order.push('cdc');
			})
		});
		const child = vnodeWith(null, vnodeWith(boundary, null));

		expect(() => _catchError(err, child, {})).not.toThrow();
		expect(order).toEqual(['gdsfe', 'cdc']);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('continues to the next ancestor when component is not marked dirty', () => {
		const err = new Error('boom');
		const notHandling = makeComponent({
			componentDidCatch: vi.fn(),
			markDirty: false
		});
		const handler = makeComponent({
			getDerivedStateFromError: vi.fn(() => ({ ok: true }))
		});
		const top = vnodeWith(handler, null);
		const mid = vnodeWith(notHandling, top);
		const child = vnodeWith(null, mid);

		expect(() => _catchError(err, child, {})).not.toThrow();
		expect(notHandling.componentDidCatch).toHaveBeenCalled();
		expect(notHandling._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(notHandling._bits & COMPONENT_FORCE).toBeTruthy();
		expect(handler.setState).toHaveBeenCalledWith({ ok: true });
		expect(handler._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('rethrows when no component handles the error', () => {
		const err = new Error('boom');
		const c1 = makeComponent({ componentDidCatch: vi.fn(), markDirty: false });
		const c2 = makeComponent(); // no handlers
		const top = vnodeWith(c1, null);
		const mid = vnodeWith(c2, top);
		const child = vnodeWith(null, mid);

		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(c1.componentDidCatch).toHaveBeenCalled();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('skips components that are already processing an exception', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const processing = makeComponent({
			getDerivedStateFromError: gdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const child = vnodeWith(null, vnodeWith(processing, null));

		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(processing.setState).not.toHaveBeenCalled();
		expect(processing._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('replaces the error with one thrown by a boundary and passes it up', () => {
		const original = new Error('original');
		const second = new Error('from boundary');
		const failing = makeComponent({
			getDerivedStateFromError: vi.fn(() => {
				throw second;
			})
		});
		const handlerCatch = vi.fn(function () {
			this._bits |= COMPONENT_DIRTY;
		});
		const handler = makeComponent({ componentDidCatch: handlerCatch });
		const top = vnodeWith(handler, null);
		const mid = vnodeWith(failing, top);
		const child = vnodeWith(null, mid);

		expect(() => _catchError(original, child, {})).not.toThrow();
		expect(handlerCatch).toHaveBeenCalledWith(second, {});
	});

	it('throws the latest error if a boundary throws and nobody handles it', () => {
		const original = new Error('original');
		const second = new Error('from boundary');
		const failing = makeComponent({
			componentDidCatch: vi.fn(() => {
				throw second;
			})
		});
		const child = vnodeWith(null, vnodeWith(failing, null));

		expect(() => _catchError(original, child, {})).toThrow(second);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not call further ancestors once the error is handled', () => {
		const err = new Error('boom');
		const inner = makeComponent({
			getDerivedStateFromError: vi.fn(() => ({ a: 1 }))
		});
		const outer = makeComponent({
			getDerivedStateFromError: vi.fn(() => ({ b: 1 }))
		});
		const top = vnodeWith(outer, null);
		const mid = vnodeWith(inner, top);
		const child = vnodeWith(null, mid);

		_catchError(err, child, {});
		expect(inner.setState).toHaveBeenCalled();
		expect(outer.getDerivedStateFromError).toBeUndefined;
		expect(outer.setState).not.toHaveBeenCalled();
	});
});
