// Atempause: the landscape. A still lake in front of layered mountain ranges, forest and meadow
// at the shore, mist in the valleys. Everything is generated in the fragment shader,
// there are no images and no library.
//
// createScene(canvas, theme, mode) returns { draw({ t, b, dim, rest, swim }), setTheme(name, mode) }
// or null if WebGL is missing. The colours come from a named mood (THEMES),
// each available in two versions: 'hell' (more daylight) and 'dunkel' (deep dusk, first stars).
//   t    seconds, for mist drift and waves
//   b    breath 0..1 (0 breathed out, 1 breathed in)
//   dim  0..1, dimmed and desaturated (paused)
//   rest 0..1, settled down (question, settings)
//   swim 0..1, how far the little lake monster has crossed the lake; negative hides it

// Colour moods. Each row is a colour (RGB 0..1), the order matches the
// names in THEME_KEYS. k: amount of mist, amount of cloud, snow on distant peaks, light strength.
// hell and dunkel: how strongly the base palette is lightened or
// darkened for the respective version (see palette()).
const THEME_KEYS = ['sky0', 'sky1', 'sky2', 'sky3', 'sky4', 'sun', 'cloudLo', 'cloudHi', 'far', 'mid',
  'mistCool', 'mistWarm', 'forestDark', 'forestLit', 'meadowDark', 'meadowLit', 'waterTint', 'waterDeep',
  'exhale', 'inhale'];
const THEMES = {
  morgenrot: {
    sky0: [1.00, 0.84, 0.60], sky1: [0.99, 0.66, 0.58], sky2: [0.70, 0.70, 0.86], sky3: [0.36, 0.55, 0.82], sky4: [0.15, 0.31, 0.60],
    sun: [1.00, 0.88, 0.66], cloudLo: [1.00, 0.66, 0.58], cloudHi: [0.90, 0.80, 0.90],
    far: [0.62, 0.60, 0.78], mid: [0.28, 0.35, 0.50], mistCool: [0.84, 0.82, 0.88], mistWarm: [1.00, 0.88, 0.76],
    forestDark: [0.06, 0.18, 0.14], hell: 0.55, dunkel: 1.0, forestLit: [0.24, 0.42, 0.20], meadowDark: [0.12, 0.27, 0.13], meadowLit: [0.43, 0.55, 0.25],
    waterTint: [0.78, 0.90, 1.00], waterDeep: [0.04, 0.15, 0.32],
    exhale: [0.64, 0.71, 0.86], inhale: [1.05, 1.04, 1.00], k: [1.0, 1.0, 0.0, 1.0]
  },
  abendrot: {
    sky0: [1.00, 0.70, 0.30], sky1: [0.97, 0.41, 0.25], sky2: [0.62, 0.26, 0.38], sky3: [0.17, 0.21, 0.46], sky4: [0.05, 0.09, 0.27],
    sun: [1.00, 0.76, 0.42], cloudLo: [1.00, 0.50, 0.30], cloudHi: [0.58, 0.30, 0.44],
    far: [0.52, 0.32, 0.42], mid: [0.20, 0.16, 0.28], mistCool: [0.62, 0.46, 0.54], mistWarm: [1.00, 0.72, 0.48],
    forestDark: [0.035, 0.10, 0.09], hell: 0.6, dunkel: 0.85, forestLit: [0.22, 0.27, 0.11], meadowDark: [0.06, 0.14, 0.09], meadowLit: [0.42, 0.38, 0.13],
    waterTint: [0.82, 0.86, 1.00], waterDeep: [0.03, 0.08, 0.23],
    exhale: [0.60, 0.63, 0.84], inhale: [1.08, 1.04, 1.00], k: [0.8, 1.2, 0.0, 1.15]
  },
  bergsee: {
    sky0: [0.97, 0.94, 0.84], sky1: [0.76, 0.87, 0.90], sky2: [0.40, 0.66, 0.85], sky3: [0.19, 0.43, 0.70], sky4: [0.08, 0.23, 0.48],
    sun: [1.00, 0.96, 0.84], cloudLo: [1.00, 0.95, 0.88], cloudHi: [0.84, 0.91, 0.97],
    far: [0.54, 0.68, 0.82], mid: [0.19, 0.34, 0.45], mistCool: [0.80, 0.90, 0.95], mistWarm: [0.97, 0.98, 0.93],
    forestDark: [0.03, 0.15, 0.13], hell: 0.4, dunkel: 1.0, forestLit: [0.13, 0.37, 0.23], meadowDark: [0.06, 0.22, 0.15], meadowLit: [0.27, 0.47, 0.25],
    waterTint: [0.68, 0.95, 0.98], waterDeep: [0.02, 0.19, 0.30],
    exhale: [0.60, 0.70, 0.84], inhale: [1.03, 1.04, 1.03], k: [0.9, 0.6, 1.0, 0.62]
  },
  nebelwald: {
    sky0: [1.00, 0.92, 0.76], sky1: [0.93, 0.90, 0.76], sky2: [0.65, 0.76, 0.67], sky3: [0.40, 0.55, 0.50], sky4: [0.20, 0.33, 0.32],
    sun: [1.00, 0.91, 0.72], cloudLo: [0.99, 0.93, 0.80], cloudHi: [0.76, 0.84, 0.76],
    far: [0.62, 0.72, 0.65], mid: [0.27, 0.40, 0.35], mistCool: [0.82, 0.88, 0.81], mistWarm: [0.99, 0.95, 0.84],
    forestDark: [0.05, 0.15, 0.09], hell: 0.45, dunkel: 1.0, forestLit: [0.27, 0.41, 0.17], meadowDark: [0.13, 0.26, 0.11], meadowLit: [0.52, 0.60, 0.25],
    waterTint: [0.82, 0.95, 0.90], waterDeep: [0.04, 0.14, 0.13],
    exhale: [0.60, 0.69, 0.72], inhale: [1.04, 1.04, 1.00], k: [1.6, 0.7, 0.0, 0.8]
  },
  daemmerung: {
    sky0: [1.00, 0.80, 0.58], sky1: [0.90, 0.54, 0.47], sky2: [0.44, 0.31, 0.50], sky3: [0.13, 0.13, 0.30], sky4: [0.055, 0.06, 0.17],
    sun: [1.00, 0.86, 0.64], cloudLo: [0.98, 0.60, 0.52], cloudHi: [0.50, 0.38, 0.58],
    far: [0.50, 0.38, 0.56], mid: [0.24, 0.19, 0.31], mistCool: [0.74, 0.58, 0.70], mistWarm: [1.00, 0.83, 0.70],
    forestDark: [0.06, 0.07, 0.13], hell: 1.0, dunkel: 0.5, forestLit: [0.16, 0.16, 0.20], meadowDark: [0.07, 0.08, 0.13], meadowLit: [0.22, 0.20, 0.22],
    waterTint: [0.86, 0.86, 0.94], waterDeep: [0.045, 0.05, 0.13],
    exhale: [0.70, 0.74, 0.88], inhale: [1.08, 1.06, 1.02], k: [1.0, 1.0, 0.0, 1.0]
  }
};
const DEFAULT_THEME = 'morgenrot';

