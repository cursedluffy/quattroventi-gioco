'use strict';
/* Quattroventi - matematica, costruttore di mesh e renderer WebGL2 (nessuna dipendenza) */
const Q = {};

Q.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
Q.lerp = (a, b, t) => a + (b - a) * t;
Q.smooth = (a, b, v) => { const t = Q.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
Q.wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
Q.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
Q.rng = seed => () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
Q.hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
Q.mix = (a, b, t) => [Q.lerp(a[0], b[0], t), Q.lerp(a[1], b[1], t), Q.lerp(a[2], b[2], t)];
Q.shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/* ---- matrici (per colonne) ---- */
Q.M = {
  mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  },
  /* fov verticale in radianti */
  persp(fov, asp, n, f) {
    const t = 1 / Math.tan(fov / 2), o = new Float32Array(16);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
    return o;
  },
  ortho(l, r, b, t, n, f) {
    const o = new Float32Array(16);
    o[0] = 2 / (r - l); o[5] = 2 / (t - b); o[10] = -2 / (f - n);
    o[12] = -(r + l) / (r - l); o[13] = -(t + b) / (t - b); o[14] = -(f + n) / (f - n); o[15] = 1;
    return o;
  },
  look(e, t) {
    let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
    let l = 1 / (Math.hypot(zx, zy, zz) || 1);
    zx *= l; zy *= l; zz *= l;
    let xx = zz, xz = -zx, h = Math.hypot(xx, xz);
    if (h < 1e-6) { xx = 1; xz = 0; h = 1; } /* sguardo verticale */
    xx /= h; xz /= h;
    const yx = zy * xz, yy = zz * xx - zx * xz, yz = -zy * xx;
    return new Float32Array([xx, yx, zx, 0, 0, yy, zy, 0, xz, yz, zz, 0,
      -(xx * e[0] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1]);
  },
  /* rotazione Ry * Rx * Rz, poi traslazione; il muso guarda +z */
  trs(x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    return new Float32Array([
      (c * cr + s * sp * sr) * sx, cp * sr * sx, (-s * cr + c * sp * sr) * sx, 0,
      (-c * sr + s * sp * cr) * sy, cp * cr * sy, (s * sr + c * sp * cr) * sy, 0,
      s * cp * sz, -sp * sz, c * cp * sz, 0, x, y, z, 1]);
  }
};

/* ---- costruttore di geometria a facce piatte ----
   materiale k: 0 opaco, 1 luminoso, 2 livrea primaria, 3 acqua, 4 livrea secondaria */
Q.Geo = class {
  constructor() { this.v = []; this.m = null; }
  at(x, y, z, yaw = 0, s = 1, pitch = 0, roll = 0) { this.m = Q.M.trs(x, y, z, yaw, pitch, roll, s); return this; }
  tri(a, b, c, col, k = 0) {
    const m = this.m;
    if (m) {
      const f = p => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
      a = f(a); b = f(b); c = f(c);
    }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return this;
    nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c]) this.v.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2], k);
    return this;
  }
  quad(a, b, c, d, col, k = 0) { return this.tri(a, b, c, col, k).tri(a, c, d, col, k); }
  /* tronco di piramide: base w0 x l0 a quota y, cima w1 x l1 a y+h, cima spostata di (dx,dz) */
  frus(x, y, z, w0, l0, w1, l1, h, col, k = 0, dx = 0, dz = 0, top = null) {
    const a = w0 / 2, b = l0 / 2, c = w1 / 2, d = l1 / 2, Y = y + h, X = x + dx, Z = z + dz;
    const p = [[x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b]];
    const t = [[X - c, Y, Z - d], [X + c, Y, Z - d], [X + c, Y, Z + d], [X - c, Y, Z + d]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) & 3; this.quad(p[j], p[i], t[i], t[j], col, k); }
    return this.quad(t[3], t[2], t[1], t[0], top || col, k);
  }
  box(x, y, z, w, h, l, col, k = 0, top = null) { return this.frus(x, y, z, w, l, w, l, h, col, k, 0, 0, top); }
  /* cono/cilindro verticale a n lati */
  cone(x, y, z, r0, r1, h, n, col, k = 0, top = null, off = 0) {
    for (let i = 0; i < n; i++) {
      const a = off + i / n * Math.PI * 2, b = off + (i + 1) / n * Math.PI * 2;
      const A = [x + Math.cos(a) * r0, y, z + Math.sin(a) * r0], B = [x + Math.cos(b) * r0, y, z + Math.sin(b) * r0];
      const cc = Q.shade(col, i & 1 ? 1 : .94);
      if (r1 > .001) {
        const C = [x + Math.cos(b) * r1, y + h, z + Math.sin(b) * r1], D = [x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1];
        this.quad(B, A, D, C, cc, k); this.tri([x, y + h, z], C, D, top || col, k);
      } else this.tri(B, A, [x, y + h, z], cc, k);
    }
    return this;
  }
  /* ruota: cilindro con asse x */
  wheel(x, y, z, r, w, tyre, rim) {
    const n = 10, T = Math.PI * 2;
    const P = (X, c, s, R) => [x + X, y + s * R, z + c * R];
    for (let i = 0; i < n; i++) {
      const a = i / n * T, b = (i + 1) / n * T, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      this.quad(P(-w, ca, sa, r), P(w, ca, sa, r), P(w, cb, sb, r), P(-w, cb, sb, r), tyre);
      for (const s of [-1, 1]) {
        this.quad(P(s * w, ca, sa, r), P(s * w, cb, sb, r), P(s * w, cb, sb, r * .6), P(s * w, ca, sa, r * .6), tyre);
        this.tri(P(s * w * .8, ca, sa, r * .62), P(s * w * .8, cb, sb, r * .62), P(s * w * 1.05, 1, 0, 0), i & 1 ? rim : Q.shade(rim, .7));
      }
    }
    return this;
  }
  /* solido per sezioni lungo z: [z, mezza larghezza bassa, mezza larghezza alta, yBasso, yAlto] */
  loft(sec, col, k = 0, top = null, kt = k) {
    const S = sec.map(s => [[-s[1], s[3], s[0]], [s[1], s[3], s[0]], [s[2], s[4], s[0]], [-s[2], s[4], s[0]]]);
    for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < 4; j++) {
      const n = (j + 1) & 3, T = j === 2;
      this.quad(S[i][j], S[i][n], S[i + 1][n], S[i + 1][j], T && top ? top : col, T ? kt : k);
    }
    const e = S[S.length - 1];
    this.quad(S[0][3], S[0][2], S[0][1], S[0][0], col, k);
    return this.quad(e[0], e[1], e[2], e[3], col, k);
  }
  mesh() { return Q.R.mesh(this.v); }
};

