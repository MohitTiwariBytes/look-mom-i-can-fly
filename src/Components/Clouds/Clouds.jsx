"use client";

import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import "./Clouds.css";
import { saveCloudHandoff, readCloudHandoff } from "./cloudHandoff";

// ---- Timing (seconds) ----
// How long the blue sky takes to fade in
const SKY_FADE_DURATION = 1.3;
// How long it takes for every cloud to finish forming
const CLOUD_FORM_DURATION = 3.5;
// How much the cloud forming overlaps the end of the sky fade
const CLOUD_FORM_OVERLAP = 0.5;

// ---- Easing ----
// Each ease can be any of:
//   - a GSAP ease name:  "power2.out", "expo.inOut", "sine.in", "none" ...
//     (see https://gsap.com/docs/v3/Eases)
//   - a cubic-bezier, like in CSS:  [0.76, 0, 0.24, 1]
//   - your own function:  (t) => t * t
const SKY_FADE_EASE = [0.825, 0.08, 0.04, 1];
const CLOUD_FORM_EASE = [0.825, 0.08, 0.04, 1];
// Render resolution (1 = full). Lower is faster; the shader is heavy.
const RENDER_SCALE = 0.75;

// ---- "Flight" (runs after every cloud has formed) ----
// Wait this long after the clouds finish forming before the flight starts
const FLIGHT_DELAY = 0.5;
// How long the whole flight lasts (speed goes slow -> very fast -> slow)
const FLIGHT_DURATION = 18.5;
// Top speed in the middle of the flight, as a multiple of the normal speed
const FLIGHT_PEAK_SPEED = 80;
// Ease for speeding up (first half) and slowing down (second half)
const FLIGHT_SPEED_UP_EASE = "sine.in";
const FLIGHT_SLOW_DOWN_EASE = "sine.out";

// Direction the clouds drift in, as [x, y]. [1, 1] is the shader's normal
// diagonal; [0, 1] moves them straight down. Speed is the same either way.
const NORMAL_DIRECTION = [1, 1];
const FLIGHT_DIRECTION = [0, 1];
// How long the turn between directions takes (0 = instant snap)
const FLIGHT_TURN_DURATION = 0.4;
const FLIGHT_TURN_EASE = "power2.inOut";

// ---- Scroll boost (only with the `scrollBoost` prop) ----
// How much extra drift each pixel scrolled adds. The normal drift is about
// 0.028 per second, so 0.0004 means scrolling 100px pushes the clouds as far
// as ~1.4 seconds of normal drifting. Raise it for a stronger boost.
const SCROLL_BOOST_STRENGTH = 0.0004;
// Scroll direction: which way the clouds drift once the user scrolls, as
// [x, y] like NORMAL_DIRECTION. In the shader a positive x moves the clouds
// LEFT on screen and a positive y moves them DOWN, so:
//   [1, 1] = left + down (the normal diagonal), [-1, -1] = right + up,
//   [1, 0] = straight left, [-1, 0] = straight right
// The direction sticks after scrolling stops. Before the first scroll the
// clouds keep their normal drift.
const SCROLL_DOWN_DIRECTION = [1, 1]; // scrolling down -> normal diagonal (left)
const SCROLL_UP_DIRECTION = [-1, -1]; // scrolling up -> reversed diagonal (right)
// How long the clouds take to turn around (0 = instant snap)
const SCROLL_TURN_DURATION = 0.6;
const SCROLL_TURN_EASE = "power2.inOut";

// ---- Hide while resizing (only with the `hideOnResize` prop, on by default) ----
// The clouds vanish as soon as the window starts resizing and come back once
// it has stopped changing size for this long (seconds).
const RESIZE_SETTLE_DELAY = 0.2;
// How long the clouds take to fade back in afterwards (0 = pop straight in)
const RESIZE_FADE_IN_DURATION = 0.4;
const RESIZE_FADE_IN_EASE = "power2.out";

// Colours the sky & clouds change into near the end of the flight
const FLIGHT_COLORS = {
  cloudColor: "#82A0B2",
  shadowColor: "#0D181A",
  skyColorTop: "#273737",
  skyColorBottom: "#364949",
};
// When the colour change starts (seconds into the flight) and how long it takes
const FLIGHT_COLOR_START = 14;
const FLIGHT_COLOR_DURATION = 4;
const FLIGHT_COLOR_EASE = "power1.inOut";

