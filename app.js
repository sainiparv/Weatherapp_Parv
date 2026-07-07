/* ==========================================================
   Weather — Skyline
   Data: Open-Meteo (no API key required)
   Docs: https://open-meteo.com/en/docs
   ========================================================== */

const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';

const state = {
  unit: localStorage.getItem('weather-unit') || 'celsius', // 'celsius' | 'fahrenheit'
  windUnit: localStorage.getItem('weather-wind-unit') || 'kmh', // 'kmh' | 'mph'
  timeFormat: localStorage.getItem('weather-time-format') || '24', // '24' | '12'
  favorites: JSON.parse(localStorage.getItem('weather-favorites') || '[]'),
  place: null,   // { name, admin1, country, latitude, longitude }
  data: null,    // last forecast response
  air: null,     // last air quality response
};

/* ----------------------------------------------------------
   DOM refs
   ---------------------------------------------------------- */
const el = {
  searchForm: document.getElementById('searchForm'),
  searchInput: document.getElementById('searchInput'),
  searchResults: document.getElementById('searchResults'),
  locateBtn: document.getElementById('locateBtn'),
  unitToggle: document.getElementById('unitToggle'),
  settingsBtn: document.getElementById('settingsBtn'),
  settingsPanel: document.getElementById('settingsPanel'),
  windUnitSeg: document.getElementById('windUnitSeg'),
  timeFormatSeg: document.getElementById('timeFormatSeg'),
  favorites: document.getElementById('favorites'),
  saveBtn: document.getElementById('saveBtn'),
  loadingState: document.getElementById('loadingState'),
  errorState: document.getElementById('errorState'),
  errorMessage: document.getElementById('errorMessage'),
  content: document.getElementById('content'),
  placeName: document.getElementById('placeName'),
  placeMeta: document.getElementById('placeMeta'),
  heroIcon: document.getElementById('heroIcon'),
  heroTemp: document.getElementById('heroTemp'),
  heroCondition: document.getElementById('heroCondition'),
  feelsLike: document.getElementById('feelsLike'),
  heroHighLow: document.getElementById('heroHighLow'),
  trend: document.getElementById('trend'),
  statWind: document.getElementById('statWind'),
  statGusts: document.getElementById('statGusts'),
  statHumidity: document.getElementById('statHumidity'),
  statUV: document.getElementById('statUV'),
  statPressure: document.getElementById('statPressure'),
  statVisibility: document.getElementById('statVisibility'),
  statPrecip: document.getElementById('statPrecip'),
  statDewPoint: document.getElementById('statDewPoint'),
  statCloud: document.getElementById('statCloud'),
  sunArc: document.getElementById('sunArc'),
  sunriseTime: document.getElementById('sunriseTime'),
  sunsetTime: document.getElementById('sunsetTime'),
  moonPhase: document.getElementById('moonPhase'),
  aqiRing: document.getElementById('aqiRing'),
  aqiValue: document.getElementById('aqiValue'),
  aqiLabel: document.getElementById('aqiLabel'),
  aqiSub: document.getElementById('aqiSub'),
  hourly: document.getElementById('hourly'),
  daily: document.getElementById('daily'),
  lastUpdated: document.getElementById('lastUpdated'),
  sky: document.getElementById('sky'),
  skyGradient: document.getElementById('skyGradient'),
  celestial: document.getElementById('celestial'),
  clouds: document.getElementById('clouds'),
  precip: document.getElementById('precip'),
};

/* ----------------------------------------------------------
   Weather code -> description / icon / sky mood
   ---------------------------------------------------------- */
