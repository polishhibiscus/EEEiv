import { checkStatus, minutesAt, position, recentReport } from '../data/rail.js';
import './tracker.css';

const fmt = new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Kolkata', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit', hourCycle:'h23' });
const offset = n => n === 0 ? 'On time' : Math.abs(n) + ' min ' + (n > 0 ? 'late' : 'early');

export function mountTracker(parent, route, leg, map, sheet) {
  const { start, end, calls, number, midnight } = route;
  const clock = t => fmt.format(midnight + Math.floor(t) * 60000).replace(',', ' ·');
  const panel = document.createElement('section');
  panel.className = 'rail-tracker';
  panel.setAttribute('aria-label', leg.name + ' tracker');
  panel.innerHTML = `
    <div class="rt-top"><strong>${number} · ${leg.name}</strong><span data-mode-label></span></div>
    <div class="rt-next"></div>
    <div class="rt-time"></div>
    <div class="rt-scrub">
      <button type="button" data-play aria-label="Play route preview"></button>
      <input type="range" min="${start}" max="${end}" aria-label="Preview journey time in IST">
      <button type="button" data-follow aria-pressed="false">Follow</button>
    </div>
    <div class="rt-stats"><span></span><span></span><span></span></div>
    <div class="rt-options">
      <button type="button" data-reset>Trip time</button>
      <button type="button" data-report>Check live</button>
      <a href="https://enquiry.indianrail.gov.in/mntes/" target="_blank" rel="noopener">NTES ↗</a>
    </div>
    <div class="rt-report" role="status"></div>
    <details><summary>${calls.length} stations · Scheduled times</summary>
      <div class="rt-history">Typical arrival at ${leg.arr[1]} · ${offset(calls.at(-1).usualArrival).toLowerCase()}<br>Nov–Dec 2026 history · Tap a stop to preview</div>
      ${calls.map((s,i)=>`<button type="button" data-index="${i}"><b>${s.code}</b><span>${s.name}</span><time>${clock(i?s.arr:s.dep)}</time></button>`).join('')}
      <a href="/rail-credits.html" target="_blank" rel="noopener">TrainRadar · Data &amp; licences ↗</a>
    </details>`;
  parent.prepend(panel);
  const find = q => panel.querySelector(q);
  const [speed, remaining, delay] = panel.querySelectorAll('.rt-stats span');
  const play = find('[data-play]'), slider = find('input'), follow = find('[data-follow]');
  const reset = find('[data-reset]'), refresh = find('[data-report]'), status = find('.rt-report');
  const marker = L.marker(route.points[0], {
    icon:L.divIcon({className:'iv-loco',iconSize:[32,32],html:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 11h14M12 3v8M8 18l-3 3m11-3 3 3M9 14.5h.1m5.9 0h.1"/></svg>'}),
    zIndexOffset:1100, title:leg.name + ' · Estimated position', alt:leg.name
  }).addTo(map);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let preview = null, playing = false, following = false, frame = 0, last = 0;
  let message = '', controller, disposed = false, lastPaint = 0;
  const previewLength = 90000;
  const stopPlay = () => {
    playing = false;
    cancelAnimationFrame(frame);
    play.classList.remove('playing');
    play.setAttribute('aria-label','Play route preview');
  };
  const setFollow = value => {
    following = value;
    follow.setAttribute('aria-pressed',String(value));
    follow.textContent = value ? 'Unfollow' : 'Follow';
  };
  const release = () => setFollow(false);
  map.on('dragstart',release);
  marker.on('click',()=>{
    sheet.el.dataset.sheetView='detail';
    sheet.snapTo('mid');
    sheet.body.scrollTop=0;
  });
  function render() {
    const now = minutesAt(route);
    const report = recentReport(route);
    const time = now - (report?.delay ?? 0);
    const manual = preview !== null;
    const before = !manual && time < start, after = !manual && time >= end;
    const cancelled = !manual && report?.cancelled;
    const t = preview ?? Math.min(end,Math.max(start,time));
    const state = position(route,t);
    const target = state.next;
    const mode = manual ? 'Preview' : cancelled ? 'Cancelled' : before ? 'Upcoming' : after ? 'Past ETA' : report ? 'Adjusted' : 'Timetable';
    find('[data-mode-label]').textContent=mode;
    find('.rt-next').textContent=cancelled ? 'Cancellation reported' :
      before ? 'From ' + leg.dep[0] : !target ? leg.arr[0] :
      state.stop ? 'At ' + state.stop.name : 'Next · ' + target.name;
    const delta = manual ? 0 : report?.delay || 0;
    find('.rt-time').textContent=cancelled ? 'Verify with Indian Railways' :
      before ? 'Departure · ' + clock(start+delta) + ' IST' :
      !target ? 'Arrival estimate · ' + clock(end+delta) + ' IST' :
      clock(t+delta) + ' IST  →  ' + target.code + ' ' + clock(target.arr+delta);
    slider.value=String(Math.round(t));
    slider.setAttribute('aria-valuetext',clock(t+delta) + ' IST');
    speed.textContent=cancelled || before || after ? '— km/h' : '≈' + Math.round(state.speed) + ' km/h';
    remaining.textContent=cancelled ? '— km' : Math.round(route.km-state.km).toLocaleString('en-IN') + ' km left';
    delay.textContent=manual ? 'Scheduled' : report && !cancelled ? offset(report.delay) : 'Delay —';
    reset.hidden=!manual;
    refresh.hidden=now < start-30 || now > end+1440 || manual;
    status.textContent = manual ? 'Timetable preview · Speed and position are estimates.' :
      message || (cancelled ? 'Check NTES before travelling.' : report ?
        `WIMT via Loko · ${report.stop.code} ${report.key} ${fmt.format(report.actual)} IST. Position estimated.` :
        before ? 'Live checks open 30 min before boarding. Play to preview.' :
        after ? 'Scheduled arrival has passed. Arrival unconfirmed.' :
        'Estimated from the timetable. Check live for a delay report.');
    if (cancelled) { marker.remove(); release(); return; }
    if (!map.hasLayer(marker)) marker.addTo(map);
    marker.setLatLng(state.point);
    if (following && (sheet.state!=='full' || !sheet.mobile.matches)) {
      const p = map.latLngToContainerPoint(state.point);
      const size = map.getSize();
      const covered = sheet.mobile.matches ? sheet.el.offsetHeight + parseFloat(getComputedStyle(sheet.el).bottom || '0') : 0;
      const y = (size.y - covered + 90)/2;
      if (Math.abs(p.x-size.x/2)>size.x*.24 || Math.abs(p.y-y)>Math.max(22,(size.y-covered-110)*.28)) {
        map.panBy([p.x-size.x/2,p.y-y],{animate:false});
      }
    }
  }
  function tick(ts) {
    if (!playing) return;
    if (document.hidden || document.body.dataset.view!=='map') { stopPlay(); return; }
    preview = Math.min(end,preview + (ts-last)*(end-start)/previewLength);
    last=ts;
    if (ts-lastPaint > (reduced?250:40) || preview>=end) { render(); lastPaint=ts; }
    if (preview>=end) stopPlay();
    else frame=requestAnimationFrame(tick);
  }
  play.onclick=()=>{
    if (playing) {stopPlay();return;}
    if (sheet.mobile.matches && sheet.state==='full') sheet.snapTo('mid');
    sheet.body.scrollTop=0;
    if (preview===null || preview>=end) preview=start;
    playing=true;
    play.classList.add('playing');
    play.setAttribute('aria-label','Pause route preview');
    last=performance.now();
    frame=requestAnimationFrame(tick);
  };
  slider.oninput=()=>{stopPlay();preview=Number(slider.value);render();};
  reset.onclick=()=>{stopPlay();preview=null;message='';render();};
  for (const button of panel.querySelectorAll('[data-index]')) button.onclick=()=>{
    stopPlay();
    const i=Number(button.dataset.index);
    preview=i?calls[i].arr:start;
    find('details').open=false;
    sheet.body.scrollTop=0;
    slider.focus({preventScroll:true});
    render();
    map.setView(marker.getLatLng(),Math.max(map.getZoom(),8),{animate:false});
    setFollow(true);
    render();
  };
  follow.onclick=()=>{
    setFollow(!following);
    if (following) {
      map.stop();
      if (sheet.mobile.matches) sheet.snapTo('mid');
      map.setView(marker.getLatLng(),preview===null?10:7,{animate:false});
      render();
    }
  };
  refresh.onclick=async()=>{
    refresh.disabled=true;
    controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),10000);
    message='Checking Where Is My Train via Loko…';
    render();
    try {
      await checkStatus(route,controller.signal);
      message='';
    } catch(error) {
      message=error.message==='cooldown' ? 'Wait a minute between checks.' :
        'No verified update. Check NTES or try again shortly.';
    } finally {
      clearTimeout(timeout);
      refresh.disabled=false;
      if (!disposed) render();
    }
  };
  const pause=()=>{if(document.hidden)stopPlay();};
  document.addEventListener('visibilitychange',pause);
  const timer=setInterval(()=>{
    if (!document.hidden && document.body.dataset.view==='map' && !playing) render();
  },5000);
  render();
  return ()=>{
    disposed=true;
    stopPlay();
    clearInterval(timer);
    controller?.abort();
    map.off('dragstart',release);
    document.removeEventListener('visibilitychange',pause);
    marker.remove();
    panel.remove();
  };
}
