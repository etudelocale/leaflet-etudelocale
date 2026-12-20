/*!
 * leaflet-etudelocale 1.0.0
 * Isochrone layer for Leaflet with the residents of each area, mainland France (Étude Locale API).
 * https://github.com/etudelocale/leaflet-etudelocale · MIT licence · Data: Licence Ouverte 2.0, IGN and Insee
 */
(function (factory) {
  if (typeof define === 'function' && define.amd) define(['leaflet'], factory);
  else if (typeof module === 'object' && module.exports) module.exports = factory(require('leaflet'));
  else factory(window.L);
})(function (L) {
  'use strict';

  var API = 'https://etudelocale.fr/api/v1/isochrone';
  var ATTRIBUTION = '<a href="https://etudelocale.fr/carte-isochrone/" target="_blank" rel="noopener">Étude Locale</a>, d’après l’IGN et l’Insee';

  function liste(v) { return Array.isArray(v) ? v.join(',') : String(v); }
  function nombre(n) { return typeof n === 'number' ? n.toLocaleString('fr-FR') : ''; }
  function echap(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var Isochrone = L.GeoJSON.extend({
    options: {
      url: API,            // your own endpoint that adds the key on your server, or the API itself
      key: '',             // an API key, for local tests only: in a web page, every visitor can read it
      modes: ['pied'],     // pied, velo, transports, voiture
      minutes: [10],       // 1 to 60
      params: {},          // any other API parameter: demographie, activite, sens, depart…
      popup: true,         // residents of the area in a popup
      marker: true,        // a point at the address
      fit: true,           // zoom to the areas once loaded
      fillOpacity: 0.18,
      weight: 2,
      attribution: ATTRIBUTION
    },

    initialize: function (options) {
      L.setOptions(this, options);
      var o = this.options;
      L.GeoJSON.prototype.initialize.call(this, null, {
        style: function (f) {
          var c = (f.properties && f.properties.couleur) || '#008557';
          return { color: c, fillColor: c, weight: o.weight, fillOpacity: o.fillOpacity };
        },
        onEachFeature: o.popup ? function (f, layer) { layer.bindPopup(Isochrone.popupContent(f)); } : null
      });
      this._point = null;
      this._requete = null;
    },

    getAttribution: function () { return this.options.attribution; },

    /** Loads the areas of an address (string) or a point (L.LatLng or [lat, lng]). Returns a promise. */
    load: function (lieu) {
      var o = this.options, self = this;
      var q = new URLSearchParams();
      if (typeof lieu === 'string') q.set('adresse', lieu);
      else { var p = L.latLng(lieu); q.set('lat', p.lat); q.set('lon', p.lng); }
      q.set('modes', liste(o.modes));
      q.set('minutes', liste(o.minutes));
      Object.keys(o.params || {}).forEach(function (k) { if (o.params[k] != null) q.set(k, liste(o.params[k])); });
      if (this._requete) this._requete.abort();
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      this._requete = ctl;
      var entetes = { Accept: 'application/geo+json' };
      if (o.key) entetes.Authorization = 'Bearer ' + o.key;
      this.fire('loading', { lieu: lieu });
      return fetch(o.url + (o.url.indexOf('?') < 0 ? '?' : '&') + q.toString(), { headers: entetes, signal: ctl ? ctl.signal : undefined })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (d) {
            if (!r.ok) {
              var e = new Error(d.erreur || ('HTTP ' + r.status));
              e.status = r.status; e.details = d;
              throw e;
            }
            var h = function (n) { var v = r.headers.get(n); return v === null ? null : Number(v); };
            return { data: d, cost: h('X-Cout-Euros'), balance: h('X-Solde-Euros'), freeZonesLeft: h('X-Zones-Gratuites-Restantes') };
          });
        })
        .then(function (res) {
          self.show(res.data);
          self.fire('load', res);
          return res;
        })
        .catch(function (e) {
          if (e && e.name === 'AbortError') return null;
          self.fire('error', { error: e });
          throw e;
        });
    },

    /** Draws an answer of the API (a FeatureCollection) already in hand, the largest area first. */
    show: function (collection) {
      this.clearLayers();
      var features = (collection.features || []).filter(function (f) { return f.geometry; }).slice()
        .sort(function (a, b) { return (b.properties.minutes || 0) - (a.properties.minutes || 0); });
      this.addData({ type: 'FeatureCollection', features: features });
      var a = collection.adresse;
      if (this._point) { this._point.remove(); this._point = null; }
      if (this.options.marker && a && typeof a.lat === 'number') {
        this._point = L.circleMarker([a.lat, a.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#d93025', fillOpacity: 1 })
          .bindTooltip(echap(a.libelle));
        if (this._map) this._point.addTo(this._map);
      }
      if (this.options.fit && this._map && this.getLayers().length) this._map.fitBounds(this.getBounds(), { padding: [20, 20] });
      return this;
    },

    onAdd: function (map) {
      L.GeoJSON.prototype.onAdd.call(this, map);
      if (this._point) this._point.addTo(map);
    },

    onRemove: function (map) {
      L.GeoJSON.prototype.onRemove.call(this, map);
      if (this._point) this._point.remove();
    }
  });

  /** Text of the popup of an area. Replace it to write your own. */
  Isochrone.popupContent = function (f) {
    var p = f.properties || {};
    var t = '<strong>' + echap(p.nom) + '</strong><br>' + nombre(p.habitants) + ' habitants';
    if (typeof p.etablissements_activite === 'number') t += '<br>' + nombre(p.etablissements_activite) + ' établissements de l’activité';
    if (typeof p.niveau_de_vie_moyen_euros === 'number') t += '<br>Niveau de vie moyen ' + nombre(p.niveau_de_vie_moyen_euros) + ' €';
    return t;
  };

  L.EtudeLocale = { Isochrone: Isochrone };
  L.etudeLocale = { isochrone: function (options) { return new Isochrone(options); } };
  return L.EtudeLocale;
});
