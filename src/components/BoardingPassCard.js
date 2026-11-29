/**
 * Renders a tactile, editorial BoardingPassCard for any leg in tripData.js.
 * Includes a one-tap "Copy WhatsApp Update" button for IV 2026 EEE coordinators.
 */

export function renderBoardingPassCard(leg) {
  const depCode = leg.dep?.[1] || leg.dep?.[0]?.slice(0, 3).toUpperCase() || 'DEP';
  const arrCode = leg.arr?.[1] || leg.arr?.[0]?.slice(0, 3).toUpperCase() || 'ARR';
  const trainTag = leg.number ? `TRAIN ${leg.number}` : leg.mode.toUpperCase();
  const seatHref = leg.berth || '';

  return `
    <article class="iv-pass" data-leg-card="${leg.id}" data-travel-mode="${leg.mode}">
      <div class="iv-pass-top">
        <span class="iv-pass-badge">${trainTag}</span>
        <span class="mono" style="font-size:12px;color:var(--ink-muted)">${leg.day} · ${leg.date}</span>
      </div>
      <div class="iv-pass-route">
        <div>
          <div class="iv-pass-station-code">${depCode}</div>
          <div class="iv-pass-station-name">${leg.dep?.[0] || ''}</div>
          <div class="iv-pass-time">${leg.dep?.[2] || ''}</div>
        </div>
        <div class="iv-pass-mid">
          <div>${leg.duration || ''}</div>
          <div class="iv-pass-line"></div>
        </div>
        <div style="text-align:right">
          <div class="iv-pass-station-code">${arrCode}</div>
          <div class="iv-pass-station-name">${leg.arr?.[0] || ''}</div>
          <div class="iv-pass-time">${leg.arr?.[2] || ''}</div>
        </div>
      </div>
      <div style="padding:0 16px 14px;font-size:13px;color:var(--ink-muted)">
        <strong style="color:var(--ink)">${leg.name}</strong> — ${leg.notes || ''}
      </div>
      <div class="iv-pass-actions">
        ${seatHref ? `<a class="iv-btn-primary" data-trip-link href="${seatHref}">Open Berth Map &rarr;</a>` : `<span class="mono" style="font-size:12px;color:var(--ink-muted)">${leg.dep?.[3] || ''}</span>`}
        <button type="button" class="iv-btn-ghost" data-copy-leg="${leg.id}">Copy Update</button>
      </div>
    </article>
  `;
}

export function formatWhatsAppUpdate(leg) {
  const train = leg.number ? ` (${leg.number})` : '';
  return [
    `[IV 2026 · EEE] ${leg.day} (${leg.date})`,
    `${leg.name}${train}`,
    `Dep: ${leg.dep?.[0]} at ${leg.dep?.[2]} (${leg.dep?.[3]})`,
    `Arr: ${leg.arr?.[0]} at ${leg.arr?.[2]} (${leg.arr?.[3]})`,
    `Note: ${leg.notes}`,
  ].join('\n');
}
