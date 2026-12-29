import * as THREE from 'three';


const SCREEN_BOX_GEOMETRY = new THREE.BoxGeometry(1, 1, 1);


const clamp = (value, min, max) => Math.min(max, Math.max(min, value));


export const getTruckMetrics = (container) => {
  const width = Number(container.width);
  const length = Number(container.length);
  const height = Number(container.height);
  const cabWidth = Math.max(36, Math.min(width * 0.92, width - 8));
  const cabLength = Math.max(
    70,
    Math.min(220, cabWidth * 0.92, length * 0.35),
  );
  const cabHeight = Math.max(80, Math.min(height + 12, Math.max(height * 0.88, 160)));
  const gap = clamp(width * 0.055, 8, 20);
  const wheelRadius = clamp(height * 0.18, 16, 48);
  const wheelWidth = clamp(width * 0.105, 12, 28);
  return {
    width,
    length,
    height,
    cabWidth,
    cabLength,
    cabHeight,
    gap,
    wheelRadius,
    wheelWidth,
  };
};


export const getVehicleMetrics = (container) => {
  const truck = getTruckMetrics(container);
  const halfX = Math.max(truck.width, truck.cabWidth) / 2 + 22;
  const yMin = -truck.wheelRadius * 2 - 12;
  const yMax = Math.max(truck.height, truck.cabHeight) + 18;
  const zMin = -truck.length / 2 - truck.gap - truck.cabLength - 12;
  const zMax = truck.length / 2 + 12;
  return {
    center: new THREE.Vector3(0, (yMin + yMax) / 2, (zMin + zMax) / 2),
    radius: 0.5 * Math.hypot(halfX * 2, yMax - yMin, zMax - zMin),
    bounds: {
      minX: -halfX,
      maxX: halfX,
      minY: yMin,
      maxY: yMax,
      minZ: zMin,
      maxZ: zMax,
    },
    ...truck,
  };
};


export const getDoorViewMetrics = (container) => {
  const width = Number(container.width);
  const length = Number(container.length);
  const height = Number(container.height);
  return {
    center: new THREE.Vector3(0, height / 2, 0),
    radius: 0.5 * Math.hypot(width, height, length),
    bounds: {
      minX: -width / 2,
      maxX: width / 2,
      minY: 0,
      maxY: height,
      minZ: -length / 2,
      maxZ: length / 2,
    },
  };
};


const fitBoundsDistance = ({
  camera,
  bounds,
  target,
  direction,
  up,
  margin = 1.05,
}) => {
  const forward = direction.clone().negate();
  const right = new THREE.Vector3().crossVectors(forward, up);
  if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
  right.normalize();
  const cameraUp = new THREE.Vector3().crossVectors(right, forward).normalize();
  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const horizontalFov = 2 * Math.atan(Math.tan(verticalFov / 2) * (camera.aspect || 1));
  const tanVertical = Math.tan(verticalFov / 2);
  const tanHorizontal = Math.tan(horizontalFov / 2);
  let distance = 0;
  [bounds.minX, bounds.maxX].forEach((x) => {
    [bounds.minY, bounds.maxY].forEach((y) => {
      [bounds.minZ, bounds.maxZ].forEach((z) => {
        const relative = new THREE.Vector3(x, y, z).sub(target);
        const horizontal = Math.abs(relative.dot(right)) / tanHorizontal;
        const vertical = Math.abs(relative.dot(cameraUp)) / tanVertical;
        const depth = relative.dot(direction);
        distance = Math.max(distance, depth + Math.max(horizontal, vertical));
      });
    });
  });
  return Math.max(distance, 1) * margin;
};


export const applyCameraPreset = ({
  camera,
  controls = null,
  container,
  preset = 'iso',
  aspect = camera.aspect,
}) => {
  camera.aspect = aspect || 1;
  const vehicle = getVehicleMetrics(container);
  const door = getDoorViewMetrics(container);
  const isDoor = preset === 'door';
  const metrics = isDoor ? door : vehicle;

  const directions = {
    iso: new THREE.Vector3(0.82, 0.58, 1),
    top: new THREE.Vector3(0, 1, 0.001),
    side: new THREE.Vector3(1, 0.2, 0.14),
    door: new THREE.Vector3(0, 0.2, 1),
  };
  const direction = (directions[preset] || directions.iso).clone().normalize();
  const up = new THREE.Vector3(0, preset === 'top' ? 0 : 1, preset === 'top' ? -1 : 0);
  camera.up.copy(up);
  const distance = fitBoundsDistance({
    camera,
    bounds: metrics.bounds,
    target: metrics.center,
    direction,
    up,
    margin: isDoor ? 1.04 : 1.05,
  });
  camera.position.copy(metrics.center).addScaledVector(direction, distance);
  camera.lookAt(metrics.center);
  camera.near = Math.max(0.1, metrics.radius / 1500);
  camera.far = metrics.radius * 30;
  camera.updateProjectionMatrix();
  if (controls) {
    controls.target.copy(metrics.center);
    controls.minDistance = metrics.radius * 0.28;
    controls.maxDistance = metrics.radius * 7;
    controls.update();
  }
  return metrics;
};


