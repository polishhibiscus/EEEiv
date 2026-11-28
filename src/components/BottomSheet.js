/**
 * Touch-friendly 3-snap-point BottomSheet for the mobile Map workspace.
 * Automatically disables drag and acts as a docked inspector on desktop (> 768px).
 */

const SNAP_POINTS = {
  full: 6,   // % translateY from top of sheet
  mid: 46,
  peek: 74,
};

export class BottomSheet {
  constructor(element) {
    this.el = element;
    this.handle = element.querySelector('.iv-sheet-handle-zone');
    this.state = 'peek';
    this.startY = 0;
    this.startTranslate = SNAP_POINTS.peek;
    this.currentTranslate = SNAP_POINTS.peek;

    this.snapTo('peek');
    this._bindEvents();
  }

  snapTo(stateName) {
    const pct = SNAP_POINTS[stateName] ?? SNAP_POINTS.peek;
    this.state = stateName;
    this.currentTranslate = pct;
    this.el.style.setProperty('--sheet-y', `${pct}%`);
    this.el.dataset.sheetState = stateName;
  }

  _bindEvents() {
    if (!this.handle) return;

    const onPointerDown = (e) => {
      if (window.innerWidth >= 769) return;
      this.el.classList.add('is-dragging');
      this.dragged = false;
      this.startY = e.clientY;
      this.startTranslate = this.currentTranslate;
      this.handle.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e) => {
      if (!this.el.classList.contains('is-dragging')) return;
      const dy = e.clientY - this.startY;
      if (Math.abs(dy) > 5) this.dragged = true;
      const sheetHeight = this.el.offsetHeight || 1;
      const deltaPct = (dy / sheetHeight) * 100;
      const next = Math.max(SNAP_POINTS.full, Math.min(84, this.startTranslate + deltaPct));
      this.currentTranslate = next;
      this.el.style.setProperty('--sheet-y', `${next}%`);
    };

    const onPointerUp = () => {
      if (!this.el.classList.contains('is-dragging')) return;
      this.el.classList.remove('is-dragging');
      // Snap to nearest point
      const entries = Object.entries(SNAP_POINTS);
      entries.sort((a, b) => Math.abs(a[1] - this.currentTranslate) - Math.abs(b[1] - this.currentTranslate));
      this.snapTo(entries[0][0]);
    };

    this.handle.addEventListener('pointerdown', onPointerDown);
    this.handle.addEventListener('pointermove', onPointerMove);
    this.handle.addEventListener('pointerup', onPointerUp);
    this.handle.addEventListener('pointercancel', onPointerUp);

    // Tap handle to cycle peek -> mid -> peek
    this.handle.addEventListener('click', () => {
      if (window.innerWidth >= 769) return;
      if (!this.dragged) this.snapTo(({ peek: 'mid', mid: 'full', full: 'peek' })[this.state]);
      this.dragged = false;
    });
  }
}