// ---- Look of the sky & clouds ----
// Edit these, or override any of them per use: <Clouds settings={{ cloudColor: "#82A0B2" }} />
// Changes passed through the `settings` prop apply live, no reload needed.
export const DEFAULT_CLOUD_SETTINGS = {
  // Sky: gradient from top to bottom. Use the same hex for a solid sky.
  skyColorTop: "#336699",
  skyColorBottom: "#66B3FF",
  skyOpacity: 100, // %

  // Lit parts of the clouds
  cloudColor: "#FFFFE6",
  cloudOpacity: 100, // %

  // Dark / shaded parts of the clouds
  shadowColor: "#000000",
  shadowOpacity: 100, // %

  // Shape & motion
  scale: 1.1, // bigger = smaller, more numerous clouds
  speed: 0.02, // drift speed
  cover: 0.2, // how much of the sky is covered (0 - 1)
  density: 8.0, // how solid / opaque the clouds look
  darkness: 0.5, // base brightness of clouds (0 = fully shadow colour)
  lightness: 0.6, // how much highlights push toward the cloud colour
  skyTint: 0.5, // how much the sky colour bleeds into the clouds (0 - 1)
};

// Turns a CSS-style cubic-bezier [x1, y1, x2, y2] into an ease function
function cubicBezier(x1, y1, x2, y2) {
  const bez = (t, a, b) =>
    3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  const bezSlope = (t, a, b) =>
    3 * (1 - t) * (1 - t) * a + 6 * (1 - t) * t * (b - a) + 3 * t * t * (1 - b);
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // Find t for this x (Newton's method, then bisection as a fallback)
    let t = x;
    for (let i = 0; i < 8; i++) {
      const slope = bezSlope(t, x1, x2);
      if (Math.abs(slope) < 1e-6) break;
      t -= (bez(t, x1, x2) - x) / slope;
    }
    if (t < 0 || t > 1 || Math.abs(bez(t, x1, x2) - x) > 1e-4) {
      let lo = 0;
      let hi = 1;
      t = x;
      for (let i = 0; i < 30; i++) {
        if (bez(t, x1, x2) < x) lo = t;
        else hi = t;
        t = (lo + hi) / 2;
      }
    }
    return bez(t, y1, y2);
  };
}

// Accepts a GSAP ease name, a cubic-bezier array, or a function
function toEase(ease) {
  if (Array.isArray(ease) && ease.length === 4) return cubicBezier(...ease);
  return ease;
}

const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function hexToRgb(hex) {
  let h = String(hex).replace("#", "").trim();
  if (h.length === 3)
    h = h
      .split("")
      .map((ch) => ch + ch)
      .join("");
  const n = parseInt(h, 16);
  if (Number.isNaN(n) || h.length !== 6) return [0, 0, 0];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

const VERTEX_SHADER = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 iResolution;
uniform vec2 uDrift;  // how far the clouds have drifted (direction + distance)
uniform float uSky;   // 0 -> 1: sky fade in
uniform float uForm;  // 0 -> 1: cloud formation progress

// Settings (driven from DEFAULT_CLOUD_SETTINGS / the settings prop)
uniform float cloudscale;
uniform float clouddark;
uniform float cloudlight;
uniform float cloudcover;
uniform float cloudalpha;
uniform float skytint;
uniform vec3 skycolour1;    // top
uniform vec3 skycolour2;    // bottom
uniform float skyOpacity;
uniform vec3 cloudColor;
uniform float cloudOpacity;
uniform vec3 shadowColor;
uniform float shadowOpacity;

const mat2 m = mat2( 1.6,  1.2, -1.2,  1.6 );

vec2 hash( vec2 p ) {
  p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3)));
  return -1.0 + 2.0*fract(sin(p)*43758.5453123);
}

float noise( in vec2 p ) {
  const float K1 = 0.366025404;
  const float K2 = 0.211324865;
  vec2 i = floor(p + (p.x+p.y)*K1);
  vec2 a = p - i + (i.x+i.y)*K2;
  vec2 o = (a.x>a.y) ? vec2(1.0,0.0) : vec2(0.0,1.0);
  vec2 b = a - o + K2;
  vec2 c = a - 1.0 + 2.0*K2;
  vec3 h = max(0.5-vec3(dot(a,a), dot(b,b), dot(c,c) ), 0.0 );
  vec3 n = h*h*h*h*vec3( dot(a,hash(i+0.0)), dot(b,hash(i+o)), dot(c,hash(i+1.0)));
  return dot(n, vec3(70.0));
}

