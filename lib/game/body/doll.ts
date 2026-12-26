import { Bone as Joint, BufferAttribute, BufferGeometry, type Material, Matrix4, Object3D, Skeleton, SkinnedMesh } from "three";
import type { Mesh } from "./fit.ts";
import type { Pose } from "./pose.ts";
import type { Body } from "./shape.ts";
import { type Rig, rigOf, solve } from "./solve.ts";

/* The model as three.js draws it: one set of bones, and a mesh for the skin and each garment that all move with them. */

export class Doll {
  readonly group = new Object3D();
  readonly joints: Joint[];
  readonly rig: Rig;
  readonly skeleton: Skeleton;
  heel = 0;
  bulk = 0;
  readonly body: Body;
  constructor(body: Body) {
    this.body = body;
    this.rig = rigOf(body.bones);
    this.joints = body.bones.map(({ name }) => { const joint = new Joint(); joint.name = name; return joint; });
    body.bones.forEach(({ parent, at }, i) => {
      const from = parent < 0 ? [0, 0, 0] : body.bones[parent].at;
      this.joints[i].position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      (parent < 0 ? this.group : this.joints[parent]).add(this.joints[i]);
    });
    // Bones start without a turn, so undoing one is only moving it back.
    this.skeleton = new Skeleton(this.joints, body.bones.map(({ at }) => new Matrix4().makeTranslation(-at[0], -at[1], -at[2])));
  }
  joint(name: string) { return this.joints[this.rig.id(name)]; }
  add(mesh: Mesh, material: Material) {
    const shape = new BufferGeometry();
    shape.setAttribute("position", new BufferAttribute(mesh.points, 3));
    shape.setAttribute("normal", new BufferAttribute(mesh.normals, 3));
    shape.setAttribute("uv", new BufferAttribute(mesh.uv, 2));
    shape.setAttribute("skinIndex", new BufferAttribute(mesh.joints, 4));
    shape.setAttribute("skinWeight", new BufferAttribute(mesh.weights, 4));
    shape.setIndex(new BufferAttribute(mesh.index, 1));
    const skin = new SkinnedMesh(shape, material);
    skin.bind(this.skeleton, new Matrix4());
    skin.frustumCulled = false; // The bones move it well outside the box it was made in.
    skin.castShadow = skin.receiveShadow = true;
    this.group.add(skin);
    return skin;
  }
  pose(pose: Pose) {
    const { root, local } = solve(this.rig, pose, this.heel, this.bulk);
    this.joints[0].position.copy(root);
    local.forEach((turn, i) => this.joints[i].quaternion.copy(turn));
  }
}
