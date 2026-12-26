import { Color, DoubleSide, type IUniform, MeshPhysicalMaterial, type MeshPhysicalMaterialParameters, type Texture } from "three";
import type { Pattern } from "../clothes.ts";

/* What clothes are made of. The weave and the patterns are worked out for each spot from where it is on the body in centimetres, not from a picture, so stripes meet at the seams and nothing looks blurred up close. */

export type Fabric = "cotton" | "denim" | "wool" | "knit" | "rib" | "satin" | "leather" | "rubber" | "nylon" | "straw" | "curl" | "metal" | "pearl";
type Make = MeshPhysicalMaterialParameters & { weave: number; bump: number };
const make: Record<Fabric, Make> = {
  cotton: { roughness: 0.86, sheen: 0.25, sheenRoughness: 0.7, weave: 0, bump: 0.12 },
  denim: { roughness: 0.92, sheen: 0.15, sheenRoughness: 0.8, weave: 1, bump: 0.3 },
  wool: { roughness: 0.96, sheen: 0.7, sheenRoughness: 0.55, weave: 5, bump: 0.35 },
  knit: { roughness: 0.95, sheen: 0.6, sheenRoughness: 0.6, weave: 3, bump: 0.9 },
  rib: { roughness: 0.92, sheen: 0.45, sheenRoughness: 0.6, weave: 2, bump: 0.55 },
  satin: { roughness: 0.4, sheen: 0.35, sheenRoughness: 0.3, specularIntensity: 0.75, weave: 0, bump: 0.02 },
  leather: { roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35, weave: 5, bump: 0.12 },
  rubber: { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.18, weave: 0, bump: 0 },
  nylon: { roughness: 0.46, clearcoat: 0.15, clearcoatRoughness: 0.4, weave: 0, bump: 0.05 },
  straw: { roughness: 0.8, weave: 4, bump: 0.8 },
  curl: { roughness: 1, sheen: 0.12, sheenRoughness: 0.9, specularIntensity: 0.1, weave: 6, bump: 1.6 },
  metal: { roughness: 0.22, metalness: 1, weave: 0, bump: 0 },
  pearl: { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, iridescence: 0.35, weave: 0, bump: 0 },
};
const patternNumber: Record<Pattern, number> = { plain: 0, stripes: 1, checks: 2, dots: 3, flowers: 4, zigzag: 5 };

