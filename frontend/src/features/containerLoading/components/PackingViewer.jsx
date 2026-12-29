import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  applyCameraPreset,
  createPackingScene,
  getVehicleMetrics,
} from '../scene/packingScene.js';


function PackingViewer({ container, placements, visibleCount, view }) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    if (!container || !placements?.length || !mountRef.current) return undefined;
    setFailed(false);
    const mount = mountRef.current;
    let renderer;
    let controls;
    let bundle;
    let resizeObserver;
    let animationFrame = 0;
    let needsRender = true;
    let canceled = false;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setClearColor(0xffffff, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.className = 'cl-viewer-canvas';
      renderer.domElement.setAttribute('role', 'img');
      renderer.domElement.setAttribute('aria-label', '装柜三维预览');
      mount.appendChild(renderer.domElement);

      bundle = createPackingScene({ container, placements, mode: 'screen' });
      const vehicle = getVehicleMetrics(container);
      const camera = new THREE.PerspectiveCamera(
        38,
        1,
        Math.max(0.1, vehicle.radius / 1500),
        vehicle.radius * 30,
      );
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.09;
      controls.enablePan = true;
      controls.screenSpacePanning = true;
      const onControlChange = () => {
        needsRender = true;
      };
      controls.addEventListener('change', onControlChange);

      const applySize = () => {
        if (canceled) return;
        const width = Math.max(1, mount.clientWidth);
        const height = Math.max(1, mount.clientHeight);
        renderer.setSize(width, height, false);
        applyCameraPreset({
          camera,
          controls,
          container,
          preset: viewRef.current,
          aspect: width / height,
        });
        needsRender = true;
      };

      applySize();
      resizeObserver = new ResizeObserver(applySize);
      resizeObserver.observe(mount);
      bundle.setVisibleCount(visibleCount);
      sceneRef.current = {
        applyView(nextView) {
          applyCameraPreset({
            camera,
            controls,
            container,
            preset: nextView,
            aspect: renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight),
          });
          needsRender = true;
        },
        setVisibleCount(count) {
          bundle.setVisibleCount(count);
          needsRender = true;
        },
        requestRender() {
          needsRender = true;
        },
      };

      const animate = () => {
        if (canceled) return;
        animationFrame = window.requestAnimationFrame(animate);
        controls.update();
        if (needsRender) {
          renderer.render(bundle.scene, camera);
          needsRender = false;
        }
      };
      animate();
    } catch (error) {
      setFailed(true);
      sceneRef.current = null;
    }

    return () => {
      canceled = true;
      window.cancelAnimationFrame(animationFrame);
      resizeObserver?.disconnect();
      controls?.dispose?.();
      bundle?.dispose?.();
      renderer?.dispose?.();
      renderer?.domElement?.remove?.();
      sceneRef.current = null;
    };
  }, [container, placements]);


  useEffect(() => {
    sceneRef.current?.setVisibleCount(visibleCount);
  }, [visibleCount]);


  useEffect(() => {
    sceneRef.current?.applyView(view);
  }, [view]);


  if (failed) {
    return (
      <div className="cl-viewer-fallback">
        当前浏览器无法创建 3D 视图，请确认已开启硬件加速并使用支持 WebGL 的浏览器。
      </div>
    );
  }

  return <div ref={mountRef} className="cl-viewer-mount" />;
}


export default PackingViewer;
