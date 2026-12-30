'use client';

import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { gameRuntime, LANE_OFFSET } from '@/lib/gameState';

const EXPLOSION_PARTICLES = 48;

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale: number;
}

export function CyberDrones() {
  const droneRefs = useRef<(THREE.Group | null)[]>([]);
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const hurdleRefs = useRef<(THREE.Group | null)[]>([]);
  const particlesMeshRef = useRef<THREE.InstancedMesh>(null);

  const particles = useRef<Particle[]>(
    Array.from({ length: EXPLOSION_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 1,
      life: 0.6,
      scale: 0.15,
    }))
  );
  const particleCursor = useRef(0);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colorPurple = useMemo(() => new THREE.Color('#e879f9'), []);
  const colorCyan = useMemo(() => new THREE.Color('#22d3ee'), []);

  const materials = useMemo(
    () => ({
      hull: new THREE.MeshStandardMaterial({
        color: '#1f1e2c',
        metalness: 0.88,
        roughness: 0.25,
      }),
      eye: new THREE.MeshStandardMaterial({
        color: '#f5d0fe',
        emissive: '#e879f9',
        emissiveIntensity: 4.5,
        toneMapped: false,
      }),
      halo: new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#a855f7',
        emissiveIntensity: 3.2,
        toneMapped: false,
      }),
      hurdleFrame: new THREE.MeshStandardMaterial({
        color: '#1a1226',
        metalness: 0.78,
        roughness: 0.35,
      }),
      hurdleLaser: new THREE.MeshStandardMaterial({
        color: '#e879f9',
        emissive: '#a855f7',
        emissiveIntensity: 3.4,
        transparent: true,
        opacity: 0.85,
        toneMapped: false,
      }),
    }),
    []
  );

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const speed = gameRuntime.speed;

    // Spawn queued explosions into our particle pool
    while (gameRuntime.pendingExplosions.length > 0) {
      const ev = gameRuntime.pendingExplosions.shift()!;
      for (let k = 0; k < 14; k++) {
        const idx = particleCursor.current % EXPLOSION_PARTICLES;
        particleCursor.current += 1;
        const p = particles.current[idx];
        const a = Math.random() * Math.PI * 2;
        const up = Math.random() * 6 + 1;
        const spd = Math.random() * 9 + 3;
        p.active = true;
        p.x = ev.x;
        p.y = ev.y;
        p.z = ev.z;
        p.vx = Math.cos(a) * spd;
        p.vy = up;
        p.vz = Math.sin(a) * spd + speed * 0.3;
        p.age = 0;
        p.life = 0.45 + Math.random() * 0.35;
        p.scale = 0.14 + Math.random() * 0.22;
      }
    }

    // Update Cyber-Drones
    const lanes: (-1 | 0 | 1)[] = [-1, 0, 1];
    for (let i = 0; i < gameRuntime.drones.length; i++) {
      const d = gameRuntime.drones[i];
      const g = droneRefs.current[i];
      const ring = ringRefs.current[i];
      if (!g) continue;

      if (!d.active) {
        g.visible = false;
        d.respawnTimer -= dt;
        if (d.respawnTimer <= 0) {
          d.active = true;
          d.baseLane = lanes[Math.floor(Math.random() * 3)];
          d.x = d.baseLane * LANE_OFFSET;
          d.y = 1.7 + Math.random() * 1.45;
          d.z = -95 - Math.random() * 35;
        }
        continue;
      }

      d.z += speed * d.speedMul * dt;
      d.x = d.baseLane * LANE_OFFSET + Math.sin(t * 1.6 + d.phase) * 0.65;
      const bobY = d.y + Math.sin(t * 3.1 + d.phase) * 0.28;

      if (d.z > 8) {
        d.baseLane = lanes[Math.floor(Math.random() * 3)];
        d.z = -96 - Math.random() * 28;
      }

      g.visible = true;
      g.position.set(d.x, bobY, d.z);
      g.rotation.y = Math.sin(t * 1.8 + d.phase) * 0.35;
      if (ring) {
        ring.rotation.z = t * 4.2 + d.phase;
        ring.rotation.x = Math.PI / 2 + Math.sin(t * 2 + d.phase) * 0.2;
      }
    }

    // Update holographic street hurdles
    for (let i = 0; i < gameRuntime.hurdles.length; i++) {
      const h = gameRuntime.hurdles[i];
      const g = hurdleRefs.current[i];
      if (!g) continue;

      if (!h.active) {
        g.visible = false;
        h.respawnTimer -= dt;
        if (h.respawnTimer <= 0) {
          h.active = true;
          h.lane = lanes[Math.floor(Math.random() * 3)];
          h.x = h.lane * LANE_OFFSET;
          h.z = -105 - Math.random() * 32;
        }
        continue;
      }

      h.z += speed * dt;
      if (h.z > 10) {
        h.lane = lanes[Math.floor(Math.random() * 3)];
        h.x = h.lane * LANE_OFFSET;
        h.z = -98 - Math.random() * 34;
      }

      // Soft shield clip check if player runs straight through without jumping
      if (
        gameRuntime.started &&
        Math.abs(h.z) < 0.55 &&
        Math.abs(h.x - gameRuntime.playerX) < 1.05 &&
        gameRuntime.playerY < 0.68
      ) {
        h.active = false;
        h.respawnTimer = 4.2;
        gameRuntime.shieldFlash = 1.0;
        gameRuntime.combo = 1;
        gameRuntime.screenShake = Math.max(gameRuntime.screenShake, 0.22);
        gameRuntime.pendingExplosions.push({ x: h.x, y: 0.7, z: h.z, color: '#a855f7' });
        continue;
      }

      g.visible = true;
      g.position.set(h.x, 0, h.z);
    }

    // Update explosion particles InstancedMesh
    const mesh = particlesMeshRef.current;
    if (mesh) {
      for (let i = 0; i < EXPLOSION_PARTICLES; i++) {
        const p = particles.current[i];
        if (!p.active) {
          dummy.position.set(0, -100, 0);
          dummy.scale.set(0.001, 0.001, 0.001);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          continue;
        }
        p.vy -= 14 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const frac = 1 - p.age / p.life;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.age * 10, p.age * 8, 0);
        const s = p.scale * frac;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, i % 2 === 0 ? colorPurple : colorCyan);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Cyber-Drones pool */}
      {gameRuntime.drones.map((d, idx) => (
        <group
          key={d.id}
          ref={(el) => {
            droneRefs.current[idx] = el;
          }}
        >
          {/* Armored spherical core */}
          <mesh material={materials.hull}>
            <octahedronGeometry args={[0.42, 1]} />
          </mesh>
          {/* Glowing magenta cyclops optic facing Polo */}
          <mesh position={[0, 0, 0.36]} material={materials.eye}>
            <sphereGeometry args={[0.16, 12, 10]} />
          </mesh>
          {/* Spinning neon-purple rotor halo */}
          <mesh
            ref={(el) => {
              ringRefs.current[idx] = el;
            }}
            material={materials.halo}
          >
            <torusGeometry args={[0.68, 0.04, 8, 22]} />
          </mesh>
          {/* Side thruster fins */}
          <mesh position={[-0.52, 0.05, -0.05]} rotation={[0, 0, 0.3]} material={materials.hull}>
            <boxGeometry args={[0.32, 0.08, 0.24]} />
          </mesh>
          <mesh position={[0.52, 0.05, -0.05]} rotation={[0, 0, -0.3]} material={materials.hull}>
            <boxGeometry args={[0.32, 0.08, 0.24]} />
          </mesh>
        </group>
      ))}

      {/* Neon holographic street hurdles */}
      {gameRuntime.hurdles.map((h, idx) => (
        <group
          key={h.id}
          ref={(el) => {
            hurdleRefs.current[idx] = el;
          }}
        >
          <mesh position={[-0.86, 0.48, 0]} material={materials.hurdleFrame}>
            <boxGeometry args={[0.12, 0.96, 0.16]} />
          </mesh>
          <mesh position={[0.86, 0.48, 0]} material={materials.hurdleFrame}>
            <boxGeometry args={[0.12, 0.96, 0.16]} />
          </mesh>
          <mesh position={[0, 0.72, 0]} material={materials.hurdleLaser}>
            <boxGeometry args={[1.64, 0.12, 0.06]} />
          </mesh>
          <mesh position={[0, 0.42, 0]} material={materials.hurdleLaser}>
            <boxGeometry args={[1.64, 0.08, 0.05]} />
          </mesh>
        </group>
      ))}

      {/* Explosion particle bursts */}
      <instancedMesh ref={particlesMeshRef} args={[undefined, undefined, EXPLOSION_PARTICLES]}>
        <tetrahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color="#ffffff"
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
