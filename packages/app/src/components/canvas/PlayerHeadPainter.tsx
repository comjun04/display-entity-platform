import { Grid } from '@react-three/drei'
import type { ThreeEvent } from '@react-three/fiber'
import { type FC, useMemo, useRef } from 'react'
import { type Group, MathUtils, Mesh, Raycaster } from 'three'

import { setIDEntityPlayerHeadProperties } from '@/lib/entities'
import { loadTextureImage } from '@/lib/resources/material'
import {
  DefaultPlayerHeadTexture,
  pickPlayerHeadPixel,
} from '@/lib/resources/player-head'
import { useDisplayEntityStore } from '@/stores/displayEntityStore'
import { type HeadPainterLayer, useEditorStore } from '@/stores/editorStore'
import { useHistoryStore } from '@/stores/historyStore'
import type {
  ModelFaceKey,
  Number3Tuple,
  PlayerHeadProperties,
} from '@/types/base'

interface SideProps {
  face: ModelFaceKey
  layer: HeadPainterLayer
  handlePaint: (event: ThreeEvent<MouseEvent>) => void
  handlePointerDown: (event: ThreeEvent<PointerEvent>) => void
  handlePointerMove: (event: ThreeEvent<PointerEvent>) => void
}
const Side: FC<SideProps> = ({
  face,
  layer,
  handlePaint,
  handlePointerDown,
  handlePointerMove,
}) => {
  const layerSize = layer === 'second' ? 0.53125 : 0.5
  const gridSize = useMemo(
    () => [layerSize, layerSize] satisfies [number, number],
    [layerSize],
  )
  const gridCellSize = layerSize / 8

  const groupPosition = useMemo<Number3Tuple>(() => {
    switch (face) {
      case 'up':
        return [0, (layerSize - 0.5) / 2 + 0.0001, 0]
      case 'down':
        return [0, -((layerSize + 0.5) / 2 + 0.0001), 0]
      case 'south':
        return [0, -0.25, -(layerSize / 2 + 0.0001)]
      case 'north':
        return [0, -0.25, layerSize / 2 + 0.0001]
      case 'east':
        return [layerSize / 2 + 0.0001, -0.25, 0]
      case 'west':
        return [-(layerSize / 2 + 0.0001), -0.25, 0]
    }
  }, [face, layerSize])
  const groupRotation = useMemo<Number3Tuple>(() => {
    switch (face) {
      case 'up':
        return [0, 0, 0]
      case 'down':
        return [MathUtils.degToRad(180), 0, 0]
      case 'south':
        return [MathUtils.degToRad(-90), 0, 0]
      case 'north':
        return [MathUtils.degToRad(90), 0, 0]
      case 'east':
        return [0, 0, MathUtils.degToRad(-90)]
      case 'west':
        return [0, 0, MathUtils.degToRad(90)]
    }
  }, [face])
  const innerMeshRotation = useMemo<Number3Tuple>(() => {
    switch (face) {
      case 'up':
      case 'down':
      case 'south':
        return [MathUtils.degToRad(-90), 0, MathUtils.degToRad(180)]
      case 'north':
        return [MathUtils.degToRad(-90), 0, MathUtils.degToRad(0)]
      case 'east':
        return [MathUtils.degToRad(-90), 0, MathUtils.degToRad(90)]
      case 'west':
        return [MathUtils.degToRad(-90), 0, MathUtils.degToRad(-90)]
    }
  }, [face])

  return (
    <group position={groupPosition} rotation={groupRotation}>
      <Grid
        args={gridSize}
        cellSize={gridCellSize}
        cellThickness={1}
        cellColor="#ffffff"
        sectionSize={0}
      />
      <mesh
        rotation={innerMeshRotation}
        onClick={handlePaint}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
      >
        <planeGeometry args={gridSize} />
        <meshBasicMaterial transparent opacity={0} alphaTest={0.01} />
      </mesh>
    </group>
  )
}

