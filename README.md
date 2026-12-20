# leaflet-etudelocale

Leaflet layer that draws the isochrones of an address in mainland France, with the residents of each area, from the [Étude Locale API](https://etudelocale.fr/en/isochrone-api/). On foot, by bike, by public transport or by car, from 1 to 60 minutes.

**[Demo](https://etudelocale.github.io/leaflet-etudelocale/)**, a real answer recorded rue Saint-Ambroise in Paris: 7,280 residents within 5 minutes on foot, 30,937 within 10 and 75,199 within 15.

```html
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://cdn.jsdelivr.net/gh/etudelocale/leaflet-etudelocale@1.0.0/leaflet-etudelocale.js"></script>
```

```js
const zones = L.etudeLocale.isochrone({
  url: '/api/isochrone',          // your server, see below
  modes: ['pied', 'voiture'],     // pied, velo, transports, voiture
  minutes: [10, 20],
  params: { demographie: 'oui' }  // any other API parameter
}).addTo(map);

zones.load('12 rue Saint-Aubin, Angers');      // or zones.load([47.47, -0.55])
zones.on('load', (e) => console.log(e.data, e.cost, e.freeZonesLeft));
zones.on('error', (e) => console.warn(e.error.message));
```

Each area is coloured as the API returns it, the largest drawn first, with a popup giving its residents (and, with the matching parameters, households, income or the number of shops of a trade). `load()` returns a promise; a new call cancels the previous one. `show(featureCollection)` draws an answer you already have. Replace `L.EtudeLocale.Isochrone.popupContent` to write your own popups.

| Option | Default | |
|---|---|---|
| `url` | `https://etudelocale.fr/api/v1/isochrone` | Endpoint called with the query string |
| `key` | `''` | API key, for local tests only |
| `modes` | `['pied']` | `pied`, `velo`, `transports`, `voiture` |
| `minutes` | `[10]` | 1 to 60 |
| `params` | `{}` | Other API parameters, by their API name |
| `popup`, `marker`, `fit` | `true` | Popup per area, point at the address, zoom to the areas |
| `fillOpacity`, `weight` | `0.18`, `2` | Style of the areas |

## Keep the key on your server

In a web page, every visitor can read an API key and spend its credit. Let your server add it, with a route that forwards the query string:

```js
// Node 18+, Express
app.get('/api/isochrone', async (req, res) => {
  const q = new URLSearchParams(req.query).toString();
  const r = await fetch(`https://etudelocale.fr/api/v1/isochrone?${q}`, {
    headers: { Authorization: `Bearer ${process.env.ETUDELOCALE_CLE}` }
  });
  res.status(r.status).type(r.headers.get('content-type') ?? 'application/json').send(Buffer.from(await r.arrayBuffer()));
});
```

The `key` option exists for a page on your own computer or a quick test, like the form of the demo.

[Get a free key](https://etudelocale.fr/carte-isochrone/api/compte/) (100 basic zones every month and 2 € of credit, no credit card). A refused call is never charged. Parameters and prices: [API documentation](https://etudelocale.fr/carte-isochrone/api/).

Works with Leaflet 1.9. Code under the MIT licence. Data under the [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence): the layer adds the attribution « Étude Locale, d’après l’IGN et l’Insee » to the map. Contact: contact@etudelocale.fr