// This much of each colour is left in the dark version (at dunkel = 1).
const NIGHT = {
  sky0: 0.66, sky1: 0.54, sky2: 0.42, sky3: 0.36, sky4: 0.32, sun: 0.80, cloudLo: 0.55, cloudHi: 0.40,
  far: 0.46, mid: 0.42, mistCool: 0.50, mistWarm: 0.62, forestDark: 0.50, forestLit: 0.46,
  meadowDark: 0.48, meadowLit: 0.42, waterTint: 1, waterDeep: 0.55, exhale: 1, inhale: 0.97
};
// And this is how strongly it is lightened in the light version: [share of white, boost] (at hell = 1).
const DAY = {
  sky0: [0.10, 0], sky1: [0.14, 0], sky2: [0.22, 0.10], sky3: [0.20, 0.40], sky4: [0.14, 0.70], sun: [0, 0],
  cloudLo: [0.20, 0], cloudHi: [0.30, 0.10], far: [0.14, 0.10], mid: [0.08, 0.25], mistCool: [0.20, 0], mistWarm: [0.10, 0],
  forestDark: [0, 0.45], forestLit: [0, 0.30], meadowDark: [0, 0.40], meadowLit: [0, 0.22],
  waterTint: [0, 0], waterDeep: [0, 0.75], exhale: [0.55, 0], inhale: [0, 0]
};

// Returns the finished colours (20 × RGB) and key figures (mist, clouds, snow, light, stars).
function palette(name, mode) {
  const th = THEMES[name] || THEMES[DEFAULT_THEME];
  const dark = mode === 'dunkel';
  const a = dark ? th.dunkel : th.hell;
  const colors = THEME_KEYS.flatMap(key => th[key].map((v, ch) => {
    if (dark) {
      if (key === 'exhale' || key === 'inhale') return v * (1 + (NIGHT[key] - 1) * a);
      // Darkening quickly turns warm tones grey-brown, so make them a bit cooler and more saturated.
      const lum = 0.30 * th[key][0] + 0.59 * th[key][1] + 0.11 * th[key][2];
      const sat = lum + (v - lum) * (1 + 0.30 * a);
      const cool = (key === 'sky1' || key === 'sky2' || key === 'cloudLo' ? [0.86, 0.90, 1.20] : [0.92, 0.96, 1.10])[ch];
      return Math.max(0, sat * (1 + (NIGHT[key] - 1) * a) * (1 + (cool - 1) * a * 0.7));
    }
    const [white, gain] = DAY[key];
    return Math.min(1.1, (v + (1 - v) * white * a) * (1 + gain * a));
  }));
  const [mist, cloud, snow, glow] = th.k;
  return { colors, k: [mist, cloud, snow, glow * (dark ? 1 - 0.25 * a : 1)], stars: dark ? a : 0 };
}

const SCENE_FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uT, uB, uDim, uRest, uGrain, uSwim;
uniform vec3 uC[20];                    // colours of the mood, order as in THEME_KEYS
uniform vec4 uK;                        // mist, clouds, snow, light
uniform float uStars;                   // first stars (dark version only)

const float Y0 = 0.045;                 // shoreline, slightly above the middle of the image
const vec2 SUN = vec2(0.30, 0.060);     // light source behind the valley, right of centre
const float FOREST_N = 44.0;            // trees per image height along the forest ridge
const float FOREST_R = 0.0140;          // distance between two rows of trees
const float FOREST_HT = 2.0;            // height of the tallest trees, in rows

float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float n1(float x) {
  float i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(hash1(i), hash1(i + 1.0), f);
}
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
             mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
