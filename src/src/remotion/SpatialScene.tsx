import React from 'react';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (u: number) => u * u * (3 - 2 * u);

const CameraRig: React.FC<{ pos: [number, number, number]; target: [number, number, number] }> = ({ pos, target }) => {
  const { camera } = useThree();
  camera.position.set(pos[0], pos[1], pos[2]);
  camera.lookAt(target[0], target[1], target[2]);
  return null;
};

const ShermanTank3D: React.FC<{
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  color?: string;
}> = ({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, color = '#61796F' }) => (
  <group position={position} rotation={rotation} scale={scale}>
    {/* Treads */}
    <mesh position={[-0.75, 0.25, 0]}>
      <boxGeometry args={[0.35, 0.45, 2.2]} />
      <meshStandardMaterial color="#182B31" flatShading />
    </mesh>
    <mesh position={[0.75, 0.25, 0]}>
      <boxGeometry args={[0.35, 0.45, 2.2]} />
      <meshStandardMaterial color="#182B31" flatShading />
    </mesh>
    {/* Hull */}
    <mesh position={[0, 0.55, 0]}>
      <boxGeometry args={[1.35, 0.55, 2.0]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
    {/* Turret */}
    <mesh position={[0, 1.0, -0.1]}>
      <cylinderGeometry args={[0.48, 0.56, 0.45, 8]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
    {/* Barrel */}
    <mesh position={[0, 1.02, 0.85]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.07, 0.08, 1.35, 8]} />
      <meshStandardMaterial color="#182B31" flatShading />
    </mesh>
  </group>
);

const Soldier3D: React.FC<{
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  armsUp?: boolean;
  headBob?: number;
}> = ({ position = [0, 0, 0], rotation = [0, 0, 0], scale = 1, armsUp = false, headBob = 0 }) => (
  <group position={position} rotation={rotation} scale={scale}>
    {/* Legs */}
    <mesh position={[-0.16, 0.45, 0]}>
      <cylinderGeometry args={[0.1, 0.11, 0.9, 8]} />
      <meshStandardMaterial color="#4D5D53" flatShading />
    </mesh>
    <mesh position={[0.16, 0.45, 0]}>
      <cylinderGeometry args={[0.1, 0.11, 0.9, 8]} />
      <meshStandardMaterial color="#4D5D53" flatShading />
    </mesh>
    {/* Torso */}
    <mesh position={[0, 1.2, 0]}>
      <boxGeometry args={[0.56, 0.72, 0.34]} />
      <meshStandardMaterial color="#61796F" flatShading />
    </mesh>
    {/* Red Scarf */}
    <mesh position={[0, 1.58, 0.04]}>
      <torusGeometry args={[0.2, 0.06, 6, 12]} />
      <meshStandardMaterial color="#963F35" flatShading />
    </mesh>
    {/* Arms */}
    <mesh
      position={[-0.38, armsUp ? 1.85 : 1.18, 0]}
      rotation={[0, 0, armsUp ? 0.15 : 0.25]}
    >
      <cylinderGeometry args={[0.08, 0.08, 0.72, 8]} />
      <meshStandardMaterial color="#61796F" flatShading />
    </mesh>
    <mesh
      position={[0.38, armsUp ? 1.85 : 1.18, 0]}
      rotation={[0, 0, armsUp ? -0.15 : -0.25]}
    >
      <cylinderGeometry args={[0.08, 0.08, 0.72, 8]} />
      <meshStandardMaterial color="#61796F" flatShading />
    </mesh>
    {/* Head & Helmet */}
    <group position={[0, 1.82 + headBob, 0]} rotation={[0, headBob * 2, 0]}>
      <mesh>
        <sphereGeometry args={[0.22, 10, 10]} />
        <meshStandardMaterial color="#E5B89B" flatShading />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <sphereGeometry args={[0.26, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color="#3A4A42" flatShading />
      </mesh>
    </group>
  </group>
);

const PineTree3D: React.FC<{ position: [number, number, number]; scale?: number }> = ({ position, scale = 1 }) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 0.45, 0]}>
      <cylinderGeometry args={[0.12, 0.18, 0.9, 6]} />
      <meshStandardMaterial color="#5C4033" flatShading />
    </mesh>
    <mesh position={[0, 1.3, 0]}>
      <coneGeometry args={[0.75, 1.5, 7]} />
      <meshStandardMaterial color="#2D4A3E" flatShading />
    </mesh>
    <mesh position={[0, 2.05, 0]}>
      <coneGeometry args={[0.55, 1.2, 7]} />
      <meshStandardMaterial color="#3C5E50" flatShading />
    </mesh>
  </group>
);

