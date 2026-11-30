import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import * as THREE from 'three';
import { Card } from '@/components/common/Card';
import { formatArea } from '@/utils/format';

interface Plot3DViewerProps {
  plotNumber: string;
  areaSqft: string | number;
  selectedPercent: number;
}

const SERIF_STYLE =
  Platform.OS === 'web'
    ? ({ fontFamily: "'Cormorant Garamond', Georgia, serif" } as any)
    : undefined;

export function Plot3DViewer({
  plotNumber,
  areaSqft,
  selectedPercent,
}: Plot3DViewerProps) {
  const clampedPct = Math.max(0, Math.min(100, selectedPercent));
  const areaNum = Number(areaSqft) || 1200;
  const sideEstimate = Math.round(Math.sqrt(areaNum));

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [autoRotate, setAutoRotate] = useState(true);
  const rotationRef = useRef({ theta: 0.75, phi: 0.78 });
  const zoomRef = useRef(1);
  const autoRotateRef = useRef(true);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  // Real Three.js WebGL 3D visualization on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || !containerRef.current) return;

    const container = containerRef.current;
    const width = container.clientWidth || 560;
    const height = 310;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#E8EFEA');

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.15);
    sun.position.set(14, 22, 12);
    sun.castShadow = true;
    scene.add(sun);

    // Plot dimensions (approx square aspect from area)
    const w = 8.4;
    const l = 6.6;

    // Surrounding terrain
    const groundGeo = new THREE.PlaneGeometry(34, 34);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#D5E5DA',
      roughness: 0.95,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);

    // Grid helper
    const grid = new THREE.GridHelper(30, 30, 0x9cb8a6, 0xc3d7ca);
    grid.position.y = -0.04;
    scene.add(grid);

    // Access road in front (+Z)
    const roadGeo = new THREE.BoxGeometry(w + 7, 0.08, 2.1);
    const roadMat = new THREE.MeshStandardMaterial({ color: '#475569' });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.set(0, 0, l / 2 + 1.45);
    road.receiveShadow = true;
    scene.add(road);

    for (let x = -w / 2 - 2.5; x <= w / 2 + 2.5; x += 1.4) {
      const dashGeo = new THREE.BoxGeometry(0.7, 0.09, 0.12);
      const dashMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(x, 0.01, l / 2 + 1.45);
      scene.add(dash);
    }

    // Plot base pad
    const plotBaseGeo = new THREE.BoxGeometry(w, 0.18, l);
    const plotBaseMat = new THREE.MeshStandardMaterial({
      color: '#B8D4C2',
      roughness: 0.8,
    });
    const plotBase = new THREE.Mesh(plotBaseGeo, plotBaseMat);
    plotBase.position.set(0, 0.09, 0);
    plotBase.receiveShadow = true;
    plotBase.castShadow = true;
    scene.add(plotBase);

    // Selected ownership slice
    if (clampedPct > 0) {
      const selW = (w * clampedPct) / 100;
      const startX = -w / 2 + selW / 2;

      const selGeo = new THREE.BoxGeometry(selW, 0.52, l - 0.08);
      const selMat = new THREE.MeshStandardMaterial({
        color: '#15382f',
        transparent: true,
        opacity: 0.85,
        roughness: 0.35,
      });
      const selMesh = new THREE.Mesh(selGeo, selMat);
      selMesh.position.set(startX, 0.34, 0);
      selMesh.castShadow = true;
      scene.add(selMesh);

      const edges = new THREE.EdgesGeometry(selGeo);
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: '#b69d68' })
      );
      line.position.copy(selMesh.position);
      scene.add(line);
    }

    // 4 Corner Boundary Pillars
    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.85, 12);
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#b69d68' });
    const corners: [number, number][] = [
      [-w / 2, -l / 2],
      [w / 2, -l / 2],
      [-w / 2, l / 2],
      [w / 2, l / 2],
    ];
    corners.forEach(([cx, cz]) => {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(cx, 0.45, cz);
      pillar.castShadow = true;
      scene.add(pillar);
    });

    // Plot boundary outline
    const outlineGeo = new THREE.BoxGeometry(w + 0.06, 0.22, l + 0.06);
    const outlineEdges = new THREE.EdgesGeometry(outlineGeo);
    const outline = new THREE.LineSegments(
      outlineEdges,
      new THREE.LineBasicMaterial({ color: '#15382f' })
    );
    outline.position.set(0, 0.11, 0);
    scene.add(outline);

    // Drag to orbit
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      setAutoRotate(false);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      rotationRef.current.theta -= dx * 0.008;
      rotationRef.current.phi = Math.max(
        0.28,
        Math.min(1.38, rotationRef.current.phi - dy * 0.008)
      );
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const domElem = renderer.domElement;
    domElem.style.cursor = 'grab';
    domElem.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (autoRotateRef.current && !isDragging) {
        rotationRef.current.theta += 0.004;
      }
      const radius = 13.5 / zoomRef.current;
      const { theta, phi } = rotationRef.current;
      camera.position.x = radius * Math.sin(phi) * Math.cos(theta);
      camera.position.y = radius * Math.cos(phi);
      camera.position.z = radius * Math.sin(phi) * Math.sin(theta);
      camera.lookAt(0, 0.2, 0);
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!containerRef.current) return;
      const nw = containerRef.current.clientWidth || 560;
      camera.aspect = nw / height;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      domElem.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [clampedPct]);

  // Native fallback HTML for iOS/Android WebView
  const nativeHtml = useMemo(
    () => `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0B3732; font-family: system-ui, sans-serif; }
  canvas { display: block; width: 100%; height: 100%; }
  .hud { position: absolute; top: 10px; left: 12px; color: #f7f8f4; font-size: 11px; background: rgba(21,79,71,0.85); padding: 6px 10px; border-radius: 6px; border: 1px solid rgba(201,130,91,0.4); }
</style>
</head>
<body>
<div class="hud">Plot #${plotNumber} • ${areaNum} sq.ft (~${sideEstimate}×${sideEstimate} ft) • Selected: ${clampedPct}%</div>
<canvas id="c"></canvas>
<script>
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  let yaw = 0.65, pitch = 0.55;
  function resize(){ canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  window.addEventListener('resize', resize); resize();
  function project(x,y,z){
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const rx=x*cy-z*sy,rz=x*sy+z*cy,ry=y*cp-rz*sp,fz=y*sp+rz*cp+4.2;
    const s=Math.min(canvas.width,canvas.height)*0.65/fz;
    return [canvas.width/2+rx*s,canvas.height/2-ry*s];
  }
  function drawPoly(pts,fill,stroke){
    ctx.beginPath(); pts.forEach((p,i)=>i===0?ctx.moveTo(p[0],p[1]):ctx.lineTo(p[0],p[1])); ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill();} if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.5;ctx.stroke();}
  }
  const pct=${clampedPct}/100;
  function render(){
    yaw+=0.003; ctx.clearRect(0,0,canvas.width,canvas.height);
    const w=1.3,d=1.0;
    const top=[[-w,0,-d],[w,0,-d],[w,0,d],[-w,0,d]].map(p=>project(...p));
    drawPoly(top,'#14532d','#22c55e');
    if(pct>0){
      const sx=-w+2*w*pct;
      const sTop=[[-w,0.08,-d],[sx,0.08,-d],[sx,0.08,d],[-w,0.08,d]].map(p=>project(...p));
      drawPoly(sTop,'rgba(201,130,91,0.75)','#c6ad78');
    }
    requestAnimationFrame(render);
  }
  render();
</script>
</body>
</html>`,
    [plotNumber, areaNum, sideEstimate, clampedPct]
  );

  return (
    <Card accent="forest" className="overflow-hidden p-0 pt-1">
      {/* Header Bar */}
      <View className="flex-row flex-wrap items-center justify-between gap-2 border-b border-[#EAE5DA] bg-white px-4 py-3">
        <View>
          <Text className="text-[9px] font-bold uppercase tracking-[1.4px] text-[#b69d68]">
            3D PARCEL VISUALIZATION
          </Text>
          <Text
            style={SERIF_STYLE}
            className="text-lg font-semibold text-[#15382f]"
          >
            Interactive 3D Plot — #{plotNumber}
          </Text>
        </View>

        {Platform.OS === 'web' && (
          <View className="flex-row items-center gap-1.5">
            <Pressable
              onPress={() =>
                setZoom((z) => Math.min(1.8, Number((z + 0.2).toFixed(1))))
              }
              className="h-7 w-7 items-center justify-center rounded border border-[#dce3da] bg-[#f7f8f4]"
            >
              <Text className="text-xs font-bold text-[#15382f]">+</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                setZoom((z) => Math.max(0.6, Number((z - 0.2).toFixed(1))))
              }
              className="h-7 w-7 items-center justify-center rounded border border-[#dce3da] bg-[#f7f8f4]"
            >
              <Text className="text-xs font-bold text-[#15382f]">−</Text>
            </Pressable>
            <Pressable
              onPress={() => setAutoRotate((r) => !r)}
              className={`rounded border px-2.5 py-1 ${
                autoRotate
                  ? 'border-[#15382f] bg-[#15382f]'
                  : 'border-[#dce3da] bg-[#f7f8f4]'
              }`}
            >
              <Text
                className={`text-[10px] font-bold uppercase tracking-wider ${
                  autoRotate ? 'text-[#f7f8f4]' : 'text-[#15382f]'
                }`}
              >
                {autoRotate ? 'Auto ↻' : 'Paused'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* 3D Canvas */}
      <View className="w-full bg-[#E8EFEA]" style={{ height: 310 }}>
        {Platform.OS === 'web' ? (
          <div
            ref={containerRef}
            style={{ width: '100%', height: 310, overflow: 'hidden' }}
          />
        ) : (
          <WebView
            originWhitelist={['*']}
            source={{ html: nativeHtml }}
            style={{ flex: 1, backgroundColor: '#0B3732' }}
          />
        )}
      </View>

      {/* Footer Legend */}
      <View className="flex-row flex-wrap items-center justify-between gap-2 border-t border-[#EAE5DA] bg-white px-4 py-2.5">
        <Text className="text-xs font-semibold text-[#5C6B62]">
          {formatArea(areaSqft)} (~{sideEstimate}×{sideEstimate} ft) • Drag to orbit 360°
        </Text>
        <Text className="text-xs font-bold text-[#15382f]">
          Selected Share: {clampedPct}%
        </Text>
      </View>
    </Card>
  );
}