interface PlayerHeadPainterProps {
  entityId: string
  playerHeadProperties: PlayerHeadProperties
  disabled?: boolean
}
const PlayerHeadPainter: FC<PlayerHeadPainterProps> = ({
  entityId,
  playerHeadProperties,
  disabled = false,
}) => {
  const headPainterLayer = useEditorStore((state) => state.headPainter.layer)
  const painterRef = useRef<Group>(null)
  const raycaster = useMemo(() => new Raycaster(), [])

  const pickPixel = (event: ThreeEvent<MouseEvent>) => {
    const mesh = painterRef.current?.parent
    if (disabled || !(mesh instanceof Mesh)) return
    // The grid indicates the brush area. The rendered mesh owns the actual skin UVs.
    raycaster.ray.copy(event.ray)
    return pickPlayerHeadPixel(raycaster, mesh, headPainterLayer === 'second')
  }

  const paintPixel = (pixelX: number, pixelY: number) => {
    // console.log(pixelX, pixelY)

    const f = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 64
      canvas.height = 64
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!

      const textureData = playerHeadProperties.texture

      if (textureData?.baked === false) {
        // load texture dataurl from properties obj, load it to canvas
        const imageData = new ImageData(64, 64)
        imageData.data.set(textureData.paintTexturePixels, 0)
        ctx.putImageData(imageData, 0, 0)
      } else {
        let image: HTMLImageElement
        if (textureData?.baked === true) {
          // load texture from cdn, and just load it to canvas
          ;({ image } = await loadTextureImage({
            type: 'player_head',
            playerHead: {
              baked: true,
              url: textureData.url,
              showSecondLayer: true, // we need the full layer data
            },
          })) // no resource fromVersion required on player_head
        } else {
          // load default steve texture to canvas
          ;({ image } = await loadTextureImage(DefaultPlayerHeadTexture))
        }

        // load it to canvas
        ctx.drawImage(image, 0, 0, 64, 16, 0, 0, 64, 16)
      }

      const {
        headPainter: { brushColor },
      } = useEditorStore.getState()

      // draw
      const brushColor_R = (brushColor >>> 16) & 0xff
      const brushColor_G = (brushColor >>> 8) & 0xff
      const brushColor_B = brushColor & 0xff
      const existingPixel = ctx.getImageData(pixelX, pixelY, 1, 1)
      if (
        existingPixel.data[0] === brushColor_R &&
        existingPixel.data[1] === brushColor_G &&
        existingPixel.data[2] === brushColor_B &&
        existingPixel.data[3] === 255
      ) {
        // console.log('no change needed')
        return
      }

      if (textureData?.baked === false) {
        useDisplayEntityStore
          .getState()
          .paintItemDisplayPlayerHeadTexture(
            entityId,
            brushColor,
            pixelX,
            pixelY,
          )
      } else {
        const imgData = ctx.createImageData(1, 1)
        imgData.data[0] = brushColor_R
        imgData.data[1] = brushColor_G
        imgData.data[2] = brushColor_B
        imgData.data[3] = 255

        ctx.putImageData(imgData, pixelX, pixelY)

        const finalImageData = ctx.getImageData(0, 0, 64, 64)

        setIDEntityPlayerHeadProperties(entityId, {
          texture: {
            baked: false,
            paintTexturePixels: Array.from(finalImageData.data),
          },
        })
      }
    }
    f().catch(console.error)
  }

  const handlePaint = (event: ThreeEvent<MouseEvent>) => {
    const pixel = pickPixel(event)
    if (pixel == null) return
    event.stopPropagation()
    paintPixel(pixel.x, pixel.y)
  }

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    const pixel = pickPixel(event)
    if (pixel == null) return
    event.stopPropagation()
    useEditorStore.getState().headPainter.setNowPainting(true)
    useHistoryStore
      .getState()
      .playerHead.storeTextureDataBeforePaint(
        entityId,
        playerHeadProperties.texture,
      )

    paintPixel(pixel.x, pixel.y)
  }
  const handlePointerMove = (event: ThreeEvent<PointerEvent>) => {
    // paintPixel() loads texture as image and processes it when not unbaked state
    // which lags if we call multiple times
    // since pointermove event can be called multiple times when mouse/touchpoint moves, so just block it
    if (playerHeadProperties.texture?.baked !== false) return

    const {
      headPainter: { nowPainting: headPainting },
    } = useEditorStore.getState()
    if (headPainting) {
      useHistoryStore
        .getState()
        .playerHead.storeTextureDataBeforePaint(
          entityId,
          playerHeadProperties.texture,
        )
      handlePaint(event)
    }
  }

  return (
    // set group scale to 0 when disabled to prevent interfering with parent group bounding box calculation
    <group
      ref={painterRef}
      visible={!disabled}
      scale={disabled ? [0, 0, 0] : [1, 1, 1]}
    >
      {/* top */}
      <Side
        face="up"
        layer={headPainterLayer}
        handlePaint={handlePaint}
        handlePointerDown={handlePointerDown}
        handlePointerMove={handlePointerMove}
      />

      {/* bottom */}
      <Side
        face="down"
        layer={headPainterLayer}
        handlePaint={handlePaint}
        handlePointerDown={handlePointerDown}
        handlePointerMove={handlePointerMove}
      />

      {/* front/south-facing grid after the default 1.20+ item rotation */}
      <Side
        face="south"
        layer={headPainterLayer}
        handlePaint={handlePaint}
        handlePointerDown={handlePointerDown}
        handlePointerMove={handlePointerMove}
      />

      {/* back/north-facing grid after the default 1.20+ item rotation */}
      <Side
        face="north"
        layer={headPainterLayer}
        handlePaint={handlePaint}
        handlePointerDown={handlePointerDown}
        handlePointerMove={handlePointerMove}
      />

      {/* east */}
      <Side
        face="east"
        layer={headPainterLayer}
        handlePaint={handlePaint}
        handlePointerDown={handlePointerDown}
        handlePointerMove={handlePointerMove}
      />

      {/* west */}
      <Side
        face="west"
        layer={headPainterLayer}
        handlePaint={handlePaint}
        handlePointerDown={handlePointerDown}
        handlePointerMove={handlePointerMove}
      />
    </group>
  )
}

export default PlayerHeadPainter
