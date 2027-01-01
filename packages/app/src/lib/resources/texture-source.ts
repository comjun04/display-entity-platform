import { ImageLoader } from 'three'

import { CDNBaseUrl } from '@/constants'

import { AssetFileInfosCache } from './assetFileInfo'

type AnimationMetadata = {
  width?: number
  height?: number
  frames?: (number | { index: number })[]
}

const imageLoader = new ImageLoader()

export async function getTextureSource(resourceLocation: string) {
  const fileInfos = await AssetFileInfosCache.instance.fetchAll()
  const path = `assets/minecraft/textures/${resourceLocation}.png`
  const imageVersion = fileInfos[path]?.fromVersion
  if (imageVersion == null) {
    throw new Error(`Cannot get info of texture asset file ${resourceLocation}`)
  }

  // The PNG and its metadata can change in different incremental releases.
  const metadataPath = `${path}.mcmeta`
  const metadataVersion = fileInfos[metadataPath]?.fromVersion
  return {
    imageVersion,
    imageUrl: `${CDNBaseUrl}/${imageVersion}/${path}`,
    metadataUrl:
      metadataVersion == null
        ? undefined
        : `${CDNBaseUrl}/${metadataVersion}/${metadataPath}`,
  }
}

export async function loadTextureFrame(
  source: Awaited<ReturnType<typeof getTextureSource>>,
) {
  const [image, animation] = await Promise.all([
    imageLoader.loadAsync(source.imageUrl),
    source.metadataUrl == null
      ? undefined
      : fetch(source.metadataUrl).then(async (response) => {
          if (!response.ok) {
            throw new Error(`Cannot load texture metadata: ${response.url}`)
          }
          return ((await response.json()) as { animation?: AnimationMetadata })
            .animation
        }),
  ])
  const { width: imageWidth, height: imageHeight } = image
  if (animation == null) {
    return { image, x: 0, y: 0, width: imageWidth, height: imageHeight }
  }

  const squareSize = Math.min(imageWidth, imageHeight)
  const width =
    animation.width ?? (animation.height == null ? squareSize : imageWidth)
  const height =
    animation.height ?? (animation.width == null ? squareSize : imageHeight)
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    imageWidth % width !== 0 ||
    imageHeight % height !== 0
  ) {
    throw new Error(`Invalid animation frame size: ${source.imageUrl}`)
  }

  const columns = imageWidth / width
  const frameCount = columns * (imageHeight / height)
  // Use the first frame in playback order for the static preview.
  const index =
    animation.frames
      ?.map((frame) => (typeof frame === 'number' ? frame : frame.index))
      .find(
        (frame) => Number.isInteger(frame) && frame >= 0 && frame < frameCount,
      ) ?? 0
  return {
    image,
    x: (index % columns) * width,
    y: Math.floor(index / columns) * height,
    width,
    height,
  }
}
