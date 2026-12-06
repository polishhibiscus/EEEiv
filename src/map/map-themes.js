/**
 * Industrial Visit 2026 · EEE — Adaptive Map Themes & Per-Leg Track Styling
 * Maps all 8 destinations and 10 legs from original-source/data.js to distinct
 * color palettes, track strokes, and focus interactions.
 */

export const PLACE_THEMES = {
  kottayam:  { theme: 'kerala-coast', region: 'Kerala Backwaters' },
  agra:      { theme: 'heritage-agra',  region: 'Mughal Heritage' },
  dausa:     { theme: 'heritage-agra',   region: 'Rajasthan Gateway' },
  jaisalmer: { theme: 'thar-desert',  region: 'Thar Desert' },
  delhi:     { theme: 'capital-delhi',  region: 'National Capital' },
  manali:    { theme: 'alpine-manali',  region: 'Pir Panjal Range' },
  kasol:     { theme: 'parvati-kasol',  region: 'Parvati Valley' },
  ernakulam: { theme: 'kerala-coast',  region: 'Kochi Coast' },
};

/**
 * Every journey leg has its own unmistakable track color and stroke language.
 * - Rail legs: bold solid tracks with distinct train colors
 * - Night buses: medium dashed tracks
 * - Local roads: fine dotted/dashed earth tones
 */
export const LEG_TRACK_STYLES = {
  himsagar: {
    theme: 'kerala-coast',
    color: '#0f766e', // Deep backwater teal
    casing: '#ffffff',
    weight: 4.5,
    dashArray: null,
  },
  'agra-dausa': {
    theme: 'heritage-agra',
    color: '#b44327', // Sandstone rust
    weight: 3,
    dashArray: '4 6',
  },
  swarn: {
    theme: 'thar-desert',
    color: '#c27803', // Golden desert ochre
    casing: '#ffffff',
    weight: 4.5,
    dashArray: null,
  },
  'sam-loop': {
    theme: 'thar-desert',
    color: '#d97706', // Warm amber
    weight: 3,
    dashArray: '3 6',
  },
  runicha: {
    theme: 'capital-delhi',
    color: '#4338ca', // Royal indigo
    casing: '#ffffff',
    weight: 4.5,
    dashArray: null,
  },
  'delhi-manali': {
    theme: 'alpine-manali',
    color: '#0369a1', // Alpine glacier blue
    weight: 3.8,
    dashArray: '10 7',
  },
  'manali-kasol': {
    theme: 'alpine-manali',
    color: '#0284c7', // Crisp sky cyan
    weight: 3.2,
    dashArray: '4 6',
  },
  'kasol-local': {
    theme: 'parvati-kasol',
    color: '#2f6f44', // Cedar pine green
    weight: 3.2,
    dashArray: '3 5',
  },
  'kasol-delhi': {
    theme: 'parvati-kasol',
    color: '#15803d', // Forest emerald
    weight: 3.8,
    dashArray: '10 7',
  },
  millennium: {
    theme: 'kerala-coast',
    color: '#9f1239', // Crimson southbound express
    casing: '#ffffff',
    weight: 4.5,
    dashArray: null,
  },
};

/**
 * Switch the document theme based on a destination ID or leg ID.
 */
export function applyPlaceTheme(placeId) {
  const meta = PLACE_THEMES[placeId];
  if (meta) {
    document.documentElement.dataset.theme = meta.theme;
  }
}

export function applyLegTheme(legId) {
  const style = LEG_TRACK_STYLES[legId];
  if (style) {
    document.documentElement.dataset.theme = style.theme;
  }
}

export function getMapViewport(map) {
  const canvas = map.getContainer();
  const headerInset = Math.max(0, -canvas.offsetTop);
  const dockInset = parseFloat(getComputedStyle(canvas.parentElement.querySelector('.iv-sheet')).bottom) || 0;
  return { headerInset, dockInset, visibleHeight: map.getSize().y - headerInset - dockInset };
}

/**
 * Focus a single leg on the Leaflet map, dim all other legs to 0.18 opacity,
 * and fly smoothly with mobile bottom-sheet-aware padding.
 */
export function focusLeg(activeLegId, legLayers, map, isMobile = window.innerWidth <= 768) {
  applyLegTheme(activeLegId);

  Object.entries(legLayers).forEach(([id, layer]) => {
    const style = LEG_TRACK_STYLES[id];
    if (!style || !layer) return;
    const isActive = id === activeLegId;

    layer.setStyle({
      color: style.color,
      opacity: isActive ? 1 : 0.18,
      weight: isActive ? style.weight + 1.5 : Math.max(2, style.weight - 1),
      dashArray: style.dashArray,
    });

    if (isActive && layer.bringToFront) {
      layer.bringToFront();
    }
    if (isActive && layer.getBounds && map) {
      const { headerInset, dockInset, visibleHeight } = getMapViewport(map);
      map.flyToBounds(layer.getBounds(), {
        paddingTopLeft: [28, headerInset + 72],
        paddingBottomRight: isMobile ? [28, dockInset + Math.min(visibleHeight*.48+10, visibleHeight-120)] : [40, 40],
        animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        duration: 0.75,
      });
    }
  });
}

/**
 * Reset all legs to full visibility (overview mode).
 */
export function resetAllLegs(legLayers) {
  Object.entries(legLayers).forEach(([id, layer]) => {
    const style = LEG_TRACK_STYLES[id];
    if (!style || !layer) return;
    layer.setStyle({
      color: style.color,
      opacity: 0.9,
      weight: style.weight,
      dashArray: style.dashArray,
    });
  });
}

export function createStationMarker(L, placeName) {
  return L.divIcon({
    className: 'iv-station-marker',
    iconSize: [18, 18],
    html: `<span class="station-dot" aria-hidden="true"></span>
      <span class="station-label" aria-hidden="true">${placeName}</span>`,
  });
}
