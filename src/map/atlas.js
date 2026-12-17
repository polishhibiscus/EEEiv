import { mountTracker } from './tracker.js';
import { land, geometry, rail } from '../data/geometry.js';
import { places, legs, localStops, days } from '../data/tripData.js';
import { LEG_TRACK_STYLES, PLACE_THEMES, createStationPill, focusLeg, getMapViewport, resetAllLegs, applyPlaceTheme } from './map-themes.js';
import { BottomSheet } from '../components/BottomSheet.js';
import { renderBoardingPassCard } from '../components/BoardingPassCard.js';

const el=id=>document.getElementById(id);
const layers={}, casings={}, markers={};
let clearTracker, map, sheet, loading, mode='all', activePlace=null;
function setActiveMarker(nextPlace) {
  if (activePlace === nextPlace) return;
  if (activePlace && markers[activePlace]) {
    markers[activePlace].setIcon(createStationPill(L, activePlace, places[activePlace].name, false));
    markers[activePlace].setZIndexOffset(0);
  }
  activePlace = nextPlace;
  if (activePlace && markers[activePlace]) {
    markers[activePlace].setIcon(createStationPill(L, activePlace, places[activePlace].name, true));
    markers[activePlace].setZIndexOffset(500);
  }
}
function visibleLegs() { return legs.filter(l=>mode==='all'||l.mode===mode); }
function inspect(leg, stop, fromList=false) {
  clearTracker?.();
  sheet.el.dataset.sheetView='detail';
  sheet.el.dataset.hasSelection='true';
  for (const row of el('leg-list').querySelectorAll('[data-leg]')) {
    if(row.dataset.leg===leg.id) row.setAttribute('aria-current','true');
    else row.removeAttribute('aria-current');
  }
  const mobileRail = rail[leg.id] && sheet.mobile.matches;
  focusLeg(leg.id,layers,mobileRail ? null : map);
  if (mobileRail) {
    map.stop();
    const {dockInset} = getMapViewport(map);
    const cover = Math.min(map.getSize().y-160,dockInset+sheet.heights().mid+54);
    map.fitBounds(layers[leg.id].getBounds(),{
      paddingTopLeft:[42,100],paddingBottomRight:[42,cover],animate:false
    });
  }
  if (stop) applyPlaceTheme(stop);
  const place=stop || leg.to;
  setActiveMarker(place);
  for(const [id,line] of Object.entries(casings)) line.setStyle({opacity:id===leg.id?1:0.18});
  const sights=localStops[leg.id] || localStops[places[place].leg] || [];
  const day=days[places[place].day];
  el('selection').innerHTML=`<small>${PLACE_THEMES[place].region}</small><h2>${places[place].name}</h2><div class="coordinates">${places[place].point[0].toFixed(3)}° N &nbsp; ${places[place].point[1].toFixed(3)}° E</div><p>${sights.length?sights.map(s=>s[0]).join(' · '):day.intro}</p>${renderBoardingPassCard(leg)}<img src="/assets/${day.image}.webp" loading="lazy" alt="">`;
  if (rail[leg.id]) clearTracker = mountTracker(el('selection'),rail[leg.id],leg,map,sheet);
  sheet.snapTo((fromList&&!rail[leg.id])||innerHeight<500?'full':'mid');
  if(fromList)el('selection').focus({preventScroll:true});
  document.querySelector('.iv-sheet-body').scrollTop=0;
}
function showMode(value) {
  clearTracker?.();
  mode=value;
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
  setActiveMarker(null);
  for(const [id,marker] of Object.entries(markers)){
    if(visible.some(l=>l.to===id||l.from===id)) marker.addTo(map); else marker.remove();
  }
  document.querySelectorAll('.map-pill-group [data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  el('list-legs').innerHTML='Trip routes · '+visible.length+' <span aria-hidden="true">↑</span>';
  el('selection').innerHTML='<small>North India · Winter 2027</small><h2>Map</h2>';
  el('leg-list').innerHTML=visible.map(l=>`<button data-leg="${l.id}" data-travel-mode="${l.mode}" style="--track:${LEG_TRACK_STYLES[l.id].color}"><small>${l.mode} · ${l.date}</small><strong>${l.name}</strong><span>${places[l.from].name} → ${places[l.to].name}</span></button>`).join('');
  const { headerInset, dockInset, visibleHeight } = getMapViewport(map);
  map.fitBounds(L.featureGroup(visible.map(l=>layers[l.id])).getBounds(),{
    animate:false,paddingTopLeft:[36,headerInset+64],paddingBottomRight:[36,dockInset+(innerWidth<=768?Math.min(85,visibleHeight*.29):40)]
  });
  sheet.snapTo('peek');
}
async function initialize() {
  map=L.map('canvas',{zoomControl:false,minZoom:2,maxZoom:16,zoomSnap:0.25});
  L.control.zoom({position:'topright'}).addTo(map);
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
  map.attributionControl.addAttribution('<a href="/rail-credits.html" target="_blank" rel="noopener">TrainRadar · ODbL</a>');
  map.createPane('railCasings').style.zIndex=405;
  map.createPane('tracks').style.zIndex=410;
  for(const l of legs){
    const style=LEG_TRACK_STYLES[l.id], points=geometry.routes[l.id].lines;
    if(style.casing) casings[l.id]=L.polyline(points,{pane:'railCasings',color:style.casing,weight:style.weight+4,interactive:false});
    layers[l.id]=L.polyline(points,{...style,pane:'tracks',className:'iv-track-'+l.mode+' iv-track-'+l.id}).on('click',()=>inspect(l));
  }
  for(const [id,p] of Object.entries(places)){
    markers[id]=L.marker(p.point,{icon:createStationPill(L,id,p.name),title:p.name,alt:p.name}).on('click',()=>{
      const visible=visibleLegs();
      inspect(visible.find(l=>l.id===p.leg)||visible.find(l=>l.to===id||l.from===id),id);
    });
  }
  const arrangeLabels=()=>el('canvas').classList.toggle('wide-area',map.getZoom()<8);
  map.on('zoomend',arrangeLabels);
  sheet=new BottomSheet(document.querySelector('.iv-sheet'));
  el('list-legs').onclick=()=>{
    sheet.el.dataset.sheetView='list';
    sheet.snapTo('full');
    sheet.body.scrollTop=0;
    el('leg-list').querySelector('button')?.focus({preventScroll:true});
  };
  el('read-leg').onclick=()=>{
    sheet.el.dataset.sheetView='detail';
    sheet.snapTo('full');
    sheet.body.scrollTop=0;
    el('selection').focus({preventScroll:true});
  };
  el('show-map').onclick=()=>{sheet.snapTo('peek');el('list-legs').focus({preventScroll:true});};
  const filters=document.querySelector('.map-pill-group');
  filters.innerHTML=['All','Rail','Bus','Road'].map(label=>`<button class="map-pill-btn" data-mode="${label.toLowerCase()}">${label}</button>`).join('');
  filters.onclick=e=>{if(e.target.dataset.mode) showMode(e.target.dataset.mode);};
  el('leg-list').onclick=e=>{const row=e.target.closest('[data-leg]');if(row)inspect(legs.find(l=>l.id===row.dataset.leg),null,true);};
  showMode('all');
  arrangeLabels();
  sheet.handle.disabled=false;
  el('list-legs').disabled=false;
}
export async function openAtlas(place) {
  if(!loading) loading=initialize().catch(error=>{loading=null;throw error;});
  await loading;
  map.invalidateSize();
  const train = legs.find(l=>l.number && place==='train-'+l.number);
  if(train){showMode('rail');inspect(train);return;}
  if(Object.hasOwn(places,place)){showMode('all');inspect(legs.find(l=>l.id===places[place].leg),place);}
}