float fbm(vec2 n) {
  float total = 0.0, amplitude = 0.1;
  for (int i = 0; i < 7; i++) {
    total += noise(n) * amplitude;
    n = m * n;
    amplitude *= 0.4;
  }
  return total;
}

void main() {
  vec2 fragCoord = gl_FragCoord.xy;
  vec2 p = fragCoord.xy / iResolution.xy;
  vec2 uv = p*vec2(iResolution.x/iResolution.y,1.0);
  vec2 time = uDrift;
  float q = fbm(uv * cloudscale * 0.5);

  // ridged noise shape
  float r = 0.0;
  uv *= cloudscale;
  uv -= q - time;
  float weight = 0.8;
  for (int i=0; i<8; i++){
    r += abs(weight*noise( uv ));
    uv = m*uv + time;
    weight *= 0.7;
  }

  // noise shape
  float f = 0.0;
  uv = p*vec2(iResolution.x/iResolution.y,1.0);
  uv *= cloudscale;
  uv -= q - time;
  weight = 0.7;
  for (int i=0; i<8; i++){
    f += weight*noise( uv );
    uv = m*uv + time;
    weight *= 0.6;
  }

  f *= r + f;

  // noise colour
  float c = 0.0;
  time = uDrift * 2.0;
  uv = p*vec2(iResolution.x/iResolution.y,1.0);
  uv *= cloudscale*2.0;
  uv -= q - time;
  weight = 0.4;
  for (int i=0; i<7; i++){
    c += weight*noise( uv );
    uv = m*uv + time;
    weight *= 0.6;
  }

  // noise ridge colour
  float c1 = 0.0;
  time = uDrift * 3.0;
  uv = p*vec2(iResolution.x/iResolution.y,1.0);
  uv *= cloudscale*3.0;
  uv -= q - time;
  weight = 0.4;
  for (int i=0; i<7; i++){
    c1 += abs(weight*noise( uv ));
    uv = m*uv + time;
    weight *= 0.6;
  }

  c += c1;

  vec3 skycolour = mix(skycolour2, skycolour1, p.y);
  // Shade each cloud between the shadow colour and the cloud colour.
  // Shadow opacity blends the shadow colour toward the sky behind it.
  float brightness = clamp(clouddark + cloudlight*c, 0.0, 1.0);
  vec3 shade = mix(skycolour, shadowColor, shadowOpacity);
  vec3 cloudcolour = mix(shade, cloudColor, brightness);

  f = cloudcover + cloudalpha*f*r;

  // ---- Cloud formation ----
  // A slow noise field that drifts with the clouds gives every cloud its
  // own "birth time" (seed). As uForm goes 0 -> 1, each cloud fades from
  // 0 to 1 once uForm passes its seed, so they form one by one.
  vec2 seedUv = p*vec2(iResolution.x/iResolution.y,1.0) * cloudscale * 0.6;
  seedUv -= q - uDrift;
  float seed = clamp(noise(seedUv) * 0.5 + 0.5, 0.0, 1.0);
  float start = seed * 0.75;
  float form = smoothstep(start, start + 0.25, uForm);

  float cloudAmount = clamp(f + c, 0.0, 1.0) * form * cloudOpacity;

  vec3 result = mix(skycolour, clamp(skytint * skycolour + cloudcolour, 0.0, 1.0), cloudAmount);

  // Sky fades in first. Clouds stay solid even if the sky is see-through.
  float alpha = mix(skyOpacity, 1.0, cloudAmount);
  gl_FragColor = vec4(result, alpha * uSky);
}
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

