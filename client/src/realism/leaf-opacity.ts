import * as pc from 'playcanvas';

// The visibility passes only need the coverage byte. Copy the actual
// atlas on the GPU once per context, including after its painter has
// restored it. No canvas readback, second paint or per-frame blits.
export function leafOpacity(d: pc.GraphicsDevice, atlas: pc.Texture) {
  const { width, height, addressU, addressV, mipmaps, minFilter, magFilter, anisotropy } = atlas;
  const mask = new pc.Texture(d, {
    name: 'Leaf opacity',
    format: pc.PIXELFORMAT_R8,
    width,
    height,
    addressU,
    addressV,
    mipmaps,
    minFilter,
    magFilter,
    anisotropy,
  });
  const target = new pc.RenderTarget({ colorBuffer: mask, depth: false });
  const pass = new pc.RenderPassShaderQuad(d);
  pass.name = 'Leaf opacity';
  pass.shader = pc.ShaderUtils.createShader(d, {
    uniqueName: 'LeafOpacity',
    attributes: { aPosition: pc.SEMANTIC_POSITION },
    vertexGLSL: 'attribute vec2 aPosition;void main(void){gl_Position=vec4(aPosition,0.,1.);}',
    fragmentGLSL: `
      uniform highp sampler2D uHerbarium;
      void main(void){
        float a=texelFetch(uHerbarium,ivec2(gl_FragCoord.xy),0).a;
        gl_FragColor=vec4(a,0.,0.,1.);
      }`,
  });
  pass.init(target);
  const copy = () => pass.render();
  copy();
  d.on('devicerestored', copy);
  return {
    mask,
    dispose() {
      d.off('devicerestored', copy);
      pass.destroy();
      // The graphics profile frees the filtered mask with its other atlases.
      target.destroy();
    },
  };
}
