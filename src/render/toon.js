// 원작 그림체(단색 + 굵은 검은 외곽선) 재질 도우미

import * as THREE from 'three';

let gradient = null;

/** 3단계로 끊어지는 명암 — 부드러운 음영 대신 만화처럼 면이 나뉜다 */
function toonGradient() {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = THREE.NearestFilter;
    gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

export function createToonMaterial(color) {
  return new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), emissive: 0x000000 });
}

/**
 * 외곽선 재질: 같은 도형을 법선 방향으로 조금 부풀려 뒷면만 그린다 (inverted hull).
 * 법선이 매끈하게 이어진 도형(캡슐, 둥근 상자)에 쓴다.
 * @param {number} thickness 외곽선 두께 (m)
 */
export function createOutlineMaterial(thickness) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.outlineThickness = { value: thickness };
    shader.vertexShader =
      'uniform float outlineThickness;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * outlineThickness;');
  };
  return mat;
}

/** 도형 + 외곽선을 한 번에 만든다. 외곽선은 도형의 자식이라 같이 움직인다. */
export function outlinedMesh(geometry, material, outlineMaterial, { castShadow = true } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  const outline = new THREE.Mesh(geometry, outlineMaterial);
  outline.raycast = () => {};
  mesh.add(outline);
  return mesh;
}
