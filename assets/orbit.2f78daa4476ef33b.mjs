// An orthographic close pass. One full-screen triangle; all composition is in
// viewport-height units, so the illuminated limb stays clear of the reading rail.
const vertex = `
attribute vec2 point;
void main() { gl_Position = vec4(point, 0., 1.); }`;
const fragment = `
precision highp float;
uniform vec2 viewport;
uniform float drift;
uniform sampler2D weather;

float hash(vec2 p) {
  vec3 p3 = fract(p.xyx * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float stars(vec2 p) {
  vec2 cell = floor(p), local = fract(p);
  float seed = hash(cell);
  vec2 centre = .15 + .7 * vec2(hash(cell+3.4), hash(cell+9.7));
  return step(.77, seed) * (.08 + .30*hash(cell+4.3))
    * exp(-1900.*dot(local-centre,local-centre));
}
void main() {
  vec2 uv = gl_FragCoord.xy / viewport;
  float aspect = viewport.x / viewport.y;
  float wide = smoothstep(.62, 1.48, aspect);
  float radius = max(2.24, 1.23 * aspect);
  vec2 centre = vec2(mix(.86,.738,wide)*aspect-radius, mix(.84,.94,wide));
  vec2 p = (vec2(uv.x*aspect,uv.y)-centre)/radius;
  float r = length(p);
  float altitude = (r-1.)*radius; // signed distance from the visible limb
  float outside = max(altitude,0.);
  float inside = max(-altitude,0.);
  float azimuth = p.y/max(r,.0001) + .19;
  float key = .25 + .75*exp(-27.*azimuth*azimuth);
  vec3 sun = normalize(vec3(.53,-.11,-.84));
  vec3 sky = vec3(.046,.036,.029);
  sky += vec3(.85,.81,.71)*stars(vec2(uv.x*aspect,uv.y)*43.);
  sky += key * (vec3(.21,.141,.066)*exp(-outside*6.8)
              + vec3(.32,.222,.105)*exp(-outside*26.)
              + vec3(.37,.269,.139)*exp(-outside*195.));

  vec3 n = vec3(p,sqrt(max(0.,1.-r*r)));
  const float pi = 3.14159265;
  vec2 sphereUV = vec2(.5+atan(n.x,n.z)/(2.*pi), .5+asin(clamp(n.y,-1.,1.))/pi);
  // Differential rotation: the high wisps drift slightly faster than the deep deck.
  sphereUV.x += drift*(.84+.16*cos(15.*n.y));
  float deck = texture2D(weather,sphereUV).r;
  float wisps = texture2D(weather,sphereUV*4.+vec2(.16+drift*.37,.125)).r;
  float relief = deck - texture2D(weather,sphereUV+vec2(.00065,-.0006)).r;
  float density = clamp((.78*deck+.22*wisps-.13)*1.38,0.,1.);
  vec3 amber = mix(vec3(.185,.125,.086),vec3(.81,.655,.47),density);
  float incidence = dot(n,sun);
  float daylight = pow(clamp((incidence+.105)/.71,0.,1.),1.28);
  vec3 night = mix(vec3(.025,.025,.023),vec3(.054,.047,.037),density);
  vec3 face = mix(night,amber,daylight)*clamp(1.+1.3*relief,.81,1.20);
  face += vec3(.15,.103,.042)*key*exp(-inside*11.);
  face = mix(face,vec3(1.,.909,.679),(.48+.51*key)*exp(-inside*(96.-48.*key)));
  float pixel = 1./viewport.y;
  vec3 col = mix(face,sky,smoothstep(-pixel*.6,pixel*.6,altitude));
  // Stationary dither preserves gradations in the night side without flicker.
  col += (hash(gl_FragCoord.xy)-.5)*.006;
  gl_FragColor = vec4(col,1.);
}`;

// Also used by the offline poster exporter at t=0 (exactly the live camera).
export function createOrbit(canvas, image) {
  const gl = canvas.getContext('webgl', { alpha:false, depth:false, stencil:false,
    antialias:false, powerPreference:'low-power' });
  if (!gl) throw new Error('Orbit: no WebGL');
  const program = gl.createProgram();
  let buffer, texture;
  function dispose() {
    gl.deleteBuffer(buffer ?? null);
    gl.deleteTexture(texture ?? null);
    gl.deleteProgram(program);
  }
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s,source);
      gl.compileShader(s);
      gl.attachShader(program,s);
      gl.deleteShader(s); // released with program
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const point = gl.getAttribLocation(program,'point');
    gl.enableVertexAttribArray(point);
    gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program,'weather'),0);
    const viewport = gl.getUniformLocation(program,'viewport'), drift = gl.getUniformLocation(program,'drift');
    return { dispose, draw(width,height,seconds=0) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width; canvas.height = height;
      }
      gl.viewport(0,0,width,height);
      gl.uniform2f(viewport,width,height);
      gl.uniform1f(drift,seconds*.00019);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }};
  } catch (error) { dispose(); throw error; }
}

function start(canvas, control) {
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  if (navigator.connection?.saveData) return;
  let paused = false, renderer, loading = false, unavailable = false;
  let timer = 0, frame = 0, elapsed = 0, last = 0;
  try { paused = localStorage.getItem('pk-orbit-paused') === 'true'; } catch {}
  function draw() {
    if (!renderer || preference.matches || document.hidden) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio || 1, 1.5, 1920/Math.max(w,h), Math.sqrt(1800000/(w*h)));
    renderer.draw(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)),elapsed);
    canvas.classList.add('lit');
  }
  function stop() {
    clearTimeout(timer); cancelAnimationFrame(frame); last = 0;
  }
  function tick(now) {
    if (document.hidden || preference.matches || paused || unavailable) return;
    if (last) elapsed += Math.min((now-last)/1000,.5);
    last = now;
    draw();
    // 20 fps is ample for cloud drift; no busy rAF loop between frames.
    timer = setTimeout(() => { frame = requestAnimationFrame(tick); }, 48);
  }
  function fail() {
    unavailable = true; stop(); canvas.classList.remove('lit'); control.hidden = true;
    renderer?.dispose(); renderer = undefined;
  }
  async function sync() {
    stop();
    control.hidden = unavailable || preference.matches;
    control.setAttribute('aria-pressed',String(paused));
    if (preference.matches) canvas.classList.remove('lit');
    if (unavailable || document.hidden || preference.matches) return;
    if (!renderer && !paused && !loading) {
      loading = true;
      try {
        const image = new Image();
        image.src = new URL('./orbit-weather.v1.webp',import.meta.url);
        await image.decode();
        if (!paused && !preference.matches && !document.hidden && !unavailable) renderer = createOrbit(canvas,image);
      } catch { fail(); }
      finally { loading = false; }
      return sync();
    }
    if (renderer) {
      draw();
      if (!paused) frame = requestAnimationFrame(tick);
    }
  }
  control.addEventListener('click',() => {
    paused = !paused;
    try { localStorage.setItem('pk-orbit-paused',String(paused)); } catch {}
    sync();
  });
  canvas.addEventListener('webglcontextlost',fail);
  new ResizeObserver(draw).observe(canvas);
  preference.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
}
if (typeof document !== 'undefined') {
  const canvas = document.querySelector('#orbit-sky'), control = document.querySelector('#orbit-still');
  if (canvas && control) start(canvas,control);
}
