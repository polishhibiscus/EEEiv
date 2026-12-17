import './styles.css';
import { tickets, matchesTicket, berthType } from './tickets.js';
import '../src/styles/seats-theme-bridge.css';
import markup from './berth-map.html?raw';

export function mountBerthMap(berthMap, leg, {
  passengers, formation, formationNote, formationLinks = [], journeyDate, rac = [], waitlisted = [],
  travelClass = { name: 'AC 3 Tier', code: '3A', berths: 72 }, destinationNote
}) {
  const byId = id => berthMap.querySelector(`#${id}`);
  const find = selector => berthMap.querySelector(selector);
  const unlistedLabel = leg.berthPartial ? 'Not listed yet' : 'Outside group';
  berthMap.innerHTML = markup;

  find('[data-train-number]').textContent = leg.number;
  const trainName = find('[data-train-name]');
  const [first, ...rest] = leg.name.split(' ');
  const nameEnd = document.createElement('span');
  nameEnd.textContent = rest.join(' ');
  trainName.replaceChildren(first + ' ', nameEnd);
  for (const [endpoint, [station, code]] of [['boarding', leg.dep], ['destination', leg.arr]]) {
    const target = find(`[data-station="${endpoint}"]`);
    target.querySelector('strong').textContent = station;
    target.querySelector('span').textContent = `${code} · ${endpoint === 'boarding' ? 'Boarding' : 'Destination'}`;
  }
  const date = find('.trip time');
  date.dateTime = journeyDate;
  date.textContent = `${leg.dep[3].replace(' ', ', ')} ${journeyDate.slice(0, 4)}`;
  const totals = [`${passengers.length} confirmed berths`];
  if (rac.length) totals.push(`${rac.length} RAC`);
  if (waitlisted.length) totals.push(`${waitlisted.length} waitlisted`);
  if (leg.berthPartial) find('[data-roster-label]').textContent = 'Partial berth map';
  if (leg.id === 'runicha') {
    find('.pnr-update').hidden = false;
    find('[data-roster-label]').textContent = 'Older ticket roster · verify each PNR';
  }
  find('[data-berth-count]').textContent = totals.join(' · ');
  find('[data-class-name]').textContent = travelClass.name;
  find('.class-code').textContent = travelClass.code;
  find('[data-berth-source]').textContent = `Names and assignments come from the supplied IRCTC tickets. The diagram shows the standard ${travelClass.berths}-berth LHB layout for ${travelClass.code}.`;
  find('[data-ac-source]').hidden = travelClass.code !== '3A';
  if (destinationNote) {
    const destinations = find('.ticket-destinations');
    destinations.textContent = destinationNote;
    destinations.hidden = false;
  }

  const assignedCoaches = new Set(passengers.map(person => person.coach));
  const coachOrder = formation
    ? formation.filter(coach => assignedCoaches.has(coach))
    : [...assignedCoaches].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  find('.platform-note').textContent = `Check the coach-position display at ${leg.dep[0]} before boarding.`;
  if (formation) {
    byId('formation-note').textContent = formationNote;
    byId('berth-sources').prepend(...formationLinks.map(([label, href]) => {
      const item = element('li');
      const link = element('a', '', label);
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      item.append(link);
      return item;
    }));
  } else {
    for (const node of berthMap.querySelectorAll('[data-formation-only]')) node.hidden = true;
    byId('order-title').textContent = 'Group coaches';
    find('[data-coach-description]').textContent = 'Select a coach to open its berth map.';
    byId('train-scroll').setAttribute('aria-label', 'Scroll through your group’s coaches');
    byId('coach-strip').setAttribute('aria-label', 'Your group’s coaches, listed by number');
  }
  const levels = [
    { name: 'Upper', key: 'upper', offsets: [2, 5] },
    { name: 'Middle', key: 'middle', offsets: [1, 4] },
    { name: 'Lower', key: 'lower', offsets: [0, 3] },
  ];
  const sideOffsets = [7, 6];
  const bayCount = travelClass.berths / 8;
  const tierOf = seat => berthType(seat).split(' ').at(-1).toLowerCase();
  const bayOf = seat => Math.ceil(seat / 8);
  const berthId = (coach, seat) => `${coach}-${seat}`;
  const entriesByCoach = new Map(coachOrder.map(coach => [coach, passengers.filter(person => person.coach === coach)]));
  const entriesByBerth = new Map(passengers.map(person => [berthId(person.coach, person.seat), person]));
  const groupBaysByCoach = new Map(coachOrder.map(coach => [coach, new Set(entriesByCoach.get(coach).map(person => bayOf(person.seat)))]));

  const coachStrip = byId('coach-strip');
  const trainScroll = byId('train-scroll');
  const trainSelection = byId('train-selection');
  const fullTrain = byId('full-train');
  const mapTitle = byId('map-title');
  const mapContext = byId('map-context');
  const coachScroll = byId('coach-scroll');
  const coachPlan = byId('coach-plan');
  coachPlan.style.setProperty('--coach-bays', bayCount);
  const bays = byId('bays');
  const search = byId('search');
  const resultCount = byId('result-count');
  const list = byId('passenger-list');
  const announcement = byId('selection-announcement');
  const view = byId('map-view');

  let activeCoach = coachOrder[0];
  let activeBay = groupBaysByCoach.get(activeCoach).values().next().value;
  let chosenSeat = null;
  let mode = 'focus';

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function action(className, onClick, content) {
    const button = element('button', className, content);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
  }

  function scrollBehavior() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  }

  function travelScroll(node) {
    node.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  }

  function centerItem(rail, item, behavior = 'instant') {
    const frame = rail.getBoundingClientRect();
    const tile = item.getBoundingClientRect();
    rail.scrollTo({ left: rail.scrollLeft + tile.left - frame.left + (tile.width - frame.width) / 2, behavior });
  }

  function revealTrainCoach(coach, behavior = 'instant') {
    centerItem(trainScroll, coachStrip.querySelector('[data-coach="' + coach + '"]'), behavior);
  }

  function revealActiveBay() {
    centerItem(coachScroll, planMarkers[activeBay]);
  }

  function showCoach(coach) {
    if (activeCoach === coach) {
      revealTrainCoach(coach, scrollBehavior());
      return;
    }
    activeCoach = coach;
    activeBay = groupBaysByCoach.get(coach).values().next().value;
    chosenSeat = null;
    render();
    revealActiveBay();
    revealTrainCoach(coach, scrollBehavior());
  }

  function focusBay(bay) {
    activeBay = bay;
    chosenSeat = null;
    mode = 'focus';
    render();
    revealActiveBay();
    planMarkers[bay].focus({ preventScroll: true });
  }

  function chooseBerth(coach, seat, fromDirectory = false) {
    activeCoach = coach;
    chosenSeat = seat;
    activeBay = bayOf(seat);
    if (fromDirectory) mode = 'focus';
    render();
    revealActiveBay();
    byId(berthId(coach, seat)).focus({ preventScroll: true });
    if (fromDirectory) revealTrainCoach(coach);
    const person = entriesByBerth.get(berthId(coach, seat));
    announcement.textContent = `${person?.name ?? unlistedLabel}, coach ${coach}, berth ${seat}, ${berthType(seat)}, bay ${activeBay}. Berth neighbors are shown below the diagram.`;
    if (fromDirectory) travelScroll(find('.bay-nav'));
  }

  function renderVehicle(coach, position) {
    const members = entriesByCoach.get(coach);
    const isEngine = coach === 'Engine';
    const tile = members ? action('vehicle group-vehicle', () => showCoach(coach)) : element('div', 'vehicle');
    tile.dataset.coach = coach;
    if (isEngine) tile.classList.add('locomotive');
    if (members) {
      const coachPosition = position === undefined ? '' : `position ${position} behind the engine, `;
      tile.setAttribute('aria-label', `Coach ${coach}, ${coachPosition}${members.length} passengers in your group`);
    }
    const graphic = element('span', 'vehicle-graphic');
    graphic.setAttribute('aria-hidden', 'true');
    const body = element('span', 'vehicle-body');
    const windows = element('span', 'vehicle-windows');
    windows.append(...Array.from({ length: isEngine ? 2 : 3 }, () => element('i')));
    body.append(windows);
    graphic.append(body, element('span', 'vehicle-wheels'));
    tile.append(element('strong', 'vehicle-code', coach), graphic);
    if (position !== undefined) tile.append(element('span', 'vehicle-position', isEngine ? 'Front' : position));
    return tile;
  }

  function drawTrain() {
    if (!formation) {
      coachStrip.append(...coachOrder.map(coach => renderVehicle(coach)));
      return;
    }
    coachStrip.append(renderVehicle('Engine', 0));
    fullTrain.append(element('li', '', 'Engine'));
    formation.forEach((coach, index) => {
      coachStrip.append(renderVehicle(coach, index + 1));
      const item = element('li', entriesByCoach.has(coach) ? 'group-coach' : '');
      item.append(element('small', '', index + 1), document.createTextNode(coach));
      fullTrain.append(item);
    });
  }

  function renderTrain() {
    byId('pick-coach').value = activeCoach;
    coachStrip.querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.coach === activeCoach));
    });
    const position = formation ? ` · Usually #${formation.indexOf(activeCoach) + 1}` : '';
    const title = element('strong', '', activeCoach);
    trainSelection.replaceChildren(title, document.createTextNode(`${position} · ${entriesByCoach.get(activeCoach).length} in your group`));
  }

  const planMarkers = [];
  const planBerths = [];
  let planCoach;
  let markedBay;
  let markedSeat;

  function renderMiniBerth(seat) {
    const isGroup = entriesByBerth.has(berthId(activeCoach, seat));
    const cell = element('span', `mini-berth ${tierOf(seat)}`, seat);
    cell.classList.toggle('mini-group', isGroup);
    cell.dataset.seat = seat;
    planBerths[seat] = cell;
    return cell;
  }

  function buildCoachPlan() {
    const fragment = document.createDocumentFragment();
    for (let bay = 1; bay <= bayCount; bay++) {
      const start = (bay - 1) * 8 + 1;
      const count = entriesByCoach.get(activeCoach).filter(person => bayOf(person.seat) === bay).length;
      const marker = action('plan-bay', event => {
        const seat = Number(event.target.dataset.seat);
        if (!seat) return focusBay(bay);
        mode = 'focus';
        chooseBerth(activeCoach, seat);
        travelScroll(find('.bay-nav'));
      });
      marker.setAttribute('aria-label', `Bay ${bay}, berths ${start} to ${start + 7}, ${count} in group`);
      const layout = element('span', 'mini-layout');
      layout.setAttribute('aria-hidden', 'true');
      for (const level of levels) layout.append(...level.offsets.map(offset => renderMiniBerth(start + offset)));
      const sides = element('span', 'mini-sides');
      sides.append(...sideOffsets.map(offset => renderMiniBerth(start + offset)));
      layout.append(element('span', 'mini-aisle', 'Aisle'), sides);
      marker.append(element('strong', 'plan-bay-label', `Bay ${bay}`), layout);
      planMarkers[bay] = marker;
      fragment.append(marker);
    }
    coachPlan.replaceChildren(fragment);
    planCoach = activeCoach;
    markedBay = undefined;
    markedSeat = undefined;
  }

  function renderCoachPlan() {
    if (planCoach !== activeCoach) buildCoachPlan();
    if (markedBay !== activeBay) {
      planMarkers[markedBay]?.removeAttribute('aria-current');
      planMarkers[activeBay].setAttribute('aria-current', 'true');
      markedBay = activeBay;
    }
    if (markedSeat !== chosenSeat) {
      planBerths[markedSeat]?.classList.remove('mini-chosen');
      planBerths[chosenSeat]?.classList.add('mini-chosen');
      markedSeat = chosenSeat;
    }
  }

  function seatsInStack(seat) {
    const first = (bayOf(seat) - 1) * 8 + 1;
    const offset = seat - first;
    if (offset < 3) return [first, first + 1, first + 2];
    if (offset < 6) return [first + 3, first + 4, first + 5];
    return [first + 6, first + 7];
  }

  function renderBerth(seat) {
    const id = berthId(activeCoach, seat);
    const person = entriesByBerth.get(id);
    const tile = action(`berth ${tierOf(seat)}`, () => chooseBerth(activeCoach, seat));
    tile.id = id;
    tile.classList.toggle('occupied', Boolean(person));
    if (seat === chosenSeat) {
      tile.classList.add('chosen');
      tile.setAttribute('aria-current', 'true');
    } else if (chosenSeat !== null && seatsInStack(chosenSeat).includes(seat)) {
      tile.classList.add('same-stack');
    }
    const top = element('span', 'berth-key');
    top.append(element('strong', '', seat));
    if (seat % 8 === 7 || seat % 8 === 0) top.append(element('span', 'side-type', berthType(seat)));
    tile.append(top, element('span', 'berth-name', person?.name ?? unlistedLabel));
    tile.setAttribute('aria-label', `Berth ${seat}, ${berthType(seat)}, ${person?.name ?? unlistedLabel}`);
    return tile;
  }

  function renderNeighborList(label, seats, emptyMessage = '') {
    const block = element('div', 'neighbor-group');
    block.append(element('strong', 'neighbor-label', label));
    if (!seats.length) {
      block.append(element('p', 'neighbor-empty', emptyMessage));
      return block;
    }
    const people = element('ul', 'neighbor-list');
    seats.forEach(seat => {
      const occupant = entriesByBerth.get(berthId(activeCoach, seat));
      const item = element('li');
      item.append(element('span', `neighbor-badge ${tierOf(seat)}`, `${seat} · ${berthType(seat)}`),
        element('span', '', occupant?.name ?? unlistedLabel));
      people.append(item);
    });
    block.append(people);
    return block;
  }

  function renderNeighbors() {
    const seat = chosenSeat;
    const person = entriesByBerth.get(berthId(activeCoach, seat));
    const stack = seatsInStack(seat);
    const first = (bayOf(seat) - 1) * 8 + 1;
    const isSide = seat - first >= 6;
    const index = stack.indexOf(seat);
    const panel = element('section', 'neighbors');
    const title = element('div', 'neighbor-heading');
    const selected = element('div');
    const heading = element('h4', '', person?.name ?? unlistedLabel);
    heading.id = 'neighbor-title';
    panel.setAttribute('aria-labelledby', heading.id);
    selected.append(heading, element('p', '', `${activeCoach} · Berth ${seat} · ${berthType(seat)}`));
    const clear = action('clear-berth', () => {
      chosenSeat = null;
      render();
      byId(berthId(activeCoach, seat)).focus({ preventScroll: true });
    }, 'Clear');
    clear.setAttribute('aria-label', 'Clear selected berth');
    title.append(selected, clear);

    const vertical = element('div', 'vertical-neighbors');
    vertical.append(
      renderNeighborList('Above in this stack', stack.slice(index + 1), 'Top of the stack'),
      renderNeighborList('Below in this stack', stack.slice(0, index).reverse(), 'Bottom of the stack')
    );
    const across = isSide ? levels.flatMap(level => level.offsets.map(offset => first + offset)) : sideOffsets.map(offset => first + offset);
    panel.append(title, vertical);
    if (!isSide) {
      const facingSeat = seat + (seat - first < 3 ? 3 : -3);
      panel.append(renderNeighborList('Facing berth at the same level', [facingSeat]));
    }
    panel.append(renderNeighborList('Across the aisle', across));
    const another = action('find-another', () => {
      search.focus({ preventScroll: true });
      travelScroll(find('.lookup'));
    }, 'Find another passenger');
    panel.append(another);
    return panel;
  }

  function renderBay(bay, memberCount) {
    const start = (bay - 1) * 8 + 1;
    const card = element('article', 'bay');
    card.id = `bay-${bay}`;
    card.tabIndex = -1;
    if (bay === activeBay) card.classList.add('current-bay');

    const head = element('div', 'bay-head');
    const heading = element('h3', '', `Bay ${bay}`);
    const title = element('div');
    heading.id = `bay-heading-${bay}`;
    card.setAttribute('aria-labelledby', heading.id);
    title.append(heading, element('p', '', `Berths ${start}–${start + 7}`));
    head.append(title, element('p', 'bay-count', `${memberCount} in group`));
    head.hidden = mode === 'focus';

    const diagram = element('div', 'bay-diagram');
    const main = element('div', 'main-berths');
    main.append(element('span', 'stack-spacer'), element('strong', 'stack-label', 'Stack 1'), element('strong', 'stack-label', 'Stack 2'));
    for (const level of levels) {
      main.append(element('strong', `row-label ${level.key}`, level.name),
        ...level.offsets.map(offset => renderBerth(start + offset)));
    }
    const side = element('div', 'side-berths');
    side.setAttribute('role', 'group');
    side.setAttribute('aria-label', 'Side berths');
    side.append(element('strong', 'side-label', 'Side berths'));
    const sideStack = element('div', 'side-stack');
    sideStack.append(...sideOffsets.map(offset => renderBerth(start + offset)));
    side.append(sideStack);
    diagram.append(element('p', 'facing-caption', 'Facing stacks'), main, element('div', 'aisle', 'Aisle'), side);
    card.append(head, diagram);

    if (bay === activeBay && chosenSeat !== null) {
      card.append(renderNeighbors());
    } else if (mode === 'focus') {
      card.append(element('p', 'bay-tip', 'Tap a berth to see who’s above, below, facing it or across the aisle.'));
    }
    return card;
  }

  function renderMap() {
    const occupiedBays = groupBaysByCoach.get(activeCoach);
    mapTitle.textContent = 'Coach ' + activeCoach;
    mapContext.textContent = 'Tap a seat to see who’s nearby.';
    view.value = mode;
    renderCoachPlan();
    find('.bay-nav').hidden = mode !== 'focus';
    byId('prev-bay').disabled = activeBay === 1;
    byId('next-bay').disabled = activeBay === bayCount;
    byId('bay-label').textContent = activeCoach + ' · Bay ' + activeBay + ' · Seats ' + (activeBay * 8 - 7) + '–' + activeBay * 8;
    bays.replaceChildren();
    for (let bay = 1; bay <= bayCount; bay++) {
      if (mode === 'focus' && bay !== activeBay) continue;
      if (mode === 'group' && !occupiedBays.has(bay)) continue;
      bays.append(renderBay(bay, entriesByCoach.get(activeCoach).filter(person => bayOf(person.seat) === bay).length));
    }
  }

  const roster = tickets({ passengers, rac, waitlisted })
    .sort((a, b) => a.name.localeCompare(b.name));
  const browse = byId('browse');
  const matches = byId('matches');
  function showResults(open) {
    matches.hidden = !open;
    browse.setAttribute('aria-expanded', String(open));
    browse.textContent = open ? 'Close' : 'Passengers';
  }

  function renderDirectory() {
    const input = search.value.trim();
    const found = input ? roster.filter(person => matchesTicket(person, input)) : roster;
    resultCount.textContent = found.length + (found.length === 1 ? ' passenger' : ' passengers');
    list.replaceChildren();
    for (const person of found) {
      const item = element('li');
      if (person.status) {
        const pending = element('div', 'person pending-result');
        pending.append(element('span', 'person-name', person.name),
          element('strong', 'person-location', person.status + ' ' + person.number));
        item.append(pending, element('p', 'pending-note', 'Check your ticket for the latest status before boarding.'));
      } else {
        const button = action('person', () => {
          showResults(false);
          search.value = '';
          chooseBerth(person.coach, person.seat, true);
        });
        const place = element('span', 'person-location');
        place.append(element('strong', '', person.coach + ' · ' + person.seat),
          element('small', '', berthType(person.seat)));
        button.append(element('span', 'person-name', person.name), place);
        item.append(button);
      }
      list.append(item);
    }
    if (!found.length) list.append(element('li', 'empty', 'No match. Try part of a name or a seat number.'));
    list.scrollTop = 0;
    showResults(true);
  }

  function render() {
    renderTrain();
    renderMap();
  }

  browse.onclick = () => {
    if (matches.hidden) renderDirectory();
    else {
      search.value = '';
      showResults(false);
    }
  };
  search.oninput = () => search.value.trim() ? renderDirectory() : showResults(false);
  search.onkeydown = event => {
    if (event.key === 'Escape') showResults(false);
    if (event.key === 'Enter') {
      const single = list.querySelector('li:only-child button');
      if (!matches.hidden && single) single.click();
      else search.blur();
    }
  };
  if (coachOrder.length === 1) {
    byId('order-title').textContent = 'Your coach';
    find('[data-coach-description]').textContent = 'All confirmed seats are in ' + coachOrder[0] + '.';
    byId('pick-coach').hidden = true;
  }
  const picker = byId('pick-coach');
  for (const coach of coachOrder) picker.append(element('option', '', coach));
  picker.onchange = () => showCoach(picker.value);
  view.onchange = () => {
    mode = view.value;
    const occupied = groupBaysByCoach.get(activeCoach);
    if (mode === 'group' && !occupied.has(activeBay)) {
      activeBay = occupied.values().next().value;
      chosenSeat = null;
    }
    renderMap();
    revealActiveBay();
  };
  byId('prev-bay').onclick = () => changeBay(-1);
  byId('next-bay').onclick = () => changeBay(1);
  function changeBay(delta) {
    activeBay += delta;
    chosenSeat = null;
    renderMap();
    revealActiveBay();
  }
  drawTrain();
  render();
  revealTrainCoach(activeCoach);
  revealActiveBay();
}
