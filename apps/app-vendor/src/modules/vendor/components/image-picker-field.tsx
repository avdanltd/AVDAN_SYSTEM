import { useState } from 'react'
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { Btn, Icon, Notice, Sheet, Txt, guessImageMime, toast, uploadImage, useDesign } from '@avdan/mobile'

import { MAX_IMAGES, MAX_IMAGE_BYTES } from '../lib/product-draft'
import { uploadErrorMessage } from '../lib/upload-error'

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp'])

interface Props {
  value: string[]
  onChange: (urls: string[]) => void
}

/**
 * Product photos. Picks from the library, uploads straight to R2 via a presigned PUT
 * (/uploads/presign), and stores the CDN URLs.
 *
 * Three photos for a new or changed listing. A product that already has four or five keeps them
 * (removing is always allowed) but no more can be added until it is back to three. The first
 * photo is the one customers see first.
 */
export function ImagePickerField({ value, onChange }: Props) {
  const { t } = useDesign()
  const [uploading, setUploading] = useState<number>(0)
  const [failed, setFailed] = useState<string | null>(null)
  const [menu, setMenu] = useState<number | null>(null)
  const room = Math.max(0, MAX_IMAGES - value.length)
  const overLimit = value.length > MAX_IMAGES

  const pickAndUpload = async () => {
    if (room === 0) {
      toast.info(`Up to ${MAX_IMAGES} photos`, 'Remove one before adding another.')
      return
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      setFailed('Allow photo access in Settings so you can attach product photos.')
      return
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: room,
    })
    if (result.canceled) return

    setFailed(null)
    const assets = result.assets.slice(0, room)
    setUploading(assets.length)
    const uploaded: string[] = []
    let problem: string | null = null
    try {
      for (const asset of assets) {
        if (!asset.fileSize) {
          // Without a real byte length the presigned signature cannot be built.
          problem = 'Could not read one of those photos. Try a different one.'
          continue
        }
        if (asset.fileSize > MAX_IMAGE_BYTES) {
          problem = 'A photo is larger than 8 MB. Choose a smaller one.'
          continue
        }
        if (!ALLOWED.has(guessImageMime(asset.uri, asset.mimeType))) {
          problem = 'Photos must be JPEG, PNG or WebP.'
          continue
        }
        const { publicUrl } = await uploadImage({
          uri: asset.uri,
          fileSize: asset.fileSize,
          mimeType: asset.mimeType,
          prefix: 'products',
        })
        if (publicUrl) uploaded.push(publicUrl)
      }
    } catch (e) {
      problem = uploadErrorMessage(e)
    } finally {
      setUploading(0)
    }
    if (uploaded.length) onChange([...value, ...uploaded])
    setFailed(problem)
  }

  // The object is left in the bucket on purpose: deleting here would orphan the image if the
  // product save is then cancelled, and an unreferenced object is cheap.
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))
  const makeMain = (i: number) => {
    const url = value[i]
    if (url) onChange([url, ...value.filter((_, idx) => idx !== i)])
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Txt variant="title" style={styles.flex}>Product images</Txt>
        <Txt variant="small" color="muted">{`${value.length}/${MAX_IMAGES}`}</Txt>
      </View>
      <Txt variant="small" color="muted">JPEG, PNG or WebP · up to 8 MB each. The first photo is the main one.</Txt>

      <View style={styles.grid}>
        {value.map((url, i) => (
          <View key={url} style={styles.cell}>
            <Image
              source={{ uri: url }}
              resizeMethod="resize"
              accessibilityIgnoresInvertColors
              accessibilityLabel={i === 0 ? 'Main photo' : `Photo ${i + 1}`}
              style={[styles.thumb, { borderColor: t.line, backgroundColor: t.soft }]}
            />
            <View style={[styles.tag, { backgroundColor: i === 0 ? t.primary : t.ink }]}>
              <Txt bold style={{ fontSize: 11, lineHeight: 14, color: t.bg }}>{i === 0 ? 'Main' : `Photo ${i + 1}`}</Txt>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Options for photo ${i + 1}`}
              onPress={() => setMenu(i)}
              hitSlop={8}
              style={[styles.dots, { backgroundColor: t.bg, borderColor: t.line }]}
            >
              <Icon name="dots" size={18} color={t.ink} />
            </Pressable>
          </View>
        ))}
        {uploading > 0
          ? Array.from({ length: uploading }, (_, i) => (
              <View key={`up-${i}`} style={[styles.thumb, styles.slot, { borderColor: t.line, backgroundColor: t.soft }]}>
                <ActivityIndicator color={t.primary} />
                <Txt variant="caption" color="muted">Uploading</Txt>
              </View>
            ))
          : null}
        {uploading === 0 && room > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add photo"
            onPress={() => void pickAndUpload()}
            style={[styles.thumb, styles.slot, { borderColor: t.blue, backgroundColor: t.soft, borderStyle: 'dashed' }]}
          >
            <Icon name="plus" size={22} color={t.blue} />
            <Txt variant="caption" bold color="blue">Add photo</Txt>
          </Pressable>
        ) : null}
      </View>

      {failed ? (
        <View style={{ gap: 8 }}>
          <Notice tone="danger" icon="info">{failed}</Notice>
          {room > 0 ? <Btn label="Try again" variant="secondary" small onPress={() => void pickAndUpload()} style={{ alignSelf: 'flex-start' }} /> : null}
        </View>
      ) : null}
      {overLimit ? (
        <Notice tone="warn" icon="info">
          {`This product has ${value.length} photos, more than the new limit of ${MAX_IMAGES}. Your existing photos are kept. You can remove some, but no new ones can be added until it is back to ${MAX_IMAGES}.`}
        </Notice>
      ) : null}

      <Sheet visible={menu !== null} title="Photo options" onClose={() => setMenu(null)}>
        {menu !== null && menu > 0 ? (
          <Btn
            label="Make main photo"
            variant="secondary"
            onPress={() => {
              makeMain(menu)
              setMenu(null)
            }}
          />
        ) : null}
        <Btn
          label="Remove photo"
          variant="danger"
          icon="trash"
          onPress={() => {
            if (menu !== null) remove(menu)
            setMenu(null)
          }}
        />
      </Sheet>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { width: 100, height: 100 },
  thumb: { width: 100, height: 100, borderRadius: 14, borderWidth: 1 },
  slot: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  tag: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9 },
  dots: { position: 'absolute', right: 5, top: 5, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
})
