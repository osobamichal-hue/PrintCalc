"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ThreeMFLoader } from "three/examples/jsm/loaders/3MFLoader.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { apiUrl } from "@/lib/api";

type Props = {
  modelId: number | null;
  fileType?: string | null;
  className?: string;
};

function meshType(fileType?: string | null) {
  const type = (fileType ?? "").replace(/^\./, "").toUpperCase();
  if (type === "STL" || type === "3MF") return type;
  return null;
}

export function ModelPreview3D({ modelId, fileType, className }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const type = meshType(fileType);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || !modelId || !type) return;

    setError(null);
    let disposed = false;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf5f6f8);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 10000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(1, 1.2, 1);
    scene.add(dir);

    const pivot = new THREE.Group();
    scene.add(pivot);

    const resize = () => {
      const w = mount.clientWidth || 320;
      const h = Math.max(200, mount.clientHeight || 240);
      renderer.setSize(w, h);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    void (async () => {
      try {
        const response = await fetch(apiUrl(`/api/print-models/${modelId}/file`));
        if (!response.ok) throw new Error("Soubor modelu se nepodařilo stáhnout.");
        const buffer = await response.arrayBuffer();
        if (disposed) return;

        let object: THREE.Object3D;
        if (type === "STL") {
          const geometry = new STLLoader().parse(buffer);
          geometry.computeVertexNormals();
          object = new THREE.Mesh(
            geometry,
            new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.05, roughness: 0.7 }),
          );
        } else {
          object = new ThreeMFLoader().parse(buffer);
        }

        pivot.add(object);
        const box = new THREE.Box3().setFromObject(object);
        if (box.isEmpty()) throw new Error("Model neobsahuje geometrii.");
        const center = box.getCenter(new THREE.Vector3());
        object.position.sub(center);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 1);
        camera.near = maxDim / 100;
        camera.far = maxDim * 100;
        camera.position.set(maxDim * 1.6, maxDim * 1.1, maxDim * 1.6);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
      } catch (err) {
        if (!disposed) setError(err instanceof Error ? err.message : "Náhled se nepodařilo načíst.");
      }
    })();

    let frame = 0;
    const animate = () => {
      if (disposed) return;
      frame = requestAnimationFrame(animate);
      pivot.rotation.y += 0.004;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      renderer.dispose();
      mount.innerHTML = "";
    };
  }, [modelId, type]);

  if (!modelId) return null;

  if (!type) {
    return (
      <p className="text-xs text-muted">
        3D náhled je pro STL a 3MF (vybraný typ: {(fileType ?? "").toUpperCase() || "—"}).
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-accent-text">{error}</p>}
      <div
        ref={mountRef}
        className={className ?? "h-60 w-full overflow-hidden rounded-xl border border-line bg-page"}
      />
    </div>
  );
}