/* ---- renderer ---- */
Q.R = (() => {
  const SH = 2048;
  let gl, cv, main, inst, skid, sky, shadowP, shFB, shTex, skidBuf, skidVao, instBuf, instVao, emptyVao;
  const R = { scale: 1, shadows: true, w: 1, h: 1, calls: 0, MAXP: 1200, MAXS: 1500, VP: null };
  R.inst = new Float32Array(R.MAXP * 10);

  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const o = gl.createShader(t);
      gl.shaderSource(o, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n' + s);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o));
      gl.attachShader(p, o);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); }
    return { p, u };
  };

  const LIGHT = `
uniform vec3 uSun,uSunC,uAmbS,uAmbG,uFog,uEye;uniform vec2 uFogR;
vec3 fog(vec3 c,vec3 w){return mix(c,uFog,smoothstep(uFogR.x,uFogR.y,distance(w,uEye)));}`;

  const SHADOW = `
uniform float uShOn;uniform sampler2DShadow uSh;
float shade(vec4 s,float nl){
 if(uShOn<.5)return 1.;
 vec3 q=s.xyz/s.w*.5+.5;
 if(q.x<.01||q.x>.99||q.y<.01||q.y>.99||q.z>1.)return 1.;
 float z=q.z-mix(.0012,.0003,nl),t=.6/${SH}.;
 float a=texture(uSh,vec3(q.xy+vec2(-t,-t),z))+texture(uSh,vec3(q.xy+vec2(t,-t),z))
  +texture(uSh,vec3(q.xy+vec2(-t,t),z))+texture(uSh,vec3(q.xy+vec2(t,t),z));
 vec2 e=abs(q.xy*2.-1.);
 return mix(a*.25,1.,smoothstep(.85,.98,max(e.x,e.y)));}
vec3 lit(vec3 c,vec3 n,vec4 s){
 float nl=max(dot(n,uSun),0.);
 return c*(mix(uAmbG,uAmbS,n.y*.5+.5)+uSunC*nl*shade(s,nl));}`;

  R.init = canvas => {
    cv = canvas;
    gl = R.gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    /* Android puo' togliere la GPU all'app in secondo piano: al ripristino si riparte puliti */
    cv.addEventListener('webglcontextlost', e => e.preventDefault());
    cv.addEventListener('webglcontextrestored', () => location.reload());

    main = prog(`
layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;layout(location=3)in float k;
uniform mat4 uVP,uM,uL;out vec3 vW,vN,vC;flat out float vK;out vec4 vS;
void main(){vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=mat3(uM)*n;vC=c;vK=k;vS=uL*w;gl_Position=uVP*w;}`, `
in vec3 vW,vN,vC;flat in float vK;in vec4 vS;
uniform vec3 uT1,uT2;uniform float uGhost,uTime;out vec4 outC;${LIGHT}${SHADOW}
void main(){
 if(uGhost>.5&&mod(floor(gl_FragCoord.x*.5)+floor(gl_FragCoord.y*.5),2.)<.5)discard;
 vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
 vec3 c=vC;
 if(vK>1.5&&vK<2.5)c*=uT1;else if(vK>3.5&&vK<4.5)c*=uT2;
 if(vK>.5&&vK<1.5)c*=1.15;
 else if(vK>2.5&&vK<3.5){
  vec2 g=floor(vW.xz/5.);float a=fract(sin(dot(g,vec2(12.98,78.23)))*43758.5);
  float s=sin(uTime*1.3+a*6.28+g.x*.6);
  c=lit(c*(.95+.08*s),vec3(0.,1.,0.),vS)+vec3(.3)*smoothstep(.93,1.,s);}
 else if(vK>4.5){ /* petrolio: nero lucido con riflessi lenti */
  vec2 q=vW.xz;float w=sin(q.x*.33+uTime*.45+sin(q.y*.24-uTime*.3)*1.8)*sin(q.y*.29+uTime*.3+sin(q.x*.19+uTime*.2)*1.6);
  c=lit(c,vec3(0.,1.,0.),vS)+smoothstep(.3,.5,w)*(1.-smoothstep(.5,.72,w))*vec3(.10,.055,.13)+smoothstep(.72,.8,w)*vec3(.22,.21,.25);}
 else c=lit(c,n,vS);
 if(uGhost>.5)c=mix(c,vec3(1.),.45);
 outC=vec4(fog(c,vW),1.);}`);

    inst = prog(`
layout(location=0)in vec3 p;layout(location=1)in vec3 n;
layout(location=4)in vec3 iPos;layout(location=5)in vec3 iScl;layout(location=6)in vec4 iCol;
uniform mat4 uVP;out vec3 vW,vN,vC;
vec3 ry(vec3 q,float c,float s){return vec3(c*q.x+s*q.z,q.y,-s*q.x+c*q.z);}
void main(){float c=cos(iCol.w),s=sin(iCol.w);
 vW=ry(p*iScl,c,s)+iPos;vN=ry(n/max(iScl,vec3(.001)),c,s);vC=iCol.rgb;gl_Position=uVP*vec4(vW,1.);}`, `
in vec3 vW,vN,vC;out vec4 outC;${LIGHT}
void main(){vec3 n=normalize(vN),c=vC;
 if(max(c.r,max(c.g,c.b))<=1.01)c*=mix(uAmbG,uAmbS,n.y*.5+.5)*1.15+uSunC*max(dot(n,uSun),0.)*.8;
 outC=vec4(fog(c,vW),1.);}`);

    skid = prog(`layout(location=0)in vec4 p;uniform mat4 uVP;out float vA;void main(){vA=p.w;gl_Position=uVP*vec4(p.xyz,1.);}`,
      `in float vA;uniform vec3 uC;out vec4 outC;void main(){outC=vec4(uC,vA);}`);
    sky = prog(`out vec2 vU;void main(){vU=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(vU*2.-1.,1.,1.);}`,
      `in vec2 vU;uniform vec3 uA,uB;out vec4 outC;void main(){outC=vec4(mix(uB,uA,smoothstep(.35,1.,vU.y)),1.);}`);
    shadowP = prog(`layout(location=0)in vec3 p;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(p,1.);}`, `void main(){}`);

    shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SH, SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    shFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shFB);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    /* ottaedro condiviso dalle particelle (8 facce, 24 vertici) */
    const g = new Q.Geo(), P = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]];
    for (let i = 0; i < 4; i++) {
      g.tri(P[(i + 1) & 3], P[i], [0, 1, 0], [1, 1, 1]);
      g.tri(P[i], P[(i + 1) & 3], [0, -1, 0], [1, 1, 1]);
    }
    instVao = gl.createVertexArray(); gl.bindVertexArray(instVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12);
    instBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf); gl.bufferData(gl.ARRAY_BUFFER, 40 * R.MAXP, gl.DYNAMIC_DRAW);
    for (const [loc, size, off] of [[4, 3, 0], [5, 3, 12], [6, 4, 24]]) {
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 40, off); gl.vertexAttribDivisor(loc, 1);
    }

    skidVao = gl.createVertexArray(); gl.bindVertexArray(skidVao);
    skidBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, skidBuf); gl.bufferData(gl.ARRAY_BUFFER, R.MAXS * 96, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    emptyVao = gl.createVertexArray();
    gl.bindVertexArray(null);
    R.resize();
    return true;
  };

  R.mesh = arr => {
    const n = arr.length / 10; if (!n) return null;
    const d = new Float32Array(arr), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (let i = 0; i < d.length; i += 10) for (let j = 0; j < 3; j++) { a[j] = Math.min(a[j], d[i + j]); b[j] = Math.max(b[j], d[i + j]); }
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
    for (const [loc, size, off] of [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 1, 36]]) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 40, off); }
    gl.bindVertexArray(null);
    return { vao, buf, n, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], r: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 };
  };
  R.free = m => { if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.buf); } };

  R.resize = () => {
    const d = Math.min(window.devicePixelRatio || 1, 2) * R.scale;
    const w = Math.max(2, Math.round(innerWidth * d)), h = Math.max(2, Math.round(innerHeight * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    R.w = w; R.h = h;
  };
  /* scrive un segmento di gommata (6 vertici x,y,z,alpha) nella posizione i */
  R.skidWrite = (i, arr) => { gl.bindBuffer(gl.ARRAY_BUFFER, skidBuf); gl.bufferSubData(gl.ARRAY_BUFFER, i * 96, arr); };
  R.skidClear = () => { gl.bindBuffer(gl.ARRAY_BUFFER, skidBuf); gl.bufferData(gl.ARRAY_BUFFER, R.MAXS * 96, gl.DYNAMIC_DRAW); };

  const I = Q.M.trs(0, 0, 0), WHITE = [1, 1, 1];
  /* sfera contro i sei piani della matrice vista-proiezione */
  const vis = (x, y, z, r, vp) => {
    for (let i = 0; i < 6; i++) {
      const s = i & 1 ? -1 : 1, k = i >> 1;
      const a = vp[3] + s * vp[k], b = vp[7] + s * vp[4 + k], c = vp[11] + s * vp[8 + k], d = vp[15] + s * vp[12 + k];
      if (a * x + b * y + c * z + d < -r * Math.hypot(a, b, c)) return false;
    }
    return true;
  };
  const visS = (m, vp) => vis(m.c[0], m.c[1], m.c[2], m.r, vp);
  const visD = (d, vp) => {
    const m = d.m, c = d.mesh.c;
    const s = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10]));
    return vis(m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12], m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13],
      m[2] * c[0] + m[6] * c[1] + m[10] * c[2] + m[14], d.mesh.r * s, vp);
  };
  const tris = m => { gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); R.calls++; };

  /* s: {env, eye, target, fov, focus, statics[], dyn[{mesh,m,t1,t2,ghost}], np, skids, time} */
  R.render = s => {
    if (!gl || gl.isContextLost()) return;
    const e = s.env, sl = Math.hypot(e.sun[0], e.sun[1], e.sun[2]) || 1, sun = e.sun.map(v => v / sl);
    const statics = s.statics || [], dyn = s.dyn || [], f = s.focus || s.target;
    R.calls = 0;

    /* matrice della luce, agganciata ai texel per non far tremolare le ombre */
    const LV = Q.M.look(sun, [0, 0, 0]), S = e.shSize || 62, tx = 2 * S / SH;
    const lv = k => LV[k] * f[0] + LV[4 + k] * f[1] + LV[8 + k] * f[2] + LV[12 + k];
    const lx = Math.round(lv(0) / tx) * tx, ly = Math.round(lv(1) / tx) * tx, lz = -lv(2);
    const L = Q.M.mul(Q.M.ortho(lx - S, lx + S, ly - S, ly + S, lz - 130, lz + 130), LV);

    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    if (R.shadows) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, shFB); gl.viewport(0, 0, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadowP.p); gl.uniformMatrix4fv(shadowP.u.uVP, false, L);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
      gl.uniformMatrix4fv(shadowP.u.uM, false, I);
      for (const m of statics) if (m && !m.noSh && visS(m, L)) tris(m);
      for (const d of dyn) if (d.mesh && !d.ghost && !d.mesh.noSh && visD(d, L)) { gl.uniformMatrix4fv(shadowP.u.uM, false, d.m); tris(d.mesh); }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, R.w, R.h);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    const VP = R.VP = Q.M.mul(Q.M.persp(s.fov, R.w / R.h, 1, 700), Q.M.look(s.eye, s.target));

    const common = p => {
      const u = p.u;
      gl.useProgram(p.p); gl.uniformMatrix4fv(u.uVP, false, VP);
      gl.uniform3fv(u.uSun, sun); gl.uniform3fv(u.uSunC, e.sunC); gl.uniform3fv(u.uAmbS, e.ambS); gl.uniform3fv(u.uAmbG, e.ambG);
      gl.uniform3fv(u.uFog, e.fog); gl.uniform3fv(u.uEye, s.eye); gl.uniform2fv(u.uFogR, e.fogR);
      return u;
    };
    const u = common(main);
    gl.uniformMatrix4fv(u.uL, false, L); gl.uniform1f(u.uShOn, R.shadows ? 1 : 0); gl.uniform1f(u.uTime, s.time || 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(u.uSh, 0);
    gl.uniformMatrix4fv(u.uM, false, I); gl.uniform3fv(u.uT1, WHITE); gl.uniform3fv(u.uT2, WHITE); gl.uniform1f(u.uGhost, 0);
    for (const m of statics) if (m && visS(m, VP)) tris(m);
    for (const d of dyn) if (d.mesh && visD(d, VP)) {
      gl.uniformMatrix4fv(u.uM, false, d.m); gl.uniform3fv(u.uT1, d.t1 || WHITE); gl.uniform3fv(u.uT2, d.t2 || WHITE);
      gl.uniform1f(u.uGhost, d.ghost ? 1 : 0); tris(d.mesh);
    }

    const np = Math.min(s.np || 0, R.MAXP);
    if (np) {
      common(inst); gl.bindVertexArray(instVao); gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, R.inst, 0, np * 10);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 24, np); R.calls++;
    }

    gl.useProgram(sky.p); gl.uniform3fv(sky.u.uA, e.sky); gl.uniform3fv(sky.u.uB, e.fog);
    gl.bindVertexArray(emptyVao); gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, 3); R.calls++;

    const ns = Math.min(s.skids || 0, R.MAXS);
    if (ns) {
      gl.useProgram(skid.p); gl.uniformMatrix4fv(skid.u.uVP, false, VP); gl.uniform3fv(skid.u.uC, e.skid || [.1, .1, .12]);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
      gl.bindVertexArray(skidVao); gl.drawArrays(gl.TRIANGLES, 0, ns * 6); R.calls++;
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.depthFunc(gl.LESS); gl.bindVertexArray(null);
  };
  return R;
})();