const makeMaterials = (mode) => {
  if (mode === 'print') {
    return {
      floor: new THREE.MeshBasicMaterial({ color: 0xe3e9f1, transparent: true, opacity: 0.78 }),
      back: new THREE.MeshBasicMaterial({ color: 0xc4d0df, transparent: true, opacity: 0.28 }),
      wall: new THREE.MeshBasicMaterial({
        color: 0xaebed1, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide,
      }),
      roof: new THREE.MeshBasicMaterial({
        color: 0xaebed1, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide,
      }),
      frame: new THREE.MeshBasicMaterial({ color: 0x8fa3bb, transparent: true, opacity: 0.68 }),
      chassis: new THREE.MeshBasicMaterial({ color: 0x9eafc2, transparent: true, opacity: 0.28 }),
      cab: new THREE.MeshBasicMaterial({ color: 0xdce5ef, transparent: true, opacity: 0.22 }),
      accent: new THREE.MeshBasicMaterial({ color: 0x7a90aa, transparent: true, opacity: 0.38 }),
      glass: new THREE.MeshBasicMaterial({ color: 0x6d839c, transparent: true, opacity: 0.2 }),
      tire: new THREE.MeshBasicMaterial({ color: 0x8494a8, transparent: true, opacity: 0.22 }),
      hub: new THREE.MeshBasicMaterial({ color: 0xaab8c9, transparent: true, opacity: 0.3 }),
    };
  }
  return {
    floor: new THREE.MeshLambertMaterial({ color: 0xaebccd }),
    back: new THREE.MeshLambertMaterial({ color: 0x5f7896 }),
    wall: new THREE.MeshLambertMaterial({
      color: 0x8da6c1, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide,
    }),
    roof: new THREE.MeshLambertMaterial({
      color: 0x8da6c1, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide,
    }),
    frame: new THREE.MeshLambertMaterial({ color: 0x48617e }),
    chassis: new THREE.MeshLambertMaterial({ color: 0x37495f }),
    cab: new THREE.MeshLambertMaterial({ color: 0xeef2f7 }),
    accent: new THREE.MeshLambertMaterial({ color: 0x4f83ad }),
    glass: new THREE.MeshLambertMaterial({ color: 0x263d54 }),
    tire: new THREE.MeshLambertMaterial({ color: 0x252c35 }),
    hub: new THREE.MeshLambertMaterial({ color: 0xc7d1dd }),
  };
};


const addBox = (parent, size, position, material) => {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(size[0], size[1], size[2]),
    material,
  );
  mesh.position.set(position[0], position[1], position[2]);
  parent.add(mesh);
  return mesh;
};


