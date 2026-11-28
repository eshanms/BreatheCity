import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  createAtmosphereMaterial,
  createProceduralEarthTextures,
  createStarSpriteTexture,
  detectWebGLCapability,
  latLonToVector3,
} from './earthUtils';

interface LandingEarthCanvasProps {
  className?: string;
}

const HERO_CITY_BEACONS: Array<{ lat: number; lon: number }> = [
  { lat: 28.61, lon: 77.21 }, // New Delhi
  { lat: 19.08, lon: 72.88 }, // Mumbai
  { lat: 12.97, lon: 77.59 }, // Bengaluru
  { lat: 22.57, lon: 88.36 }, // Kolkata
  { lat: 1.35, lon: 103.82 }, // Singapore
  { lat: 35.68, lon: 139.65 }, // Tokyo
  { lat: 51.51, lon: -0.13 }, // London
];

/**
 * Bright sunlit 3D Earth focal point for the BreatheCity landing showcase:
 * - Procedural daytime continents, oceans, cloud deck, and luminous sky-blue Fresnel halo
 * - Subtle dotted atmospheric telemetry shell matching the visual reference
 * - Interactive pointer drag + reduced-motion compliance + clean asset fallback
 */
export const LandingEarthCanvas: React.FC<LandingEarthCanvasProps> = ({ className = '' }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Initialize WebGL scene once per reducedMotion preference; renders a single static frame when reduced motion is active
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectWebGLCapability();
    if (!supported) {
      setWebglUnavailable(true);
      return;
    }

    const isMobile = window.innerWidth < 768;
    const width = Math.max(280, container.clientWidth);
    const height = Math.max(280, container.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.25, isMobile ? 4.35 : 3.85);
    camera.lookAt(0, 0, 0);

    // Bright daytime studio illumination
    const ambientLight = new THREE.AmbientLight('#EAF3FF', 0.92);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight('#FFFFFF', 2.45);
    sunLight.position.set(4.5, 2.8, 4.2);
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight('#93C5FD', 0.95);
    fillLight.position.set(-4.0, -1.0, 2.0);
    scene.add(fillLight);

    // Root globe group (oriented toward Afro-Eurasia & Indian subcontinent initially)
    const globeGroup = new THREE.Group();
    globeGroup.rotation.y = -Math.PI / 2 - (62 * Math.PI) / 180;
    globeGroup.rotation.x = 0.22;
    scene.add(globeGroup);

    const textures = createProceduralEarthTextures(isMobile || isSoftwareGl);
    const segments = isMobile || isSoftwareGl ? 42 : 64;

    // Primary Earth sphere
    const earthGeo = new THREE.SphereGeometry(1.18, segments, segments);
    const earthMat = new THREE.MeshStandardMaterial({
      map: textures.surfaceMap,
      roughnessMap: textures.roughnessMap,
      roughness: 0.65,
      metalness: 0.05,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    globeGroup.add(earthMesh);

    // Sunlit cloud deck
    const cloudGeo = new THREE.SphereGeometry(1.204, segments, segments);
    const cloudMat = new THREE.MeshStandardMaterial({
      map: textures.cloudMap,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      roughness: 0.92,
    });
    const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    globeGroup.add(cloudMesh);

    // Sky-blue atmospheric Fresnel halo
    const atmoGeo = new THREE.SphereGeometry(1.295, segments, segments);
    const atmoMat = createAtmosphereMaterial('#60A5FA', 0.72);
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    globeGroup.add(atmoMesh);

    // Crisp city monitoring beacons
    const beaconGeo = new THREE.SphereGeometry(0.017, 12, 12);
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#2563EB' });
    const ringGeo = new THREE.RingGeometry(0.025, 0.037, 20);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    const tmpVec = new THREE.Vector3();
    const tmpNormal = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);

    HERO_CITY_BEACONS.forEach((city) => {
      latLonToVector3(city.lat, city.lon, 1.195, tmpVec);
      const dot = new THREE.Mesh(beaconGeo, beaconMat);
      dot.position.copy(tmpVec);
      globeGroup.add(dot);

      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(tmpVec);
      tmpNormal.copy(tmpVec).normalize();
      ring.quaternion.setFromUnitVectors(zAxis, tmpNormal);
      globeGroup.add(ring);
    });

    // Subtle dotted atmospheric telemetry halo & orbital ring matching the reference
    const orbitRingGeo = new THREE.RingGeometry(1.36, 1.368, 128);
    const orbitRingMat = new THREE.MeshBasicMaterial({
      color: '#60A5FA',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const orbitRing = new THREE.Mesh(orbitRingGeo, orbitRingMat);
    orbitRing.rotation.x = Math.PI * 0.14;
    orbitRing.rotation.y = Math.PI * 0.08;
    scene.add(orbitRing);

    const haloDotCount = isMobile || isSoftwareGl ? 90 : 140;
    const haloPositions = new Float32Array(haloDotCount * 3);
    let seed = 9187;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < haloDotCount; i++) {
      const r = 1.31 + rand() * 0.14;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      haloPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      haloPositions[i * 3 + 1] = r * Math.cos(phi);
      haloPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const haloGeo = new THREE.BufferGeometry();
    haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
    const dotSprite = createStarSpriteTexture('#2563EB');
    const haloMat = new THREE.PointsMaterial({
      map: dotSprite,
      size: 0.048,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const haloPoints = new THREE.Points(haloGeo, haloMat);
    scene.add(haloPoints);

    let pointerDown = false;
    let lastX = 0;
    let lastY = 0;
    let targetRotX = globeGroup.rotation.x;
    let velY = 0;

    const onPointerDown = (e: PointerEvent) => {
      pointerDown = true;
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pointerDown) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      globeGroup.rotation.y += dx * 0.0045;
      velY = dx * 0.0012;
      targetRotX = Math.max(-0.55, Math.min(0.65, targetRotX + dy * 0.003));
      if (reducedMotion) {
        globeGroup.rotation.x = targetRotX;
        renderer.render(scene, camera);
      }
    };
    const onPointerUp = () => {
      pointerDown = false;
    };

    const domElem = renderer.domElement;
    domElem.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const nextW = Math.max(280, container.clientWidth);
      const nextH = Math.max(280, container.clientHeight);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
      if (reducedMotion) {
        renderer.render(scene, camera);
      }
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglUnavailable(true);
    };
    domElem.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let prevTime = performance.now();

    if (reducedMotion) {
      renderer.render(scene, camera);
    } else {
      const animate = (now: number) => {
        const dt = Math.min(0.05, (now - prevTime) / 1000);
        prevTime = now;

        if (!pointerDown) {
          globeGroup.rotation.y += dt * 0.075 + velY;
          velY *= 0.94;
        }
        globeGroup.rotation.x += (targetRotX - globeGroup.rotation.x) * 0.08;
        cloudMesh.rotation.y += dt * 0.022;
        haloPoints.rotation.y -= dt * 0.03;
        orbitRing.rotation.z += dt * 0.025;

        renderer.render(scene, camera);
        rafId = requestAnimationFrame(animate);
      };
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      // Cancel RAF, detach window/canvas listeners, and dispose textures, PMREM, geometries, materials, and renderer to prevent WebGL context leaks
      cancelAnimationFrame(rafId);
      domElem.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      domElem.removeEventListener('webglcontextlost', onContextLost);

      textures.dispose();
      dotSprite.dispose();
      envTexture.dispose();
      pmrem.dispose();
      earthGeo.dispose();
      earthMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      beaconGeo.dispose();
      beaconMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      orbitRingGeo.dispose();
      orbitRingMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [reducedMotion]);

  if (webglUnavailable) {
    return (
      <div
        className={`relative flex items-center justify-center ${className}`}
        aria-label="Atmospheric Earth visual representation"
      >
        <img
          src="/assets/aistudio/breathecity-earth-hero-refined_743481cd.png"
          alt="Atmospheric Earth visualization"
          className="h-full max-h-[420px] w-full max-w-[420px] rounded-full object-contain mix-blend-multiply dark:mix-blend-normal"
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full cursor-grab active:cursor-grabbing ${className}`}
      aria-label="Interactive 3D Earth showing global atmospheric horizon"
    />
  );
};
