import data from "./data.mjs";
import { solve } from "./solver.mjs";
import { contextBuildings, places, plazaWalk, walkway } from "./places.mjs";
import { createScene } from "./scene.mjs";
import { arrowOutline, routeArrows } from "./route-arrows.mjs";

const get = id => document.getElementById(id);
const ids = Object.keys(places).map(Number);
const budget = get("budget");
const start = get("start");
const end = get("end");
const stage = get("map-stage");
const canvas = get("scene");
const planner = get("planner");
const plannerToggle = get("planner-toggle");
const compact = matchMedia("(max-width: 820px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const presetButtons = [...document.querySelectorAll("[data-budget]")];
const markerButtons = new Map();
let selected = null;
let routeResult = null;
let activeLeg = null;
let labels = !matchMedia("(max-width: 470px)").matches;
let scene;

for (const id of ids) {
  for (const field of [start, end]) field.add(new Option(data.names[id], id));
  const marker = document.createElement("button");
  marker.type = "button";
  marker.className = labels ? "marker" : "marker marker-dot";
  marker.setAttribute("aria-label", data.names[id]);
  marker.setAttribute("aria-pressed", "false");
  const number = document.createElement("b");
  number.textContent = id;
  const name = document.createElement("span");
  name.className = "marker-name";
  name.textContent = places[id].short;
  marker.append(number, name);
  marker.addEventListener("click", () => select(id === selected ? null : id));
  get("markers").append(marker);
  markerButtons.set(id, marker);
  if (!(id in data.dwell)) continue;
  const input = document.createElement("input");
  input.type = "checkbox";
  input.value = id;
  input.checked = data.required.includes(id);
  const label = document.createElement("label");
  label.append(input, data.names[id]);
  get("checklist").append(label);
}
start.value = data.start;
end.value = data.end;

function project(id, x, y, width, height) {
  const marker = markerButtons.get(id);
  marker.style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-92%)";
  marker.hidden = x < 10 || y < 28 || x > width - 10 || y > height + 13;
}

function select(id) {
  if (id === selected) return;
  if (id !== null && activeLeg !== null) setActiveLeg(null,false);
  const fromMarker = document.activeElement === markerButtons.get(id);
  selected = id;
  get("route-feedback").textContent = "";
  stage.classList.toggle("has-selection", id !== null && !canvas.hidden);
  for (const [number, marker] of markerButtons) marker.setAttribute("aria-pressed", number === id);
  get("landmark").hidden = id === null;
  if (id !== null) {
    get("landmark-num").textContent = id;
    get("landmark-title").textContent = data.names[id];
    get("landmark-local").textContent = places[id].local;
  }
  const top = scene?.select(id);
  if (typeof top === "boolean") syncViewMode(top);
  if (id !== null && fromMarker && !canvas.hidden) canvas.focus({preventScroll:true});
}

function setPlanner(open) {
  planner.hidden = !open;
  plannerToggle.setAttribute("aria-expanded", open);
  if (open) {
    get("close-planner").focus({preventScroll:true});
    if (compact.matches) planner.scrollIntoView({block:"start",behavior:reduced.matches?"instant":"smooth"});
  } else {
    plannerToggle.focus({preventScroll:!compact.matches});
  }
}
plannerToggle.addEventListener("click", () => setPlanner(planner.hidden));
get("close-planner").addEventListener("click", () => setPlanner(false));