float white(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float tri(float x) { return 1.0 - abs(fract(x) - 0.5) * 2.0; }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float sdEl(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float sdSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
// Lake monster, side view facing right, waterline at y = 0. mv: lift of back, second hump, tail and head;
// tilt: head angle. h returns the point in head space.
float monster(vec2 k, vec4 mv, float tilt, out vec2 h) {
  float d = sdEl(k - vec2(-0.30, -0.15 + mv.x), vec2(0.64, 0.40));
  d = min(d, sdEl(k - vec2(-1.22, -0.13 + mv.y), vec2(0.36, 0.25)));
  d = min(d, sdSeg(k, vec2(-1.74, -0.18), vec2(-1.93 - 0.6 * mv.z, 0.13 + mv.z), 0.105, 0.050));
  vec2 hd = vec2(1.00 + 0.5 * mv.w, 1.00 + mv.w);
  vec2 na = vec2(0.46, -0.30), nb = vec2(0.40 - mv.w, 0.52), nc = hd + vec2(-0.10, -0.18);
  vec2 a = na;
  for (int i = 1; i <= 5; i++) {                            // neck: a bent, tapering tube
    float t = float(i) / 5.0;
    vec2 b = mix(mix(na, nb, t), mix(nb, nc, t), t);
    d = smin(d, sdSeg(k, a, b, 0.235 - 0.085 * (t - 0.2), 0.235 - 0.085 * t), 0.10);
    a = b;
  }
  float cs = cos(tilt), sn = sin(tilt);
  h = mat2(cs, -sn, sn, cs) * (k - hd);
  float head = smin(length(h) - 0.33, sdEl(h - vec2(0.27, -0.07), vec2(0.25, 0.19)), 0.14);
  head = smin(head, sdSeg(h, vec2(-0.15, 0.20), vec2(-0.32, 0.37), 0.100, 0.055), 0.10);   // ear fin
  return smin(d, head, 0.08);
}
// Water. Wave fields live on the lake plane (x across, y depth away from the viewer) and are
// returned as slopes. One travelling train, running against d:
vec2 wtrain(vec2 W, vec2 d, float k, float c, float ph) { return d * cos(k * (dot(d, W) + c * uT) + ph); }
// Wake of the swimmer, r relative to its chest, course along +x: two feathered arms that stay
// with it (Kelvin wedge) and rings from its bobbing, squeezed ahead and stretched behind.
// px is the depth one pixel covers, finer waves than that fade out.
vec2 wake(vec2 r, float px) {
  float a = -r.x, c = abs(r.y), sg = r.y < 0.0 ? -1.0 : 1.0;
  float u = c / (0.60 * max(a, 0.0) + 0.12);
  float arm = smoothstep(0.55, 0.95, u) * smoothstep(1.25, 1.0, u) * smoothstep(0.0, 0.9, a);
  arm *= exp(-a * 0.20) / sqrt(1.0 + 0.6 * max(a, 0.0)) * (1.0 - smoothstep(0.03, 0.09, px));
  float ph = 18.0 * (0.77 * r.x + 0.64 * c);
  vec2 s = vec2(0.77, 0.64 * sg) * cos(ph + 0.7 * cos(ph)) * arm * 1.5;
  vec2 o = r + vec2(0.45, 0.0);
  float ct = (0.5 * o.x + sqrt(0.25 * o.x * o.x + 0.75 * dot(o, o))) / 0.75;
  float ring = exp(-ct * 0.50) * smoothstep(0.20, 0.60, ct) / sqrt(0.5 + ct) * (1.0 - smoothstep(0.03, 0.10, px));
  ph = 17.0 * ct - 3.3 * uT;
  s += normalize(o + vec2(0.5 * ct, 1e-4)) * cos(ph + 0.7 * cos(ph)) * ring * 0.7;
  return s;
}
// Mixed forest. The trees stand in a lattice (u counts them, r is the row). Returns the outline of the
// tree across its cell, 0..1, every tree of its own height; art: 1 = leaf tree (a round crown), 0 = fir.
// By lot, 25 to 60 % leaf trees, wandering slowly along the shore, so both kinds stand side by side.
float treeForm(float u, float r, out float art, out float id) {
  id = floor(u) + r * 57.0;
  art = step(hash1(id * 1.37 + 7.7), 0.25 + 0.35 * n1((floor(u) + 0.5) * 0.045 + 5.0));
  float f = fract(u) - 0.5;
  float dome = max(1.0 - 4.2 * f * f, 0.0);                 // a round crown whose sides run out softly, so its edge can be smoothed
  float form = mix(pow(tri(u), 1.25), 0.80 * sqrt(dome) * smoothstep(0.0, 0.30, dome) * (0.93 + 0.14 * n1(u * 5.0)), art);
  return form * (0.55 + 0.45 * hash1(id * 1.13 + 2.0));
}
// Its colour. fx: place across the tree (-0.5..0.5), dn: depth below its outline in tree heights,
// lit: light of the moment 0..1, lx: side the light comes from (-1 left .. 1 right), pt: point for the
// fine texture. Every tree has a lit and a shaded side; firs carry soft tiers of boughs, crowns are tufted.
vec3 treeCol(float fx, float id, float art, float dn, float lit, float lx, vec2 pt) {
  float side = clamp(fx * lx * 2.6, -1.0, 1.0), l;
  vec3 c;
  if (art < 0.5) {
    float tier = sin(6.2832 * (dn * 2.6 + 1.5 * abs(fx)) + 4.0 + id);
    l = 0.55 * side + 0.12 * tier - 0.30 * smoothstep(0.5, 1.3, dn);
    c = mix(uC[12] * 0.82, uC[13], clamp(lit * (0.85 + 0.25 * l), 0.0, 1.0));
  } else {
    float tuft = n2(pt * vec2(150.0, 170.0) + id) - 0.5;
    l = 0.45 * side + 0.22 * (1.0 - 1.4 * dn) + 0.55 * tuft - 0.25 * smoothstep(0.7, 1.3, dn);
    float tone = hash1(id * 1.7 + 9.1);
    c = mix(mix(uC[12], uC[14], 0.50 + 0.25 * tone), mix(uC[13], uC[15], 0.40 + 0.35 * tone), clamp(lit * (0.90 + 0.35 * l), 0.0, 1.0));
  }
  return c * (1.0 + 0.16 * clamp(l, -1.0, 1.0));
}
float fbm1(float x) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 6; i++) { s += a * n1(x); x = x * 2.07 + 17.13; a *= 0.48; }
  return s;
}
float fbm2(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * n2(p); p = p * 2.02 + vec2(13.1, 7.7); a *= 0.5; }
  return s;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float b = uB;

  // The whole image space rises barely noticeably as you breathe in.
  p = (p - SUN) * (1.0 - 0.014 * b) + SUN;

  // Water: a plane seen in perspective. Waves tilt it, and a tilt toward the viewer lifts the
  // mirrored ray, so mirror images are stretched and torn vertically and hardly move sideways.
  float dy = Y0 - p.y;
  float water = step(0.0, dy);
  vec2 q = p;
  vec2 wvS = vec2(0.0), wvWake = vec2(0.0);    // slope of the surface: across, toward the far shore
  float wvRip = 0.0, wvGust = 0.0, wvFar = 0.0;
  if (dy > 0.0) {
    float wz = 1.0 / (dy + 0.04);
    vec2 W = vec2(p.x * wz, wz);
    float px = wz * wz / uRes.y;               // depth covered by one pixel
    float fold = 65.0 / (wz * wz);             // keeps far waves from folding the mirror image over and over
    float lg = log(1.0 + dy * 26.0);
    // Wind fields: rougher patches that wander slowly toward the viewer.
    wvGust = smoothstep(0.55, 0.80, n2(vec2(p.x * 1.5 + lg * 0.3 + uT * 0.016, lg * 3.0 - uT * 0.026))) * smoothstep(0.02, 0.10, dy) * (1.0 - 0.5 * smoothstep(0.30, 0.50, dy));
    // A slow swell and a shorter set, two trains each. A drifting noise bends the crests.
    float bend = n2(W * 0.35 + vec2(0.0, uT * 0.05)) * 6.283;
    vec2 sa = wtrain(W, vec2(-0.12, 0.993), 2.4, 0.56, bend * 1.3) + wtrain(W, vec2(0.07, 0.998), 3.1, 0.50, 1.7 - bend);
    vec2 sb = (wtrain(W, vec2(-0.17, 0.985), 7.9, 0.31, bend * 2.0 + 0.6) + wtrain(W, vec2(0.06, 0.998), 10.3, 0.27, 4.0 - bend * 1.6)) * 0.8;
    // Ripples, two sizes, each fading before it gets finer than the pixels.
    wvFar = smoothstep(0.028, 0.066, px);
    float r1 = (n2(vec2(W.x * 3.0 + W.y * 0.3, W.y * 9.0 + uT * 1.9)) - 0.5) * (1.0 - wvFar);
    float r2 = (n2(vec2(W.x * 9.0 - W.y * 0.8, W.y * 30.0 + uT * 3.5)) - 0.5) * (1.0 - smoothstep(0.008, 0.020, px));
    float rough = 0.35 + 1.6 * wvGust;
    wvRip = r1 + 0.6 * r2;
    wvS = sa * 0.35 * (1.0 - smoothstep(0.20, 0.70, px)) + sb * (1.0 - smoothstep(0.06, 0.20, px));
    wvS.y += wvRip * rough;
    vec2 s = sa * min(1.0, fold / 2.7) + sb * min(1.0, fold / 9.0);
    s.y += (r1 * min(1.0, fold / 14.0) + 0.6 * r2 * min(1.0, fold / 48.0)) * rough;
    if (uSwim >= 0.0) {
      float mx = mix(-0.14, 0.14, uSwim) + (uSwim - 0.5) * uRes.x / uRes.y + 0.0048 * sin(uT * 1.65 + 1.0);   // same course as the monster below
      // Seen a little steeper than the lake, so that the rings stay readable. It fades as the swimmer leaves.
      wvWake = wake((W - vec2((mx + 0.035) * 9.434, 9.434)) * vec2(1.0, 0.667), px * 0.667) * smoothstep(1.0, 0.94, uSwim);
      s += wvWake * 1.6;
    }
    float still = dy / (dy + 0.03) * (1.0 - 0.30 * uRest);
    wvS *= still;
    wvWake *= still;
    q.x = p.x + 0.012 * dy * s.x * still;
    q.y = Y0 + max(dy + (0.006 * s.y + 0.007 * wvGust) * still, 0.0);
  }
  float y = q.y - Y0;                    // height above the shore

  // Sky: five colours from the horizon to the zenith. When breathing in, the warm band rises.
  float st = clamp(y / 0.46, 0.0, 1.0) / (0.80 + 0.42 * b);
  vec3 col = mix(uC[0], uC[1], smoothstep(0.00, 0.20, st));
  col = mix(col, uC[2], smoothstep(0.14, 0.50, st));
  col = mix(col, uC[3], smoothstep(0.40, 0.86, st));
  col = mix(col, uC[4], smoothstep(0.80, 1.25, st));

  // Light behind the mountains.
  vec2 sd = (q - SUN) * vec2(0.80, 1.70);
  float glow = exp(-length(sd) * 4.6);
  float core = exp(-length(sd) * 13.0);
  vec3 sunCol = uC[5];
  col += (sunCol * glow * (0.20 + 0.34 * b) + mix(sunCol, vec3(1.0), 0.45) * core * (0.16 + 0.34 * b)) * uK.w;

  // First stars high in the sky. They fade as it gets brighter while breathing in.
  if (uStars > 0.0) {
    vec2 sg = q * 150.0;
    vec2 id = floor(sg);
    float pick = hash2(id + 3.1);
    vec2 sp = fract(sg) - 0.5 - 0.6 * (vec2(hash2(id + 11.7), hash2(id + 27.3)) - 0.5);
    float star = smoothstep(0.16, 0.0, length(sp)) * step(0.972, pick) * (0.35 + 0.65 * hash2(id + 41.9));
    star *= 0.85 + 0.15 * sin(uT * (0.6 + 2.0 * pick) + pick * 90.0);
    col += vec3(0.95, 0.96, 1.0) * star * uStars * smoothstep(0.17, 0.40, y) * (0.80 - 0.50 * b) * (1.0 - water * 0.6);
  }

  // High veil clouds, lit from below.
  float cl = fbm2(vec2(q.x * 1.25 + uT * 0.006, y * 10.0 + 3.0));
  cl = smoothstep(0.50, 0.78, cl) * smoothstep(0.10, 0.22, y) * smoothstep(0.50, 0.30, y);
  col = mix(col, mix(uC[6], uC[7], smoothstep(0.16, 0.40, y)), cl * (0.26 + 0.20 * b) * uK.y);

  // A skein of birds far away: once in a while it comes in from the right, passes the bright
  // valley and sinks behind the ranges on the left. No mirror image, it would only look like dust.
  if (water < 0.5) {
    float hw = 0.5 * uRes.x / uRes.y;
    float ft = mod(uT, 170.0) - 4.0;
    float away = clamp(ft / 70.0, 0.0, 1.0);                // they fly away from us
    float fs = mix(0.0050, 0.0036, away);                   // half a wingspan
    vec2 f = (q - vec2(hw + 0.03 - ft * 0.019, Y0 + mix(0.222, 0.172, away) + 0.004 * sin(uT * 0.13))) / fs;
    if (abs(f.x - 6.5) < 9.0 && abs(f.y - 1.6) < 7.2) {
      float px = 1.2 / (uRes.y * fs);
      float ink = 0.0;
      for (int i = 0; i < 9; i++) {
        float fi = float(i);
        // The leader in front, five on one arm, three on the other.
        float side = i < 7 ? mod(fi, 2.0) * 2.0 - 1.0 : 1.0;
        float rank = i < 7 ? floor((fi + 1.0) / 2.0) : fi - 3.0;
        vec2 c = vec2(rank * 2.5, side * rank * (1.00 - 0.08 * side) + 0.03 * rank * rank);
        c += (vec2(hash1(fi + 3.0), hash1(fi + 8.0)) - 0.5) * vec2(1.1, 0.6) * min(rank, 1.0);
        c += 0.22 * vec2(sin(uT * 0.31 + fi * 2.4), sin(uT * 0.43 + fi * 1.7));   // loose, never a fixed pattern
        vec2 d = (f - c) / (0.86 + 0.28 * hash1(fi + 21.0));
        float ax = abs(d.x);
        float beat = sin(uT * (5.4 + 0.9 * hash1(fi + 5.0)) + fi * 1.9);
        float wy = (0.17 + 0.42 * beat) * ax - 0.22 * ax * ax;   // wings: up to a shallow V, down past level
        float th = mix(0.20, 0.06, ax);                      // body in the middle, thin tips
        ink = max(ink, smoothstep(th + px, th - px, abs(d.y - wy)) * smoothstep(1.0, 0.8, ax));
      }
      col = mix(col, col * 0.30 + uC[9] * 0.14, ink * mix(0.72, 0.50, away));   // always darker than the sky behind
    }
  }

  // Three mountain ranges in the distance, in front of them a forest ridge and a meadow with firs at the shore.
  // The valley under the light stays open.
  float aa = 1.6 / uRes.y;
  vec3 mistCol = mix(uC[10], uC[11], clamp(glow * 1.6 + 0.30 * b, 0.0, 1.0));
  float valley = smoothstep(0.02, 0.52, abs(q.x - SUN.x));
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float d = fi / 4.0;
    float amp = mix(0.215, 0.060, d) * mix(mix(0.30, 0.85, d), 1.0, valley);
    float n = fbm1(q.x * mix(1.55, 3.3, d) + fi * 37.7 + 4.2);
    float h = amp * (0.22 + 1.25 * n) + 0.004;
    if (i == 4) h = 0.105 * smoothstep(0.34, 0.92, n) * mix(0.75, 1.0, valley);   // meadow, in places flat down to the water
    float ground = h;
    if (i == 3 && y < h + FOREST_R * FOREST_HT) {           // forest ridge: firs and leaf trees (worked out only below the tree tops)
      float art, id;                                        // the outline: the row on the ridge, and the next one where that has a gap
      float t0 = treeForm(q.x * FOREST_N, 0.0, art, id), t1 = treeForm(q.x * FOREST_N + 0.63, 1.0, art, id);
      h += FOREST_R * max(FOREST_HT * t0, FOREST_HT * t1 - 1.0);
    }
    if (i == 4) {                                           // groups of firs on the shore meadow
      float tx = q.x * 47.0 + 0.6 * n1(q.x * 11.0);
      float tree = pow(tri(tx), 1.5) * (0.35 + 0.65 * hash1(floor(tx) + 50.0));
      tree = max(tree, 0.55 * pow(tri(tx * 2.0 + 0.37), 1.5) * hash1(floor(tx * 2.0 + 0.37) + 9.0));
      h += 0.044 * tree * smoothstep(0.40, 0.58, n1(q.x * 2.6 + 9.0));
    }
    if (i >= 2) {                                           // mist bank in front of the farther ranges
      float lift = (0.012 + 0.040 * b) * (1.6 - 0.3 * fi);
      float wn = fbm2(vec2(q.x * 1.5 - uT * 0.014 * (fi - 1.0) + fi * 9.7, y * 22.0 - fi * 4.0));
      float wisp = smoothstep(0.40, 0.74, wn) * exp(-pow((y - lift) / (0.018 + 0.016 * b), 2.0));
      col = mix(col, mistCol, clamp(wisp * (0.50 + 0.25 * b) * uK.x, 0.0, 1.0));
    }
    float m = smoothstep(h + aa * (2.4 - d), h - aa, y);

    vec3 rc;
    if (i < 3) {
      rc = mix(uC[8], uC[9], pow(fi / 2.0, 0.8));
      rc = mix(rc, sunCol, glow * 0.55 * (1.0 - d));        // haze in the backlight
      rc *= 0.90 + 0.10 * smoothstep(0.0, h, y);
      if (i < 2 && uK.z > 0.0 && m > 0.0) {                // snow on the distant peaks (only in moods that have it)
        // Caps on the summits and patches on ledges below them. The snow line is sharp like the
        // crests, so it reads as ground and not as cloud; it wavers broadly and is ragged in the small.
        float sv = n1(q.x * 9.0 + fi * 7.0) - 0.5;
        float gx = q.x * 29.0 + fi * 17.0;
        float rag = 0.50 * n1(gx) + 0.28 * n1(gx * 2.31 + 5.1) + 0.15 * n1(gx * 5.13 + 2.7) + 0.07 * n1(gx * 11.7 + 9.3) - 0.5;
        float line = 0.168 + 0.010 * fi - 0.028 * sv + 0.026 * rag, dep = h - y;
        float ledge = smoothstep(0.58, 0.76, n2(vec2(q.x * 24.0, y * 60.0) + fi * 11.0)) * smoothstep(0.080, 0.030, dep);
        float sn = max(smoothstep(0.0025, -0.0025, dep - (0.016 + 0.050 * (0.5 + rag) * (0.6 + 0.8 * (0.5 + sv))) * (1.0 - 0.3 * fi)), 0.50 * ledge) * smoothstep(line - 0.0018, line + 0.0018, y);
        rc = mix(rc, mix(vec3(0.78, 0.86, 0.96), vec3(1.0, 0.97, 0.92), clamp(glow + 0.3 * b, 0.0, 1.0)), sn * uK.z * (0.72 - 0.30 * fi) * (1.0 - 0.55 * uStars));
      }
    } else if (i == 3) {
      if (m > 0.0) {
      float tex = n2(vec2(q.x * 170.0, y * 260.0));
      float lit = clamp(0.10 + glow * 1.5 + 0.22 * b + 0.25 * smoothstep(ground - 0.012, h, y), 0.0, 1.0) * (0.70 + 0.30 * tex);
      float lx = clamp((SUN.x - q.x) * 3.0, -1.0, 1.0);
      // The forest is rows of trees behind one another, like scales. v: rows below the ridge line
      // (negative in the crowns of the first row). The nearest row whose tree reaches up to here is
      // in front (A), the one before it (B) shows at its edge.
      // A crown hangs a little below its row's line, so the search starts that much higher.
      float v = (ground - y) / FOREST_R, r0 = max(ceil(v - 0.7), 0.0), e = aa / FOREST_R;
      float jA = 0.0, mA = 0.0, lA = 1.0, jB = 0.0, mB = 0.0, artA = 0.0, artB = 0.0, idA = 0.0, idB = 0.0, hit = 0.0;
      for (int k = 0; k < 3; k++) {
        float art, id, j = r0 + float(k), top = FOREST_HT * treeForm(q.x * FOREST_N + 0.63 * j, j, art, id), mg = v - j + top;
        float low = mix(top + 0.05, 1.35 * top, art);        // a fir stands on its foot, a crown is rounded below as well
        if (mg > 0.0 && mg < low) { jB = jA; mB = mA; artB = artA; idB = idA; jA = j; mA = mg; lA = low; artA = art; idA = id; hit += 1.0; }
      }
      vec2 pt = vec2(q.x, y);
      rc = mix(uC[12], uC[13], 0.30 * lit) * 0.92;          // the shaded floor between the trees
      if (hit > 1.5) rc = treeCol(fract(q.x * FOREST_N + 0.63 * jB) - 0.5, idB, artB, mB / FOREST_HT, lit, lx, pt);
      if (hit > 0.5) {
        // Every edge of the tree in front is smoothed over about a pixel: above, below, and the steep sides of a crown.
        float fxA = fract(q.x * FOREST_N + 0.63 * jA) - 0.5;
        // Above the ridge line with no tree behind it, the sky is behind: that edge is the outline, smoothed below (m).
        float open = step(v, 0.0) * step(hit, 1.5);
        float wA = mix(smoothstep(0.0, 2.0 * e, mA), 1.0, open) * smoothstep(0.0, 2.0 * e, lA - mA);
        wA *= mix(1.0, mix(smoothstep(0.0, 2.5 * aa * FOREST_N, 0.488 - abs(fxA)), 1.0, open), artA);
        rc = mix(rc, treeCol(fxA, idA, artA, mA / FOREST_HT, lit, lx, pt), wA);
      } else if (v < 0.0) {
        // The soft rim of the outline just outside a tree: its own colour, not the dark floor.
        float a0, i0, a1, i1;
        float t0 = FOREST_HT * treeForm(q.x * FOREST_N, 0.0, a0, i0), t1 = FOREST_HT * treeForm(q.x * FOREST_N + 0.63, 1.0, a1, i1) - 1.0;
        rc = t0 >= t1 ? treeCol(fract(q.x * FOREST_N) - 0.5, i0, a0, 0.0, lit, lx, pt) : treeCol(fract(q.x * FOREST_N + 0.63) - 0.5, i1, a1, 0.0, lit, lx, pt);
      }
      // The rows at the back stand in more air.
      float back = clamp(1.0 - jA / 2.5, 0.0, 1.0);
      rc = mix(rc, mix(uC[12], uC[13], 0.45 * lit), 0.30 * back);   // and are calmer
      rc = mix(rc, uC[9], 0.12 + 0.16 * back);
      } else rc = vec3(0.0);
    } else {
      float tex = n2(vec2(q.x * 70.0, y * 420.0));
      float lit = clamp(0.30 + glow * 1.7 + 0.30 * b, 0.0, 1.0) * (0.72 + 0.28 * tex) * (0.68 + 0.32 * n1(q.x * 7.0 + 2.0));
      vec3 meadow = mix(uC[14], uC[15], lit * (0.55 + 0.45 * smoothstep(0.0, ground, y)));
      meadow = mix(meadow, uC[9], 0.10);                    // a touch of air so the green does not look pasted on
      float tex2 = n2(vec2(q.x * 230.0, y * 320.0));
      vec3 firs = mix(uC[12], uC[13], clamp(glow * 1.3 + 0.18 * b, 0.0, 1.0) * (0.25 + 0.75 * tex2));
      rc = mix(meadow, firs, smoothstep(ground - 0.004, ground + 0.002, y) * smoothstep(0.0015, 0.006, h - ground));
    }

    // Mist gathers at the foot of each range and rises with the breath.
    float mh = (0.020 + 0.046 * b) * (1.25 - 0.55 * d);
    float mn = fbm2(vec2(q.x * 2.3 - uT * 0.010 * (1.0 + 1.5 * d) + fi * 5.1, y * 9.0 + fi * 2.3 + uT * 0.004));
    float mist = exp(-y / mh) * (0.16 + 1.25 * smoothstep(0.22, 0.78, mn)) * (0.50 + 0.50 * b) * uK.x;
    rc = mix(rc, mistCol, clamp(mist, 0.0, 1.0) * (0.88 - 0.34 * d));
    col = mix(col, rc, m);
  }

  // Water surface: darker, deeper toward the front, a fringe of mist at the shore.
  if (dy > 0.0) {
    // Rough water does not mirror one point but a spread of the sky above it: wind fields turn
    // silvery over the dark mirror of forest and ranges.
    col = mix(col, mix(uC[2], uC[3], 0.5), 0.22 * wvGust * (0.30 + 0.70 * smoothstep(0.03, 0.14, dy)) * (1.0 - 0.5 * smoothstep(0.10, 0.40, dy)));
    // Looking flat across the water it mirrors, looking down into it the depth shows. A wave face
    // turned to the viewer is seen more steeply, one turned away more flatly. Right at the shore the
    // view is so flat that the mirror is almost whole: the bank and its mist go on into the water.
    float fg = clamp(1.0 - 0.52 * dy - 0.085 * wvS.y, 0.0, 1.0);
    fg *= fg;
    float shore = smoothstep(0.0, 0.016, dy);
    col = mix(col * mix(vec3(1.0), uC[16] * 0.90, 0.35 + 0.65 * shore), uC[17], clamp(0.16 + 0.86 * (1.0 - fg * fg) + 0.16 * wvGust * (1.0 - 0.6 * smoothstep(0.12, 0.40, dy)), 0.0, 0.94) * (0.30 + 0.70 * shore));
    // The wake is lit from the side of the bright spot.
    float wk = wvWake.y + wvWake.x * clamp((SUN.x - p.x) * 3.0, -1.0, 1.0) * 0.6;
    col *= 1.0 - 0.03 * wvS.y - 0.55 * wk;
    // Toward the far shore the surface lies under more air and takes on the pale haze.
    if (dy < 0.26) col = mix(col, mistCol, (0.02 + 0.10 * uK.x) * (exp(-dy / 0.065) - 0.018) * (0.55 + 0.45 * smoothstep(0.0, 0.03, dy)));
    // Faces turned away catch the low light: a lane under the bright spot, unresolved and smooth
    // far out, breaking into glints on the ripples toward the viewer.
    float lane = exp(-pow((p.x - SUN.x) / (0.06 + 0.32 * dy), 2.0));
    float reach = smoothstep(0.0, 0.02, dy) * exp(-dy / 0.22) * smoothstep(0.42, 0.24, dy);
    float back = max(-wvS.y, 0.0);
    float glint = smoothstep(0.11, 0.34, -wvRip * (1.0 + 0.7 * wvGust)) + 0.35 * wvFar;
    vec3 lightCol = mix(uC[5], vec3(1.0), 0.35) * (0.030 + 0.050 * b) * uK.w;
    col *= 1.0 + 0.10 * glint * smoothstep(0.0, 0.04, dy) * (1.0 - 0.4 * smoothstep(0.25, 0.50, dy));
    col += lightCol * ((0.8 * back + 3.5 * glint) * lane * reach + 2.0 * max(-wk, 0.0));
  }
  {
    float sy = abs(p.y - Y0);
    float bn = fbm2(vec2(p.x * 2.2 - uT * 0.012, 3.7 + sy * 14.0));
    float band = exp(-pow(sy / (0.012 + 0.026 * b), 2.0)) * (0.10 + 0.90 * smoothstep(0.25, 0.75, bn));
    col = mix(col, mistCol * mix(1.0, 0.92, water), clamp(band * (0.20 + 0.30 * b) * uK.x, 0.0, 1.0));
  }

  // A small lake monster crosses the lake once during the exercise.
  if (uSwim >= 0.0) {
    float hw = 0.5 * uRes.x / uRes.y;
    const float MS = 0.040;                                 // size
    // It swims in strokes: a push, then a glide, so its speed swells and ebbs.
    vec2 mo = vec2(mix(-hw - 0.14, hw + 0.14, uSwim) + 0.0048 * sin(uT * 1.65 + 1.0), Y0 - 0.066);
    // Its bow wave, wake and rings are part of the water, see wake().
    vec2 l = (p - mo) / MS;
    if (abs(l.x + 0.25) < 2.05 && abs(l.y) < 1.75) {
      vec2 k = l;
      if (l.y < 0.0) {                                      // mirror image, bent by the same waves as the shore
        k.y = -l.y * 1.12;
        k += vec2(q.x - p.x, q.y - Y0 - dy) / MS;
        k.x += 0.045 * sin(l.y * 21.0 + uT * 1.7) * min(1.0, -l.y * 3.0);
      }
      // Each stroke sends a wave from head to tail that grows on the way: the back rolls, the
      // second hump dips under and comes up again, the tail sweeps. Now and then it blinks,
      // more rarely it glances over.
      float ph = uT * 1.65;
      k.y -= 0.030 * sin(ph + 0.4);
      float look = smoothstep(0.78, 0.82, fract(uT / 23.0 + 0.30)) * smoothstep(0.95, 0.91, fract(uT / 23.0 + 0.30));
      float blink = smoothstep(0.022, 0.004, abs(fract(uT / 6.7 + 0.25) - 0.5));
      vec4 mv = vec4(0.055, 0.105, 0.150, 0.040) * sin(ph - vec4(1.1, 2.3, 3.5, 0.0));
      float tilt = 0.085 * sin(ph - 0.5) + 0.03 * sin(ph * 0.37 + 1.0) - 0.20 * look;   // the head nods into each stroke
      vec2 h, hh;
      float d = monster(k, mv, tilt, h);
      vec2 n = normalize(vec2(monster(k + vec2(0.04, 0.0), mv, tilt, hh), monster(k + vec2(0.0, 0.04), mv, tilt, hh)) - d + 1e-5);
      float e = aa / MS;
      float body = smoothstep(e, -e, d);

      // Skin from the colours of the mood, with some air in it. Light comes from where the sun is.
      vec2 sun = normalize(vec2((SUN.x - mo.x) * 1.4, 0.42));
      vec3 skin = mix(mix(uC[9], uC[13], 0.50), mistCol, 0.06 + 0.30 * uStars);
      float edge = smoothstep(-0.24, -0.03, d);
      float under = smoothstep(-0.25, 0.75, dot(n, vec2(0.62, -0.78))) * smoothstep(0.15, 0.55, k.x) * edge;
      skin = mix(skin, uC[11], 0.32 * under);               // pale throat
      skin *= 0.86 + 0.16 * n.y * edge;
      vec2 sp = vec2(k.x, k.y - mv.x);                       // freckles on the back
      float spots = max(smoothstep(0.075, 0.045, length(sp - vec2(-0.48, 0.10))), max(smoothstep(0.060, 0.032, length(sp - vec2(-0.22, 0.14))), smoothstep(0.050, 0.025, length(sp - vec2(-0.02, 0.05)))));
      skin = mix(skin, uC[11], 0.22 * spots);
      skin += uC[5] * (0.03 + 0.28 * edge) * max(dot(n, sun), 0.0) * uK.w;

      // Face: blush, a dark eye with a spark of light, a small smile.
      vec2 ec = vec2(0.13 + 0.035 * look, 0.035 - 0.030 * look);
      float el = length((h - ec) * vec2(1.0, 1.0 + 7.0 * blink));
      skin = mix(skin, uC[1], 0.34 * smoothstep(0.13, 0.03, length(h - vec2(0.06, -0.15))));
      skin = mix(skin, uC[11], 0.22 * smoothstep(0.19, 0.09, el));
      float sm = abs(length(h - vec2(0.31, 0.03)) - 0.15);
      skin *= 1.0 - 0.45 * smoothstep(0.022 + e, 0.022 - e, sm) * smoothstep(-0.05, -0.09, h.y) * smoothstep(0.42, 0.37, h.x);
      skin = mix(skin, skin * 0.16, smoothstep(0.080 + e, 0.080 - e, el));
      skin += mix(uC[5], vec3(1.0), 0.5) * 0.85 * (1.0 - blink) * smoothstep(0.030 + e, 0.030 - e, length(h - ec - vec2(0.022 * sign(sun.x), 0.028)));

      if (l.y >= 0.0) col = mix(col, mix(skin, mistCol, 0.08), body);
      else col = mix(col, skin * 0.72, body * 0.72 * exp(-k.y * 1.1) * (0.78 + 0.22 * sin(l.y * 34.0 - uT * 1.3)));
      col += mistCol * 0.15 * smoothstep(0.05, 0.0, abs(l.y)) * smoothstep(0.10, -0.03, d);   // light on the waterline
    }
  }

  // Brightness follows the breath.
  col *= mix(uC[18], uC[19], b);
  col = mix(col, col * vec3(0.72, 0.74, 0.86), uRest * 0.55);
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, vec3(lum * 0.92, lum * 0.94, lum * 1.08) * 0.52, uDim);

  vec2 vg = gl_FragCoord.xy / uRes - 0.5;
  col *= 1.0 - 0.55 * dot(vg, vg);

  // Fine grain, also dithering against banding in the gradients.
  float g1 = white(gl_FragCoord.xy + uGrain);
  float g2 = white(gl_FragCoord.xy + uGrain + 71.3);
  float grain = g1 + g2 - 1.0;                              // triangular distribution
  col += grain * (0.010 + 0.022 * sqrt(clamp(lum, 0.0, 1.0)));

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

