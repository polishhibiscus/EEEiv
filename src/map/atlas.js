import { places, legs, localStops, days } from '../data/tripData.js';
import { LEG_TRACK_STYLES, PLACE_THEMES, createStationPill, focusLeg, resetAllLegs, applyPlaceTheme } from './map-themes.js';
import { BottomSheet } from '../components/BottomSheet.js';
import { renderBoardingPassCard } from '../components/BoardingPassCard.js';

const el=id=>document.getElementById(id);
const layers={}, casings={}, markers={};
let map, sheet, loading, mode='all';
function visibleLegs() { return legs.filter(l=>mode==='all'||l.mode===mode); }
function inspect(leg, stop) {
  focusLeg(leg.id,layers,map);
  if (stop) applyPlaceTheme(stop);
  const place=stop || leg.to;
  for(const [id,marker] of Object.entries(markers)) {
    marker.setIcon(createStationPill(L,id,places[id].name,id===place));
    marker.setZIndexOffset(id===place?500:0);
  }
  for(const [id,line] of Object.entries(casings)) line.setStyle({opacity:id===leg.id?1:0.18});
  const sights=localStops[leg.id] || localStops[places[place].leg] || [];
  const day=days[places[place].day];
  el('selection').innerHTML=`<small>${PLACE_THEMES[place].region}</small><h2>${places[place].name}</h2><img class="stop-photo" src="/assets/${stop?day.image:leg.image}.webp" alt=""><p>${sights.length?sights.map(s=>s[0]).join(' · '):day.intro}</p>${renderBoardingPassCard(leg)}`;
  sheet.snapTo('mid');
  document.querySelector('.iv-sheet-body').scrollTop=0;
}
function showMode(value) {
  mode=value;
  resetAllLegs(layers);
  const visible=visibleLegs();
  for(const leg of legs) {
    for(const layer of [casings[leg.id],layers[leg.id]].filter(Boolean)) {
      if(visible.includes(leg)) layer.addTo(map); else layer.remove();
    }
    casings[leg.id]?.setStyle({opacity:0.92});
  }
  for(const [id,marker] of Object.entries(markers)){
    marker.setIcon(createStationPill(L,id,places[id].name));
    if(visible.some(l=>l.to===id||l.from===id)) marker.addTo(map); else marker.remove();
  }
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  el('selection').innerHTML='<small>North India · Winter 2027</small><h2>Route atlas</h2>';
  el('leg-list').innerHTML=visible.map(l=>`<button data-leg="${l.id}" style="--track:${LEG_TRACK_STYLES[l.id].color}"><small>${l.mode} · ${l.date}</small><strong>${l.name}</strong></button>`).join('');
  map.fitBounds(L.featureGroup(visible.map(l=>layers[l.id])).getBounds(),{paddingTopLeft:[36,64],paddingBottomRight:[36,innerWidth<=768?150:40]});
  sheet.snapTo('peek');
}
async function initialize() {
  const [land,geometry]=await Promise.all(['natural-earth','routes'].map(async name=>{
    const response=await fetch('/assets/'+name+'.json');
    if(!response.ok) throw Error(name);
    return response.json();
  }));
  map=L.map('canvas',{zoomControl:false,minZoom:2,maxZoom:16,zoomSnap:0.25});
  L.control.zoom({position:'topright'}).addTo(map);
  L.geoJSON(land,{interactive:false,attribution:'Natural Earth',style:{color:'var(--map-land-stroke)',fillColor:'var(--map-land)',fillOpacity:1,weight:1}}).addTo(map);
  map.createPane('railCasings').style.zIndex=405;
  map.createPane('tracks').style.zIndex=410;
  for(const l of legs){
    const style=LEG_TRACK_STYLES[l.id], points=geometry.routes[l.id].lines;
    if(style.casing) casings[l.id]=L.polyline(points,{pane:'railCasings',color:style.casing,weight:style.weight+4,interactive:false});
    layers[l.id]=L.polyline(points,{...style,pane:'tracks'}).on('click',()=>inspect(l));
  }
  for(const [id,p] of Object.entries(places)){
    markers[id]=L.marker(p.point,{icon:createStationPill(L,id,p.name),title:p.name,alt:p.name}).on('click',()=>{
      const visible=visibleLegs();
      inspect(visible.find(l=>l.id===p.leg)||visible.find(l=>l.to===id||l.from===id),id);
    });
  }
  sheet=new BottomSheet(document.querySelector('.iv-sheet'));
  const filters=document.querySelector('.map-pill-group');
  filters.innerHTML=['All','Rail','Bus','Road'].map(label=>`<button class="map-pill-btn" data-mode="${label.toLowerCase()}">${label}</button>`).join('');
  filters.onclick=e=>{if(e.target.dataset.mode) showMode(e.target.dataset.mode);};
  el('leg-list').onclick=e=>{const row=e.target.closest('[data-leg]');if(row)inspect(legs.find(l=>l.id===row.dataset.leg));};
  showMode('all');
}
export async function openAtlas() {
  if(!loading) loading=initialize().catch(error=>{loading=null;throw error;});
  await loading;
  map.invalidateSize();
}
