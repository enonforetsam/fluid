/* Fluid's house mix: the looks that open as a dither, and the style each one suits.
   Every other look opens as designed. Shared by the Explore page and the Studio.
   Keys are catalogue look ids; values are engine dither styles. */
(function (root) {
  root.FLUID_DITHER_MIX = Object.freeze({
    bloom: 'fine', horizon: 'classic', twilight: 'halftone',
    afterglow: 'classic', sumi: 'fine', magma: 'grain', tide: 'diagonal',
    cymatic: 'fine', mandala: 'classic', ripple: 'halftone', gyre: 'chunky',
    sunflower: 'dots', cassini: 'grain',
    escher: 'classic'
  });
})(typeof window !== 'undefined' ? window : globalThis);