function createScene(canvas, theme, mode) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = compile(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }');
  const fs = compile(gl.FRAGMENT_SHADER, SCENE_FRAG);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);   // one triangle covers everything
  const a = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  for (const n of ['uRes', 'uT', 'uB', 'uDim', 'uRest', 'uGrain', 'uSwim', 'uC', 'uK', 'uStars']) u[n] = gl.getUniformLocation(prog, n);

  function setTheme(name, fassung) {
    const pal = palette(name, fassung);
    gl.uniform3fv(u.uC, new Float32Array(pal.colors));
    gl.uniform4fv(u.uK, new Float32Array(pal.k));
    gl.uniform1f(u.uStars, pal.stars);
  }
  setTheme(theme, mode);

  let lost = false, grainSeed = 0, grainAt = -1;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; canvas.classList.add('off'); });

  function fit() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    // Soft surfaces do not need full Retina resolution: at most around 2.2 million pixels.
    const scale = Math.min(window.devicePixelRatio || 1, Math.sqrt(2.2e6 / Math.max(1, cw * ch)));
    const w = Math.max(2, Math.round(cw * scale)), h = Math.max(2, Math.round(ch * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  return {
    setTheme,
    draw({ t = 0, b = 0.5, dim = 0, rest = 0, swim = -1, liveGrain = true }) {
      if (lost) return;
      fit();
      // The grain changes about twelve times per second, like film grain.
      const step = liveGrain ? Math.floor(t * 12) : 0;
      if (step !== grainAt) { grainAt = step; grainSeed = (step * 37.17) % 289; }
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uT, t);
      gl.uniform1f(u.uB, b);
      gl.uniform1f(u.uDim, dim);
      gl.uniform1f(u.uRest, rest);
      gl.uniform1f(u.uGrain, grainSeed);
      gl.uniform1f(u.uSwim, swim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}
