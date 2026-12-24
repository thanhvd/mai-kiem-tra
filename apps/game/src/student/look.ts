import type { StudentLook } from '@mkt/core';

/*
 * minh-body.svg and minh-arm.svg hold every variant at once. A part with `data-when` is only drawn
 * while one of the IDs in it is chosen, as described in assets/ASSETS.md.
 */

/** The same text for the same look, whatever object it comes from. */
export function lookKey({ bodyId, hairId, shirtId }: StudentLook): string {
  return [bodyId, hairId, shirtId].join(' ');
}

export function isWorn(when: string, look: StudentLook): boolean {
  const chosen: readonly string[] = [look.bodyId, look.hairId, look.shirtId];
  return when.split(/\s+/).some((id) => chosen.includes(id));
}

/** The picture in this look and this size, or null when the text is not an SVG picture. */
export function dressSvg(source: string, look: StudentLook, size: number): string | null {
  const page = new DOMParser().parseFromString(source, 'image/svg+xml');
  const svg = page.documentElement;
  // Something else can arrive under the name of the file, like the login page of a network.
  if (svg.localName !== 'svg' || page.querySelector('parsererror')) {
    return null;
  }
  for (const part of svg.querySelectorAll('[data-when]')) {
    if (!isWorn(part.getAttribute('data-when') ?? '', look)) {
      part.remove();
    }
  }
  svg.setAttribute('width', `${String(size)}px`);
  svg.setAttribute('height', `${String(size)}px`);
  return new XMLSerializer().serializeToString(svg);
}

/** Rejects when the browser cannot draw it. */
export async function pictureOf(svg: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    return await new Promise((resolve, reject) => {
      const picture = new Image();
      picture.onload = () => {
        resolve(picture);
      };
      picture.onerror = () => {
        reject(new Error('Picture cannot be drawn'));
      };
      picture.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
