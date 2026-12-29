'use client';

import * as React from 'react';
import * as THREE from 'three';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { shouldEnable3D } from '@/lib/motion/capabilities';

interface Bottle3DStageProps {
  productName: string;
  subtitle?: string;
  category?: string;
  accentHex?: string;
}

function resolveFlavorPalette(productName: string, category?: string, overrideHex?: string) {
  const key = `${productName} ${category ?? ''}`.toLowerCase();
  if (key.includes('watermelon') || key.includes('hibiscus')) {
    return { juiceHex: '#dc2626', glowHex: '#f87171', haloHex: '#84cc16' };
  }
  if (key.includes('pineapple') || key.includes('mango') || key.includes('citrus') || key.includes('golden')) {
    return { juiceHex: '#eab308', glowHex: '#facc15', haloHex: '#a3e635' };
  }
  if (key.includes('detox') || key.includes('green') || key.includes('mint') || key.includes('cucumber')) {
    return { juiceHex: '#65a30d', glowHex: '#a3e635', haloHex: '#22c55e' };
  }
  if (key.includes('soursop') || key.includes('coco') || key.includes('coconut')) {
    return { juiceHex: '#f5f5f4', glowHex: '#d6d3d1', haloHex: '#a3e635' };
  }
  return {
    juiceHex: overrideHex || '#84cc16',
    glowHex: '#a3e635',
    haloHex: '#22c55e',
  };
}

