'use client';

import * as React from 'react';
import * as THREE from 'three';
import { shouldEnable3D } from '@/lib/motion/capabilities';

interface ProductBottleSceneProps {
  category?: string;
  productName?: string;
}

function resolveBlendAccent(category?: string, productName?: string): number {
  const haystack = `${category ?? ''} ${productName ?? ''}`.toLowerCase();
  if (haystack.includes('watermelon') || haystack.includes('beet') || haystack.includes('berry')) {
    return 0xf87171;
  }
  if (haystack.includes('tropical') || haystack.includes('sunset') || haystack.includes('mango')) {
    return 0xfb923c;
  }
  if (haystack.includes('pineapple') || haystack.includes('citrus') || haystack.includes('ginger')) {
    return 0xfacc15;
  }
  return 0xa3e635;
}

function createBubbleTexture(): THREE.CanvasTexture | null {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Lightweight interactive Three.js cold-pressed bottle & essence showcase loaded exclusively
 * when inspecting a product's Craft & Blend view. Supports gentle pointer orbit tilt,
 * automatic offscreen/hidden pausing, low-power bypass, and complete GPU cleanup.
 */
export default function ProductBottleScene({ category, productName }: ProductBottleSceneProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const container = hostRef.current;
    if (!container || typeof window === 'undefined') return;
    if (!shouldEnable3D()) return;

    let frameId = 0;
    let inView = true;
    let destroyed = false;
    let lastDraw = 0;

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 380;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        depth: true,
        stencil: false,
        powerPreference: 'low-power',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 0.1, 6.2);

    const accentHex = resolveBlendAccent(category, productName);

    const bottleGroup = new THREE.Group();
    bottleGroup.position.set(0.45, -0.05, 0);
    scene.add(bottleGroup);

    // Parametric 250ml BRIELLE bottle profile for LatteGeometry
    const profile: THREE.Vector2[] = [
      new THREE.Vector2(0.0, -1.25),
      new THREE.Vector2(0.56, -1.25),
      new THREE.Vector2(0.62, -1.16),
      new THREE.Vector2(0.62, 0.48),
      new THREE.Vector2(0.52, 0.72),
      new THREE.Vector2(0.27, 0.92),
      new THREE.Vector2(0.27, 1.15),
    ];
    const bottleGeo = new THREE.LatheGeometry(profile, 28);
    const wireGeo = new THREE.EdgesGeometry(bottleGeo, 24);
    const wireMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
    });
    const bottleOutline = new THREE.LineSegments(wireGeo, wireMat);
    bottleGroup.add(bottleOutline);

    // Translucent cold-pressed juice core inside bottle
    const coreGeo = new THREE.CylinderGeometry(0.54, 0.54, 1.58, 24);
    const coreMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.24,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = -0.34;
    bottleGroup.add(coreMesh);

    // Clean white bottle cap accent
    const capGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.24, 24);
    const capMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.5,
    });
    const capMesh = new THREE.Mesh(capGeo, capMat);
    capMesh.position.y = 1.24;
    bottleGroup.add(capMesh);

    // Subtle botanical halo ring around bottle shoulder
    const haloGeo = new THREE.TorusGeometry(1.18, 0.012, 8, 56);
    const haloMat = new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.32,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI * 0.42;
    halo.rotation.z = -0.18;
    bottleGroup.add(halo);

    // Chilled effervescent mist points inside bottle column
    const bubbleCount = 30;
    const bubblePos = new Float32Array(bubbleCount * 3);
    const bubbleSpeeds = new Float32Array(bubbleCount);
    for (let i = 0; i < bubbleCount; i += 1) {
      const angle = (i / bubbleCount) * Math.PI * 2;
      const radius = 0.14 + Math.random() * 0.36;
      bubblePos[i * 3] = Math.cos(angle) * radius;
      bubblePos[i * 3 + 1] = -1.1 + Math.random() * 1.65;
      bubblePos[i * 3 + 2] = Math.sin(angle) * radius;
      bubbleSpeeds[i] = 0.004 + Math.random() * 0.0045;
    }

    const bubbleGeo = new THREE.BufferGeometry();
    bubbleGeo.setAttribute('position', new THREE.BufferAttribute(bubblePos, 3));
    const bubbleTex = createBubbleTexture();
    const bubbleMat = new THREE.PointsMaterial({
      size: 0.11,
      map: bubbleTex ?? undefined,
      color: accentHex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const bubbles = new THREE.Points(bubbleGeo, bubbleMat);
    bottleGroup.add(bubbles);

    const pointer = { rx: 0.08, ry: -0.35, targetRx: 0.08, targetRy: -0.35 };
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      pointer.targetRy = -0.35 + nx * 0.7;
      pointer.targetRx = 0.08 + ny * 0.35;
    };
    container.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container || destroyed) return;
      const w = container.clientWidth || 380;
      const h = container.clientHeight || 380;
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

      if (now - lastDraw < 28) return;
      lastDraw = now;

      pointer.rx += (pointer.targetRx - pointer.rx) * 0.07;
      pointer.ry += (pointer.targetRy - pointer.ry) * 0.07;

      bottleGroup.rotation.x = pointer.rx;
      bottleGroup.rotation.y = pointer.ry + Math.sin(now * 0.0008) * 0.14;
      bottleGroup.position.y = -0.05 + Math.sin(now * 0.0014) * 0.05;
      halo.rotation.z += 0.003;

      const attr = bubbleGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < bubbleCount; i += 1) {
        let y = attr.getY(i) + bubbleSpeeds[i];
        if (y > 0.55) y = -1.1;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;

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

    const onVisibility = () => {
      if (document.hidden) stopLoop();
      else startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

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
      document.removeEventListener('visibilitychange', onVisibility);
      container.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      bottleGeo.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      capGeo.dispose();
      capMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      bubbleGeo.dispose();
      bubbleMat.dispose();
      bubbleTex?.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [category, productName]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-auto absolute inset-0 z-0 opacity-75"
    />
  );
}
