import { afterEach, expect, it, vi } from 'vitest';
import { legacyCopy } from '../../resources/js/hooks/use-clipboard';

/**
 * On plain http the copy goes through a hidden field that must hold the focus. An open dialog pulls the
 * focus back from anything outside it, so there the field has to sit inside the dialog.
 */
const fakePage = (inDialog: boolean) => {
    const box = () => ({ appendChild: vi.fn(), removeChild: vi.fn() });
    const body = box();
    const dialog = box();
    const button = {
        closest: () => (inDialog ? dialog : null),
        focus: vi.fn(),
    };
    const field = {
        style: {},
        setAttribute: vi.fn(),
        select: vi.fn(),
        focus: vi.fn(),
        setSelectionRange: vi.fn(),
        remove: vi.fn(),
    };
    vi.stubGlobal('document', {
        activeElement: button,
        body,
        createElement: () => field,
        execCommand: () => true,
    });

    return { body, dialog, button };
};

afterEach(() => vi.unstubAllGlobals());

it('copies from inside the open dialog, then gives the focus back', () => {
    const { body, dialog, button } = fakePage(true);

    expect(legacyCopy('Hi team!')).toBe(true);
    expect(dialog.appendChild).toHaveBeenCalledOnce();
    expect(body.appendChild).not.toHaveBeenCalled();
    expect(button.focus).toHaveBeenCalledOnce();
});

it('copies from the page when no dialog is open', () => {
    const { body } = fakePage(false);

    expect(legacyCopy('Hi team!')).toBe(true);
    expect(body.appendChild).toHaveBeenCalledOnce();
});