function createBrielleLabelTexture(name: string): THREE.CanvasTexture | null {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#070907';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(163, 230, 53, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, 460, 460);

  ctx.fillStyle = '#a3e635';
  ctx.font = 'bold 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('100% COLD-PRESSED', 256, 108);

  ctx.save();
  ctx.translate(256, 260);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 62px Georgia, serif';
  ctx.fillText('BRIELLE', 0, -10);
  ctx.fillStyle = '#a3e635';
  ctx.font = '600 19px Inter, system-ui, sans-serif';
  ctx.fillText('JUICI PRESS', 0, 26);
  ctx.restore();

  const shortName = name.length > 26 ? `${name.slice(0, 23)}...` : name;
  ctx.fillStyle = '#e5e5e5';
  ctx.font = '600 22px Inter, system-ui, sans-serif';
  ctx.fillText(shortName.toUpperCase(), 256, 398);

  ctx.fillStyle = '#737373';
  ctx.font = '500 16px Inter, system-ui, sans-serif';
  ctx.fillText('NO ADDED SUGAR  •  NO WATER', 256, 434);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Selective, procedural Three.js 3D juice bottle showcase with interactive drag rotation,
 * blend-accurate liquid core, fruit orb accents, automatic offscreen loop suspension,
 * and complete GPU resource disposal on unmount. Zero external network model assets required.
 */
export default function Bottle3DStage({
  productName,
  subtitle,
  category,
  accentHex,
}: Bottle3DStageProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = React.useState(true);
  const autoRotateRef = React.useRef(true);
  const resetSignalRef = React.useRef(0);
  const [unavailable, setUnavailable] = React.useState(false);

  React.useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;
    if (!shouldEnable3D()) {
      const timer = window.setTimeout(() => setUnavailable(true), 0);
      return () => window.clearTimeout(timer);
    }

    const palette = resolveFlavorPalette(productName, category, accentHex);
    let width = container.clientWidth || 360;
    let height = container.clientHeight || 340;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch {
      const timer = window.setTimeout(() => setUnavailable(true), 0);
      return () => window.clearTimeout(timer);
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 0.35, 6.2);

    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(3.2, 4.5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(palette.glowHex, 2.4, 14);
    rimLight.position.set(-2.6, 1.4, -2.5);
    scene.add(rimLight);

    const group = new THREE.Group();
    scene.add(group);

    // Bottle outer glass silhouette
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.12,
      metalness: 0.05,
      reflectivity: 0.9,
      clearcoat: 1,
    });
    const bodyGlassGeo = new THREE.CylinderGeometry(0.68, 0.72, 2.1, 36);
    const bodyGlass = new THREE.Mesh(bodyGlassGeo, glassMat);
    group.add(bodyGlass);

    const shoulderGeo = new THREE.CylinderGeometry(0.32, 0.68, 0.42, 36);
    const shoulder = new THREE.Mesh(shoulderGeo, glassMat);
    shoulder.position.y = 1.26;
    group.add(shoulder);

    // Liquid juice core
    const juiceGeo = new THREE.CylinderGeometry(0.62, 0.66, 1.96, 32);
    const juiceMat = new THREE.MeshStandardMaterial({
      color: palette.juiceHex,
      roughness: 0.28,
      metalness: 0.04,
      emissive: palette.juiceHex,
      emissiveIntensity: 0.16,
    });
    const juiceCore = new THREE.Mesh(juiceGeo, juiceMat);
    juiceCore.position.y = -0.02;
    group.add(juiceCore);

    // Minimalist white ribbed cap
    const capGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 28);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf4f4f5,
      roughness: 0.35,
      metalness: 0.05,
    });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 1.56;
    group.add(cap);

    // Front BRIELLE label
    const labelTex = createBrielleLabelTexture(productName);
    const labelGeo = new THREE.CylinderGeometry(0.695, 0.725, 1.28, 36, 1, true, -0.82, 1.64);
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex ?? undefined,
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.05,
    });
    const labelMesh = new THREE.Mesh(labelGeo, labelMat);
    labelMesh.position.y = -0.04;
    group.add(labelMesh);

    // Orbital botanical citrus droplets
    const fruitOrbs = new THREE.Group();
    const orbGeo = new THREE.SphereGeometry(0.11, 16, 16);
    const orbMat = new THREE.MeshStandardMaterial({
      color: palette.haloHex,
      emissive: palette.haloHex,
      emissiveIntensity: 0.3,
      roughness: 0.25,
    });
    const orbOffsets = [
      [1.22, -0.42, 0.38],
      [-1.18, 0.34, -0.25],
      [0.95, 0.78, -0.58],
    ];
    for (const [x, y, z] of orbOffsets) {
      const mesh = new THREE.Mesh(orbGeo, orbMat);
      mesh.position.set(x, y, z);
      fruitOrbs.add(mesh);
    }
    scene.add(fruitOrbs);

    const haloGeo = new THREE.TorusGeometry(1.18, 0.014, 12, 64);
    const haloMat = new THREE.MeshBasicMaterial({
      color: palette.haloHex,
      transparent: true,
      opacity: 0.35,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI * 0.46;
    halo.position.y = -1.16;
    scene.add(halo);

    let isDragging = false;
    let lastX = 0;
    let velocityY = 0;
    let targetRotX = 0.08;
    let lastSignal = resetSignalRef.current;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      velocityY = 0;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      velocityY = dx * 0.012;
      group.rotation.y += dx * 0.012;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });

    const onResize = () => {
      if (!container) return;
      width = container.clientWidth || 360;
      height = container.clientHeight || 340;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    window.addEventListener('resize', onResize, { passive: true });

    let frameId = 0;
    let inView = true;
    let destroyed = false;

    const stopLoop = () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
    };

    const renderFrame = (timeMs: number) => {
      frameId = 0;
      if (destroyed || !inView || document.hidden) return;
      frameId = requestAnimationFrame(renderFrame);

      if (resetSignalRef.current !== lastSignal) {
        lastSignal = resetSignalRef.current;
        group.rotation.y = 0;
        velocityY = 0;
        targetRotX = 0.08;
      }

      if (!isDragging) {
        if (Math.abs(velocityY) > 0.0004) {
          group.rotation.y += velocityY;
          velocityY *= 0.94;
        } else if (autoRotateRef.current) {
          group.rotation.y += 0.009;
        }
      }

      group.rotation.x += (targetRotX - group.rotation.x) * 0.08;
      group.position.y = Math.sin(timeMs * 0.0018) * 0.045;
      fruitOrbs.rotation.y -= 0.005;
      halo.rotation.z += 0.004;

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (destroyed || !inView || document.hidden || frameId) return;
      frameId = requestAnimationFrame(renderFrame);
    };

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              inView = entry.isIntersecting;
              if (inView) startLoop();
              else stopLoop();
            },
            { threshold: 0.05 }
          )
        : null;
    observer?.observe(container);

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    startLoop();

    return () => {
      destroyed = true;
      stopLoop();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);

      bodyGlassGeo.dispose();
      shoulderGeo.dispose();
      juiceGeo.dispose();
      capGeo.dispose();
      labelGeo.dispose();
      orbGeo.dispose();
      haloGeo.dispose();
      glassMat.dispose();
      juiceMat.dispose();
      capMat.dispose();
      labelMat.dispose();
      orbMat.dispose();
      haloMat.dispose();
      labelTex?.dispose();
      renderer.dispose();
      domEl.remove();
    };
  }, [accentHex, category, productName]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#84cc16]/25 bg-[radial-gradient(circle_at_50%_20%,#0c2011,#050806_75%)]">
      <div ref={containerRef} className="relative h-[340px] w-full cursor-grab active:cursor-grabbing">
        {unavailable && (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <p className="font-serif text-lg font-bold text-white">{productName}</p>
            <p className="mt-1 max-w-xs text-xs text-neutral-400">
              Interactive 3D showcase is disabled on reduced-motion or low-power devices.
            </p>
          </div>
        )}
      </div>

      {!unavailable && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/55 px-4 py-2.5 text-xs">
          <div>
            <p className="font-semibold text-white">{productName}</p>
            <p className="text-[11px] text-neutral-400">
              {subtitle || 'Drag to rotate 360°'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-[11px] font-semibold text-neutral-200 transition hover:border-[#84cc16]/50 hover:text-white"
            >
              {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{autoRotate ? 'Pause Spin' : 'Auto Spin'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetSignalRef.current += 1;
              }}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 text-[11px] font-semibold text-neutral-200 transition hover:border-[#84cc16]/50 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
