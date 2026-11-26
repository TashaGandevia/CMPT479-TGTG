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
	gdsfe,
	didCatch,
	markDirty = true,
	bits = 0
} = {}) {
	const comp = {
		_bits: bits,
		constructor: gdsfe ? { getDerivedStateFromError: gdsfe } : {},
		setState: vi.fn(function () {
			if (markDirty) this._bits |= COMPONENT_DIRTY;
		})
	};
	if (didCatch) comp.componentDidCatch = didCatch;
	return comp;
}

function makeVNode(component, parent) {
	return { _component: component, _parent: parent || null };
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('throws the original error and resets render count when there is no parent', () => {
		const err = new Error('boom');
		const vnode = makeVNode(null, null);
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('skips ancestors without components and rethrows', () => {
		const err = new Error('boom');
		const root = makeVNode(null, null);
		const mid = makeVNode(null, root);
		const child = makeVNode(null, mid);
		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('handles error via getDerivedStateFromError and returns without throwing', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({ failed: true }));
		const comp = makeComponent({ gdsfe });
		const parent = makeVNode(comp, null);
		const child = makeVNode(null, parent);

		const result = _catchError(err, child, {});
		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(comp.setState).toHaveBeenCalledWith({ failed: true });
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('calls componentDidCatch with error and errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const comp = makeComponent({ didCatch: null });
		comp.componentDidCatch = vi.fn(function () {
			this._bits |= COMPONENT_DIRTY;
		});
		const parent = makeVNode(comp, null);
		const child = makeVNode(null, parent);

		_catchError(err, child, {}, info);
		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, info);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('passes an empty object to componentDidCatch when errorInfo is missing', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		comp.componentDidCatch = vi.fn(function () {
			this._bits |= COMPONENT_DIRTY;
		});
		const child = makeVNode(null, makeVNode(comp, null));

		_catchError(err, child, {});
		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('does not mark handled if the component is not dirty after handlers; rethrows', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const comp = makeComponent({ gdsfe, markDirty: false });
		const child = makeVNode(null, makeVNode(comp, null));

		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(gdsfe).toHaveBeenCalled();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('ignores components that are already processing an exception', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const comp = makeComponent({
			gdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const child = makeVNode(null, makeVNode(comp, null));

		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(comp.setState).not.toHaveBeenCalled();
		expect(comp._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('ignores components without any error handlers', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		const child = makeVNode(null, makeVNode(comp, null));

		expect(() => _catchError(err, child, {})).toThrow(err);
		expect(comp.setState).not.toHaveBeenCalled();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('walks up to the nearest ancestor that handles the error', () => {
		const err = new Error('boom');
		const plain = makeComponent();
		const boundary = makeComponent({ gdsfe: () => ({ e: 1 }) });
		const outer = makeComponent({ gdsfe: vi.fn(() => ({})) });

		const outerV = makeVNode(outer, null);
		const boundaryV = makeVNode(boundary, outerV);
		const plainV = makeVNode(plain, boundaryV);
		const child = makeVNode(null, plainV);

		_catchError(err, child, {});
		expect(boundary.setState).toHaveBeenCalledWith({ e: 1 });
		expect(outer.setState).not.toHaveBeenCalled();
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('does not handle the error on the vnode itself, only on its ancestors', () => {
		const err = new Error('boom');
		const self = makeComponent({ gdsfe: vi.fn(() => ({})) });
		const selfV = makeVNode(self, null);

		expect(() => _catchError(err, selfV, {})).toThrow(err);
		expect(self.setState).not.toHaveBeenCalled();
	});

	it('replaces the error with one thrown from a handler and passes it up', () => {
		const err = new Error('original');
		const newErr = new Error('from handler');
		const bad = makeComponent({
			gdsfe: () => {
				throw newErr;
			}
		});
		const outerGdsfe = vi.fn(() => ({}));
		const outer = makeComponent({ gdsfe: outerGdsfe });

		const child = makeVNode(null, makeVNode(bad, makeVNode(outer, null)));

		_catchError(err, child, {});
		expect(outerGdsfe).toHaveBeenCalledWith(newErr);
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(bad._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('throws the handler error if no ancestor handles it', () => {
		const err = new Error('original');
		const newErr = new Error('from handler');
		const bad = makeComponent();
		bad.componentDidCatch = () => {
			throw newErr;
		};
		const child = makeVNode(null, makeVNode(bad, null));

		expect(() => _catchError(err, child, {})).toThrow(newErr);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('calls both getDerivedStateFromError and componentDidCatch when present', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({ x: 1 }));
		const comp = makeComponent({ gdsfe });
		comp.componentDidCatch = vi.fn();
		const child = makeVNode(null, makeVNode(comp, null));

		_catchError(err, child, {}, { componentStack: 's' });
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, {
			componentStack: 's'
		});
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});
});