const shared = /* glsl */ `
varying vec3 vSpot; varying vec3 vSpotN;
uniform vec3 uOn; uniform int uPattern; uniform int uWeave; uniform float uBump;
vec2 flat2() { vec3 n = abs(vSpotN); vec2 p = n.y > 0.85 ? vSpot.xz : n.x > n.z * 1.15 ? vSpot.zy : vSpot.xy; return p * 100.0; }
float rand2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float soft(float d) { float w = max(fwidth(d), 0.0001); return 1.0 - smoothstep(-w, w, d); }
float patternAt(vec2 p) {
  if (uPattern == 1) return soft(abs(fract(vSpot.y * 100.0 / 5.2) - 0.5) * 5.2 - 0.95);
  if (uPattern == 2) { vec2 q = abs(fract(p / 7.0) - 0.5) * 7.0; vec2 thin = abs(fract(p / 7.0 + 0.32) - 0.5) * 7.0; return clamp(soft(q.x - 1.15) * 0.5 + soft(q.y - 1.15) * 0.5 + (soft(thin.x - 0.16) + soft(thin.y - 0.16)) * 0.35, 0.0, 1.0); }
  if (uPattern == 3) { vec2 q = p / 4.4; q.x += mod(floor(q.y), 2.0) * 0.5; return soft(length(fract(q) - 0.5) * 4.4 - 0.72); }
  if (uPattern == 4) {
    vec2 q = p / 7.6; float row = floor(q.y); q.x += mod(row, 2.0) * 0.5; vec2 cell = vec2(floor(q.x), row);
    vec2 r = (fract(q) - 0.5 - (vec2(rand2(cell), rand2(cell + 7.0)) - 0.5) * 0.3) * 7.6;
    float a = atan(r.y, r.x) + rand2(cell + 3.0) * 6.28; float petal = length(r) - 1.75 * (0.62 + 0.38 * abs(cos(a * 2.5)));
    return max(0.0, soft(petal) - soft(length(r) - 0.48)); }
  if (uPattern == 5) return soft(abs(fract((p.y + abs(fract(p.x / 5.0) - 0.5) * 5.6) / 4.2) - 0.5) * 4.2 - 0.62);
  return 0.0;
}
float faded(float height, float phase) { return height * (1.0 - smoothstep(0.35, 0.95, fwidth(phase))); }
float weaveAt(vec2 p) {
  if (uWeave == 1) { float d = (p.x + p.y) * 7.0; return faded(sin(d * 6.283) * 0.03, d); }
  if (uWeave == 2) { float d = p.x * 2.6; return faded(abs(sin(d * 3.1416)) * 0.12, d); }
  if (uWeave == 3) { vec2 q = p * vec2(1.25, 1.7); float v = abs(fract(q.x) - 0.5); float d = q.y + v * 0.9; return faded((sqrt(max(0.0, 1.0 - pow(abs(fract(q.x * 2.0) - 0.5) * 2.0, 2.0))) * 0.7 + abs(sin(d * 3.1416)) * 0.3) * 0.22, d); }
  if (uWeave == 4) { vec2 q = p * 1.6; float over = mod(floor(q.x) + floor(q.y), 2.0); float s = over > 0.5 ? sin(fract(q.x) * 3.1416) : sin(fract(q.y) * 3.1416); return faded(s * 0.13, q.x + q.y); }
  if (uWeave == 6) { vec3 q = vSpot * 210.0; q += sin(q.yzx * 1.3) * 1.1; float c = sin(q.x) * sin(q.y) + sin(q.y * 1.1) * sin(q.z) + sin(q.z * 0.9) * sin(q.x * 1.2); return faded(c * 0.09, (q.x + q.y + q.z) * 0.16); }
  if (uWeave == 5) { vec2 q = p * 3.0; vec2 i = floor(q); vec2 f = fract(q); f = f * f * (3.0 - 2.0 * f); return faded(mix(mix(rand2(i), rand2(i + vec2(1, 0)), f.x), mix(rand2(i + vec2(0, 1)), rand2(i + 1.0), f.x), f.y) * 0.06, q.x + q.y); }
  vec2 q = p * 9.0; return faded((sin(q.x * 6.283) + sin(q.y * 6.283)) * 0.008, q.x + q.y);
}`;

export type Cloth = { colour: string; on: string; pattern: Pattern; fabric: Fabric; normal?: Texture; detail?: Texture };
/** Needs `spot` and `spotNormal` on the mesh: where each point is when the model stands with arms down. */
export function clothMaterial({ colour, on, pattern, fabric, normal, detail }: Cloth) {
  const { weave, bump, ...looks } = make[fabric];
  const material = new MeshPhysicalMaterial({ ...looks, side: DoubleSide, shadowSide: DoubleSide, color: colour, map: detail ?? null, normalMap: normal ?? null });
  if (looks.sheen) material.sheenColor = new Color(colour).lerp(new Color("#ffffff"), 0.12);
  const uniforms: Record<string, IUniform> = { uOn: { value: new Color(on) }, uPattern: { value: patternNumber[pattern] }, uWeave: { value: weave }, uBump: { value: bump } };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 spot; attribute vec3 spotNormal; varying vec3 vSpot; varying vec3 vSpotN;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = spot; vSpotN = spotNormal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${shared}`)
      // The pictures of folds are drawn so that 180 of 255 means no change.
      .replace("#include <map_fragment>", `#include <map_fragment>\n#ifdef USE_MAP\ndiffuseColor.rgb *= 1.4167;\n#endif\nvec2 clothAt = flat2();\ndiffuseColor.rgb = mix(diffuseColor.rgb, uOn * diffuseColor.rgb / max(diffuse, vec3(0.02)), patternAt(clothAt));
if (uWeave == 1) { float worn = rand2(floor(vec2(clothAt.x * 14.0, clothAt.y * 2.0))) * (1.0 - smoothstep(0.4, 1.2, fwidth(clothAt.x * 14.0))); float g = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(g), 0.32) * (0.8 + worn * 0.35); }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\nif (uBump > 0.0) { float h = weaveAt(clothAt) * uBump * 0.01; vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx); float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - g); }`);
  };
  material.customProgramCacheKey = () => "cloth";
  return material;
}