export const SpatialScene: React.FC<{ project: any; width: number; height: number }> = ({ project, width, height }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;

  const shots = project?.shots || [];
  const shot = shots.find((s: any) => frame >= s.start && frame < s.end) ?? shots[0];
  const localFrame = shot ? frame - shot.start : frame;
  const span = shot ? Math.max(1, shot.end - shot.start) : 1;
  const u = smoothstep(clamp01(localFrame / span));

  const cam = shot?.camera3D ?? {
    posStart: [0, 2.2, 5.8],
    posEnd: [1.0, 2.5, 5.2],
    targetStart: [0, 1.0, 0],
    targetEnd: [0, 1.0, 0],
  };

  const pos: [number, number, number] = [
    interpolate(u, [0, 1], [cam.posStart[0], cam.posEnd[0]]),
    interpolate(u, [0, 1], [cam.posStart[1], cam.posEnd[1]]),
    interpolate(u, [0, 1], [cam.posStart[2], cam.posEnd[2]]),
  ];
  const target: [number, number, number] = [
    interpolate(u, [0, 1], [cam.targetStart[0], cam.targetEnd[0]]),
    interpolate(u, [0, 1], [cam.targetStart[1], cam.targetEnd[1]]),
    interpolate(u, [0, 1], [cam.targetStart[2], cam.targetEnd[2]]),
  ];

  const isNight = Boolean(shot?.night);
  const bg = isNight ? '#182B31' : '#F4E9D5';
  const plinthColor = isNight ? '#2B403B' : '#D6B67F';
  const sceneType = shot?.sceneType || 'default';

  return (
    <ThreeCanvas width={width} height={height}>
      <color attach="background" args={[bg]} />
      <fog attach="fog" args={[bg, 8, 22]} />
      <ambientLight intensity={isNight ? 0.55 : 0.9} />
      <directionalLight position={[5, 9, 6]} intensity={isNight ? 0.9 : 1.3} color={isNight ? '#CFE3E8' : '#FFF7E6'} />
      {isNight && <pointLight position={[-3, 5, -4]} intensity={1.2} color="#D6B67F" />}
      <CameraRig pos={pos} target={target} />

      {/* Base Diorama Plinth */}
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[5.5, 5.9, 0.4, 16]} />
        <meshStandardMaterial color={plinthColor} flatShading />
      </mesh>

      {isNight && (
        <mesh position={[-3.2, 5.5, -5.5]}>
          <sphereGeometry args={[0.75, 14, 14]} />
          <meshStandardMaterial color="#F4E9D5" emissive="#D6B67F" emissiveIntensity={0.65} />
        </mesh>
      )}

      {sceneType === 'tank-lift' && (
        <group>
          <Soldier3D position={[0, 0, 0]} armsUp headBob={0.03 * Math.sin(time * 3)} />
          <ShermanTank3D
            position={[0, 2.15 + 0.18 * Math.sin(time * 2.5), 0]}
            rotation={[0.04 * Math.sin(time * 2), 0.25, 0]}
            scale={1.05}
          />
        </group>
      )}

      {sceneType === 'soldier-blueprint' && (
        <group>
          <Soldier3D position={[-0.35, 0, 0]} rotation={[0, 0.35, 0]} headBob={0.03 * Math.sin(time * 2.6)} />
          <mesh position={[0.55, 1.35 + 0.05 * Math.sin(time * 3), 0.35]} rotation={[0.3, 0.2, 0.6]}>
            <cylinderGeometry args={[0.14, 0.14, 1.1, 12]} />
            <meshStandardMaterial color="#2E5A88" flatShading />
          </mesh>
        </group>
      )}

      {sceneType === 'workbench' && (
        <group>
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[3.8, 0.22, 2.0]} />
            <meshStandardMaterial color="#8B5A2B" flatShading />
          </mesh>
          {/* Paint can */}
          <mesh position={[-1.0, 1.05, -0.2]}>
            <cylinderGeometry args={[0.32, 0.32, 0.58, 12]} />
            <meshStandardMaterial color="#61796F" flatShading />
          </mesh>
          {/* Morse key */}
          <mesh position={[0.85, 0.86, 0.25]}>
            <boxGeometry args={[0.75, 0.16, 0.4]} />
            <meshStandardMaterial color="#D6B67F" flatShading />
          </mesh>
          <mesh position={[0.85, 1.02 + 0.04 * Math.sin(time * 12), 0.25]}>
            <boxGeometry args={[0.55, 0.08, 0.12]} />
            <meshStandardMaterial color="#182B31" flatShading />
          </mesh>
        </group>
      )}

      {sceneType === 'tactical-map' && (
        <group>
          <mesh position={[0, 0.5, 0]}>
            <boxGeometry args={[4.4, 0.25, 3.2]} />
            <meshStandardMaterial color="#E6D5B8" flatShading />
          </mesh>
          {/* River strip */}
          <mesh position={[0, 0.64, 0]} rotation={[0, 0.25, 0]}>
            <boxGeometry args={[0.55, 0.04, 3.1]} />
            <meshStandardMaterial color="#4B7F8C" flatShading />
          </mesh>
          <ShermanTank3D position={[-1.2, 0.65, -0.6]} scale={0.35} rotation={[0, 0.9, 0]} />
          <ShermanTank3D position={[-1.0, 0.65, 0.6]} scale={0.35} rotation={[0, 1.2, 0]} />
          <ShermanTank3D position={[1.1, 0.65, 0.1]} scale={0.35} rotation={[0, -1.4, 0]} color="#963F35" />
        </group>
      )}

      {sceneType === 'night-pump' && (
        <group>
          <PineTree3D position={[-2.6, 0, -1.8]} scale={1.1} />
          <PineTree3D position={[2.5, 0, -2.0]} scale={1.25} />
          <Soldier3D position={[-1.15, 0, 0.3]} rotation={[0, 0.9, 0]} />
          {/* Pump */}
          <mesh position={[-0.6, 0.45 + 0.12 * Math.abs(Math.sin(time * 4)), 0.3]}>
            <cylinderGeometry args={[0.08, 0.1, 0.75, 8]} />
            <meshStandardMaterial color="#D6B67F" flatShading />
          </mesh>
          <ShermanTank3D
            position={[0.75, 0, 0]}
            rotation={[0, -0.5, 0]}
            scale={0.85 + 0.15 * smoothstep(u)}
          />
        </group>
      )}

      {sceneType === 'recon-plane' && (
        <group>
          <PineTree3D position={[-2.2, 0, 0.8]} scale={1.2} />
          <PineTree3D position={[2.0, 0, -0.5]} scale={1.3} />
          <PineTree3D position={[0.2, 0, -2.2]} scale={1.1} />
          <group
            position={[interpolate(u, [0, 1], [-2.8, 2.8]), 3.1 + 0.15 * Math.sin(time * 3), interpolate(u, [0, 1], [-1.5, 1.2])]}
            rotation={[0.08, 0.9, -0.15]}
          >
            {/* Fuselage */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.16, 0.1, 1.8, 8]} />
              <meshStandardMaterial color="#61796F" flatShading />
            </mesh>
            {/* Wings */}
            <mesh>
              <boxGeometry args={[2.6, 0.06, 0.45]} />
              <meshStandardMaterial color="#D6B67F" flatShading />
            </mesh>
          </group>
        </group>
      )}

      {sceneType === 'sound-truck' && (
        <group>
          <PineTree3D position={[-2.7, 0, -1.5]} scale={1.1} />
          <PineTree3D position={[2.7, 0, -1.6]} scale={1.0} />
          {/* Truck body */}
          <mesh position={[0, 0.65, 0]}>
            <boxGeometry args={[1.5, 0.8, 2.6]} />
            <meshStandardMaterial color="#61796F" flatShading />
          </mesh>
          <mesh position={[0, 1.2, 0.65]}>
            <boxGeometry args={[1.35, 0.65, 0.9]} />
            <meshStandardMaterial color="#4D5D53" flatShading />
          </mesh>
          {/* Twin Megaphones */}
          <mesh position={[-0.35, 1.75, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.28, 0.65, 10]} />
            <meshStandardMaterial color="#D6B67F" flatShading />
          </mesh>
          <mesh position={[0.35, 1.75, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[0.28, 0.65, 10]} />
            <meshStandardMaterial color="#D6B67F" flatShading />
          </mesh>
          {/* Sound Wave Rings */}
          {[0, 1, 2].map((idx) => {
            const waveProg = ((time * 1.4 + idx * 0.33) % 1);
            return (
              <mesh key={idx} position={[0, 1.85, 0.8 + waveProg * 2.4]} scale={0.6 + waveProg * 1.6}>
                <torusGeometry args={[0.6, 0.04, 6, 20]} />
                <meshStandardMaterial color="#963F35" emissive="#963F35" emissiveIntensity={0.4} />
              </mesh>
            );
          })}
        </group>
      )}

      {sceneType === 'morse-tent' && (
        <group>
          <Soldier3D position={[0, 0, -0.35]} headBob={0.04 * Math.sin(time * 5)} />
          <mesh position={[0, 0.72, 0.55]}>
            <boxGeometry args={[2.2, 0.16, 1.0]} />
            <meshStandardMaterial color="#8B5A2B" flatShading />
          </mesh>
          <mesh position={[0.65, 1.02, 0.55]}>
            <cylinderGeometry args={[0.16, 0.2, 0.42, 8]} />
            <meshStandardMaterial color="#D6B67F" emissive="#D6B67F" emissiveIntensity={0.6} />
          </mesh>
        </group>
      )}

      {sceneType === 'river-deception' && (
        <group>
          <mesh position={[0, 0.05, 0]} rotation={[0, -0.35, 0]}>
            <boxGeometry args={[1.1, 0.12, 8.5]} />
            <meshStandardMaterial color="#4B7F8C" flatShading />
          </mesh>
          <ShermanTank3D position={[-1.8, 0.1, -0.8]} scale={0.6} rotation={[0, 0.8, 0]} />
          <ShermanTank3D position={[-1.6, 0.1, 0.9]} scale={0.6} rotation={[0, 1.0, 0]} />
          <ShermanTank3D position={[1.9, 0.1, 0.2]} scale={0.55} rotation={[0, -1.5, 0]} color="#963F35" />
        </group>
      )}

      {sceneType === 'pontoon-crossing' && (
        <group>
          <mesh position={[0, 0.04, 0]}>
            <boxGeometry args={[9.0, 0.1, 2.0]} />
            <meshStandardMaterial color="#4B7F8C" flatShading />
          </mesh>
          {/* Bridge deck */}
          <mesh position={[0, 0.28, 0]}>
            <boxGeometry args={[1.6, 0.14, 4.6]} />
            <meshStandardMaterial color="#8B5A2B" flatShading />
          </mesh>
          <Soldier3D position={[-0.35, 0.35, -0.9 + u * 1.4]} scale={0.65} />
          <Soldier3D position={[0.35, 0.35, -0.3 + u * 1.4]} scale={0.65} />
        </group>
      )}

      {(sceneType === 'top-secret-dossier' || sceneType === 'declassified-slam') && (
        <group>
          {/* Folder */}
          <mesh position={[0, 0.35, 0]} rotation={[-0.25, 0, 0]}>
            <boxGeometry args={[2.6, 0.16, 3.2]} />
            <meshStandardMaterial color="#D6B67F" flatShading />
          </mesh>
          {/* Red Classified / Declassified Seal */}
          <mesh
            position={[
              0,
              sceneType === 'declassified-slam'
                ? interpolate(clamp01((localFrame - 8) / 8), [0, 1], [2.4, 0.52])
                : 0.48,
              0.3,
            ]}
            rotation={[-0.25, 0, -0.15]}
          >
            <boxGeometry args={[1.5, 0.12, 0.65]} />
            <meshStandardMaterial color="#963F35" flatShading />
          </mesh>
          {sceneType === 'declassified-slam' && (
            <mesh
              position={[0, interpolate(clamp01((localFrame - 8) / 8), [0, 1], [3.0, 1.05]), 0.3]}
              rotation={[-0.25, 0, 0]}
            >
              <cylinderGeometry args={[0.16, 0.24, 0.85, 10]} />
              <meshStandardMaterial color="#5C4033" flatShading />
            </mesh>
          )}
        </group>
      )}

      {sceneType === 'default' && (
        <mesh position={[0, 1.0 + 0.12 * Math.sin(time * 2), 0]} rotation={[0, time * 0.6, 0]}>
          <icosahedronGeometry args={[0.95, 0]} />
          <meshStandardMaterial color="#963F35" flatShading />
        </mesh>
      )}
    </ThreeCanvas>
  );
};
