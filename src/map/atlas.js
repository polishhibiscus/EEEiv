import { land, geometry } from '../data/geometry.js';
import { places, legs, legsById, localStops, days } from '../data/tripData.js';
import { LEG_TRACK_STYLES, PLACE_THEMES, createStationMarker, focusLeg, getMapViewport, resetAllLegs, applyPlaceTheme } from './map-themes.js';
import { renderRouteList } from './route-list.js';
import { renderBoardingPassCard } from '../components/BoardingPassCard.js';

const el=id=>document.getElementById(id);
const layers={}, casings={}, markers={};
let map, sheet, loading, selectedStop, mode='all';
function visibleLegs() { return legs.filter(l=>mode==='all'||l.mode===mode); }
function inspect(leg, stop, fromList=false) {
  sheet.el.dataset.sheetView='detail';
  sheet.el.dataset.hasSelection='true';
  for (const row of el('leg-list').querySelectorAll('[data-leg]')) {
    if(row.dataset.leg===leg.id) row.setAttribute('aria-current','true');
    else row.removeAttribute('aria-current');
  }
  focusLeg(leg.id,layers,map);
  if (stop) applyPlaceTheme(stop);
  const place=stop || leg.to;
  selectedStop = place;
  arrangeLabels();
  for(const [id,line] of Object.entries(casings)) line.setStyle({opacity:id===leg.id?1:0.18});
  const sights=localStops[leg.id] || localStops[places[place].leg] || [];
  const day=days[places[place].day];
  el('selection').innerHTML=`<small>${PLACE_THEMES[place].region}</small><h2>${places[place].name}</h2><div class="coordinates">${places[place].point[0].toFixed(3)}° N &nbsp; ${places[place].point[1].toFixed(3)}° E</div><p>${sights.length?sights.map(s=>s[0]).join(' · '):day.intro}</p>${renderBoardingPassCard(leg)}<img src="/assets/${day.image}.webp" loading="lazy" alt="">`;
  sheet.snapTo(fromList||innerHeight<500?'full':'mid');
  if(fromList)el('selection').focus({preventScroll:true});
  document.querySelector('.iv-sheet-body').scrollTop=0;
}
function showMode(value) {
  mode=value;
  selectedStop = undefined;
  sheet.el.dataset.hasSelection='false';
  sheet.el.dataset.sheetView='list';
  resetAllLegs(layers);
  const visible=visibleLegs();
  for(const leg of legs) {
    for(const layer of [casings[leg.id],layers[leg.id]].filter(Boolean)) {
      if(visible.includes(leg)) layer.addTo(map); else layer.remove();
    }
    casings[leg.id]?.setStyle({opacity:0.92});
  }
  for(const [id,marker] of Object.entries(markers)){
    if(visible.some(l=>l.to===id||l.from===id)) marker.addTo(map); else marker.remove();
  }
  document.querySelectorAll('.map-pill-group [data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  el('selection').replaceChildren();
  renderRouteList(visible);
  fitRoutes();
  sheet.snapTo('peek');
  arrangeLabels();
}
function fitRoutes() {
  if (map.getZoom() !== undefined) map.stop();
  const { headerInset, dockInset, visibleHeight } = getMapViewport(map);
  const bounds = L.featureGroup(visibleLegs().map(leg => layers[leg.id])).getBounds();
  for (const marker of Object.values(markers)) {
    if (map.hasLayer(marker)) bounds.extend(marker.getLatLng());
  }
  map.fitBounds(bounds, {
    paddingTopLeft: [46, headerInset + 76],
    paddingBottomRight: [46, dockInset + (innerWidth <= 768 ? Math.min(85, visibleHeight * .29) : 44)],
    animate: false,
  });
}

function arrangeLabels() {
  const shown = Object.entries(markers).filter(([, marker]) => marker.getElement() && map.hasLayer(marker));
  const points = shown.map(([, marker]) => map.latLngToContainerPoint(marker.getLatLng()));
  const occupied = points.map(({x,y}) => [x - 8, y - 8, x + 8, y + 8]);
  const { x: width, y: height } = map.getSize();
  const { headerInset } = getMapViewport(map);
  const reserveTop = headerInset + 54;
  const { bottom } = sheet.el.getBoundingClientRect();
  const mapBottom = map.getContainer().getBoundingClientRect().bottom;
  const mobileInset = innerWidth <= 768 ? Math.max(0, mapBottom - bottom + sheet.el.offsetHeight) : 0;

  for (const { id, marker, point } of shown.map(([id,marker], i) => ({ id, marker, point:points[i] }))
    .sort((a,b) => Number(b.id === selectedStop) - Number(a.id === selectedStop))) {
    const element = marker.getElement();
    const label = element.querySelector('.station-label');
    const w = label.offsetWidth, h = label.offsetHeight;
    const north = id === 'manali' || id === 'delhi';
    const left = id === 'dausa' || id === 'ernakulam' || id === 'jaisalmer';
    const gap = 13;
    const above = [-w / 2, -h - gap], below = [-w / 2, gap];
    const west = [-w - gap, -h / 2], east = [gap, -h / 2];
    const positions = north ? [above, east, west, below]
      : left ? [west, below, above, east] : [east, below, above, west];
    const placement = positions.find(([dx,dy]) => {
      const x = point.x + dx, y = point.y + dy;
      return x >= 4 && x + w <= width - 4 && y >= reserveTop && y + h <= height - mobileInset
        && !occupied.some(([x1,y1,x2,y2]) => x - 3 < x2 && y - 3 < y2 && x + w + 3 > x1 && y + h + 3 > y1);
    });
    const [dx,dy] = placement ?? east;
    if (placement) occupied.push([point.x + dx, point.y + dy, point.x + dx + w, point.y + dy + h]);
    element.toggleAttribute('data-label-hidden', !placement);
    element.classList.toggle('is-active', id === selectedStop);
    label.style.setProperty('--label-x', `${dx}px`);
    label.style.setProperty('--label-y', `${dy}px`);
    marker.setZIndexOffset(id === selectedStop ? 500 : 0);
  }
}

function initialize() {
  map=L.map('canvas',{zoomControl:false,zoomAnimation:false,minZoom:2,maxZoom:16,zoomSnap:0.25});
  L.control.zoom({position:'topright', zoomInTitle:'Zoom in', zoomOutTitle:'Zoom out'}).addTo(map);
  const fitControl = L.control({ position: 'topright' });
  fitControl.onAdd = () => {
    const button = L.DomUtil.create('button', 'map-fit leaflet-bar');
    button.type = 'button';
    button.textContent = 'Fit';
    button.title = 'Fit routes to map';
    button.setAttribute('aria-label', button.title);
    L.DomEvent.disableClickPropagation(button);
    button.addEventListener('click', () => showMode(mode));
    return button;
  };
  fitControl.addTo(map);
  map.createPane('fallback').style.zIndex=180;
  L.geoJSON(land,{pane:'fallback',interactive:false,attribution:'Natural Earth',style:{color:'var(--map-land-stroke)',fillColor:'var(--map-land)',fillOpacity:1,weight:1}}).addTo(map);
  const streetStatus=el('street-status');
  let streetTileSeen=false, streetViewLoaded=false;
  const streets=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19, attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
  });
  streets.on('loading',()=>{if(!streetViewLoaded) streetStatus.textContent='Loading street map…';});
  streets.once('tileload',()=>{streetTileSeen=true;});
  streets.on('load',()=>{
    streetViewLoaded=streetTileSeen;
    streetStatus.textContent=streetViewLoaded?'':'Street map couldn’t load.';
  });
  streets.addTo(map);
  L.control.scale({imperial:false,position:'bottomleft'}).addTo(map);
  map.attributionControl.setPrefix(false);
  map.createPane('railCasings').style.zIndex=405;
  map.createPane('tracks').style.zIndex=410;
  for(const l of legs){
    const style=LEG_TRACK_STYLES[l.id], points=geometry.routes[l.id].lines;
    if(style.casing) casings[l.id]=L.polyline(points,{pane:'railCasings',color:style.casing,weight:style.weight+4,interactive:false});
    layers[l.id]=L.polyline(points,{...style,pane:'tracks',className:'iv-track-'+l.mode+' iv-track-'+l.id}).on('click',()=>inspect(l));
  }
  for(const [id,p] of Object.entries(places)){
    markers[id]=L.marker(p.point,{icon:createStationMarker(L,p.name),title:p.name,alt:p.name}).on('click',()=>{
      const visible=visibleLegs();
      inspect(visible.find(l=>l.id===p.leg)||visible.find(l=>l.to===id||l.from===id),id);
    });
  }
  map.on('moveend resize', arrangeLabels);
  new ResizeObserver(arrangeLabels).observe(sheet.el);
  const filters=document.querySelector('.map-pill-group');
  filters.innerHTML=['All','Rail','Bus','Road'].map(label=>`<button class="map-pill-btn" data-mode="${label.toLowerCase()}">${label}</button>`).join('');
  filters.onclick=e=>{if(e.target.dataset.mode) showMode(e.target.dataset.mode);};
  showMode('all');
}

export async function openAtlas(routeSheet, place) {
  sheet = routeSheet;
  loading ??= Promise.resolve().then(initialize).catch(error => { loading = null; throw error; });
  await loading;
  map.invalidateSize();
  if (Object.hasOwn(places, place)) {
    showMode('all');
    inspect(legsById[places[place].leg], place);
  }
}

export function selectAtlasLeg(id) {
  inspect(legsById[id], null, true);
}
