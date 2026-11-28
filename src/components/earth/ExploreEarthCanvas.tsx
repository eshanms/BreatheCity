import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { LocationInfo, NormalizedAirQualityData } from '../../types/airQuality';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  createAtmosphereMaterial,
  createProceduralEarthTextures,
  createStarSpriteTexture,
  detectWebGLCapability,
  latLonToVector3,
} from './earthUtils';
import { getExploreGlobeMarkerMeta } from '../../features/explore/exploreHelpers';

export interface ExploreGlobeReading {
  location: LocationInfo;
  data: NormalizedAirQualityData | null;
  error?: string;
}

interface ExploreEarthCanvasProps {
  readings: ExploreGlobeReading[];
  selectedCityId: string;
  onSelectCity: (cityId: string) => void;
  focusTrigger?: { lat: number; lon: number; distance: number; nonce: number } | null;
}

interface HoverTip {
  x: number;
  y: number;
  name: string;
  aqiText: string;
  accent: string;
}

const GLOBE_RADIUS = 1.15;

export const ExploreEarthCanvas: React.FC<ExploreEarthCanvasProps> = ({
  readings,
  selectedCityId,
  onSelectCity,
  focusTrigger,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [hoverTip, setHoverTip] = useState<HoverTip | null>(null);

  // Keep latest selection callback in a ref so parent re-renders never recreate the WebGL context
  const onSelectCityRef = useRef(onSelectCity);
  onSelectCityRef.current = onSelectCity;

  // Expose imperative handles so readings/focus effects can update markers and camera without WebGL teardown
  const sceneHandlesRef = useRef<{
    markerGroup: THREE.Group;
    markerMeshes: THREE.Mesh[];
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    focusTargetPos: THREE.Vector3 | null;
    ringMesh: THREE.Mesh;
    readingsById: Map<string, ExploreGlobeReading>;
    renderOnce: () => void;
  } | null>(null);

  // Build WebGL scene once per reducedMotion mode; city markers and camera targets update incrementally below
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
    renderer.toneMappingExposure = 1.1;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    latLonToVector3(22, 78, 3.15, camera.position);
    camera.lookAt(0, 0, 0);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.75;
    controls.minDistance = 2.05;
    controls.maxDistance = 5.2;

    // Bright studio atmospheric illumination
    scene.add(new THREE.AmbientLight('#EAF3FF', 0.92));
    const sunLight = new THREE.DirectionalLight('#FFFFFF', 2.35);
    sunLight.position.set(4.5, 2.5, 4.0);
    scene.add(sunLight);
    const fillLight = new THREE.DirectionalLight('#93C5FD', 0.95);
    fillLight.position.set(-4.5, -1.5, 2.5);
    scene.add(fillLight);

    const textures = createProceduralEarthTextures(isMobile || isSoftwareGl);
    const segments = isMobile || isSoftwareGl ? 42 : 64;

    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, segments, segments);
    const earthMat = new THREE.MeshStandardMaterial({
      map: textures.surfaceMap,
      roughnessMap: textures.roughnessMap,
      roughness: 0.66,
      metalness: 0.05,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    scene.add(earthMesh);

    const cloudGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.018, segments, segments);
    const cloudMat = new THREE.MeshStandardMaterial({
      map: textures.cloudMap,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      roughness: 0.92,
    });
    scene.add(new THREE.Mesh(cloudGeo, cloudMat));

    const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.1, segments, segments);
    const atmoMat = createAtmosphereMaterial('#60A5FA', 0.68);
    const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    scene.add(atmoMesh);

    // Dotted telemetry orbital ring around Earth
    const haloDotCount = isMobile || isSoftwareGl ? 80 : 120;
    const haloPositions = new Float32Array(haloDotCount * 3);
    let seed = 3137;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < haloDotCount; i++) {
      const r = GLOBE_RADIUS * (1.14 + rand() * 0.11);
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
      size: 0.045,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    scene.add(new THREE.Points(haloGeo, haloMat));

    const markerGroup = new THREE.Group();
    scene.add(markerGroup);

    const ringGeo = new THREE.RingGeometry(0.04, 0.058, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#11163F',
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.visible = false;
    scene.add(ringMesh);

    const handles = {
      markerGroup,
      markerMeshes: [] as THREE.Mesh[],
      camera,
      controls,
      focusTargetPos: null as THREE.Vector3 | null,
      ringMesh,
      readingsById: new Map<string, ExploreGlobeReading>(),
      renderOnce: () => renderer.render(scene, camera),
    };
    sceneHandlesRef.current = handles;

    const onControlStart = () => {
      handles.focusTargetPos = null;
    };
    controls.addEventListener('start', onControlStart);

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const pickMarkerAt = (clientX: number, clientY: number): THREE.Mesh | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(handles.markerMeshes, false);
      if (hits.length === 0) return null;
      const firstHit = hits[0];
      const worldPos = firstHit.object.position;
      // Cull markers on the back hemisphere (dot <= 0 relative to globe center) so clicks never select occluded cities
      if (worldPos.dot(camera.position) <= 0) return null;
      return firstHit.object as THREE.Mesh;
    };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const hit = pickMarkerAt(e.clientX, e.clientY);
      const rect = renderer.domElement.getBoundingClientRect();
      if (hit && hit.userData.cityId) {
        const reading = handles.readingsById.get(hit.userData.cityId as string);
        if (reading) {
          renderer.domElement.style.cursor = 'pointer';
          const markerMeta = getExploreGlobeMarkerMeta(reading.data);
          setHoverTip({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            name: reading.location.name,
            aqiText: markerMeta.tooltipText,
            accent: markerMeta.accentHex,
          });
          return;
        }
      }
      renderer.domElement.style.cursor = 'grab';
      setHoverTip(null);
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6) return;
      const hit = pickMarkerAt(e.clientX, e.clientY);
      if (hit && typeof hit.userData.cityId === 'string') {
        onSelectCityRef.current(hit.userData.cityId);
      }
    };

    const onPointerLeave = () => {
      setHoverTip(null);
    };

    const domElem = renderer.domElement;
    domElem.addEventListener('pointerdown', onPointerDown);
    domElem.addEventListener('pointermove', onPointerMove);
    domElem.addEventListener('pointerup', onPointerUp);
    domElem.addEventListener('pointerleave', onPointerLeave);

    const onResize = () => {
      if (!container) return;
      const nextW = Math.max(280, container.clientWidth);
      const nextH = Math.max(280, container.clientHeight);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglUnavailable(true);
    };
    domElem.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    const animate = () => {
      if (handles.focusTargetPos) {
        if (reducedMotion) {
          camera.position.copy(handles.focusTargetPos);
          handles.focusTargetPos = null;
        } else {
          camera.position.lerp(handles.focusTargetPos, 0.085);
          if (camera.position.distanceTo(handles.focusTargetPos) < 0.025) {
            handles.focusTargetPos = null;
          }
        }
      }
      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      // Tear down animation loop, DOM listeners, OrbitControls, and all GPU textures/geometries/materials to avoid WebGL leaks on route switches
      cancelAnimationFrame(rafId);
      sceneHandlesRef.current = null;
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      domElem.removeEventListener('pointerdown', onPointerDown);
      domElem.removeEventListener('pointermove', onPointerMove);
      domElem.removeEventListener('pointerup', onPointerUp);
      domElem.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      domElem.removeEventListener('webglcontextlost', onContextLost);

      handles.markerMeshes.forEach((m) => {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      });
      ringGeo.dispose();
      ringMat.dispose();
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
      haloGeo.dispose();
      haloMat.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [reducedMotion]);

  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles) return;

    while (handles.markerGroup.children.length > 0) {
      const child = handles.markerGroup.children[0] as THREE.Mesh;
      handles.markerGroup.remove(child);
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
    handles.markerMeshes = [];
    handles.readingsById.clear();

    const posVec = new THREE.Vector3();
    const normalVec = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);
    let selectedPos: THREE.Vector3 | null = null;

    readings.forEach((entry) => {
      handles.readingsById.set(entry.location.id, entry);
      const isSelected = entry.location.id === selectedCityId;
      const accentHex = getExploreGlobeMarkerMeta(entry.data).accentHex;

      const geo = new THREE.SphereGeometry(isSelected ? 0.034 : 0.025, 14, 14);
      const mat = new THREE.MeshBasicMaterial({ color: accentHex });
      const mesh = new THREE.Mesh(geo, mat);

      latLonToVector3(entry.location.latitude, entry.location.longitude, GLOBE_RADIUS + 0.018, posVec);
      mesh.position.copy(posVec);
      mesh.userData = { cityId: entry.location.id };
      handles.markerGroup.add(mesh);
      handles.markerMeshes.push(mesh);

      if (isSelected) {
        selectedPos = posVec.clone();
      }
    });

    if (selectedPos) {
      const targetPos = selectedPos as THREE.Vector3;
      handles.ringMesh.visible = true;
      handles.ringMesh.position.copy(targetPos).multiplyScalar(1.008);
      normalVec.copy(targetPos).normalize();
      handles.ringMesh.quaternion.setFromUnitVectors(zAxis, normalVec);

      const currentDist = Math.max(2.3, Math.min(4.6, handles.camera.position.length()));
      const focusVec = targetPos.clone().normalize().multiplyScalar(currentDist);
      handles.focusTargetPos = focusVec;
    } else {
      handles.ringMesh.visible = false;
    }

    handles.renderOnce();
  }, [readings, selectedCityId]);

  useEffect(() => {
    const handles = sceneHandlesRef.current;
    if (!handles || !focusTrigger) return;
    handles.focusTargetPos = latLonToVector3(
      focusTrigger.lat,
      focusTrigger.lon,
      focusTrigger.distance
    );
  }, [focusTrigger]);

  if (webglUnavailable) {
    return (
      <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-3xl border border-[#DCEBFF] bg-[#EAF3FF]/60 p-6 text-center text-[#11163F] dark:border-[#24326B] dark:bg-[#11163F] dark:text-[#EAF3FF]">
        <img
          src="/assets/aistudio/breathecity-earth-hero-refined_743481cd.png"
          alt="Earth preview"
          className="mb-3 h-40 w-40 rounded-full object-contain mix-blend-multiply dark:mix-blend-normal"
        />
        <p className="font-display text-sm font-bold text-[#11163F] dark:text-[#EAF3FF]">
          3D Globe Context Unavailable
        </p>
        <p className="mt-1 max-w-sm text-xs text-[#68748A] dark:text-[#C9DFFF]/75">
          WebGL hardware context is blocked in this browser. Use the city cards and search bar to inspect and compare every city&apos;s live air quality.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full select-none">
      <div
        ref={containerRef}
        className="h-full w-full"
        aria-label="Interactive 3D Earth showing live modeled AQI city markers"
      />
      {hoverTip && (
        <div
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[115%] rounded-2xl border border-[#DCEBFF] bg-white px-3.5 py-2 text-xs shadow-[0_10px_25px_rgba(17,22,63,0.14)] dark:border-[#24326B] dark:bg-[#11163F]"
          style={{ left: hoverTip.x, top: hoverTip.y }}
        >
          <p className="font-display font-bold text-[#11163F] dark:text-[#EAF3FF]">{hoverTip.name}</p>
          <p className="mt-0.5 font-mono text-[11px] font-medium" style={{ color: hoverTip.accent }}>
            {hoverTip.aqiText}
          </p>
        </div>
      )}
    </div>
  );
};
