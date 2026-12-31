import type { ModelDisplayPositionKey } from '@depl/shared'
import { satisfies as semverSatisfies } from 'compare-versions'
import { useEffect, useState } from 'react'

import { getLogger } from '@/lib/logger'
import { fetchItemsModelJson } from '@/lib/resources/items-model'
import { stripMinecraftPrefix } from '@/lib/utils'
import { useProjectStore } from '@/stores/projectStore'
import type { ItemsModel } from '@/types/items-model'

const logger = getLogger('useItemsModel()')

export const useItemsModel = (
  itemType: string,
  metadata: {
    display: ModelDisplayPositionKey | null
  },
) => {
  const [itemsModelData, setItemsModelData] = useState<{
    models: string[]
  }>()

  const targetGameVersion = useProjectStore((state) => state.targetGameVersion)
  const shouldUseItemsModel = semverSatisfies(targetGameVersion, '>=1.21.4')

  useEffect(() => {
    if (!shouldUseItemsModel) {
      setItemsModelData({
        models: [`item/${itemType}`],
      })
      return
    }

    fetchItemsModelJson(itemType)
      .then(({ model }) => {
        // TODO: check items model data with current item
        const f: (model: ItemsModel) => string[] | null = (model) => {
          switch (model.type) {
            case 'minecraft:model':
              return [model.model]

            case 'minecraft:composite':
              return model.models.flatMap((m) => f(m)).filter((m) => m != null)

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

              return f(condition ? model.on_true : model.on_false)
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

              return f(selectedModel)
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

              return f(selectedModel)
            }

            case 'minecraft:special': {
              switch (model.model.type) {
                case 'minecraft:banner': {
                  // TODO: handle `attachment` field

                  const color = model.model.color
                  return [`minecraft:item/${color}_banner`]
                }

                // removed in minecraft 26.2+
                // this is only used in minecraft 26.1
                case 'minecraft:bed': {
                  return [model.base]
                }

                case 'minecraft:conduit': {
                  return ['minecraft:item/conduit']
                }

                case 'minecraft:copper_golem_statue': {
                  const regex = semverSatisfies(targetGameVersion, '>=26.1')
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
                  return [`minecraft:item/${text}copper_golem_statue`]
                }

                case 'minecraft:head': {
                  const itemSuffix =
                    model.model.kind === 'skeleton' ||
                    model.model.kind === 'wither_skeleton'
                      ? 'skull'
                      : 'head'
                  const modelResourceLocation = `minecraft:item/${model.model.kind}_${itemSuffix}`
                  return [modelResourceLocation]
                }

                case 'minecraft:trident': {
                  return [model.base]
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

        const modelResourceLocations = f(model)
        if (modelResourceLocations != null) {
          setItemsModelData({
            models: modelResourceLocations.map((str) =>
              stripMinecraftPrefix(str),
            ),
          })
        }
      })
      .catch(logger.error)
  }, [itemType, targetGameVersion, shouldUseItemsModel, metadata.display])

  return itemsModelData
}