// Props:
//   active              - show the sky & clouds
//   formationAnimation  - true: sky fades in and clouds form one by one.
//                         false (default): everything appears instantly.
//   flight              - true: run the flight (turn down, speed up/down,
//                         colour change) once the clouds are in. Default false.
//   settings            - override any DEFAULT_CLOUD_SETTINGS value
//   onFlightStart()     - called when the flight begins
//   onFlightUpdate(i)   - called every frame of the flight; i = 0 -> 1 is how
//                         fast the clouds are going (1 = peak speed)
//   onFlightEnd()       - called when the flight is finished
//   onFormed()          - called once the sky and clouds are fully in
//   onColorChange(p)    - called every frame of the flight colour change;
//                         p = 0 -> 1 is how far the colours have changed
//   shareState          - true: keep saving where the clouds are, so another
//                         <Clouds resume /> can carry on from the same spot
//   resume              - true: start from wherever the last `shareState`
//                         clouds were (seamless page-to-page transition)
//   scrollBoost         - true: scrolling the page pushes the clouds along
//                         faster (strength: SCROLL_BOOST_STRENGTH), and the
//                         scroll direction sets which way they drift
//                         (SCROLL_DOWN_DIRECTION / SCROLL_UP_DIRECTION)
//   hideOnResize        - true (default): disappear while the window is being
//                         resized, come back once it stops (RESIZE_* timing)
export default function Clouds({
  active,
  formationAnimation = false,
  flight = false,
  settings,
  onFlightStart,
  onFlightUpdate,
  onFlightEnd,
  onFormed,
  onColorChange,
  shareState = false,
  resume = false,
  scrollBoost = false,
  hideOnResize = true,
}) {
  // Read once on mount by the render loop
  const handoffRef = useRef({ shareState, resume });
  const hideOnResizeRef = useRef(hideOnResize);
  useEffect(() => {
    hideOnResizeRef.current = hideOnResize;
  }, [hideOnResize]);
  // Latest callbacks, so changing them doesn't restart the flight
  const callbacksRef = useRef({});
  useEffect(() => {
    callbacksRef.current = {
      onFlightStart,
      onFlightUpdate,
      onFlightEnd,
      onFormed,
      onColorChange,
    };
  });
  // True once the sky and clouds are fully in (after the formation, if any)
  const [revealed, setRevealed] = useState(false);
  const containerRef = useRef(null);
  const stateRef = useRef({
    sky: 0, // sky fade-in 0 -> 1
    form: 0, // cloud formation 0 -> 1
    dirX: NORMAL_DIRECTION[0], // drift direction
    dirY: NORMAL_DIRECTION[1],
    speedMul: 1, // speed multiplier (flight)
    colorMix: 0, // 0 = settings colours, 1 = FLIGHT_COLORS
  });
  // Pixels scrolled since the last frame, used by the scroll boost
  const scrollDeltaRef = useRef(0);
  // Scroll-controlled direction [x, y], and `mix` = how much it has taken
  // over from the normal drift (0 = not at all, 1 = fully). Both are tweened
  // so the clouds turn around smoothly instead of snapping.
  // `bx, by` = the direction of the latest scroll, used for the boost so the
  // push always goes the way the user is scrolling, even mid-turn.
  const scrollDirRef = useRef({
    x: 0,
    y: 0,
    mix: 0,
    target: 0,
    bx: 0,
    by: 0,
  });
  useEffect(() => {
    if (!scrollBoost) return;
    const dir = scrollDirRef.current;
    let lastY = window.scrollY;
    let turn;
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const dy = scrollY - lastY;
      lastY = scrollY;
      if (dy === 0) return;

      // Which way: 1 = scrolling down, -1 = scrolling up
      const target = dy > 0 ? 1 : -1;
      const [x, y] = target === 1 ? SCROLL_DOWN_DIRECTION : SCROLL_UP_DIRECTION;
      const len = Math.hypot(x, y) || 1;

      // How far was scrolled, pushed straight the way of this scroll
      scrollDeltaRef.current += Math.abs(dy);
      dir.bx = x / len;
      dir.by = y / len;

      if (target !== dir.target) {
        // First scroll: start from the scroll direction and blend it in.
        // Later: turn from the current scroll direction to the new one.
        if (dir.target === 0) {
          dir.x = x / len;
          dir.y = y / len;
        }
        dir.target = target;
        turn?.kill();
        turn = gsap.to(dir, {
          x: x / len,
          y: y / len,
          mix: 1,
          duration: SCROLL_TURN_DURATION,
          ease: toEase(SCROLL_TURN_EASE),
        });
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      turn?.kill();
      scrollDeltaRef.current = 0;
      Object.assign(dir, { x: 0, y: 0, mix: 0, target: 0, bx: 0, by: 0 });
    };
  }, [scrollBoost]);

  const settingsRef = useRef(DEFAULT_CLOUD_SETTINGS);
  useEffect(() => {
    settingsRef.current = { ...DEFAULT_CLOUD_SETTINGS, ...settings };
  }, [settings]);

  // WebGL setup + render loop
  useEffect(() => {
    // A fresh canvas every time: the cleanup below throws the WebGL context
    // away, and a canvas whose context was lost can't be used again (React
    // Strict Mode mounts -> unmounts -> mounts the same element in dev).
    const canvas = document.createElement("canvas");
    containerRef.current.appendChild(canvas);
    const gl = canvas.getContext("webgl", { premultipliedAlpha: false });
    if (!gl) return () => canvas.remove();

    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return () => canvas.remove();

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, "iResolution");
    const uDrift = gl.getUniformLocation(program, "uDrift");
    const uSky = gl.getUniformLocation(program, "uSky");
    const uForm = gl.getUniformLocation(program, "uForm");
    const u = (name) => gl.getUniformLocation(program, name);
    const uni = {
      scale: u("cloudscale"),
      darkness: u("clouddark"),
      lightness: u("cloudlight"),
      cover: u("cloudcover"),
      density: u("cloudalpha"),
      skyTint: u("skytint"),
      skyTop: u("skycolour1"),
      skyBottom: u("skycolour2"),
      skyOpacity: u("skyOpacity"),
      cloudColor: u("cloudColor"),
      cloudOpacity: u("cloudOpacity"),
      shadowColor: u("shadowColor"),
      shadowOpacity: u("shadowOpacity"),
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * RENDER_SCALE;
      canvas.width = Math.floor(canvas.clientWidth * dpr);
      canvas.height = Math.floor(canvas.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    // Hide while resizing: vanish right away, skip drawing, then resize the
    // canvas once and fade back in when the window stops changing size.
    let resizing = false;
    let settleTimer;
    let fadeIn;
    const onResize = () => {
      if (!hideOnResizeRef.current) return resize();
      if (!resizing) {
        resizing = true;
        fadeIn?.kill();
        canvas.style.opacity = "0";
      }
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        resizing = false;
        resize();
        fadeIn = gsap.to(canvas, {
          opacity: 1,
          duration: RESIZE_FADE_IN_DURATION,
          ease: toEase(RESIZE_FADE_IN_EASE),
        });
      }, RESIZE_SETTLE_DELAY * 1000);
    };
    window.addEventListener("resize", onResize);

    // Drift is accumulated every frame, so changing direction or speed
    // never makes the clouds jump: they just start moving differently.
    // With `resume`, start where the previous shared clouds left off.
    const drift = (handoffRef.current.resume && readCloudHandoff()) || [0, 0];
    let last = performance.now();
    let raf;
    const render = () => {
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.1); // avoid jumps after tab switches
      last = now;

      const { sky, form, dirX, dirY, speedMul, colorMix } = stateRef.current;
      const st = settingsRef.current;

      // Normalise the direction so it's the same speed as the original
      // diagonal (whose length is sqrt(2)) whichever way it points.
      const len = Math.hypot(dirX, dirY) || 1;
      // Once the user scrolls, the scroll direction takes over (blended in
      // by `mix`). Not re-normalised, so a left <-> right turn slows down
      // through a stop instead of snapping.
      const sd = scrollDirRef.current;
      const moveX = (dirX / len) * (1 - sd.mix) + sd.x * sd.mix;
      const moveY = (dirY / len) * (1 - sd.mix) + sd.y * sd.mix;
      // Normal drift, along the (possibly turning) direction
      const step = st.speed * speedMul * dt * Math.SQRT2;
      drift[0] += moveX * step;
      drift[1] += moveY * step;
      // Scroll boost: extra push for every pixel scrolled since the last
      // frame, always straight the way the user is scrolling (never along
      // the old direction while the clouds are still turning)
      const boost = scrollDeltaRef.current * SCROLL_BOOST_STRENGTH;
      scrollDeltaRef.current = 0;
      drift[0] += sd.bx * boost;
      drift[1] += sd.by * boost;

      if (handoffRef.current.shareState) {
        const v = st.speed * speedMul * Math.SQRT2;
        saveCloudHandoff(drift, [moveX * v, moveY * v]);
      }

      // Skip drawing while nothing is visible yet, or while hidden for a
      // resize (the drift above keeps going, so nothing jumps afterwards)
      if (sky > 0 && !resizing) {
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform2f(uDrift, drift[0], drift[1]);
        gl.uniform1f(uSky, sky);
        gl.uniform1f(uForm, form);

        // Colours blend toward FLIGHT_COLORS as colorMix goes 0 -> 1
        const col = (key) =>
          colorMix > 0
            ? lerp3(hexToRgb(st[key]), hexToRgb(FLIGHT_COLORS[key]), colorMix)
            : hexToRgb(st[key]);

        gl.uniform1f(uni.scale, st.scale);
        gl.uniform1f(uni.darkness, st.darkness);
        gl.uniform1f(uni.lightness, st.lightness);
        gl.uniform1f(uni.cover, st.cover);
        gl.uniform1f(uni.density, st.density);
        gl.uniform1f(uni.skyTint, st.skyTint);
        gl.uniform3fv(uni.skyTop, col("skyColorTop"));
        gl.uniform3fv(uni.skyBottom, col("skyColorBottom"));
        gl.uniform1f(uni.skyOpacity, st.skyOpacity / 100);
        gl.uniform3fv(uni.cloudColor, col("cloudColor"));
        gl.uniform1f(uni.cloudOpacity, st.cloudOpacity / 100);
        gl.uniform3fv(uni.shadowColor, col("shadowColor"));
        gl.uniform1f(uni.shadowOpacity, st.shadowOpacity / 100);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      raf = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      clearTimeout(settleTimer);
      fadeIn?.kill();
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buffer);
      // Free the GPU context right away instead of waiting for GC, so
      // mounting / unmounting the clouds doesn't pile up WebGL contexts.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    };
  }, []);

  // Reveal: sky fades in and clouds form one by one (or appear instantly)
  useEffect(() => {
    if (!active) return;
    const state = stateRef.current;

    const tl = gsap.timeline({
      onComplete: () => {
        setRevealed(true);
        callbacksRef.current.onFormed?.();
      },
    });

    if (!formationAnimation) {
      // No animation: sky and clouds appear instantly
      tl.set(state, { sky: 1, form: 1 });
      return () => tl.kill();
    }

    tl.to(state, {
      sky: 1,
      duration: SKY_FADE_DURATION,
      ease: toEase(SKY_FADE_EASE),
    });
    tl.to(
      state,
      {
        form: 1,
        duration: CLOUD_FORM_DURATION,
        ease: toEase(CLOUD_FORM_EASE),
      },
      `-=${CLOUD_FORM_OVERLAP}`,
    );

    return () => tl.kill();
  }, [active, formationAnimation]);

  // Flight: only when the `flight` prop is true, after the clouds are in
  useEffect(() => {
    if (!revealed || !flight) return;
    const state = stateRef.current;
    let flying = false;
    const tl = gsap.timeline({
      onUpdate: () => {
        if (!flying) return;
        const intensity =
          (state.speedMul - 1) / Math.max(FLIGHT_PEAK_SPEED - 1, 1e-6);
        callbacksRef.current.onFlightUpdate?.(
          Math.min(Math.max(intensity, 0), 1),
        );
      },
    });
    const half = FLIGHT_DURATION / 2;
    tl.addLabel("flight", `+=${FLIGHT_DELAY}`);

    tl.call(
      () => {
        flying = true;
        callbacksRef.current.onFlightStart?.();
      },
      null,
      "flight",
    );
    tl.call(
      () => {
        flying = false;
        callbacksRef.current.onFlightEnd?.();
      },
      null,
      `flight+=${FLIGHT_DURATION}`,
    );

    // 1. Turn to fly straight down
    tl.to(
      state,
      {
        dirX: FLIGHT_DIRECTION[0],
        dirY: FLIGHT_DIRECTION[1],
        duration: FLIGHT_TURN_DURATION,
        ease: toEase(FLIGHT_TURN_EASE),
      },
      "flight",
    );

    // 2. Slow -> very fast (middle) -> slow
    tl.to(
      state,
      {
        speedMul: FLIGHT_PEAK_SPEED,
        duration: half,
        ease: toEase(FLIGHT_SPEED_UP_EASE),
      },
      "flight",
    );
    tl.to(
      state,
      { speedMul: 1, duration: half, ease: toEase(FLIGHT_SLOW_DOWN_EASE) },
      `flight+=${half}`,
    );

    // 3. Near the end, change into the new colours
    tl.to(
      state,
      {
        colorMix: 1,
        duration: FLIGHT_COLOR_DURATION,
        ease: toEase(FLIGHT_COLOR_EASE),
        onUpdate: () => callbacksRef.current.onColorChange?.(state.colorMix),
      },
      `flight+=${FLIGHT_COLOR_START}`,
    );

    // 4. Back to the normal diagonal drift
    tl.to(
      state,
      {
        dirX: NORMAL_DIRECTION[0],
        dirY: NORMAL_DIRECTION[1],
        duration: FLIGHT_TURN_DURATION,
        ease: toEase(FLIGHT_TURN_EASE),
      },
      `flight+=${FLIGHT_DURATION}`,
    );

    return () => tl.kill();
  }, [revealed, flight]);

  return <div ref={containerRef} className="clouds-canvas" />;
}
