// OpenStreetMap + Leaflet page shown inside a WebView. No API key and no native map module, so it works in Expo Go and in the APK.
// Pure (no React Native imports) so the page and the data hand-off can be tested.

export const LEAFLET_VERSION = "1.9.4";
export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export interface MapJob { id: string; lat: number; lng: number }
export interface MapData {
  center: { lat: number; lng: number };
  me: { lat: number; lng: number } | null;
  radiusKm: number;
  jobs: MapJob[];
  selectedId: string | null;
  /** Re-fit the view to the search circle (true when the centre or radius changed). */
  fit: boolean;
}

/** JS to run inside the page. JSON.stringify output is a valid JS expression, so job data cannot break out of it. */
export const setDataScript = (d: MapData) => `window.setData(${JSON.stringify(d)}); true;`;
export const setSelectedScript = (id: string | null) => `window.setSelected(${JSON.stringify(id)}); true;`;

export function mapHtml(opts: { dark: boolean }): string {
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@${LEAFLET_VERSION}/dist/leaflet.css">
<style>
  html, body, #map { height: 100%; margin: 0; background: ${opts.dark ? "#101614" : "#e9efe9"}; }
  ${opts.dark ? ".leaflet-tile-pane { filter: invert(1) hue-rotate(180deg) brightness(0.95) contrast(0.9); }" : ""}
  #fail { display: none; position: absolute; inset: 0; z-index: 1000; align-items: center; justify-content: center; text-align: center; padding: 24px;
          font: 15px/1.4 system-ui, sans-serif; color: ${opts.dark ? "#d7e3dc" : "#14291f"}; background: ${opts.dark ? "#101614" : "#e9efe9"}; }
</style></head>
<body><div id="map"></div><div id="fail">The map couldn't load. Check your internet connection, or switch to the list view with the button above.</div>
<script src="https://cdn.jsdelivr.net/npm/leaflet@${LEAFLET_VERSION}/dist/leaflet.js"></script>
<script>
(function () {
  var post = function (o) { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(o)); };
  function fail() { document.getElementById("fail").style.display = "flex"; post({ type: "error" }); }
  if (typeof L === "undefined") { window.setData = function () {}; window.setSelected = function () {}; fail(); post({ type: "ready" }); return; }

  var map = L.map("map", { zoomControl: true }).setView([10.3157, 123.8854], 12);
  var tiles = L.tileLayer("${TILE_URL}", { maxZoom: 19, attribution: "&copy; OpenStreetMap contributors" }).addTo(map);
  var failedTiles = 0;
  tiles.on("tileerror", function () { if (++failedTiles === 6) fail(); });
  tiles.on("tileload", function () { failedTiles = 0; });

  var layer = L.layerGroup().addTo(map), markers = {}, selectedId = null;
  function look(sel) { return { radius: sel ? 12 : 9, color: "#ffffff", weight: 2, fillColor: sel ? "#0A2E1A" : "#1B5E3C", fillOpacity: 1, bubblingMouseEvents: false }; }

  window.setData = function (d) {
    layer.clearLayers(); markers = {}; selectedId = d.selectedId;
    var ring = L.circle([d.center.lat, d.center.lng], { radius: d.radiusKm * 1000, color: "#2D7A56", weight: 1.5, fillColor: "#2D7A56", fillOpacity: 0.06, interactive: false }).addTo(layer);
    if (d.me) L.circleMarker([d.me.lat, d.me.lng], { radius: 7, color: "#ffffff", weight: 2, fillColor: "#2563EB", fillOpacity: 1, interactive: false }).addTo(layer);
    d.jobs.forEach(function (j) {
      var m = L.circleMarker([j.lat, j.lng], look(j.id === selectedId)).addTo(layer);
      m.on("click", function () { post({ type: "select", id: j.id }); });
      markers[j.id] = m;
    });
    if (d.fit) map.fitBounds(ring.getBounds(), { padding: [24, 24] });
  };
  window.setSelected = function (id) {
    if (selectedId && markers[selectedId]) markers[selectedId].setStyle(look(false));
    selectedId = id;
    if (id && markers[id]) { markers[id].setStyle(look(true)); markers[id].bringToFront(); }
  };
  map.on("click", function () { post({ type: "deselect" }); });
  post({ type: "ready" });
})();
</script></body></html>`;
}
