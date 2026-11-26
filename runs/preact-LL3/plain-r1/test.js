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

function makeBoundary({ gdsfe, didCatch, markDirty = true, bits = 0 } = {}) {
	const component = {
		_bits: bits,
		constructor: gdsfe ? { getDerivedStateFromError: gdsfe } : {},
		setState: vi.fn(function () {
			if (markDirty) this._bits |= COMPONENT_DIRTY;
		})
	};
	if (didCatch) {
		component.componentDidCatch = didCatch;
	}
	return component;
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('rethrows the error and resets render count when there are no parents', () => {
		const error = new Error('boom');
		const vnode = { _parent: null };
		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('rethrows when parents have no component', () => {
		const error = new Error('boom');
		const vnode = { _parent: { _parent: { _parent: null } } };
		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not consider the vnode itself, only its parents', () => {
		const error = new Error('boom');
		const own = makeBoundary({ gdsfe: vi.fn(() => ({})) });
		const vnode = { _component: own, _parent: null };
		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(own.setState).not.toHaveBeenCalled();
	});

	it('handles error with getDerivedStateFromError', () => {
		const error = new Error('boom');
		const newState = { failed: true };
		const gdsfe = vi.fn(() => newState);
		const boundary = makeBoundary({ gdsfe });
		const vnode = { _parent: { _component: boundary, _parent: null } };

		expect(() => _catchError(error, vnode, {})).not.toThrow();
		expect(gdsfe).toHaveBeenCalledWith(error);
		expect(boundary.setState).toHaveBeenCalledWith(newState);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error with componentDidCatch and passes errorInfo', () => {
		const error = new Error('boom');
		const info = { componentStack: 'stack' };
		const boundary = makeBoundary({
			didCatch: vi.fn(function () {
				this._bits |= COMPONENT_DIRTY;
			})
		});
		const vnode = { _parent: { _component: boundary, _parent: null } };

		_catchError(error, vnode, {}, info);
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(error, info);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('passes an empty object to componentDidCatch when errorInfo is missing', () => {
		const error = new Error('boom');
		const boundary = makeBoundary({
			didCatch: vi.fn(function () {
				this._bits |= COMPONENT_DIRTY;
			})
		});
		const vnode = { _parent: { _component: boundary, _parent: null } };

		_catchError(error, vnode, {});
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(error, {});
	});

	it('does not handle when the component is not dirty after handlers', () => {
		const error = new Error('boom');
		const boundary = makeBoundary({
			gdsfe: () => ({}),
			markDirty: false
		});
		const vnode = { _parent: { _component: boundary, _parent: null } };

		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not treat a plain component without handlers as a boundary', () => {
		const error = new Error('boom');
		const plain = makeBoundary();
		const vnode = { _parent: { _component: plain, _parent: null } };

		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(plain.setState).not.toHaveBeenCalled();
	});

	it('skips components that are already processing an exception', () => {
		const error = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const skipped = makeBoundary({
			gdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const vnode = { _parent: { _component: skipped, _parent: null } };

		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(skipped.setState).not.toHaveBeenCalled();
	});

	it('walks up to the next boundary when the first parent is skipped', () => {
		const error = new Error('boom');
		const skipped = makeBoundary({
			gdsfe: vi.fn(() => ({})),
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const outer = makeBoundary({ gdsfe: vi.fn(() => ({ ok: 1 })) });
		const vnode = {
			_parent: {
				_component: skipped,
				_parent: { _component: outer, _parent: null }
			}
		};

		expect(() => _catchError(error, vnode, {})).not.toThrow();
		expect(skipped.setState).not.toHaveBeenCalled();
		expect(outer.setState).toHaveBeenCalledWith({ ok: 1 });
	});

	it('uses the innermost boundary first and stops once handled', () => {
		const error = new Error('boom');
		const inner = makeBoundary({ gdsfe: vi.fn(() => ({ a: 1 })) });
		const outer = makeBoundary({ gdsfe: vi.fn(() => ({ b: 1 })) });
		const vnode = {
			_parent: {
				_component: inner,
				_parent: { _component: outer, _parent: null }
			}
		};

		_catchError(error, vnode, {});
		expect(inner.setState).toHaveBeenCalled();
		expect(outer.setState).not.toHaveBeenCalled();
	});

	it('replaces the error with one thrown by a boundary and passes it up', () => {
		const original = new Error('original');
		const replaced = new Error('from boundary');
		const inner = makeBoundary({
			gdsfe: () => {
				throw replaced;
			}
		});
		const outerGdsfe = vi.fn(() => ({}));
		const outer = makeBoundary({ gdsfe: outerGdsfe });
		const vnode = {
			_parent: {
				_component: inner,
				_parent: { _component: outer, _parent: null }
			}
		};

		_catchError(original, vnode, {});
		expect(outerGdsfe).toHaveBeenCalledWith(replaced);
	});

	it('throws the latest error when a boundary throws and nothing handles it', () => {
		const original = new Error('original');
		const replaced = new Error('from boundary');
		const inner = makeBoundary({
			didCatch: () => {
				throw replaced;
			}
		});
		const vnode = { _parent: { _component: inner, _parent: null } };

		expect(() => _catchError(original, vnode, {})).toThrow(replaced);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const error = new Error('boom');
		const didCatch = vi.fn();
		const boundary = makeBoundary({
			gdsfe: () => ({ s: 1 }),
			didCatch
		});
		const vnode = { _parent: { _component: boundary, _parent: null } };

		_catchError(error, vnode, {}, { componentStack: 'x' });
		expect(boundary.setState).toHaveBeenCalledWith({ s: 1 });
		expect(didCatch).toHaveBeenCalledWith(error, { componentStack: 'x' });
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});
});
