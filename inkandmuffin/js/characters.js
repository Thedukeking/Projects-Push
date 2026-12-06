// Ink, Muffin, and the two companions. Drawn as ink, with a wash that sits a little off the line.

export const LINES = {
  "helper-ink": { cheer: "Neat.", wince: "Careful." },
  "helper-muffin": { cheer: "We did it.", wince: "Oof." },
  "helper-owl": { cheer: "Oh. Nice.", wince: "Mm." },
  "helper-hedge": { cheer: "Ha.", wince: "Eep." },
};

const INK = `
<svg class="pal pal-ink" viewBox="0 0 160 180" aria-hidden="true">
  <g class="bob">
    <path class="wash" d="M54 118c2 22 28 34 52 22 16-8 18-28 8-42-14 2-40-2-60 20z"/>
    <g class="tail">
      <path class="stroke" d="M50 122c-16 2-28-10-26-26 2-14 10-18 8-28"/>
      <path class="stroke" d="M32 70c2-6 8-8 10-4"/>
    </g>
    <path class="stroke" d="M62 146c-18-2-30-20-24-42 4-16 18-26 34-24 2 10 6 16 16 22 8 18-4 40-26 44z"/>
    <path class="stroke" d="M78 78c2 14 10 22 24 24"/>
    <path class="stroke" d="M108 98c10 6 20 4 26-6 4-8 2-18-6-24"/>
    <path class="stroke ear" d="M86 62l2-24 20 18"/>
    <path class="stroke ear" d="M112 52l16-22 12 20"/>
    <path class="ear-in" d="M92 56l1-10 8 8"/>
    <path class="stroke" d="M84 70c8-8 22-12 36-6 10 4 16 14 14 24 0 14-12 26-28 28-16 2-30-8-34-22-2-8 2-16 12-24z"/>
    <g class="eyes">
      <ellipse class="open eye" cx="98" cy="78" rx="3.4" ry="2.3"/>
      <ellipse class="open eye" cx="118" cy="76" rx="3.4" ry="2.3"/>
      <path class="shut" d="M94 79c3 2.4 8 2.4 11 0M114 77c3 2.4 8 2.4 11 0"/>
    </g>
    <path class="stroke" d="M108 90l5 3-7 2"/>
    <path class="stroke" d="M104 96c4 2 8 1 10-1"/>
    <path class="stroke whisk" d="M78 84h-18M80 92h-16M132 82h16M130 90h14"/>
    <path class="stroke" d="M74 142c8 8 16 6 18-2M100 146c8 6 16 2 16-6"/>
  </g>
</svg>`;

const MUFFIN = `
<svg class="pal pal-muffin" viewBox="0 0 160 180" aria-hidden="true">
  <g class="bob">
    <path class="wash" d="M46 124c6 26 40 36 66 18 14-10 14-30 2-42-22 4-58-2-68 24z"/>
    <g class="tail">
      <path class="stroke" d="M42 118c-8 8-6 20 4 24 8 2 14-4 12-12"/>
    </g>
    <path class="stroke fluff" d="M58 132c-4 8-2 14 6 16M70 140c-2 8 2 14 10 12M96 142c2 8 10 10 14 2"/>
    <path class="stroke" d="M78 150c-26-2-40-24-32-48 6-16 22-26 40-24 20 2 36 16 38 36 2 22-16 38-46 36z"/>
    <path class="stroke" d="M70 96c-6-2-14 2-16 10"/>
    <path class="stroke ear" d="M62 78c-14 10-16 28-6 34"/>
    <path class="stroke ear" d="M112 70c16 6 22 24 10 36"/>
    <path class="stroke" d="M86 104c-6-18 4-36 22-40 16-2 30 10 32 26 2 18-10 32-28 34-16 2-28-6-26-20z"/>
    <g class="eyes">
      <circle class="open eye" cx="96" cy="86" r="3.2"/>
      <circle class="open eye" cx="116" cy="86" r="3.2"/>
      <path class="shut" d="M91 87c4 3 10 3 14 0M111 87c4 3 10 3 14 0"/>
    </g>
    <path class="stroke" d="M104 98c2 2 6 2 8 0"/>
    <path class="tongue" d="M106 100c2 6 6 6 8 0"/>
    <path class="stroke" d="M100 108c6 4 12 2 16-2"/>
    <path class="stroke" d="M72 146c6 6 12 4 14-2M104 148c8 5 14 1 14-6"/>
  </g>
</svg>`;