const WEATHER_CODES = {
  0:  { label: 'Clear sky',            mood: 'clear'    },
  1:  { label: 'Mostly clear',         mood: 'clear'    },
  2:  { label: 'Partly cloudy',        mood: 'cloudy'   },
  3:  { label: 'Overcast',             mood: 'overcast' },
  45: { label: 'Fog',                  mood: 'fog'      },
  48: { label: 'Rime fog',             mood: 'fog'      },
  51: { label: 'Light drizzle',        mood: 'rain'     },
  53: { label: 'Drizzle',              mood: 'rain'     },
  55: { label: 'Dense drizzle',        mood: 'rain'     },
  56: { label: 'Freezing drizzle',     mood: 'rain'     },
  57: { label: 'Freezing drizzle',     mood: 'rain'     },
  61: { label: 'Light rain',           mood: 'rain'     },
  63: { label: 'Rain',                 mood: 'rain'     },
  65: { label: 'Heavy rain',           mood: 'rain'     },
  66: { label: 'Freezing rain',        mood: 'rain'     },
  67: { label: 'Freezing rain',        mood: 'rain'     },
  71: { label: 'Light snow',           mood: 'snow'     },
  73: { label: 'Snow',                 mood: 'snow'     },
  75: { label: 'Heavy snow',           mood: 'snow'     },
  77: { label: 'Snow grains',          mood: 'snow'     },
  80: { label: 'Rain showers',         mood: 'rain'     },
  81: { label: 'Rain showers',         mood: 'rain'     },
  82: { label: 'Violent showers',      mood: 'rain'     },
  85: { label: 'Snow showers',         mood: 'snow'     },
  86: { label: 'Heavy snow showers',   mood: 'snow'     },
  95: { label: 'Thunderstorm',         mood: 'storm'    },
  96: { label: 'Thunderstorm + hail',  mood: 'storm'    },
  99: { label: 'Severe thunderstorm',  mood: 'storm'    },
};
function codeInfo(code) {
  return WEATHER_CODES[code] || { label: 'Unknown', mood: 'clear' };
}

/* ----------------------------------------------------------
   Icon set (inline SVG strings)
   ---------------------------------------------------------- */
