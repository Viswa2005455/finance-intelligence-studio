/** Use as a ref on something that opens elsewhere on the page after a tap, so it is not left off screen on a phone. */
export const bringIntoView = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: 'nearest' });