const OWL = `
<svg class="pal pal-owl" viewBox="0 0 160 180" aria-hidden="true">
  <g class="bob">
    <path class="wash" d="M48 100c4 36 34 52 62 36 18-10 22-36 8-54-18 6-52 0-70 18z"/>
    <path class="stroke" d="M34 132c28 8 70 8 96-4"/>
    <path class="stroke" d="M58 132c-2 16 4 28 14 30M108 128c4 16 2 28-8 32"/>
    <path class="stroke wing" d="M52 108c-10 10-8 32 6 40 8-16 10-28 6-40z"/>
    <path class="stroke" d="M70 146c-8-8-16-34-8-58 6-18 22-30 40-28 16 2 30 14 34 32 4 22-6 46-24 56-16 8-32 6-42-2z"/>
    <path class="stroke" d="M78 78c2-16 14-24 24-20"/>
    <path class="stroke ear" d="M74 70l4-16 10 12"/>
    <path class="stroke ear" d="M112 64l12-14 4 16"/>
    <g class="eyes">
      <circle class="open eye" cx="86" cy="96" r="8"/>
      <circle class="open eye" cx="114" cy="96" r="8"/>
      <circle class="pupil" cx="86" cy="97" r="2.4"/>
      <circle class="pupil" cx="114" cy="97" r="2.4"/>
      <path class="lid" d="M78 88c6-12 16-12 20 0-4 6-14 8-20 0z"/>
      <path class="lid" d="M106 88c6-12 16-12 20 0-4 6-14 8-20 0z"/>
      <path class="shut" d="M78 98c6 4 12 4 18 0M106 98c6 4 12 4 18 0"/>
    </g>
    <path class="beak" d="M96 108l6 10 6-10z"/>
  </g>
</svg>`;

const HEDGE = `
<svg class="pal pal-hedge" viewBox="0 0 160 180" aria-hidden="true">
  <g class="bob">
    <path class="wash" d="M50 120c4 24 36 34 60 16 12-8 14-26 4-38-16 4-48 0-64 22z"/>
    <g class="spines">
      <path class="stroke" d="M70 78l-8-18M82 70l-2-20M94 66l4-20M106 70l12-16M116 80l16-10M122 94l16-2M70 92l-14-10M64 106l-14-2"/>
    </g>
    <path class="stroke" d="M78 150c-22-4-34-24-28-46 4-16 18-28 36-30 16-2 34 6 42 22 8 16 4 36-10 48-12 10-26 12-40 6z"/>
    <g class="face">
      <path class="stroke" d="M108 112c8 2 18 8 22 16 2 6-2 10-8 8"/>
      <path class="stroke" d="M128 120l10 2M130 128l8 4"/>
      <g class="eyes">
        <circle class="open eye" cx="96" cy="112" r="2.6"/>
        <circle class="open eye" cx="110" cy="114" r="2.6"/>
        <path class="shut" d="M92 113c3 2 7 2 9 0M106 115c3 2 7 2 9 0"/>
      </g>
      <path class="stroke" d="M118 132c2 2 6 2 8-1"/>
    </g>
    <path class="stroke" d="M76 148c4 6 10 6 12 0M98 150c5 5 12 3 12-4"/>
  </g>
</svg>`;

const MARK = {
  "helper-ink": INK,
  "helper-muffin": MUFFIN,
  "helper-owl": OWL,
  "helper-hedge": HEDGE,
};

export function characterSvg(id) {
  return MARK[id] || MARK["helper-ink"];
}

export function helperName(id) {
  return {
    "helper-ink": "Ink",
    "helper-muffin": "Muffin",
    "helper-owl": "Owl",
    "helper-hedge": "Hedgehog",
  }[id] || "Ink";
}
