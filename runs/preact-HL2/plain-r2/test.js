import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom() {
	return {
		style: {
			setProperty: vi.fn()
		}
	};
}

describe('setStyle (via setProperty)', () => {
	it('assigns regular style properties directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red', display: 'block' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.display).toBe('block');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('uses style.setProperty for custom properties starting with "--"', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('uses style.setProperty for any key starting with "-" (vendor prefixes)', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '-webkit-transition': 'none' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith(
			'-webkit-transition',
			'none'
		);
	});

	it('sets a custom property to empty string when value is null', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, {});
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('sets a custom property to empty string when value is undefined', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': 'a' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('sets a regular property to empty string when value is null', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('sets a regular property to empty string when value is undefined', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('clears regular properties removed from the old style object', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		dom.style.display = 'block';
		setProperty(dom, 'style', { display: 'block' }, { color: 'red', display: 'block' });
		expect(dom.style.color).toBe('');
		expect(dom.style.display).toBe('block');
	});

	it('clears custom properties removed from the old style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--gone': '1px' });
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
		setProperty(
			dom,
			'style',
			{ color: 'red', '--v': '1' },
			{ color: 'red', '--v': '1' }
		);
		expect(dom.style.setProperty).not.toHaveBeenCalled();
		expect(dom.style.color).toBeUndefined();
	});

	it('updates properties whose value changed', () => {
		const dom = makeDom();
		setProperty(
			dom,
			'style',
			{ color: 'blue', '--v': '2' },
			{ color: 'red', '--v': '1' }
		);
		expect(dom.style.color).toBe('blue');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--v', '2');
	});

	it('passes falsy but non-null values (empty string) through', () => {
		const dom = makeDom();
		dom.style.color = 'red';
		setProperty(dom, 'style', { color: '', '--v': '' }, { color: 'red', '--v': 'x' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--v', '');
	});

	it('does not treat 0 as null', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { opacity: 0, '--n': 0 }, {});
		expect(dom.style.opacity).toBe(0);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--n', 0);
	});
});
