import { Matrix4, Quaternion, Vector3 } from 'three'

import type { ItemsModelTransformation } from '@/types/items-model'

type ItemModelRotation = Exclude<
  ItemsModelTransformation,
  number[]
>['left_rotation']

function readRotation(rotation: ItemModelRotation) {
  const quaternion = new Quaternion()
  if (rotation == null) return quaternion
  if (Array.isArray(rotation)) return quaternion.fromArray(rotation)
  return quaternion.setFromAxisAngle(
    new Vector3(...rotation.axis).normalize(),
    rotation.angle,
  )
}

export function readItemsModelTransformation(value: ItemsModelTransformation) {
  if (Array.isArray(value)) {
    if (value.length !== 16 || !value.every(Number.isFinite)) {
      throw new Error('Expected a 16-number items model transformation matrix')
    }
    // Minecraft stores matrices in row-major order.
    return new Matrix4().fromArray(value).transpose()
  }

  return new Matrix4()
    .compose(
      new Vector3(...(value.translation ?? [0, 0, 0])),
      readRotation(value.left_rotation),
      new Vector3(...(value.scale ?? [1, 1, 1])),
    )
    .multiply(
      new Matrix4().makeRotationFromQuaternion(
        readRotation(value.right_rotation),
      ),
    )
}