const ICONS = {
  sun: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="24" fill="#FFC94A"/><g stroke="#FFC94A" stroke-width="6" stroke-linecap="round">
    <line x1="50" y1="6" x2="50" y2="18"/><line x1="50" y1="82" x2="50" y2="94"/>
    <line x1="6" y1="50" x2="18" y2="50"/><line x1="82" y1="50" x2="94" y2="50"/>
    <line x1="18" y1="18" x2="26" y2="26"/><line x1="74" y1="74" x2="82" y2="82"/>
    <line x1="82" y1="18" x2="74" y2="26"/><line x1="26" y1="74" x2="18" y2="82"/>
  </g></svg>`,
  moon: `<svg viewBox="0 0 100 100"><path d="M62 12A38 38 0 1 0 88 62 30 30 0 0 1 62 12Z" fill="#E8ECFB"/></svg>`,
  cloud: `<svg viewBox="0 0 100 100"><path d="M28 68a18 18 0 0 1-2-35.8A24 24 0 0 1 72 30a16 16 0 0 1-3 38H28Z" fill="#F4F6FB"/></svg>`,
  cloudSun: `<svg viewBox="0 0 100 100">
    <circle cx="38" cy="34" r="16" fill="#FFC94A"/>
    <path d="M34 76a18 18 0 0 1-2-35.6A24 24 0 0 1 78 38a16 16 0 0 1-3 38H34Z" fill="#F4F6FB"/>
  </svg>`,
  cloudMoon: `<svg viewBox="0 0 100 100">
    <path d="M52 14A16 16 0 1 0 66 38 12 12 0 0 1 52 14Z" fill="#E8ECFB"/>
    <path d="M34 76a18 18 0 0 1-2-35.6A24 24 0 0 1 78 38a16 16 0 0 1-3 38H34Z" fill="#F4F6FB"/>
  </svg>`,
  overcast: `<svg viewBox="0 0 100 100">
    <path d="M22 54a16 16 0 0 1 1-31.9A22 22 0 0 1 66 20a14 14 0 0 1-2 34H22Z" fill="#D8DEEB"/>
    <path d="M30 78a16 16 0 0 1-1.6-31.9A22 22 0 0 1 72 44a14 14 0 0 1-2.4 34H30Z" fill="#F4F6FB"/>
  </svg>`,
  fog: `<svg viewBox="0 0 100 100">
    <g stroke="#C9D2E3" stroke-width="6" stroke-linecap="round">
      <line x1="16" y1="38" x2="84" y2="38"/><line x1="10" y1="52" x2="90" y2="52"/>
      <line x1="20" y1="66" x2="80" y2="66"/>
    </g>
  </svg>`,
  rain: `<svg viewBox="0 0 100 100">
    <path d="M26 52a16 16 0 0 1 1-31.8A22 22 0 0 1 68 18a14 14 0 0 1-2 34H26Z" fill="#D8DEEB"/>
    <g stroke="#5AA7E0" stroke-width="5" stroke-linecap="round">
      <line x1="34" y1="66" x2="28" y2="82"/><line x1="52" y1="66" x2="46" y2="82"/><line x1="70" y1="66" x2="64" y2="82"/>
    </g>
  </svg>`,
  snow: `<svg viewBox="0 0 100 100">
    <path d="M26 52a16 16 0 0 1 1-31.8A22 22 0 0 1 68 18a14 14 0 0 1-2 34H26Z" fill="#D8DEEB"/>
    <g fill="#BFD8F0"><circle cx="32" cy="76" r="4"/><circle cx="52" cy="82" r="4"/><circle cx="70" cy="76" r="4"/></g>
  </svg>`,
  storm: `<svg viewBox="0 0 100 100">
    <path d="M26 48a16 16 0 0 1 1-31.8A22 22 0 0 1 68 14a14 14 0 0 1-2 34H26Z" fill="#AEB6C9"/>
    <path d="M56 58L42 78h12l-8 20 24-26H58l6-14z" fill="#FFC94A"/>
  </svg>`,
};
function iconFor(mood, isDay) {
  switch (mood) {
    case 'clear':    return isDay ? ICONS.sun : ICONS.moon;
    case 'cloudy':   return isDay ? ICONS.cloudSun : ICONS.cloudMoon;
    case 'overcast': return ICONS.overcast;
    case 'fog':      return ICONS.fog;
    case 'rain':     return ICONS.rain;
    case 'snow':     return ICONS.snow;
    case 'storm':    return ICONS.storm;
    default:         return ICONS.cloud;
  }
}

/* ----------------------------------------------------------
   Sky scene palettes
   ---------------------------------------------------------- */
const SKY_PALETTES = {
  dawn:          ['#FF9A76', '#FFD59E'],
  day_clear:     ['#4A90D9', '#A8D8F0'],
  day_cloudy:    ['#7FA8CC', '#C7D9E8'],
  day_overcast:  ['#8B95A5', '#C4CDD8'],
  dusk:          ['#5C5470', '#E8A87C'],
  night_clear:   ['#0B1026', '#2C3E6B'],
  night_cloudy:  ['#1B2035', '#3A4460'],
  rain:          ['#5B6472', '#8896A6'],
  storm:         ['#2C2C3D', '#4A4A5C'],
  snow:          ['#7C8DA6', '#DCE6F0'],
  fog:           ['#9AA3AF', '#CBD2DA'],
};

function applySky({ mood, isDay, sunrise, sunset, now }) {
  let key;
  const nearSunrise = Math.abs(now - sunrise) < 45 * 60 * 1000;
  const nearSunset = Math.abs(now - sunset) < 45 * 60 * 1000;

  if (mood === 'storm') key = 'storm';
  else if (mood === 'rain') key = 'rain';
  else if (mood === 'snow') key = 'snow';
  else if (mood === 'fog') key = 'fog';
  else if (nearSunrise) key = 'dawn';
  else if (nearSunset) key = 'dusk';
  else if (isDay && (mood === 'clear')) key = 'day_clear';
  else if (isDay) key = 'day_overcast' === mood ? 'day_overcast' : 'day_cloudy';
  else key = mood === 'overcast' ? 'night_cloudy' : 'night_clear';

  const [c1, c2] = SKY_PALETTES[key] || SKY_PALETTES.day_clear;
  el.skyGradient.style.background = `linear-gradient(160deg, ${c1} 0%, ${c2} 100%)`;

  // IMPORTANT: preserve the base "sky" class (position:fixed, inset:0, z-index:-1) —
  // never reset className to '' here, only swap the mood modifier classes.
  el.sky.className = 'sky';
  if (!isDay) el.sky.classList.add('sky--night');
  if (mood === 'overcast') el.sky.classList.add('sky--overcast');
  if (mood === 'rain') el.sky.classList.add('sky--rain');
  if (mood === 'storm') el.sky.classList.add('sky--storm');
  if (mood === 'snow') el.sky.classList.add('sky--snow');

  let progress;
  if (isDay) {
    progress = clamp((now - sunrise) / (sunset - sunrise), 0, 1);
  } else {
    const nightSpan = (sunrise + 24 * 3600 * 1000) - sunset;
    progress = clamp(((now - sunset) % (24 * 3600 * 1000)) / nightSpan, 0, 1);
  }
  const leftPct = 10 + progress * 70;
  const arc = Math.sin(progress * Math.PI);
  const topPct = 55 - arc * 42;

  el.celestial.style.left = `${leftPct}%`;
  el.celestial.style.top = `${topPct}%`;

  renderClouds(mood);
  renderPrecip(mood);
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function renderClouds(mood) {
  el.clouds.innerHTML = '';
  let count = 0;
  if (mood === 'cloudy') count = 3;
  else if (mood === 'overcast' || mood === 'fog') count = 5;
  else if (mood === 'rain' || mood === 'storm' || mood === 'snow') count = 4;
  else if (mood === 'clear') count = 1;

  for (let i = 0; i < count; i++) {
    const cloud = document.createElement('div');
    cloud.className = 'cloud';
    const w = 90 + Math.random() * 140;
    const h = w * 0.4;
    cloud.style.width = `${w}px`;
    cloud.style.height = `${h}px`;
    cloud.style.top = `${8 + Math.random() * 45}%`;
    cloud.style.setProperty('--cloud-opacity', mood === 'overcast' || mood === 'storm' ? 0.55 : 0.85);
    cloud.style.setProperty('--drift-duration', `${70 + Math.random() * 80}s`);
    cloud.style.animationDelay = `-${Math.random() * 60}s`;
    el.clouds.appendChild(cloud);
  }
}

function renderPrecip(mood) {
  el.precip.innerHTML = '';
  if (mood === 'rain' || mood === 'storm') {
    for (let i = 0; i < 60; i++) {
      const d = document.createElement('div');
      d.className = 'drop';
      d.style.left = `${Math.random() * 100}%`;
      d.style.animationDuration = `${0.5 + Math.random() * 0.5}s`;
      d.style.animationDelay = `-${Math.random() * 2}s`;
      el.precip.appendChild(d);
    }
  } else if (mood === 'snow') {
    for (let i = 0; i < 40; i++) {
      const f = document.createElement('div');
      f.className = 'flake';
      f.style.left = `${Math.random() * 100}%`;
      f.style.animationDuration = `${4 + Math.random() * 4}s`;
      f.style.animationDelay = `-${Math.random() * 6}s`;
      f.style.opacity = 0.4 + Math.random() * 0.6;
      el.precip.appendChild(f);
    }
  }
}

/* ----------------------------------------------------------
   Unit helpers
   ---------------------------------------------------------- */
function toDisplayTemp(celsius) {
  if (state.unit === 'fahrenheit') return Math.round(celsius * 9 / 5 + 32);
  return Math.round(celsius);
}
function unitSuffix() { return state.unit === 'fahrenheit' ? '°F' : '°C'; }

function toDisplayWind(kmh) {
  if (state.windUnit === 'mph') return Math.round(kmh * 0.621371);
  return Math.round(kmh);
}
function windUnitLabel() { return state.windUnit === 'mph' ? 'mph' : 'km/h'; }

function formatHour(date) {
  if (state.timeFormat === '12') {
    return date.toLocaleTimeString([], { hour: 'numeric' });
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}
function formatClock(date) {
  if (state.timeFormat === '12') {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function windDirLabel(deg) {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(deg / 22.5) % 16];
}

/* ----------------------------------------------------------
   Moon phase (simple synodic approximation)
   ---------------------------------------------------------- */
function moonPhase(date) {
  const synodic = 29.53058867;
  const known = new Date(Date.UTC(2000, 0, 6, 18, 14)); // known new moon
  const days = (date.getTime() - known.getTime()) / 86400000;
  let phase = (days % synodic) / synodic;
  if (phase < 0) phase += 1;
  const phases = [
    { max: 0.03, name: 'New', emoji: '🌑' },
    { max: 0.22, name: 'Waxing Crescent', emoji: '🌒' },
    { max: 0.28, name: 'First Quarter', emoji: '🌓' },
    { max: 0.47, name: 'Waxing Gibbous', emoji: '🌔' },
    { max: 0.53, name: 'Full', emoji: '🌕' },
    { max: 0.72, name: 'Waning Gibbous', emoji: '🌖' },
    { max: 0.78, name: 'Last Quarter', emoji: '🌗' },
    { max: 0.97, name: 'Waning Crescent', emoji: '🌘' },
    { max: 1.01, name: 'New', emoji: '🌑' },
  ];
  return phases.find(p => phase <= p.max) || phases[0];
}

/* ----------------------------------------------------------
   Air quality helpers
   ---------------------------------------------------------- */
function aqiCategory(aqi) {
  if (aqi == null) return { label: '—', color: '#9AA3AF' };
  if (aqi <= 50)  return { label: 'Good', color: '#4CAF50' };
  if (aqi <= 100) return { label: 'Moderate', color: '#FFC107' };
  if (aqi <= 150) return { label: 'Unhealthy (sensitive)', color: '#FF9800' };
  if (aqi <= 200) return { label: 'Unhealthy', color: '#F44336' };
  if (aqi <= 300) return { label: 'Very Unhealthy', color: '#9C27B0' };
  return { label: 'Hazardous', color: '#7E0023' };
}

/* ----------------------------------------------------------
   SVG widgets: sun arc + trend sparkline
   ---------------------------------------------------------- */
function renderSunArc(progress, isDay) {
  const w = 260, h = 110;
  const cx = w / 2, cy = 95, r = 85;
  const angle = Math.PI - progress * Math.PI; // PI (left/horizon) -> 0 (right/horizon)
  const sx = cx + r * Math.cos(angle);
  const sy = cy - r * Math.sin(angle);
  const arcPath = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const markerColor = isDay ? '#FFC94A' : '#DCE3F7';
  el.sunArc.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}">
      <path d="${arcPath}" fill="none" stroke="rgba(11,19,48,0.15)" stroke-width="2" stroke-dasharray="4 5"/>
      <line x1="${cx - r - 6}" y1="${cy}" x2="${cx + r + 6}" y2="${cy}" stroke="rgba(11,19,48,0.15)" stroke-width="2"/>
      <circle cx="${sx}" cy="${sy}" r="7" fill="${markerColor}" />
    </svg>
  `;
}

