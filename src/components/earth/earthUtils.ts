import * as THREE from 'three';

export interface LatLonCoord {
  x: number;
  y: number;
  z: number;
}

/**
 * Converts geographic latitude and longitude (degrees) into 3D Cartesian coordinates
 * aligned exactly with Three.js SphereGeometry equirectangular UV mapping
 * (u = (lon + 180) / 360, v = (lat + 90) / 180, flipY = true).
 */
export function latLonToCoordinates(
  latDeg: number,
  lonDeg: number,
  radius = 1
): LatLonCoord {
  const latRad = (latDeg * Math.PI) / 180;
  const lonRad = (lonDeg * Math.PI) / 180;
  const cosLat = Math.cos(latRad);
  return {
    x: radius * cosLat * Math.cos(lonRad),
    y: radius * Math.sin(latRad),
    z: -radius * cosLat * Math.sin(lonRad),
  };
}

export function latLonToVector3(
  latDeg: number,
  lonDeg: number,
  radius = 1,
  target = new THREE.Vector3()
): THREE.Vector3 {
  const c = latLonToCoordinates(latDeg, lonDeg, radius);
  return target.set(c.x, c.y, c.z);
}

/**
 * Checks whether hardware/WebGL rendering is available and not a known software fallback.
 */
export function detectWebGLCapability(): {
  supported: boolean;
  isSoftwareGl: boolean;
} {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: false };
  }
  let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  try {
    const canvas = document.createElement('canvas');
    gl =
      (canvas.getContext('webgl2', { antialias: true, powerPreference: 'default' }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', { antialias: true, powerPreference: 'default' }) as WebGLRenderingContext | null);
    if (!gl) {
      return { supported: false, isSoftwareGl: false };
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    let isSoftwareGl = false;
    if (debugInfo) {
      const renderer = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) ?? '').toLowerCase();
      isSoftwareGl =
        renderer.includes('swiftshader') ||
        renderer.includes('llvmpipe') ||
        renderer.includes('software');
    }
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: false };
  } finally {
    try {
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      // Ignore if WEBGL_lose_context is unavailable in this environment
    }
  }
}

/**
 * Geographic landmass polygons [longitude, latitude] covering continents,
 * the Indian subcontinent, islands, and polar zones for procedural equirectangular textures.
 */
const CONTINENT_POLYGONS: Array<Array<[number, number]>> = [
  // North America
  [
    [-168, 65], [-160, 71], [-140, 70], [-125, 71], [-105, 72], [-84, 70],
    [-64, 62], [-54, 52], [-66, 44], [-75, 36], [-81, 25], [-83, 30],
    [-90, 29], [-97, 26], [-96, 19], [-88, 21], [-84, 10], [-78, 8],
    [-85, 11], [-94, 15], [-105, 20], [-112, 27], [-117, 32], [-124, 40],
    [-125, 49], [-135, 57], [-152, 60], [-164, 55], [-168, 65],
  ],
  // Greenland
  [
    [-52, 60], [-42, 60], [-22, 70], [-18, 81], [-45, 83], [-68, 78], [-58, 69], [-52, 60],
  ],
  // South America
  [
    [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -15],
    [-42, -23], [-52, -33], [-62, -41], [-68, -54], [-74, -52], [-73, -38],
    [-71, -22], [-77, -12], [-81, -4], [-78, 9],
  ],
  // Europe
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [10, 58],
    [5, 61], [15, 69], [28, 71], [32, 68], [28, 60], [21, 59], [20, 54],
    [13, 54], [24, 56], [30, 60], [42, 64], [55, 67], [58, 52], [44, 43],
    [34, 45], [29, 41], [24, 38], [22, 40], [19, 40], [16, 38], [12, 43],
    [8, 44], [3, 42], [-5, 36], [-9, 37],
  ],
  // Great Britain & Ireland
  [
    [-6, 50], [1.5, 51], [1.5, 53], [-2, 58], [-6, 58], [-5, 54], [-6, 50],
  ],
  [
    [-10, 51.5], [-6, 52], [-6, 55], [-9.5, 54.5], [-10, 51.5],
  ],
  // Africa
  [
    [-17, 15], [-13, 28], [-6, 36], [10, 37], [15, 32], [32, 31], [34, 26],
    [43, 12], [51, 11], [45, 2], [40, -10], [35, -24], [28, -33], [18, -34],
    [14, -22], [12, -6], [8, 4], [2, 6], [-8, 5], [-16, 11], [-17, 15],
  ],
  // Madagascar
  [
    [44, -25], [47, -25], [50, -14], [49, -12], [44, -18], [44, -25],
  ],
  // Asia + Indian Subcontinent + SE Asia
  [
    [27, 41], [36, 36], [35, 31], [44, 13], [58, 22], [56, 26], [49, 29],
    [54, 25], [62, 25], [68, 23], [72, 21], [73, 16], [76, 9], [77.5, 8],
    [80, 12], [83, 17], [88, 22], [92, 21], [95, 16], [98, 13], [103, 1.5],
    [104, 10], [109, 13], [108, 21], [116, 23], [121, 25], [122, 31], [119, 36],
    [122, 39], [126, 35], [129, 36], [131, 43], [140, 52], [142, 60], [162, 60],
    [176, 66], [168, 70], [135, 72], [102, 76], [74, 73], [58, 68], [58, 52],
    [44, 43], [36, 42], [27, 41],
  ],
  // Sri Lanka
  [
    [79.7, 9.5], [81.6, 8.6], [81.8, 6.4], [80.2, 6.0], [79.8, 7.6], [79.7, 9.5],
  ],
  // Japan
  [
    [130, 31], [133, 33], [137, 34], [141, 38], [145, 43], [141, 45], [139, 39], [132, 35], [130, 31],
  ],
  // Sumatra & Java
  [
    [95, 5], [102, 1], [106, -6], [114, -8], [112, -7], [104, -5], [97, 2], [95, 5],
  ],
  // Borneo
  [
    [109, 1], [116, 6], [118, 1], [115, -3], [110, -3], [109, 1],
  ],
  // Philippines
  [
    [120, 14], [122, 18], [126, 8], [122, 7], [120, 14],
  ],
  // Australia
  [
    [114, -22], [122, -17], [131, -12], [136, -12], [142, -11], [146, -18],
    [153, -27], [150, -37], [141, -38], [133, -33], [122, -34], [115, -34],
    [113, -26], [114, -22],
  ],
  // New Zealand
  [
    [167, -46], [174, -41], [178, -37], [173, -35], [172, -42], [167, -46],
  ],
  // Antarctica
  [
    [-180, -72], [-120, -74], [-60, -65], [0, -70], [60, -68], [120, -67], [180, -72], [180, -90], [-180, -90], [-180, -72],
  ],
];

