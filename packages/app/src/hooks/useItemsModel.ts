import type { ModelDisplayPositionKey } from '@depl/shared'
import { satisfies as semverSatisfies } from 'compare-versions'
import { useEffect, useState } from 'react'
import { Matrix4 } from 'three'

import { getLogger } from '@/lib/logger'
import { fetchItemsModelJson } from '@/lib/resources/items-model'
import { readItemsModelTransformation } from '@/lib/resources/items-model-transformation'
import { stripMinecraftPrefix } from '@/lib/utils'
import { useProjectStore } from '@/stores/projectStore'
import type { ItemsModel } from '@/types/items-model'

const logger = getLogger('useItemsModel()')

// The baked head puts the face UV on -Z. Reorient it to vanilla's +Z
// input basis before the additional item-display rotation in 1.20+.
const LegacyPlayerHeadBasis = new Matrix4()
  .makeScale(-1, 1, -1)
  .setPosition(0.5, 0.5, 0.5)
const NativePlayerHeadBasis = new Matrix4()
  .makeScale(-1, -1, 1)
  .setPosition(0, -0.5, 0)

// The baked shulker box and statue use block coordinates. Their native item
// transforms expect X/Z centered, with the base at Y=1.5 and Y pointing down.
const NativeBlockItemBasis = new Matrix4()
  .makeScale(1, -1, -1)
  .setPosition(-0.5, 1.5, 0.5)

type ResolvedItemModel = {
  resourceLocation: string
  transformation?: Matrix4
}

