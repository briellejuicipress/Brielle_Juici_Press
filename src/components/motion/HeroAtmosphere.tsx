'use client';

import * as React from 'react';
import * as THREE from 'three';
import { shouldEnable3D } from '@/lib/motion/capabilities';

function createSoftParticleTexture(): THREE.CanvasTexture | null {
  const size = 48;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.48)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Lightweight, GPU-friendly WebGL particle mist behind the homepage product showcase.
 * Completely halts its animation loop when scrolled out of view or hidden, degrades
 * gracefully on low-power devices, and disposes all GPU resources on unmount.
 */
interface HeroAtmosphereProps {
  accentColor?: string;
  intensity?: 'off' | 'subtle' | 'balanced' | 'expressive';
}

export default function HeroAtmosphere({
  accentColor = '#a3e635',
  intensity = 'balanced',
}: HeroAtmosphereProps = {}) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;
    if (intensity === 'off' || !shouldEnable3D()) return;

    let frameId = 0;
    let inView = true;
    let destroyed = false;
    let lastDraw = 0;

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 420;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
    camera.position.set(0, 0, 9.5);

    const isMobile = window.innerWidth < 768;
    const densityMultiplier =
      intensity === 'expressive' ? 1.35 : intensity === 'subtle' ? 0.65 : 1;
    const count = Math.round((isMobile ? 28 : 54) * densityMultiplier);
    const frameIntervalMs = isMobile ? 33 : 22;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const speeds = new Float32Array(count);

    const palette = [
      new THREE.Color('#ffffff'),
      new THREE.Color(accentColor),
      new THREE.Color('#eab308'),
    ];

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 9.5;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4.2;
      speeds[i] = 0.0022 + Math.random() * 0.0038;

      const color = palette[i % 5 === 0 ? 2 : i % 2];
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const particleTex = createSoftParticleTexture();
    const particleMat = new THREE.PointsMaterial({
      size: 0.24,
      map: particleTex ?? undefined,
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(particleGeo, particleMat);
    scene.add(points);

    const ringGeo = new THREE.TorusGeometry(2.65, 0.012, 8, 56);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: intensity === 'expressive' ? 0.14 : 0.09,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI * 0.36;
    ring.rotation.y = -Math.PI * 0.12;
    scene.add(ring);

    const citrusRingGeo = new THREE.TorusGeometry(3.35, 0.009, 8, 64);
    const citrusRingMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: intensity === 'subtle' ? 0.08 : 0.15,
    });
    const citrusRing = new THREE.Mesh(citrusRingGeo, citrusRingMat);
    citrusRing.rotation.x = -Math.PI * 0.28;
    citrusRing.rotation.y = Math.PI * 0.18;
    scene.add(citrusRing);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointer.tx = (event.clientX / window.innerWidth - 0.5) * 0.5;
      pointer.ty = (event.clientY / window.innerHeight - 0.5) * 0.32;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container || destroyed) return;
      const w = container.clientWidth || 600;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize, { passive: true });

    const stopLoop = () => {
      if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
    };

    const animate = (now: number) => {
      frameId = 0;
      if (destroyed || !inView || document.hidden) return;
      frameId = requestAnimationFrame(animate);

      if (now - lastDraw < frameIntervalMs) return;
      lastDraw = now;

      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      const attr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < count; i += 1) {
        let y = attr.getY(i) + speeds[i];
        if (y > 3.4) y = -3.4;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;

      points.rotation.y = pointer.x * 0.35;
      points.rotation.x = pointer.y * 0.25;
      ring.rotation.z += 0.0022;
      ring.rotation.y = -Math.PI * 0.12 + pointer.x * 0.4;
      citrusRing.rotation.z -= 0.0016;
      citrusRing.rotation.x = -Math.PI * 0.28 + pointer.y * 0.25;

      renderer.render(scene, camera);
    };

    const startLoop = () => {
      if (destroyed || !inView || document.hidden || frameId) return;
      frameId = requestAnimationFrame(animate);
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

    const onVisibilityChange = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      destroyed = true;
      stopLoop();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    startLoop();

    return () => {
      destroyed = true;
      stopLoop();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      particleGeo.dispose();
      particleMat.dispose();
      particleTex?.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      citrusRingGeo.dispose();
      citrusRingMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [accentColor, intensity]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 opacity-85"
    />
  );
}