function renderTrend(hourly, startIdx) {
  const w = 480, h = 70, pad = 6;
  const temps = [];
  for (let i = startIdx; i < startIdx + 24 && i < hourly.temperature_2m.length; i++) {
    temps.push(hourly.temperature_2m[i]);
  }
  if (!temps.length) { el.trend.innerHTML = ''; return; }
  const min = Math.min(...temps), max = Math.max(...temps);
  const span = (max - min) || 1;
  const stepX = (w - pad * 2) / (temps.length - 1 || 1);
  const points = temps.map((t, i) => {
    const x = pad + i * stepX;
    const y = h - pad - ((t - min) / span) * (h - pad * 2);
    return [x, y];
  });
  const linePath = points.map((p, i) => (i === 0 ? `M ${p[0]} ${p[1]}` : `L ${p[0]} ${p[1]}`)).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1][0]} ${h} L ${points[0][0]} ${h} Z`;
  el.trend.innerHTML = `
    <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <defs>
        <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(255,122,89,0.35)" />
          <stop offset="100%" stop-color="rgba(255,122,89,0)" />
        </linearGradient>
      </defs>
      <path d="${areaPath}" fill="url(#trendFill)" />
      <path d="${linePath}" fill="none" stroke="#FF7A59" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

/* ----------------------------------------------------------
   Rendering
   ---------------------------------------------------------- */
