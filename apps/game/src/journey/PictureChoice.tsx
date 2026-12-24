import type { QuestionPicture } from '@mkt/content';

const FLOOR = 84;
/** Room is left on the right for what lies beside. */
const CENTER = 55;
const BESIDE = 119;

const TOP: Record<QuestionPicture['anchor'], number> = { desk: 38, chair: 52, bag: 42, box: 50 };
const HEIGHT: Record<QuestionPicture['object'], number> = { pencil: 8, ruler: 10, book: 13, pencil_case: 14 };

function Thing({ object }: { readonly object: QuestionPicture['object'] }) {
  switch (object) {
    case 'pencil':
      return (
        <>
          <path d="M-17 -4h25l9 4l-9 4h-25z" fill="#ffc531" />
          <path d="M-17 -4h6v8h-6z" fill="#e2574c" />
        </>
      );
    case 'ruler':
      return (
        <>
          <path d="M-20 -5h40v10h-40z" fill="#8fd3a5" />
          <path d="M-12 -5v4M-4 -5v4M4 -5v4M12 -5v4" />
        </>
      );
    case 'book':
      return (
        <>
          <path d="M-16 -6.500h32v13h-32z" fill="#e2574c" />
          <path d="M-12 2.500h28" stroke="#fffdf5" />
        </>
      );
    case 'pencil_case':
      return (
        <>
          <rect x="-19" y="-7" width="38" height="14" rx="6" fill="#b58be0" />
          <path d="M-13 -2h24M11 -2v4" />
        </>
      );
  }
}

/** `isOpen` leaves room for something that sticks out of it. */
function Anchor({ anchor, isOpen }: { readonly anchor: QuestionPicture['anchor']; readonly isOpen: boolean }) {
  switch (anchor) {
    case 'desk':
      return (
        <>
          <path d="M18 45v39M92 45v39" strokeWidth="5" />
          <path d="M10 38h90v8h-90z" fill="#d99a5b" />
        </>
      );
    case 'chair':
      return (
        <>
          <path d="M32 58v26M78 58v26" strokeWidth="4" />
          <path d="M28 10h8v44h-8z" fill="#8ec5ee" />
          <path d="M28 52h54v7h-54z" fill="#8ec5ee" />
        </>
      );
    case 'bag':
      return (
        <>
          {!isOpen && <path d="M45 42v-7h20v7" fill="none" />}
          <rect x="29" y="42" width="52" height="42" rx="9" fill="#4d8fd6" />
          <rect x="38" y="60" width="34" height="17" rx="4" fill="#8ec5ee" />
        </>
      );
    case 'box':
      return (
        <>
          {isOpen && <path d="M27 50l-11 -9M83 50l11 -9" />}
          <path d="M27 50h56v34h-56z" fill="#e8c48a" />
          <path d="M49 50h12v11h-12z" fill="#fffdf5" />
        </>
      );
  }
}

/** Put together from parts, so that the answers differ only in what the question is about. */
export function PictureChoice({ picture: { object, place, anchor } }: { readonly picture: QuestionPicture }) {
  const half = HEIGHT[object] / 2;
  const position = {
    on: `translate(${String(CENTER)} ${String(TOP[anchor] - half)})`,
    under: `translate(${String(CENTER)} ${String(FLOOR - half)})`,
    beside: `translate(${String(BESIDE)} ${String(FLOOR - half)})`,
    in: `translate(${String(CENTER)} ${String(TOP[anchor] - 4)}) rotate(-72)`,
  }[place];
  const thing = (
    <g transform={position}>
      <Thing object={object} />
    </g>
  );
  return (
    <svg
      viewBox="0 0 142 92"
      aria-hidden="true"
      fill="none"
      stroke="#1c2b4a"
      strokeWidth="2.500"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 86h134" />
      {/* In front of a thing that is inside, behind every other one. */}
      {place === 'in' && thing}
      <Anchor anchor={anchor} isOpen={place === 'in'} />
      {place !== 'in' && thing}
    </svg>
  );
}