const buildVehicle = ({ parent, container, materials }) => {
  const truck = getTruckMetrics(container);
  const { width: W, length: L, height: H } = truck;
  const vehicle = new THREE.Group();
  vehicle.name = 'truck-and-container';
  parent.add(vehicle);

  // Container body is centred on the origin; its open door faces +Z.
  addBox(vehicle, [W + 6, 4, L + 6], [0, -2, 0], materials.floor);
  addBox(vehicle, [W + 6, H + 4, 4], [0, H / 2, -L / 2 - 2], materials.back);
  addBox(vehicle, [4, H, L], [-(W / 2 + 2), H / 2, 0], materials.wall);
  addBox(vehicle, [4, H, L], [W / 2 + 2, H / 2, 0], materials.wall);
  addBox(vehicle, [W + 6, 2, L], [0, H + 1, 0], materials.roof);
  addBox(vehicle, [6, H + 6, 6], [-(W / 2 + 2), H / 2, L / 2 + 1], materials.frame);
  addBox(vehicle, [6, H + 6, 6], [W / 2 + 2, H / 2, L / 2 + 1], materials.frame);
  addBox(vehicle, [W + 8, 6, 6], [0, H + 3, L / 2 + 1], materials.frame);
  addBox(vehicle, [W + 8, 6, 6], [0, 3, L / 2 + 1], materials.frame);

  const cabFront = -L / 2 - truck.gap - truck.cabLength;
  const cabCenterZ = cabFront + truck.cabLength / 2;
  addBox(
    vehicle,
    [truck.cabWidth, truck.cabHeight, truck.cabLength],
    [0, truck.cabHeight / 2 - truck.wheelRadius * 0.1, cabCenterZ],
    materials.cab,
  );
  addBox(
    vehicle,
    [truck.cabWidth + 2, truck.cabHeight * 0.15, truck.cabLength + 2],
    [0, truck.cabHeight * 0.28, cabCenterZ],
    materials.accent,
  );
  addBox(
    vehicle,
    [truck.cabWidth * 0.72, truck.cabHeight * 0.2, 4],
    [0, truck.cabHeight * 0.72, cabFront - 2],
    materials.glass,
  );
  [1, -1].forEach((side) => {
    addBox(
      vehicle,
      [4, truck.cabHeight * 0.22, truck.cabLength * 0.42],
      [side * (truck.cabWidth / 2 + 2), truck.cabHeight * 0.7, cabCenterZ + truck.cabLength * 0.1],
      materials.glass,
    );
  });
  addBox(
    vehicle,
    [truck.cabWidth * 0.94, truck.cabHeight * 0.08, truck.cabLength * 0.8],
    [0, truck.cabHeight * 0.97, cabCenterZ + truck.cabLength * 0.04],
    materials.accent,
  );

  const chassisLength = L + truck.gap + truck.cabLength;
  [-1, 1].forEach((side) => {
    addBox(
      vehicle,
      [10, 12, chassisLength],
      [side * W * 0.27, -12, -truck.gap / 2 - truck.cabLength / 2],
      materials.chassis,
    );
  });

  const wheelZPositions = [
    -L / 2 - truck.gap - truck.cabLength * 0.45,
    L / 2 - Math.min(240, L * 0.18),
  ];
  if (L > 500) wheelZPositions.push(L / 2 - Math.min(380, L * 0.3));
  const tireGeometry = new THREE.CylinderGeometry(
    truck.wheelRadius,
    truck.wheelRadius,
    truck.wheelWidth,
    24,
  );
  const hubGeometry = new THREE.CylinderGeometry(
    truck.wheelRadius * 0.46,
    truck.wheelRadius * 0.46,
    truck.wheelWidth + 2,
    20,
  );
  const wheelX = W / 2 - truck.wheelWidth * 0.82;
  wheelZPositions.forEach((z) => {
    [-1, 1].forEach((side) => {
      const tire = new THREE.Mesh(tireGeometry, materials.tire);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(side * wheelX, -truck.wheelRadius, z);
      vehicle.add(tire);
      const hub = new THREE.Mesh(hubGeometry, materials.hub);
      hub.rotation.z = Math.PI / 2;
      hub.position.copy(tire.position);
      vehicle.add(hub);
    });
  });
};


const boxPosition = (placement, container) => new THREE.Vector3(
  placement.x + placement.width / 2 - container.width / 2,
  placement.z + placement.height / 2,
  placement.y + placement.depth / 2 - container.length / 2,
);