export const useItemsModel = (
  itemType: string,
  metadata: {
    display: ModelDisplayPositionKey | null
  },
) => {
  const [itemsModelData, setItemsModelData] = useState<{
    models: ResolvedItemModel[]
  }>()

  const targetGameVersion = useProjectStore((state) => state.targetGameVersion)
  const shouldUseItemsModel = semverSatisfies(targetGameVersion, '>=1.21.4')

  useEffect(() => {
    if (!shouldUseItemsModel) {
      setItemsModelData({
        models: [
          {
            resourceLocation: `item/${itemType}`,
            transformation:
              itemType === 'player_head' ? LegacyPlayerHeadBasis : undefined,
          },
        ],
      })
      return
    }

    fetchItemsModelJson(itemType)
      .then(({ model }) => {
        // TODO: check items model data with current item
        const f = (
          model: ItemsModel,
          parentTransformation?: Matrix4,
        ): ResolvedItemModel[] | null => {
          let transformation = parentTransformation
          if (model.type === 'minecraft:empty') return []
          if (
            model.type !== 'minecraft:bundle/selected_item' &&
            model.transformation != null
          ) {
            const local = readItemsModelTransformation(model.transformation)
            // Each child gets its own composition without changing sibling paths.
            transformation =
              parentTransformation?.clone().multiply(local) ?? local
          }
          const resolve = (resourceLocation: string): ResolvedItemModel[] => {
            resourceLocation = stripMinecraftPrefix(resourceLocation)
            if (resourceLocation === 'item/player_head') {
              const basis =
                model.type === 'minecraft:special' &&
                model.transformation != null &&
                semverSatisfies(targetGameVersion, '>=26.1')
                  ? NativePlayerHeadBasis
                  : LegacyPlayerHeadBasis
              return [
                {
                  resourceLocation,
                  transformation:
                    transformation?.clone().multiply(basis) ?? basis,
                },
              ]
            }
            return [{ resourceLocation, transformation }]
          }

          switch (model.type) {
            case 'minecraft:model':
              return resolve(model.model)

            case 'minecraft:composite':
              return model.models
                .flatMap((m) => f(m, transformation))
                .filter((m) => m != null)

            case 'minecraft:condition': {
              let condition: boolean
              switch (model.property) {
                case 'minecraft:using_item':
                  condition = false
                  break
                default:
                  logger.warn(
                    `Unhandled minecraft:condition property: ${model.property}, using falsy result.`,
                  )
                  condition = false
              }

              return f(
                condition ? model.on_true : model.on_false,
                transformation,
              )
            }

            case 'minecraft:select': {
              const foundCase = model.cases.find((targetCase) => {
                const when = Array.isArray(targetCase.when)
                  ? targetCase.when
                  : [targetCase.when]

                switch (model.property) {
                  case 'minecraft:block_state':
                    if (
                      itemType === 'light' &&
                      model.block_state_property === 'level'
                    ) {
                      // items using this: light
                      return when.includes('15') // light level 15
                    }

                    if (
                      itemType.endsWith('copper_golem_statue') &&
                      model.block_state_property === 'copper_golem_pose'
                    ) {
                      return false // force to use fallback model
                    }

                    logger.warn(
                      `Unhandled minecraft:select block_state property: ${model.property}`,
                    )
                    return false

                  case 'minecraft:context_dimension':
                    // assume dimension type as overworld
                    // items using this: clock
                    return when.includes('minecraft:overworld')

                  case 'minecraft:display_context':
                    if (metadata.display == null) return false
                    return when.includes(metadata.display)

                  // no armor trims by default
                  // items using this: *_helmet, *_chestplate, *_leggings, *_boots
                  case 'minecraft:trim_material':
                    return false

                  default:
                    logger.warn(
                      `Unhandled minecraft:select property: ${model.property}`,
                    )
                    return false
                }
              })

              const selectedModel =
                foundCase != null ? foundCase.model : model.fallback
              if (selectedModel == null) return null

              return f(selectedModel, transformation)
            }

            case 'minecraft:range_dispatch': {
              let value = 0

              switch (model.property) {
                // items using this: compass, recovery_compass
                case 'minecraft:compass':
                  // return direction as always north
                  // as there are no spawn, lodestone, or recovery anchor in editor
                  value = 0
                  break

                // items using this: clock
                case 'minecraft:time':
                  if (model.source === 'daytime')
                    // return time as always noon, as there are no time settings in editor
                    value = 0 // noon
                  else value = 0
                  break

                default:
                  logger.warn(
                    `Unhandled minecraft:range_dispatch property: ${model.property}`,
                  )
              }
              value *= model.scale ?? 1

              const foundEntry = model.entries.findLast(
                (entry) => entry.threshold <= value,
              )
              const selectedModel =
                foundEntry != null ? foundEntry.model : model.fallback
              if (selectedModel == null) return null

              return f(selectedModel, transformation)
            }

            case 'minecraft:special': {
              switch (model.model.type) {
                case 'minecraft:banner': {
                  // TODO: handle `attachment` field

                  const color = model.model.color
                  return resolve(`minecraft:item/${color}_banner`)
                }

                // removed in minecraft 26.2+
                // this is only used in minecraft 26.1
                case 'minecraft:bed': {
                  return resolve(model.base)
                }

                case 'minecraft:conduit': {
                  return resolve('minecraft:item/conduit')
                }

                case 'minecraft:shulker_box': {
                  // The existing closed model already matches the older item pose.
                  if (
                    transformation != null &&
                    model.transformation != null &&
                    semverSatisfies(targetGameVersion, '>=26.1')
                  ) {
                    transformation = transformation
                      .clone()
                      .multiply(NativeBlockItemBasis)
                  }
                  // Choose the colored model from the item ID even when the definition shares a base.
                  const shulkerItem = stripMinecraftPrefix(itemType)
                  return resolve(`minecraft:item/${shulkerItem}`)
                }

                case 'minecraft:copper_golem_statue': {
                  const usesNativeBasis = semverSatisfies(
                    targetGameVersion,
                    '>=26.1',
                  )
                  const regex = usesNativeBasis
                    ? /^.+\/copper_golem(?:_(\w+))?\.png$/g // 26.1+ copper_golem_<type>
                    : /^.+\/(?:(\w+)_)?copper_golem\.png$/g // ~1.21.11 <type>_copper_golem
                  const match = regex.exec(model.model.texture)
                  if (match == null) {
                    logger.error(
                      'Failed to extract special minecraft:copper_golem_statue type',
                    )
                    return null
                  }
                  const copperGolemType = match[1] ?? ''
                  if (
                    ![
                      '',
                      'exposed',
                      'oxidized',
                      'weathered',
                      'waxed',
                      'waxed_exposed',
                      'waxed_oxidized',
                      'waxed_weathered',
                    ].includes(copperGolemType)
                  ) {
                    logger.error(
                      'Unexpected type for minecraft:copper_golem_statue',
                    )
                    return null
                  }

                  const text =
                    copperGolemType.length > 0 ? copperGolemType + '_' : ''
                  // Vanilla applies the statue transform on the parent pose selector.
                  if (usesNativeBasis && transformation != null) {
                    transformation = transformation
                      .clone()
                      .multiply(NativeBlockItemBasis)
                  }
                  return resolve(`minecraft:item/${text}copper_golem_statue`)
                }

                case 'minecraft:head': {
                  const itemSuffix =
                    model.model.kind === 'skeleton' ||
                    model.model.kind === 'wither_skeleton'
                      ? 'skull'
                      : 'head'
                  const modelResourceLocation = `minecraft:item/${model.model.kind}_${itemSuffix}`
                  return resolve(modelResourceLocation)
                }

                case 'minecraft:player_head': {
                  return resolve('minecraft:item/player_head')
                }

                case 'minecraft:trident': {
                  return resolve(model.base)
                }

                default:
                  logger.warn(
                    `Unhandled minecraft:special model type: ${model.model.type}`,
                  )
                  return null
              }
            }

            default:
              logger.warn(`Unhandled items model type: ${model.type}`)
              return null
          }
        }

        const models = f(model)
        if (models != null) {
          setItemsModelData({ models })
        }
      })
      .catch(logger.error)
  }, [itemType, targetGameVersion, shouldUseItemsModel, metadata.display])

  return itemsModelData
}
