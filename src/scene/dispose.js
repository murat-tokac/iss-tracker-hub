// Frees the GPU memory held by every geometry, material and texture under root.
export function disposeObject(root) {
  root.traverse((object) => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) {
      if (material) disposeMaterial(material);
    }
  });
}

function disposeMaterial(material) {
  // Built-in materials keep textures as properties, shader materials in uniforms.
  const uniformValues = Object.values(material.uniforms ?? {}).map((uniform) => uniform.value);
  for (const value of [...Object.values(material), ...uniformValues]) {
    if (value?.isTexture) value.dispose();
  }
  material.dispose();
}