function renderAll() {
  if (!state.data || !state.place) return;
  const { current, hourly, daily } = state.data;
  const info = codeInfo(current.weather_code);
  const isDay = current.is_day === 1;

  el.placeName.textContent = state.place.name;
  const metaBits = [state.place.admin1, state.place.country].filter(Boolean);
  el.placeMeta.textContent = metaBits.join(', ');
  updateSaveButton();

  el.heroIcon.innerHTML = iconFor(info.mood, isDay);
  el.heroTemp.textContent = `${toDisplayTemp(current.temperature_2m)}°`;
  el.heroCondition.textContent = info.label;
  el.feelsLike.textContent = `${toDisplayTemp(current.apparent_temperature)}°`;
  el.heroHighLow.textContent = `H: ${toDisplayTemp(daily.temperature_2m_max[0])}°  L: ${toDisplayTemp(daily.temperature_2m_min[0])}°`;

  el.statWind.textContent = `${toDisplayWind(current.wind_speed_10m)} ${windUnitLabel()} ${windDirLabel(current.wind_direction_10m)}`;
  el.statGusts.textContent = `${toDisplayWind(current.wind_gusts_10m)} ${windUnitLabel()}`;
  el.statHumidity.textContent = `${current.relative_humidity_2m}%`;
  el.statUV.textContent = `${Math.round(daily.uv_index_max[0])}`;
  el.statPressure.textContent = `${Math.round(current.pressure_msl)} hPa`;
  el.statVisibility.textContent = `${(current.visibility / 1000).toFixed(1)} km`;
  el.statPrecip.textContent = `${current.precipitation.toFixed(1)} mm`;
  el.statDewPoint.textContent = `${toDisplayTemp(current.dew_point_2m)}°`;
  el.statCloud.textContent = `${current.cloud_cover}%`;

  // Hourly (next 24h from now)
  el.hourly.innerHTML = '';
  const nowIso = current.time;
  let startIdx = hourly.time.findIndex(t => t >= nowIso);
  if (startIdx < 0) startIdx = 0;
  for (let i = startIdx; i < startIdx + 24 && i < hourly.time.length; i++) {
    const t = new Date(hourly.time[i]);
    const hourInfo = codeInfo(hourly.weather_code[i]);
    const isDayHour = hourly.is_day[i] === 1;
    const pop = hourly.precipitation_probability[i];
    const item = document.createElement('div');
    item.className = 'hour';
    item.innerHTML = `
      <span class="hour__time">${i === startIdx ? 'Now' : formatHour(t)}</span>
      <div class="hour__icon">${iconFor(hourInfo.mood, isDayHour)}</div>
      <span class="hour__temp">${toDisplayTemp(hourly.temperature_2m[i])}°</span>
      <span class="hour__precip">${pop != null ? pop + '%' : ''}</span>
    `;
    el.hourly.appendChild(item);
  }
  renderTrend(hourly, startIdx);

  // Daily (up to 10 days)
  el.daily.innerHTML = '';
  const weekMin = Math.min(...daily.temperature_2m_min);
  const weekMax = Math.max(...daily.temperature_2m_max);
  for (let i = 0; i < daily.time.length; i++) {
    const d = new Date(daily.time[i] + 'T12:00:00');
    const dInfo = codeInfo(daily.weather_code[i]);
    const lo = daily.temperature_2m_min[i];
    const hi = daily.temperature_2m_max[i];
    const leftPct = ((lo - weekMin) / (weekMax - weekMin || 1)) * 100;
    const widthPct = (((hi - lo) / (weekMax - weekMin || 1)) * 100) || 4;
    const pop = daily.precipitation_probability_max ? daily.precipitation_probability_max[i] : null;
    const row = document.createElement('div');
    row.className = 'day';
    row.innerHTML = `
      <span class="day__name">${i === 0 ? 'Today' : d.toLocaleDateString([], { weekday: 'short' })}<small>${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}</small></span>
      <div class="day__icon">${iconFor(dInfo.mood, true)}${pop != null && pop >= 20 ? `<span class="day__pop">${pop}%</span>` : ''}</div>
      <div class="day__bar"><div class="day__bar-fill" style="left:${leftPct}%; width:${Math.max(widthPct, 6)}%"></div></div>
      <span class="day__temps"><span class="hi">${toDisplayTemp(hi)}°</span> <span class="lo">${toDisplayTemp(lo)}°</span></span>
    `;
    el.daily.appendChild(row);
  }

  // Sky scene
  const now = Date.now();
  const sunrise = new Date(daily.sunrise[0]).getTime();
  const sunset = new Date(daily.sunset[0]).getTime();
  applySky({ mood: info.mood, isDay, sunrise, sunset, now });

  // Sun/moon panel
  const sunProgress = clamp((now - sunrise) / (sunset - sunrise), 0, 1);
  renderSunArc(sunProgress, isDay);
  el.sunriseTime.textContent = formatClock(new Date(daily.sunrise[0]));
  el.sunsetTime.textContent = formatClock(new Date(daily.sunset[0]));
  const mp = moonPhase(new Date());
  el.moonPhase.querySelector('strong').textContent = mp.emoji;
  el.moonPhase.title = mp.name;

  // Air quality
  renderAirQuality();

  el.lastUpdated.textContent = `Updated ${formatClock(new Date())}`;
  el.unitToggle.textContent = unitSuffix();

  showContent();
}

