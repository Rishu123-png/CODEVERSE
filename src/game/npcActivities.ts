import { Animation } from '@babylonjs/core/Animations/animation';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import * as B from './babylon';
/** Authored phone-check pose ONLY for the verified Vinish 17-joint rig. It is
 * not a retarget to Rocketbox, mocap, finger IK, or a replacement locomotion rig. */
export function attachPhoneActivity(root: B.TransformNode, scene: B.Scene) {
  const nodes = root.getChildTransformNodes();
  const upper = nodes.find((n) => n.name.endsWith('UpperArm_R'));
  const lower = nodes.find((n) => n.name.endsWith('LowerArm_R'));
  const hand = nodes.find((n) => n.name.endsWith('Hand_R'));
  if (!upper || !lower || !hand) return undefined;
  const group = new AnimationGroup('Phone', scene);
  for (const [node, pitch, roll] of [
    [upper, -0.9, 0.3],
    [lower, -1.8, 0],
  ] as const) {
    const base =
      node.rotationQuaternion?.clone() ??
      B.Quaternion.FromEulerVector(node.rotation);
    const pose = base.multiply(
      B.Quaternion.RotationYawPitchRoll(0, pitch, roll),
    );
    const animation = new Animation(
      'authored-phone-check',
      'rotationQuaternion',
      30,
      Animation.ANIMATIONTYPE_QUATERNION,
      Animation.ANIMATIONLOOPMODE_CONSTANT,
    );
    animation.setKeys([
      { frame: 0, value: base },
      { frame: 18, value: pose },
      { frame: 240, value: pose },
    ]);
    group.addTargetedAnimation(animation, node);
  }
  const phone = B.MeshBuilder.CreateBox(
    'resident phone',
    { width: 0.066, height: 0.135, depth: 0.009 },
    scene,
  );
  const material = new B.StandardMaterial('resident phone casing', scene);
  material.diffuseColor = B.Color3.FromHexString('#172126');
  material.specularColor = B.Color3.FromHexString('#657781');
  phone.material = material;
  phone.parent = hand;
  phone.position.set(0, -0.015, 0.04);
  phone.rotation.x = -0.35;
  phone.isPickable = false;
  phone.setEnabled(false);
  return { group, phone };
}
