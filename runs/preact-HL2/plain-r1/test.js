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
	it('assigns regular style properties directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', display: 'block' }, null);
		expect(dom.style.color).toBe('red');
		expect(dom.style.display).toBe('block');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('uses style.setProperty for custom properties starting with "-"', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, null);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('uses style.setProperty for keys starting with a single dash (e.g. vendor prefixes)', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-transition': 'none' }, null);
		expect(dom.style.setProperty).toHaveBeenCalledWith(
			'-webkit-transition',
			'none'
		);
	});

	it('clears a regular property to an empty string when the value is removed', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', {}, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('clears a regular property when the new value is null', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('clears a regular property when the new value is undefined', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('calls style.setProperty with empty string when a custom property is removed', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--x': 'red' });
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('calls style.setProperty with empty string when a custom property is set to null', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': 'red' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('calls style.setProperty with empty string when a custom property is set to undefined', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': 'red' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('passes falsy-but-not-null values such as 0 through for custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--n': 0 }, null);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--n', 0);
	});

	it('passes an empty string value through for custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--n': '' }, { '--n': 'a' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--n', '');
	});

	it('sets an empty string value on regular properties', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: '' }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('does not touch properties whose value did not change', () => {
		const dom = makeDom();
		setProperty(
			dom,
			'style',
			{ color: 'red', '--x': '1' },
			{ color: 'red', '--x': '1' }
		);
		expect(dom.style.color).toBeUndefined();
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('handles mixed regular and custom properties in one update', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(
			dom,
			'style',
			{ '--a': '2', width: '10px' },
			{ '--a': '1', color: 'red' }
		);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--a', '2');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--a', '2');
		expect(dom.style.width).toBe('10px');
		expect(dom.style.color).toBe('');
	});
});