function renderAirQuality() {
  if (!state.air) {
    el.aqiValue.textContent = '--';
    el.aqiLabel.textContent = 'Unavailable';
    el.aqiSub.textContent = '';
    return;
  }
  const c = state.air.current;
  const aqi = c.us_aqi;
  const cat = aqiCategory(aqi);
  el.aqiValue.textContent = aqi != null ? Math.round(aqi) : '--';
  el.aqiLabel.textContent = cat.label;
  el.aqiSub.textContent = `PM2.5 ${c.pm2_5 != null ? c.pm2_5.toFixed(1) : '--'} · PM10 ${c.pm10 != null ? c.pm10.toFixed(1) : '--'}`;
  el.aqiRing.style.setProperty('--aqi-color', cat.color);
  el.aqiRing.style.setProperty('--aqi-pct', clamp((aqi || 0) / 3, 0, 100));
}

function showLoading() {
  el.loadingState.classList.remove('hidden');
  el.errorState.classList.add('hidden');
  el.content.classList.add('hidden');
}
function showError(msg) {
  el.errorMessage.textContent = msg || 'Something went wrong. Try again.';
  el.errorState.classList.remove('hidden');
  el.loadingState.classList.add('hidden');
  el.content.classList.add('hidden');
}
function showContent() {
  el.content.classList.remove('hidden');
  el.loadingState.classList.add('hidden');
  el.errorState.classList.add('hidden');
}

