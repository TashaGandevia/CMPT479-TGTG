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

function makeBoundary({
	getDerivedStateFromError,
	componentDidCatch,
	markDirty = true,
	bits = 0
} = {}) {
	const component = {
		_bits: bits,
		constructor: { getDerivedStateFromError },
		setState: vi.fn(function () {
			if (markDirty) this._bits |= COMPONENT_DIRTY;
		})
	};
	if (componentDidCatch) component.componentDidCatch = componentDidCatch;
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

	it('rethrows the error and resets the render count when there is no parent', () => {
		const error = new Error('boom');
		expect(() => _catchError(error, { _parent: null })).toThrow(error);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('rethrows when no ancestor has a component', () => {
		const error = new Error('no comps');
		const vnode = {
			_parent: { _parent: { _parent: null, _component: null }, _component: null }
		};
		expect(() => _catchError(error, vnode)).toThrow(error);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('handles error with getDerivedStateFromError and returns undefined', () => {
		const error = new Error('x');
		const gdsfe = vi.fn(() => ({ failed: true }));
		const boundary = makeBoundary({ getDerivedStateFromError: gdsfe });
		const vnode = chain(boundary);

		const result = _catchError(error, vnode);

		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(error);
		expect(boundary.setState).toHaveBeenCalledWith({ failed: true });
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error with componentDidCatch and passes errorInfo', () => {
		const error = new Error('x');
		const info = { componentStack: 'stack' };
		const boundary = makeBoundary({
			componentDidCatch: vi.fn(function () {
				this._bits |= COMPONENT_DIRTY;
			})
		});
		_catchError(error, chain(boundary), undefined, info);
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(error, info);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('passes an empty object when errorInfo is not provided', () => {
		const error = new Error('x');
		const boundary = makeBoundary({
			componentDidCatch: vi.fn(function () {
				this._bits |= COMPONENT_DIRTY;
			})
		});
		_catchError(error, chain(boundary));
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(error, {});
	});

	it('does not treat the component as handling when it does not become dirty', () => {
		const error = new Error('not handled');
		const boundary = makeBoundary({
			getDerivedStateFromError: () => ({}),
			markDirty: false
		});
		expect(() => _catchError(error, chain(boundary))).toThrow(error);
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(boundary._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('ignores components that are not error boundaries', () => {
		const error = new Error('plain');
		const plain = makeBoundary();
		expect(() => _catchError(error, chain(plain))).toThrow(error);
		expect(plain.setState).not.toHaveBeenCalled();
	});

	it('skips components already processing an exception', () => {
		const error = new Error('skip');
		const gdsfe = vi.fn(() => ({}));
		const skipped = makeBoundary({
			getDerivedStateFromError: gdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		expect(() => _catchError(error, chain(skipped))).toThrow(error);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(skipped._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('walks up to the nearest ancestor that handles the error', () => {
		const error = new Error('up');
		const plain = makeBoundary();
		const boundary = makeBoundary({ getDerivedStateFromError: () => ({ a: 1 }) });
		const outer = makeBoundary({ getDerivedStateFromError: vi.fn(() => ({})) });
		_catchError(error, chain(plain, boundary, outer));
		expect(boundary.setState).toHaveBeenCalledTimes(1);
		expect(outer.setState).not.toHaveBeenCalled();
	});

	it('does not examine the component of the vnode passed in', () => {
		const error = new Error('self');
		const own = makeBoundary({ getDerivedStateFromError: vi.fn(() => ({})) });
		const vnode = { _parent: null, _component: own };
		expect(() => _catchError(error, vnode)).toThrow(error);
		expect(own.setState).not.toHaveBeenCalled();
	});

	it('replaces the error with one thrown by a boundary and passes it to the next', () => {
		const original = new Error('original');
		const thrown = new Error('from boundary');
		const inner = makeBoundary({
			getDerivedStateFromError: () => {
				throw thrown;
			}
		});
		const outerGdsfe = vi.fn(() => ({}));
		const outer = makeBoundary({ getDerivedStateFromError: outerGdsfe });
		_catchError(original, chain(inner, outer));
		expect(outerGdsfe).toHaveBeenCalledWith(thrown);
	});

	it('throws the replacement error when nobody handles it', () => {
		const original = new Error('original');
		const thrown = new Error('replacement');
		const inner = makeBoundary({
			componentDidCatch: () => {
				throw thrown;
			}
		});
		expect(() => _catchError(original, chain(inner))).toThrow(thrown);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('calls both getDerivedStateFromError and componentDidCatch when present', () => {
		const error = new Error('both');
		const boundary = makeBoundary({
			getDerivedStateFromError: vi.fn(() => ({ s: 1 })),
			componentDidCatch: vi.fn()
		});
		_catchError(error, chain(boundary));
		expect(boundary.setState).toHaveBeenCalledWith({ s: 1 });
		expect(boundary.componentDidCatch).toHaveBeenCalledWith(error, {});
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});
});
