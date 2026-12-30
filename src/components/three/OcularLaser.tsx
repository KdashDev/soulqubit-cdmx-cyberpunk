'use client';

import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { audioEngine } from '@/lib/audioEngine';
import {
  gameRuntime,
  registerDroneKill,
  registerHurdleShatter,
} from '@/lib/gameState';

const PULSE_RINGS = 5;
const SPARK_COUNT = 16;

export function OcularLaser() {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const beamGroupRef = useRef<THREE.Group>(null);
  const innerBeamRef = useRef<THREE.Mesh>(null);
  const outerBeamRef = useRef<THREE.Mesh>(null);
  const violetHaloRef = useRef<THREE.Mesh>(null);
  const muzzleFlareRef = useRef<THREE.Mesh>(null);
  const muzzleLightRef = useRef<THREE.PointLight>(null);
  const impactOrbRef = useRef<THREE.Mesh>(null);
  const impactRingRef = useRef<THREE.Mesh>(null);
  const impactLightRef = useRef<THREE.PointLight>(null);
  const pulseRingRefs = useRef<(THREE.Mesh | null)[]>([]);
  const sparksRef = useRef<THREE.InstancedMesh>(null);

  const originVec = useMemo(() => new THREE.Vector3(), []);
  const targetVec = useMemo(() => new THREE.Vector3(), []);
  const dirVec = useMemo(() => new THREE.Vector3(), []);
  const midVec = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const quat = useMemo(() => new THREE.Quaternion(), []);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndcVec = useMemo(() => new THREE.Vector2(), []);
  const aimPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 36), []);
  const planeHit = useMemo(() => new THREE.Vector3(), []);
  const tempMat = useMemo(() => new THREE.Matrix4(), []);
  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const tempScale = useMemo(() => new THREE.Vector3(), []);
  const sparkQuat = useMemo(() => new THREE.Quaternion(), []);

  const sparkDirs = useMemo(
    () =>
      Array.from({ length: SPARK_COUNT }, (_, i) => {
        const a = (i / SPARK_COUNT) * Math.PI * 2;
        const elev = (Math.sin(i * 2.7) * 0.6);
        return new THREE.Vector3(Math.cos(a), elev, Math.sin(a) * 0.8 + 0.35).normalize();
      }),
    []
  );

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const laser = gameRuntime.laser;

    laser.sfxCooldown = Math.max(0, laser.sfxCooldown - dt);

    // Optional automatic laser pulsing on drones / rhythm so it looks cinematic immediately
    if (gameRuntime.started && gameRuntime.autoLaser && !laser.sustained && !laser.active) {
      laser.autoCooldown -= dt;
      const hasCloseDrone = gameRuntime.drones.some(
        (d) => d.active && d.z < -8 && d.z > -46
      );
      if (laser.autoCooldown <= 0 && hasCloseDrone) {
        laser.active = true;
        laser.timer = 0.42;
        laser.charge = 1;
        laser.autoCooldown = 1.65 + (1 - gameRuntime.audio.energy) * 1.1;
      }
    }

    // Manage active timer
    if (laser.sustained) {
      laser.active = true;
      laser.timer = 0.16;
    } else if (laser.active) {
      laser.timer -= dt;
      if (laser.timer <= 0) {
        laser.active = false;
        laser.timer = 0;
        laser.hitActive = false;
        laser.lockedDroneId = null;
      }
    }

    // Play SFX on fire edge / sustained interval
    if (laser.active && laser.sfxCooldown <= 0) {
      audioEngine.playLaserSfx();
      laser.sfxCooldown = laser.sustained ? 0.34 : 0.42;
    }

    const vis = laser.active;
    if (groupRef.current) {
      groupRef.current.visible = vis;
    }
    if (!vis) {
      laser.charge = Math.max(0, laser.charge - dt * 6);
      return;
    }

    // Read exact world-space origin from Polo's left cybernetic eye lens
    originVec.set(
      gameRuntime.muzzleWorldPos[0],
      gameRuntime.muzzleWorldPos[1],
      gameRuntime.muzzleWorldPos[2]
    );

    // Choose target: prefer closest active drone in forward cone, else pointer aim, else straight ahead
    let bestDroneIdx = -1;
    let bestScore = Infinity;
    for (let i = 0; i < gameRuntime.drones.length; i++) {
      const d = gameRuntime.drones[i];
      if (!d.active || d.z > -3.5 || d.z < -68) continue;
      const dx = Math.abs(d.x - gameRuntime.playerX);
      const dist = Math.abs(d.z);
      if (dx < 6.2) {
        const score = dist + dx * 2.2;
        if (score < bestScore) {
          bestScore = score;
          bestDroneIdx = i;
        }
      }
    }

    laser.hitActive = false;
    laser.lockedDroneId = null;

    if (bestDroneIdx >= 0) {
      const d = gameRuntime.drones[bestDroneIdx];
      targetVec.set(d.x, d.y, d.z);
      laser.hitActive = true;
      laser.lockedDroneId = d.id;

      // Destroy drone rapidly when laser locks on
      d.active = false;
      d.respawnTimer = 2.6 + Math.random() * 1.8;
      registerDroneKill(d.x, d.y, d.z, '#e879f9');
      audioEngine.playExplosionSfx();
    } else if (gameRuntime.pointerNDC.active) {
      ndcVec.set(gameRuntime.pointerNDC.x, gameRuntime.pointerNDC.y);
      raycaster.setFromCamera(ndcVec, camera);
      if (raycaster.ray.intersectPlane(aimPlane, planeHit)) {
        targetVec.set(
          THREE.MathUtils.clamp(planeHit.x, -10, 10),
          THREE.MathUtils.clamp(planeHit.y, 0.2, 8),
          -56
        );
      } else {
        targetVec.set(originVec.x, Math.max(0.4, originVec.y - 0.15), -64);
      }
    } else {
      // Check if a low hurdle is straight ahead in the same lane
      const hurdle = gameRuntime.hurdles.find(
        (h) => h.active && h.z < -3 && h.z > -38 && Math.abs(h.x - gameRuntime.playerX) < 1.8
      );
      if (hurdle) {
        targetVec.set(hurdle.x, 0.6, hurdle.z);
        laser.hitActive = true;
        hurdle.active = false;
        hurdle.respawnTimer = 4.0;
        registerHurdleShatter(hurdle.x, 0.6, hurdle.z);
        audioEngine.playExplosionSfx();
      } else {
        targetVec.set(originVec.x * 0.9, Math.max(0.75, originVec.y - 0.1), -68);
      }
    }

    laser.origin = [originVec.x, originVec.y, originVec.z];
    laser.target = [targetVec.x, targetVec.y, targetVec.z];
    laser.hitPos = [targetVec.x, targetVec.y, targetVec.z];

    dirVec.subVectors(targetVec, originVec);
    const beamLen = Math.max(0.5, dirVec.length());
    dirVec.normalize();
    midVec.addVectors(originVec, targetVec).multiplyScalar(0.5);
    quat.setFromUnitVectors(upVec, dirVec);

    const flicker = 0.88 + Math.sin(t * 72) * 0.16;

    if (beamGroupRef.current) {
      beamGroupRef.current.position.copy(midVec);
      beamGroupRef.current.quaternion.copy(quat);
    }

    if (innerBeamRef.current) {
      innerBeamRef.current.scale.set(flicker, beamLen, flicker);
    }
    if (outerBeamRef.current) {
      outerBeamRef.current.scale.set(flicker * 1.15, beamLen, flicker * 1.15);
    }
    if (violetHaloRef.current) {
      violetHaloRef.current.scale.set(flicker * 1.25, beamLen, flicker * 1.25);
    }

    // Muzzle flare at eye lens
    if (muzzleFlareRef.current) {
      muzzleFlareRef.current.position.copy(originVec);
      const ms = (0.14 + Math.sin(t * 60) * 0.03) * flicker;
      muzzleFlareRef.current.scale.set(ms, ms, ms);
    }
    if (muzzleLightRef.current) {
      muzzleLightRef.current.position.copy(originVec);
      muzzleLightRef.current.intensity = 10 * flicker;
    }

    // Racing neon energy rings down the beam
    for (let i = 0; i < PULSE_RINGS; i++) {
      const ring = pulseRingRefs.current[i];
      if (!ring) continue;
      const frac = ((t * 5.2 + i / PULSE_RINGS) % 1);
      ring.position.copy(originVec).addScaledVector(dirVec, frac * Math.min(beamLen, 36));
      ring.quaternion.copy(quat);
      ring.rotateX(Math.PI / 2);
      const rs = 0.14 + frac * 0.34;
      ring.scale.set(rs, rs, 1);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - frac) * 0.9;
    }

    // Impact orb & spark burst
    if (impactOrbRef.current) {
      impactOrbRef.current.position.copy(targetVec);
      const os = (laser.hitActive ? 0.95 : 0.42) * flicker;
      impactOrbRef.current.scale.set(os, os, os);
    }
    if (impactRingRef.current) {
      impactRingRef.current.position.copy(targetVec);
      impactRingRef.current.lookAt(camera.position);
      const rs = (laser.hitActive ? 1.45 : 0.7) * (0.9 + (t * 6) % 0.8);
      impactRingRef.current.scale.set(rs, rs, 1);
    }
    if (impactLightRef.current) {
      impactLightRef.current.position.copy(targetVec);
      impactLightRef.current.intensity = laser.hitActive ? 14 : 5;
    }

    if (sparksRef.current) {
      for (let i = 0; i < SPARK_COUNT; i++) {
        const travel = ((t * 8.5 + i * 0.19) % 1) * (laser.hitActive ? 2.4 : 0.9);
        tempPos.copy(targetVec).addScaledVector(sparkDirs[i], travel);
        const s = (1 - travel / 2.6) * 0.14;
        tempScale.set(s, s * 2.2, s);
        tempMat.compose(tempPos, sparkQuat, tempScale);
        sparksRef.current.setMatrixAt(i, tempMat);
      }
      sparksRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      {/* Multi-layered beam aligned from eye lens to target */}
      <group ref={beamGroupRef}>
        {/* Blinding white-cyan inner core */}
        <mesh ref={innerBeamRef}>
          <cylinderGeometry args={[0.026, 0.036, 1, 10, 1, true]} />
          <meshBasicMaterial
            color="#f0f9ff"
            transparent
            opacity={0.98}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {/* Electric blue plasma sheath */}
        <mesh ref={outerBeamRef}>
          <cylinderGeometry args={[0.068, 0.11, 1, 12, 1, true]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.72}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {/* Neon purple/violet outer energy bloom */}
        <mesh ref={violetHaloRef}>
          <cylinderGeometry args={[0.14, 0.24, 1, 12, 1, true]} />
          <meshBasicMaterial
            color="#a855f7"
            transparent
            opacity={0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Muzzle starburst flare at ocular lens */}
      <mesh ref={muzzleFlareRef}>
        <sphereGeometry args={[1, 14, 12]} />
        <meshBasicMaterial
          color="#e0f2fe"
          transparent
          opacity={0.95}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight ref={muzzleLightRef} color="#38bdf8" distance={8} decay={2} intensity={0} />

      {/* Racing plasma rings */}
      {Array.from({ length: PULSE_RINGS }).map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            pulseRingRefs.current[idx] = el;
          }}
        >
          <ringGeometry args={[0.68, 1.0, 18]} />
          <meshBasicMaterial
            color={idx % 2 === 0 ? '#38bdf8' : '#e879f9'}
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Impact plasma orb + shockwave ring */}
      <mesh ref={impactOrbRef}>
        <sphereGeometry args={[0.42, 14, 12]} />
        <meshBasicMaterial
          color="#e879f9"
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={impactRingRef}>
        <ringGeometry args={[0.62, 0.85, 24]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.8}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight ref={impactLightRef} color="#e879f9" distance={16} decay={2} intensity={0} />

      {/* Impact sparks */}
      <instancedMesh ref={sparksRef} args={[undefined, undefined, SPARK_COUNT]}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial
          color="#a5f3fc"
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