/* ----------------------------------------------------------
   Data fetching
   ---------------------------------------------------------- */
async function fetchForecast(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: [
      'temperature_2m', 'apparent_temperature', 'is_day', 'weather_code',
      'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m',
      'relative_humidity_2m', 'dew_point_2m', 'pressure_msl',
      'visibility', 'precipitation', 'cloud_cover',
    ].join(','),
    hourly: 'temperature_2m,weather_code,is_day,precipitation_probability',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '10',
  });
  const res = await fetch(`${FORECAST_URL}?${params.toString()}`);
  if (!res.ok) throw new Error('Forecast request failed');
  return res.json();
}

async function fetchAirQuality(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: 'us_aqi,pm2_5,pm10',
    timezone: 'auto',
  });
  const res = await fetch(`${AIR_QUALITY_URL}?${params.toString()}`);
  if (!res.ok) throw new Error('Air quality request failed');
  return res.json();
}

async function loadPlace(place) {
  showLoading();
  try {
    const [forecast, air] = await Promise.allSettled([
      fetchForecast(place.latitude, place.longitude),
      fetchAirQuality(place.latitude, place.longitude),
    ]);
    if (forecast.status !== 'fulfilled') throw forecast.reason;
    state.place = place;
    state.data = forecast.value;
    state.air = air.status === 'fulfilled' ? air.value : null;
    localStorage.setItem('weather-last-place', JSON.stringify(place));
    renderAll();
    renderFavorites();
  } catch (err) {
    console.error(err);
    showError('Could not load weather for that location.');
  }
}

async function searchCities(query) {
  const params = new URLSearchParams({ name: query, count: '6', language: 'en', format: 'json' });
  const res = await fetch(`${GEOCODE_URL}?${params.toString()}`);
  if (!res.ok) throw new Error('Geocoding request failed');
  const data = await res.json();
  return data.results || [];
}

/* ----------------------------------------------------------
   Favorites
   ---------------------------------------------------------- */
function placeKey(p) { return `${p.latitude.toFixed(2)},${p.longitude.toFixed(2)}`; }

function isSaved(place) {
  return place && state.favorites.some(f => placeKey(f) === placeKey(place));
}

function updateSaveButton() {
  const saved = isSaved(state.place);
  el.saveBtn.classList.toggle('saved', saved);
  el.saveBtn.title = saved ? 'Remove from saved' : 'Save location';
}

el.saveBtn.addEventListener('click', () => {
  if (!state.place) return;
  if (isSaved(state.place)) {
    state.favorites = state.favorites.filter(f => placeKey(f) !== placeKey(state.place));
  } else {
    state.favorites.push(state.place);
  }
  localStorage.setItem('weather-favorites', JSON.stringify(state.favorites));
  updateSaveButton();
  renderFavorites();
});

function renderFavorites() {
  el.favorites.innerHTML = '';
  state.favorites.forEach(f => {
    const chip = document.createElement('div');
    chip.className = 'fav-chip';
    if (state.place && placeKey(f) === placeKey(state.place)) chip.classList.add('active');
    chip.innerHTML = `<span>${f.name}</span><button class="fav-chip__remove" aria-label="Remove">&times;</button>`;
    chip.querySelector('span').addEventListener('click', () => loadPlace(f));
    chip.querySelector('.fav-chip__remove').addEventListener('click', (e) => {
      e.stopPropagation();
      state.favorites = state.favorites.filter(x => placeKey(x) !== placeKey(f));
      localStorage.setItem('weather-favorites', JSON.stringify(state.favorites));
      renderFavorites();
      updateSaveButton();
    });
    el.favorites.appendChild(chip);
  });
}

/* ----------------------------------------------------------
   Search UI
   ---------------------------------------------------------- */
