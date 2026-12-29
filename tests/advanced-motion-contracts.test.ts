import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = process.cwd();

function readFile(relPath: string): string {
  return fs.readFileSync(path.join(root, relPath), 'utf8');
}

function collectFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) results.push(full);
  }
  return results;
}

test('Three.js scenes are lazy-loaded, stop RAF offscreen, support low-power fallback, and dispose GPU resources', () => {
  const caps = readFile('src/lib/motion/capabilities.ts');
  assert.ok(caps.includes('isLowPowerDevice'));
  assert.ok(caps.includes('isSaveDataOrSlowNetwork'));
  assert.ok(caps.includes('useDeviceCapabilities'));
  assert.ok(caps.includes('saveData'));
  assert.ok(caps.includes('deviceMemory'));
  assert.ok(caps.includes('hardwareConcurrency'));
  assert.ok(caps.includes('shouldEnable3D'));

  for (const loaderPath of [
    'src/components/motion/HeroAtmosphereLoader.tsx',
    'src/components/motion/Bottle3DStageLoader.tsx',
  ]) {
    const loader = readFile(loaderPath);
    assert.ok(loader.includes('next/dynamic'), `${loaderPath} must lazy-load via next/dynamic`);
    assert.ok(loader.includes('ssr: false'), `${loaderPath} must disable SSR`);
  }

  for (const scenePath of [
    'src/components/motion/HeroAtmosphere.tsx',
    'src/components/motion/Bottle3DStage.tsx',
  ]) {
    const src = readFile(scenePath);
    assert.ok(src.includes('shouldEnable3D()'), `${scenePath} missing capability check`);
    assert.ok(src.includes('IntersectionObserver'), `${scenePath} missing offscreen pause`);
    assert.ok(src.includes('visibilitychange'), `${scenePath} missing hidden-tab pause`);
    assert.ok(src.includes('stopLoop'), `${scenePath} missing loop cancellation`);
    assert.ok(src.includes('renderer.dispose()'), `${scenePath} missing WebGL disposal`);
    assert.ok(src.includes('.dispose()'), `${scenePath} missing resource disposal`);
  }

  assert.equal(fs.existsSync(path.join(root, 'src/components/motion/ProductBottleScene.tsx')), false);
  assert.equal(fs.existsSync(path.join(root, 'src/components/motion/ProductBottleSceneLoader.tsx')), false);
});

test('Three.js is strictly excluded from admin, checkout, order, account, and login routes and never imported directly in catalog', () => {
  const zeroThreeDirs = [
    'src/app/admin',
    'src/app/checkout',
    'src/app/orders',
    'src/app/account',
    'src/app/login',
  ];
  for (const dir of zeroThreeDirs) {
    for (const file of collectFiles(path.join(root, dir))) {
      const text = fs.readFileSync(file, 'utf8');
      assert.ok(!text.includes('HeroAtmosphere'), `Unexpected 3D hero import in ${file}`);
      assert.ok(!text.includes('Bottle3DStage'), `Unexpected 3D stage import in ${file}`);
      assert.ok(!text.includes('ProductBottleScene'), `Unexpected 3D bottle import in ${file}`);
      assert.ok(!text.includes('Craft &amp; Blend') && !text.includes('Craft & Blend'), `Unexpected Craft & Blend in ${file}`);
      assert.ok(!text.includes("from 'three'"), `Unexpected direct Three.js import in ${file}`);
    }
  }

  for (const file of collectFiles(path.join(root, 'src/app/catalog'))) {
    const text = fs.readFileSync(file, 'utf8');
    assert.ok(!text.includes('HeroAtmosphere'), `Unexpected HeroAtmosphere in ${file}`);
    assert.ok(!text.includes('ProductBottleScene'), `Unexpected ProductBottleScene in ${file}`);
    assert.ok(!text.includes("from 'three'"), `Direct Three.js import forbidden in ${file}`);
    assert.ok(!text.includes('Craft &amp; Blend') && !text.includes('Craft & Blend'));
  }
});

test('GSAP timelines, visual effects suite, ResponsiveVideo, and SmoothScroll protect LCP and reduced-motion', () => {
  const gsapHero = readFile('src/components/motion/GsapHero.tsx');
  assert.ok(gsapHero.includes('gsap.context('));
  assert.ok(gsapHero.includes('ctx.revert()'));
  assert.ok(gsapHero.includes('prefersReducedMotion()'));
  assert.ok(gsapHero.includes('useMotionEngine()'));
  assert.ok(!gsapHero.includes('data-hero-showcase'));
  assert.ok(!gsapHero.includes('data-hero-badge'));

  const gsapStagger = readFile('src/components/motion/GsapStagger.tsx');
  assert.ok(gsapStagger.includes('gsap.context('));
  assert.ok(gsapStagger.includes('ctx.revert()'));
  assert.ok(gsapStagger.includes('GsapGalleryStage'));
  assert.ok(gsapStagger.includes('prefersReducedMotion()'));
  assert.ok(!gsapStagger.includes('GsapParallax'));

  for (const componentPath of [
    'src/components/motion/ImageReveal.tsx',
    'src/components/motion/DepthParallax.tsx',
    'src/components/motion/FloatingBotanicals.tsx',
    'src/components/motion/MotionSection.tsx',
    'src/components/motion/ResponsiveVideo.tsx',
    'src/components/motion/MotionEngineContext.tsx',
  ]) {
    assert.equal(fs.existsSync(path.join(root, componentPath)), true, `Missing ${componentPath}`);
  }

  const videoSrc = readFile('src/components/motion/ResponsiveVideo.tsx');
  assert.ok(videoSrc.includes('IntersectionObserver'));
  assert.ok(videoSrc.includes('visibilitychange'));
  assert.ok(videoSrc.includes('video/webm'));
  assert.ok(videoSrc.includes('video/mp4'));
  assert.ok(videoSrc.includes('poster'));

  const homePage = readFile('src/app/view.tsx');
  assert.ok(!homePage.includes('data-hero-showcase'));
  assert.ok(!homePage.includes('data-hero-badge'));
  assert.ok(!homePage.includes('GsapParallax'));
  assert.ok(!readFile('src/app/page.tsx').includes('HeroAtmosphere'));
});

test('ReactBits, CountUp, CursorGlow, and SmoothScroll stop idle RAF loops cleanly', () => {
  const blurText = readFile('src/components/motion/BlurText.tsx');
  assert.ok(blurText.includes('prefersReducedMotion()'));
  assert.ok(blurText.includes('IntersectionObserver'));

  const borderBeam = readFile('src/components/motion/BorderBeam.tsx');
  assert.ok(borderBeam.includes('prefersReducedMotion()'));
  assert.ok(borderBeam.includes('isLowPowerDevice()'));
  assert.ok(borderBeam.includes('IntersectionObserver'));

  const countUp = readFile('src/components/motion/CountUp.tsx');
  assert.ok(countUp.includes('node.textContent = formatNumber'));

  const cursorGlow = readFile('src/components/motion/CursorGlow.tsx');
  assert.ok(cursorGlow.includes('settled'));
  assert.ok(cursorGlow.includes('visibilitychange'));

  const smoothScroll = readFile('src/components/motion/SmoothScroll.tsx');
  assert.ok(smoothScroll.includes('autoRaf: false'));
  assert.ok(smoothScroll.includes('wakeLoop'));
  assert.ok(smoothScroll.includes('stopLoop'));
  assert.ok(smoothScroll.includes('canUseSmoothDesktopScroll'));
});
