import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom() {
	return {
		style: {
			setProperty: vi.fn()
		}
	};
}

describe('setStyle (via setProperty with name "style")', () => {
	it('assigns regular properties directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', display: 'block' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.display).toBe('block');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('uses style.setProperty for custom properties (keys starting with "-")', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('uses style.setProperty for vendor-prefixed dash keys', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-transition': 'none' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith(
			'-webkit-transition',
			'none'
		);
	});

	it('sets a regular property to empty string when the new value is null', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('sets a regular property to empty string when the new value is undefined', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('calls setProperty with empty string for custom property with null value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('calls setProperty with empty string for custom property with undefined value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('clears regular properties removed from the old style object', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		dom.style.display = 'block';
		setProperty(
			dom,
			'style',
			{ display: 'block' },
			{ color: 'red', display: 'block' }
		);
		expect(dom.style.color).toBe('');
		expect(dom.style.display).toBe('block');
	});

	it('clears custom properties removed from the old style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--gone': 'x' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--gone', '');
	});

	it('clears all old properties when new value is null', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', null, { color: 'red', '--v': '1' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--v', '');
	});

	it('does not touch properties whose value is unchanged', () => {
		const dom = makeDom();
		const setSpy = vi.fn();
		let color = 'red';
		Object.defineProperty(dom.style, 'color', {
			get: () => color,
			set: v => {
				setSpy(v);
				color = v;
			}
		});
		setProperty(
			dom,
			'style',
			{ color: 'red', '--a': '1' },
			{ color: 'red', '--a': '1' }
		);
		expect(setSpy).not.toHaveBeenCalled();
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('updates only changed properties', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		dom.style.display = 'block';
		setProperty(
			dom,
			'style',
			{ color: 'blue', display: 'block' },
			{ color: 'red', display: 'block' }
		);
		expect(dom.style.color).toBe('blue');
		expect(dom.style.display).toBe('block');
	});

	it('sets cssText when value is a string and does not call setStyle paths', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red;', undefined);
		expect(dom.style.cssText).toBe('color: red;');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('resets cssText when old value was a string and applies new object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'green' }, 'color: red;');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.color).toBe('green');
	});

	it('handles mixed regular and custom properties together', () => {
		const dom = makeDom();
		setProperty(
			dom,
			'style',
			{ color: 'red', '--size': '10px' },
			undefined
		);
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--size', '10px');
	});
});
