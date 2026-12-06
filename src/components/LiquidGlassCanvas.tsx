import { useEffect, useRef, useState } from 'react';

interface LiquidGlassCanvasProps {
  theme: 'light' | 'dark';
}

declare global {
  interface Window {
    __TAURI__?: {
      core?: {
        invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
      };
    };
    __TAURI_INTERNALS__?: unknown;
    __APP_VERSION__?: string;
  }
}

const VERTEX_SHADER = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_pointer;
uniform float u_dark;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 1.92;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res.xy;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);

  vec2 ptr = (u_pointer - 0.5) * vec2(aspect, 1.0);
  float ptrDist = length(p - ptr);
  float ptrRipple = exp(-ptrDist * 2.6) * 0.16;

  float t = u_time * 0.14;
  vec2 q = vec2(
    fbm(p * 1.45 + vec2(t, -t * 0.7)),
    fbm(p * 1.45 + vec2(-t * 0.6, t * 0.9) + 3.2)
  );
  float f = fbm(p * 1.65 + q * 1.35 + vec2(t * 0.4, -t * 0.3));
  float caustic = smoothstep(0.42, 0.88, f + ptrRipple);
  float specular = pow(clamp(f * 1.15 + ptrRipple, 0.0, 1.0), 3.0);

  vec3 lightBase = vec3(0.933, 0.949, 0.969);
  vec3 lightRibbonA = vec3(0.845, 0.905, 0.985);
  vec3 lightRibbonB = vec3(0.775, 0.865, 0.985);
  vec3 lightSpec = vec3(0.985, 0.992, 1.000);

  vec3 lightCol = mix(lightBase, lightRibbonA, smoothstep(0.22, 0.72, f));
  lightCol = mix(lightCol, lightRibbonB, caustic * 0.52);
  lightCol = mix(lightCol, lightSpec, specular * 0.45);

  vec3 darkBase = vec3(0.027, 0.043, 0.078);
  vec3 darkRibbonA = vec3(0.055, 0.105, 0.215);
  vec3 darkRibbonB = vec3(0.095, 0.210, 0.440);
  vec3 darkSpec = vec3(0.220, 0.440, 0.780);

  vec3 darkCol = mix(darkBase, darkRibbonA, smoothstep(0.22, 0.75, f));
  darkCol = mix(darkCol, darkRibbonB, caustic * 0.58);
  darkCol += darkSpec * specular * 0.24;

  vec3 col = mix(lightCol, darkCol, u_dark);
  gl_FragColor = vec4(col, 1.0);
}
`;

export function LiquidGlassCanvas({ theme }: LiquidGlassCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef(theme === 'dark' ? 1 : 0);
  const [webglFailed, setWebglFailed] = useState(false);
  const [useStaticFallback, setUseStaticFallback] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const isTauri = Boolean(window.__TAURI__ || window.__TAURI_INTERNALS__);
    const isMobile = window.innerWidth <= 768;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return isTauri || isMobile || reduced;
  });

  useEffect(() => {
    themeRef.current = theme === 'dark' ? 1 : 0;
  }, [theme]);

  useEffect(() => {
    const checkViewport = () => {
      const isTauri = Boolean(window.__TAURI__ || window.__TAURI_INTERNALS__);
      const isMobile = window.innerWidth <= 768;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setUseStaticFallback(isTauri || isMobile || reduced);
    };
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  useEffect(() => {
    if (useStaticFallback) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl =
      canvas.getContext('webgl2', { antialias: false, powerPreference: 'default' }) ||
      canvas.getContext('webgl', { antialias: false, powerPreference: 'default' });

    if (!gl) {
      setWebglFailed(true);
      return;
    }

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setWebglFailed(true);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      setWebglFailed(true);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      setWebglFailed(true);
      return;
    }

    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uPointer = gl.getUniformLocation(prog, 'u_pointer');
    const uDark = gl.getUniformLocation(prog, 'u_dark');

    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    let darkBlend = themeRef.current;
    let rafId = 0;
    const startTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointer.tx = e.clientX / Math.max(window.innerWidth, 1);
      pointer.ty = 1.0 - e.clientY / Math.max(window.innerHeight, 1);
    };

    const loop = (now: number) => {
      if (!document.hidden) {
        const elapsed = (now - startTime) * 0.001;
        pointer.x += (pointer.tx - pointer.x) * 0.05;
        pointer.y += (pointer.ty - pointer.y) * 0.05;
        darkBlend += (themeRef.current - darkBlend) * 0.08;

        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, elapsed);
        gl.uniform2f(uPointer, pointer.x, pointer.y);
        gl.uniform1f(uDark, darkBlend);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      rafId = requestAnimationFrame(loop);
    };

    resize();
    rafId = requestAnimationFrame(loop);

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [useStaticFallback]);

  if (useStaticFallback || webglFailed) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[#F4F6FA] md:bg-gradient-to-br md:from-[#EEF2F7] md:via-[#E2ECF9] md:to-[#F4F7FB] dark:bg-[#070B14] dark:md:from-[#070B14] dark:md:via-[#0E1A33] dark:md:to-[#090F1D]"
      />
    );
  }

  return (
    <canvas
      id="liquid-bg"
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}