function makeFallback() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "fallback");
  svg.setAttribute("viewBox", "-133 -78 266 156");
  svg.setAttribute("aria-hidden", "true");
  canvas.hidden = true;
  stage.prepend(svg);
  get("map-error").hidden = false;
  for (const id of ["view-3d", "view-top", "compass", "zoom-in", "zoom-out", "reset"]) get(id).disabled = true;
  stage.querySelector(".map-hint").hidden = true;
  const poly = (points, stroke, width) => {
    const vertices = points.map(point => point.join(",")).join(" ");
    return '<polyline points="' + vertices + '" fill="none" stroke="' + stroke + '" stroke-width="' + width + '" stroke-linejoin="round" stroke-linecap="round"/>';
  };
  const footprints = [[45,22],[65,39],[39,32],[31,37],[51,20],[22,17],[29,24],[37,24]];
  let current;
  let preview = null;
  let showArrows = true;
  const arrowPoints = arrowOutline.map(p => p.join(",")).join(" ");
  function draw() {
    const background = '<rect x="-126" y="-69" width="252" height="139" rx="6" fill="#c8d9bf" stroke="#a6bda6"/>';
    const guides = Object.entries(data.network).flatMap(([id, neighbors]) =>
      Object.keys(neighbors).filter(to => +id < +to).map(to => poly(walkway(+id,+to),"#eff1d8",3.6)));
    const routes = (current?.steps ?? []).filter(({from}) => from !== null)
      .map(({from,place}) => poly(walkway(from,place),preview?"#a99d98":"#aa3159",1.6));
    const structures = ids.map(id => {
      const {x,z} = places[id];
      const [w,d] = footprints[id-1];
      return '<rect x="' + (x-w/2) + '" y="' + (z-d/2) + '" width="' + w + '" height="' + d
        + '" rx="2" fill="#eee9d5" stroke="#8ba595" stroke-width=".8"'
        + (id === 8 ? ' transform="rotate(-36 ' + x + ' ' + z + ')"' : "") + "/>";
    });
    const forecourt = contextBuildings.map(({name,x,z,size}) =>
      '<rect class="context-building" x="' + (x-size/2) + '" y="' + (z-size/2)
      + '" width="' + size + '" height="' + size + '" transform="rotate(45 ' + x + ' ' + z + ')"'
      + ' fill="#d6dfd3" stroke="#8ba595" stroke-width=".55"><title>' + name + '</title></rect>');
    const highlight = preview ? poly(walkway(preview.from,preview.place),"#a73860",2.7) : "";
    const arrowRoute = preview ? {steps:[preview]} : showArrows ? current : null;
    const arrows = routeArrows(arrowRoute).map(({x,z,angle}) =>
      '<polygon class="route-direction" points="' + arrowPoints
        + '" fill="#a73860" stroke="#fff5df" stroke-width=".42" stroke-linejoin="round" paint-order="stroke"'
        + ' transform="translate(' + x + ' ' + z + ') rotate(' + angle*180/Math.PI + ')"/>');
    svg.innerHTML = [background,...guides,poly(plazaWalk,"#eee7d1",4.9),...structures,...forecourt,...routes,highlight,...arrows].join("");
    const {width,height} = svg.getBoundingClientRect();
    const size = Math.min(width/266,height/156);
    for (const id of ids) project(id,width/2+places[id].x*size,height/2+places[id].z*size,width,height);
  }
  new ResizeObserver(draw).observe(stage);
  return {
    route(result) {current=result;draw();},
    directions(show) {showArrows=show;draw();},
    previewLeg(step) {preview=step;draw();},
    select(){},
  };
}

try {
  scene = createScene(canvas,stage,project,select);
} catch (error) {
  console.warn("Campus scene fell back to the schematic map.", error);
  scene = makeFallback();
}

const minutes = value => (value/100).toLocaleString("en", {maximumFractionDigits:2}) + " min";
const placeLabel = id => id + " · " + data.names[id];
const itinerary = get("itinerary");
const itineraryBody = get("itinerary-body");
const scrollBehavior = () => reduced.matches ? "instant" : "smooth";

function setActiveLeg(index, restore = true) {
  if (index === activeLeg) return;
  const step = index === null ? null : routeResult?.steps[index];
  if (index !== null && (!step || step.from === null)) return;
  if (step && selected !== null) select(null);
  activeLeg = index;
  for (const [id, marker] of markerButtons) {
    marker.classList.toggle("is-leg-endpoint",Boolean(step && (id === step.from || id === step.place)));
  }
  for (const row of itineraryBody.querySelectorAll("[data-leg]")) {
    const selectedRow = Number(row.dataset.leg) === index;
    row.classList.toggle("is-current",selectedRow);
    const button = row.querySelector("button");
    if (selectedRow) button.setAttribute("aria-current","step");
    else button.removeAttribute("aria-current");
  }
  stage.classList.toggle("has-leg",Boolean(step));
  get("leg-preview").hidden = !step;
  get("leg-caption").textContent = step ? "Leg " + index + " of " + (routeResult.steps.length-1)
    + " · " + places[step.from].short + " → " + places[step.place].short : "";
  const top = scene.previewLeg(step,restore);
  if (typeof top === "boolean") syncViewMode(top);
}