// Subtle desert & highland ecological biomes [lon, lat, radiusX, radiusY, fill]
const BIOME_PATCHES: Array<[number, number, number, number, string]> = [
  [12, 23, 28, 11, 'rgba(214, 188, 146, 0.88)'], // Sahara
  [45, 23, 14, 9, 'rgba(210, 182, 138, 0.85)'],  // Arabian Peninsula
  [71, 27, 6, 4.5, 'rgba(198, 174, 134, 0.65)'], // Thar / Indus drylands
  [86, 34, 15, 7, 'rgba(164, 158, 146, 0.72)'],  // Tibetan plateau
  [134, -25, 13, 8, 'rgba(202, 146, 108, 0.78)'], // Outback
  [-108, 35, 11, 8, 'rgba(182, 162, 128, 0.6)'],  // US Southwest
  [-60, -4, 14, 10, 'rgba(56, 109, 64, 0.75)'],  // Amazon green
  [22, 0, 11, 7, 'rgba(60, 114, 68, 0.7)'],      // Congo basin
  [79, 20, 8, 9, 'rgba(84, 126, 76, 0.68)'],     // Peninsular India plains
];

export interface ProceduralEarthTextures {
  surfaceMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates crisp, zero-network daytime atmospheric equirectangular Earth textures
 * matching the bright sunlit oceans, natural biome landmasses, and wispy cloud deck
 * in the BreatheCity visual direction.
 */
export function createProceduralEarthTextures(isMobile = false): ProceduralEarthTextures {
  const width = isMobile ? 1024 : 2048;
  const height = isMobile ? 512 : 1024;

  const surfaceCanvas = document.createElement('canvas');
  surfaceCanvas.width = width;
  surfaceCanvas.height = height;
  const ctx = surfaceCanvas.getContext('2d')!;

  // Rich oceanic blue bathymetry gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#2B5B94');
  oceanGrad.addColorStop(0.25, '#1D4982');
  oceanGrad.addColorStop(0.5, '#173E73');
  oceanGrad.addColorStop(0.75, '#1C4780');
  oceanGrad.addColorStop(1, '#2D5F99');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle oceanographic latitude/longitude graticule
  ctx.strokeStyle = 'rgba(234, 243, 255, 0.06)';
  ctx.lineWidth = Math.max(1, width / 1200);
  for (let lon = -150; lon <= 150; lon += 30) {
    const x = ((lon + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Roughness canvas (oceans more specular ~0.3, land matte ~0.86)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, width, height);

  const tracePoly = (targetCtx: CanvasRenderingContext2D, poly: Array<[number, number]>) => {
    targetCtx.beginPath();
    poly.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * width;
      const y = ((90 - lat) / 180) * height;
      if (idx === 0) targetCtx.moveTo(x, y);
      else targetCtx.lineTo(x, y);
    });
    targetCtx.closePath();
  };

  // Continental shelf cyan turquoise coastal halo
  for (const poly of CONTINENT_POLYGONS) {
    tracePoly(ctx, poly);
    ctx.strokeStyle = 'rgba(116, 206, 224, 0.24)';
    ctx.lineWidth = Math.max(6, width / 180);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // Paint landmasses with natural clip-masked ecological terrain
  ctx.save();
  ctx.beginPath();
  for (const poly of CONTINENT_POLYGONS) {
    poly.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * width;
      const y = ((90 - lat) / 180) * height;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }
  ctx.clip();

  // Base landmass latitudinal gradient (arctic snow -> temperate forest -> subtropical green -> polar ice)
  const landGrad = ctx.createLinearGradient(0, 0, 0, height);
  landGrad.addColorStop(0.0, '#E8EFF7');
  landGrad.addColorStop(0.14, '#7E9677');
  landGrad.addColorStop(0.32, '#537E52');
  landGrad.addColorStop(0.5, '#46744C');
  landGrad.addColorStop(0.68, '#5E8558');
  landGrad.addColorStop(0.84, '#92A58C');
  landGrad.addColorStop(0.92, '#E6EEF7');
  landGrad.addColorStop(1.0, '#F1F6FC');
  ctx.fillStyle = landGrad;
  ctx.fillRect(0, 0, width, height);

  // Softly blended ecological desert/forest patches clipped cleanly to continents
  for (const [lon, lat, rxDeg, ryDeg, fill] of BIOME_PATCHES) {
    const cx = ((lon + 180) / 360) * width;
    const cy = ((90 - lat) / 180) * height;
    const rx = (rxDeg / 360) * width;
    const ry = (ryDeg / 180) * height;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
    grad.addColorStop(0, fill);
    grad.addColorStop(1, 'rgba(214, 188, 146, 0)');
    ctx.fillStyle = grad;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Topographic shading relief dots
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 950; i++) {
    const x = rand() * width;
    const y = (0.12 + rand() * 0.76) * height;
    const r = (1.5 + rand() * 5.0) * (width / 1024);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(17, 22, 63, 0.06)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle crisp shoreline edge + matte roughness mask
  for (const poly of CONTINENT_POLYGONS) {
    tracePoly(ctx, poly);
    ctx.strokeStyle = 'rgba(201, 223, 255, 0.32)';
    ctx.lineWidth = Math.max(1.2, width / 1024);
    ctx.stroke();

    tracePoly(rCtx, poly);
    rCtx.fillStyle = '#dcdcdc';
    rCtx.fill();
  }

  // 2. Layered white sunlit atmospheric cloud deck
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = isMobile ? 512 : 1024;
  cloudCanvas.height = isMobile ? 256 : 512;
  const cCtx = cloudCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, cloudCanvas.width, cloudCanvas.height);

  for (let i = 0; i < 88; i++) {
    const cx = rand() * cloudCanvas.width;
    const cy = (0.1 + rand() * 0.8) * cloudCanvas.height;
    const w = (28 + rand() * 95) * (cloudCanvas.width / 1024);
    const h = (6 + rand() * 16) * (cloudCanvas.height / 512);
    const grad = cCtx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.65);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(0.55, 'rgba(234, 243, 255, 0.16)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.ellipse(cx, cy, w, h, (rand() - 0.5) * 0.35, 0, Math.PI * 2);
    cCtx.fill();
  }

  const surfaceMap = new THREE.CanvasTexture(surfaceCanvas);
  surfaceMap.colorSpace = THREE.SRGBColorSpace;
  surfaceMap.anisotropy = isMobile ? 4 : 8;
  surfaceMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = isMobile ? 4 : 8;
  roughnessMap.needsUpdate = true;

  const cloudMap = new THREE.CanvasTexture(cloudCanvas);
  cloudMap.colorSpace = THREE.SRGBColorSpace;
  cloudMap.needsUpdate = true;

  return {
    surfaceMap,
    roughnessMap,
    cloudMap,
    dispose: () => {
      surfaceMap.dispose();
      roughnessMap.dispose();
      cloudMap.dispose();
    },
  };
}

/**
 * Custom GLSL Fresnel atmospheric rim glow ShaderMaterial in luminous Sky Blue.
 */
export function createAtmosphereMaterial(
  colorHex = '#60A5FA',
  intensity = 0.7
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(colorHex) },
      intensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPosition = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      uniform float intensity;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vec3 viewDir = normalize(vViewPosition);
        float rim = 1.0 - max(0.0, dot(viewDir, normalize(vNormal)));
        float glow = pow(rim, 3.0) * intensity;
        gl_FragColor = vec4(glowColor, clamp(glow, 0.0, 0.78));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Creates a crisp circular blue/white telemetry particle sprite texture for orbital points.
 */
export function createStarSpriteTexture(tintHex = '#3B82F6'): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const col = new THREE.Color(tintHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.95)`);
  grad.addColorStop(0.38, `rgba(${r}, ${g}, ${b}, 0.4)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