let searchTimeout = null;
el.searchInput.addEventListener('input', () => {
  clearTimeout(searchTimeout);
  const q = el.searchInput.value.trim();
  if (q.length < 2) {
    el.searchResults.classList.remove('visible');
    el.searchResults.innerHTML = '';
    return;
  }
  searchTimeout = setTimeout(async () => {
    try {
      const results = await searchCities(q);
      renderSearchResults(results);
    } catch (err) {
      console.error(err);
    }
  }, 300);
});

function renderSearchResults(results) {
  if (!results.length) {
    el.searchResults.innerHTML = `<div class="search__result">No matches found</div>`;
    el.searchResults.classList.add('visible');
    return;
  }
  el.searchResults.innerHTML = results.map((r, i) => `
    <div class="search__result" data-idx="${i}">
      <strong>${r.name}</strong>
      <span>${[r.admin1, r.country].filter(Boolean).join(', ')}</span>
    </div>
  `).join('');
  el.searchResults.classList.add('visible');

  [...el.searchResults.querySelectorAll('.search__result[data-idx]')].forEach((node, i) => {
    node.addEventListener('click', () => {
      const r = results[i];
      el.searchInput.value = '';
      el.searchResults.classList.remove('visible');
      el.searchResults.innerHTML = '';
      loadPlace({
        name: r.name,
        admin1: r.admin1,
        country: r.country,
        latitude: r.latitude,
        longitude: r.longitude,
      });
    });
  });
}

el.searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = el.searchInput.value.trim();
  if (!q) return;
  searchCities(q).then(results => {
    if (results.length) {
      const r = results[0];
      el.searchInput.value = '';
      el.searchResults.classList.remove('visible');
      loadPlace({ name: r.name, admin1: r.admin1, country: r.country, latitude: r.latitude, longitude: r.longitude });
    } else {
      showError(`No results for "${q}".`);
    }
  });
});

document.addEventListener('click', (e) => {
  if (!el.searchForm.contains(e.target) && !el.searchResults.contains(e.target)) {
    el.searchResults.classList.remove('visible');
  }
  if (!el.settingsPanel.contains(e.target) && !el.settingsBtn.contains(e.target)) {
    el.settingsPanel.classList.add('hidden');
  }
});

/* ----------------------------------------------------------
   Geolocation
   ---------------------------------------------------------- */
el.locateBtn.addEventListener('click', () => {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your browser.');
    return;
  }
  el.locateBtn.classList.add('loading');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const { latitude, longitude } = pos.coords;
      try {
        await loadPlace({ name: 'Current location', admin1: '', country: '', latitude, longitude });
      } finally {
        el.locateBtn.classList.remove('loading');
      }
    },
    () => {
      el.locateBtn.classList.remove('loading');
      showError('Could not access your location. Search for a city instead.');
    }
  );
});

/* ----------------------------------------------------------
   Unit toggle + settings
   ---------------------------------------------------------- */
el.unitToggle.addEventListener('click', () => {
  state.unit = state.unit === 'celsius' ? 'fahrenheit' : 'celsius';
  localStorage.setItem('weather-unit', state.unit);
  el.unitToggle.textContent = unitSuffix();
  if (state.data) renderAll();
});

el.settingsBtn.addEventListener('click', () => {
  el.settingsPanel.classList.toggle('hidden');
});

el.windUnitSeg.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', () => {
    state.windUnit = btn.dataset.value;
    localStorage.setItem('weather-wind-unit', state.windUnit);
    el.windUnitSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    if (state.data) renderAll();
  });
});
el.timeFormatSeg.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', () => {
    state.timeFormat = btn.dataset.value;
    localStorage.setItem('weather-time-format', state.timeFormat);
    el.timeFormatSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    if (state.data) renderAll();
  });
});

/* ----------------------------------------------------------
   Init
   ---------------------------------------------------------- */
(function init() {
  el.unitToggle.textContent = unitSuffix();
  el.windUnitSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.value === state.windUnit));
  el.timeFormatSeg.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.value === state.timeFormat));
  renderFavorites();

  const saved = localStorage.getItem('weather-last-place');
  if (saved) {
    try {
      loadPlace(JSON.parse(saved));
      return;
    } catch (e) { /* fall through */ }
  }

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => loadPlace({ name: 'Current location', admin1: '', country: '', latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => loadPlace({ name: 'Copenhagen', admin1: 'Capital Region', country: 'Denmark', latitude: 55.6761, longitude: 12.5683 }),
      { timeout: 4000 }
    );
  } else {
    loadPlace({ name: 'Copenhagen', admin1: 'Capital Region', country: 'Denmark', latitude: 55.6761, longitude: 12.5683 });
  }
})();