itineraryBody.addEventListener("click",event => {
  const row = event.target.closest("[data-leg]");
  if (!row || !itineraryBody.contains(row)) return;
  setActiveLeg(Number(row.dataset.leg));
  get("back-to-itinerary").focus({preventScroll:true});
  stage.scrollIntoView({block:"start",behavior:scrollBehavior()});
});
get("back-to-itinerary").addEventListener("click",() => {
  itinerary.open = true;
  const button = itineraryBody.querySelector(".is-current button");
  button?.focus({preventScroll:true});
  (button ?? itinerary).scrollIntoView({block:"center",behavior:scrollBehavior()});
});
get("clear-leg").addEventListener("click",() => {
  setActiveLeg(null);
  (canvas.hidden ? plannerToggle : canvas).focus({preventScroll:true});
});

function renderItinerary(result, from, to) {
  const body = itineraryBody;
  get("itinerary-summary").textContent = result ? minutes(result.total) : "";
  if (!result) {
    body.innerHTML = "<p>Adjust your time budget, endpoints or required stops to see an itinerary.</p>";
    return;
  }
  const passed = [...new Set(result.steps.map(({place}) => place))].filter(
    id => id !== from && id !== to && !result.stops.includes(id),
  );
  const rows = result.steps.map(({place,from,walk,visit,dwell,elapsed},index) => {
    const current = index === activeLeg;
    const direction = from + " → " + place;
    const actionLabel = from === null ? "" : "Show leg " + index + " on the map: "
      + places[from].short + " to " + places[place].short;
    const leg = from === null ? "Start" : '<button class="leg-button" type="button" aria-label="' + actionLabel
      + '"' + (current ? ' aria-current="step"' : "") + ">" + direction + "</button>";
    const row = from === null ? '<tr role="row">' : '<tr role="row" data-leg="' + index + '"' + (current ? ' class="is-current"' : "") + ">";
    return row + '<td role="cell">' + leg + '</td><th role="rowheader" scope="row">' + placeLabel(place)
      + '</th><td role="cell" data-label="Walk">' + minutes(walk) + '</td><td role="cell" data-label="Visit">' + (visit ? "Yes" : "—")
      + '</td><td role="cell" data-label="Stop time">' + minutes(dwell) + '</td><td role="cell" data-label="Elapsed">' + minutes(elapsed) + '</td></tr>';
  });
  body.innerHTML = '<dl class="itinerary-order">'
    + "<div><dt>Walking order</dt><dd>" + result.steps.map(({place}) => place).join(" → ") + "</dd></div>"
    + "<div><dt>Visit stops</dt><dd>" + (result.stops.map(placeLabel).join(" → ") || "None") + "</dd></div>"
    + "<div><dt>Pass-through only</dt><dd>" + (passed.map(placeLabel).join(", ") || "None") + "</dd></div></dl>"
    + (result.steps.length > 1 ? '<p class="itinerary-guide">Select a leg to follow its direction on the map.</p>' : "")
    + '<div class="itinerary-table" tabindex="0" role="region" aria-label="Route steps"><table role="table">'
    + '<thead><tr><th scope="col">Leg</th><th scope="col">Location</th><th scope="col">Walk</th>'
    + '<th scope="col">Visit</th><th scope="col">Stop time</th><th scope="col">Elapsed</th></tr></thead>'
    + '<tbody role="rowgroup">' + rows.join("") + "</tbody></table></div>";
}