const buildCargo = ({ parent, container, placements, materials }) => {
  const cargo = new THREE.Group();
  cargo.name = 'cargo';
  parent.add(cargo);
  const screenMaterials = new Map();
  const printMaterials = new Map();
  const printEdges = new Map();
  let screenEdgeGeometry = null;
  let screenEdgeMaterial = null;
  if (materials.mode !== 'print') {
    screenEdgeGeometry = new THREE.EdgesGeometry(SCREEN_BOX_GEOMETRY);
    screenEdgeMaterial = new THREE.LineBasicMaterial({
      color: 0x263a53,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
  }
  const boxes = [];
  const highlightMaterial = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    wireframe: true,
    transparent: true,
    opacity: 0.98,
    depthTest: false,
  });
  const highlight = new THREE.Mesh(SCREEN_BOX_GEOMETRY, highlightMaterial);
  highlight.visible = false;
  highlight.renderOrder = 30;
  parent.add(highlight);

  placements.forEach((placement) => {
    const position = boxPosition(placement, container);
    if (materials.mode !== 'print') {
      const colorKey = String(placement.color || '#4e8fcc').toLowerCase();
      if (!screenMaterials.has(colorKey)) {
        const color = new THREE.Color(colorKey);
        screenMaterials.set(colorKey, new THREE.MeshLambertMaterial({
          color,
          emissive: color.clone().multiplyScalar(0.08),
        }));
      }
      const mesh = new THREE.Mesh(SCREEN_BOX_GEOMETRY, screenMaterials.get(colorKey));
      mesh.position.copy(position);
      mesh.scale.set(placement.width, placement.height, placement.depth);
      mesh.renderOrder = 2;
      cargo.add(mesh);
      const outline = new THREE.LineSegments(screenEdgeGeometry, screenEdgeMaterial);
      outline.position.copy(position);
      outline.scale.copy(mesh.scale);
      outline.renderOrder = 3;
      cargo.add(outline);
      boxes.push({ object: mesh, line: outline, placement });
      return;
    }

    const colorKey = String(placement.color || '#4e8fcc').toLowerCase();
    if (!printMaterials.has(colorKey)) {
      const color = new THREE.Color(colorKey);
      printMaterials.set(colorKey, new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      const edgeColor = color.clone().multiplyScalar(0.68);
      printEdges.set(colorKey, new THREE.LineDashedMaterial({
        color: edgeColor,
        transparent: true,
        opacity: 0.95,
        dashSize: clamp(Math.min(placement.width, placement.height, placement.depth) * 0.09, 1.2, 6),
        gapSize: clamp(Math.min(placement.width, placement.height, placement.depth) * 0.06, 0.8, 4),
      }));
    }
    const geometry = new THREE.BoxGeometry(
      placement.width,
      placement.height,
      placement.depth,
    );
    const mesh = new THREE.Mesh(geometry, printMaterials.get(colorKey));
    mesh.position.copy(position);
    cargo.add(mesh);
    const edgeGeometry = new THREE.EdgesGeometry(geometry);
    const line = new THREE.LineSegments(edgeGeometry, printEdges.get(colorKey));
    line.position.copy(position);
    line.computeLineDistances();
    line.renderOrder = 5;
    cargo.add(line);
    boxes.push({ object: mesh, line, placement });
  });

  return {
    boxes,
    highlight,
    setVisibleCount(count) {
      const visibleCount = Math.max(0, Math.min(placements.length, Number(count) || 0));
      boxes.forEach(({ object, line, placement }) => {
        const visible = placement.loadOrder <= visibleCount;
        object.visible = visible;
        if (line) line.visible = visible;
      });
      if (materials.mode !== 'print' && visibleCount > 0) {
        const current = boxes[visibleCount - 1].placement;
        highlight.visible = true;
        highlight.position.copy(boxPosition(current, container));
        highlight.scale.set(
          current.width * 1.006,
          current.height * 1.006,
          current.depth * 1.006,
        );
      } else {
        highlight.visible = false;
      }
    },
  };
};


export const createPackingScene = ({ container, placements, mode = 'screen' }) => {
  const scene = new THREE.Scene();
  const materialSet = makeMaterials(mode);
  materialSet.mode = mode;
  buildVehicle({ parent: scene, container, materials: materialSet });
  const cargo = buildCargo({
    parent: scene,
    container,
    placements: placements.slice().sort((a, b) => a.loadOrder - b.loadOrder),
    materials: materialSet,
  });
  cargo.setVisibleCount(placements.length);

  if (mode !== 'print') {
    const hemisphere = new THREE.HemisphereLight(0xffffff, 0x738296, 1.25);
    scene.add(hemisphere);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(
      container.width * 0.85,
      container.height * 2.1,
      container.length * 0.55,
    );
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xdce9ff, 0.8);
    fillLight.position.set(
      -container.width,
      container.height * 0.7,
      -container.length * 0.5,
    );
    scene.add(fillLight);
  }

  return {
    scene,
    setVisibleCount: cargo.setVisibleCount,
    dispose() {
      const geometries = new Set();
      const materials = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (Array.isArray(object.material)) {
          object.material.forEach((material) => materials.add(material));
        } else if (object.material) {
          materials.add(object.material);
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
    },
  };
};


export const renderPackingSnapshot = ({ container, placements, width = 1600, height = 1000 }) => {
  const bundle = createPackingScene({ container, placements, mode: 'print' });
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0xffffff, 0);
  const camera = new THREE.PerspectiveCamera(36, width / height, 1, 20000);
  applyCameraPreset({ camera, container, preset: 'iso', aspect: width / height });
  renderer.render(bundle.scene, camera);
  const dataUrl = canvas.toDataURL('image/png');
  bundle.dispose();
  renderer.dispose();
  return dataUrl;
};