function render() {
  const required = [...get("checklist").querySelectorAll(":checked")].map(input => Number(input.value));
  const from = Number(start.value);
  const to = Number(end.value);
  get("required-count").textContent = required.length ? required.length + " selected" : "Optional";
  const limit = Math.round(budget.valueAsNumber * 100);
  const valid = budget.validity.valid && Number.isSafeInteger(limit);
  for (const button of presetButtons) button.setAttribute("aria-pressed", valid && Number(button.dataset.budget)*100 === limit);
  const result = valid ? solve({budget:limit,start:from,end:to,required}) : null;
  const status = get("status");
  status.classList.toggle("warning", !result);
  status.textContent = result ? "Optimal route" : valid ? "No route within this budget" : "Enter a time of 0 min or more";
  get("route-note").textContent = result
    ? "The planner fits the most stops into your budget. Each visit adds 3 min. Festival Walk is a route point."
    : valid ? "Allow more time, change your endpoints, or choose fewer required stops."
      : "Use up to two decimal places.";
  const metrics = get("metrics");
  metrics.hidden = !result;
  metrics.innerHTML = result ? [
    ["Visit stops", result.stops.length], ["Walking", minutes(result.walk)], ["Stopping", minutes(result.dwell)],
    ["Total time", minutes(result.total)], ["Time left", minutes(limit-result.total)],
  ].map(([label,value]) => "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>").join("") : "";
  for (const [id, marker] of markerButtons) {
    marker.classList.toggle("is-endpoint", id === from || id === to);
    marker.classList.toggle("is-visit", Boolean(result?.stops.includes(id)));
  }
  if (activeLeg !== null) {
    const previous = routeResult.steps.map(step => step.place).join(",");
    const updated = result?.steps.map(step => step.place).join(",");
    if (previous !== updated) setActiveLeg(null);
  }
  routeResult = result;
  scene.route(result);
  renderItinerary(result,from,to);
}

const arrowSetting = get("show-arrows");
arrowSetting.addEventListener("change", () => scene.directions(arrowSetting.checked));
scene.directions(arrowSetting.checked);

for (const button of presetButtons) button.addEventListener("click", () => {
  budget.value = button.dataset.budget;
  render();
});
budget.addEventListener("input", render);
start.addEventListener("change", render);
end.addEventListener("change", render);
get("checklist").addEventListener("change", render);
get("swap").addEventListener("click", () => {
  [start.value,end.value] = [end.value,start.value];
  render();
});
for (const [id, field] of [["set-start",start],["set-end",end]]) get(id).addEventListener("click", () => {
  if (selected === null) return;
  field.value = selected;
  render();
  get("route-feedback").textContent = field === start ? "Start point updated." : "End point updated.";
  if (!planner.hidden) field.focus({preventScroll:true});
});
get("close-landmark").addEventListener("click", () => {
  const marker = markerButtons.get(selected);
  select(null);
  (canvas.hidden ? marker : canvas)?.focus({preventScroll:true});
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  if (!planner.hidden && (planner.contains(document.activeElement) || document.activeElement === plannerToggle)) setPlanner(false);
  else if (selected !== null) get("close-landmark").click();
  else if (activeLeg !== null) get("clear-leg").click();
  else if (!planner.hidden) setPlanner(false);
});

function syncViewMode(isTop) {
  get("view-3d").setAttribute("aria-pressed", !isTop);
  get("view-top").setAttribute("aria-pressed", isTop);
}

function view(isTop) {
  syncViewMode(isTop);
  scene.mode?.(isTop);
}
get("view-3d").addEventListener("click", () => view(false));
get("view-top").addEventListener("click", () => view(true));
get("labels-toggle").setAttribute("aria-pressed", labels);
get("labels-toggle").addEventListener("click", event => {
  labels = !labels;
  event.currentTarget.setAttribute("aria-pressed", labels);
  for (const marker of markerButtons.values()) marker.classList.toggle("marker-dot", !labels);
});
get("zoom-in").addEventListener("click", () => scene.zoom?.(1.23));
get("zoom-out").addEventListener("click", () => scene.zoom?.(1/1.23));
get("reset").addEventListener("click", () => scene.reset?.());
get("compass").addEventListener("click", () => scene.north?.());
render();

