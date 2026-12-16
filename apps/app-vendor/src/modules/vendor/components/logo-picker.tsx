import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native'
import * as ImagePicker from 'expo-image-picker'
import { Btn, Icon, Pill, Txt, toast, uploadImage, useDesign } from '@avdan/mobile'

import { useOnline } from '../hooks/use-account'
import { useUpdateLogo } from '../hooks/use-vendor'
import { uploadErrorMessage } from '../lib/upload-error'

/**
 * The store logo customers see on the marketplace and the store page. Pick a square photo, it is
 * uploaded straight to storage (/uploads/presign) and saved at once; "Remove" clears it.
 */
export function LogoPicker({ logoUrl }: { logoUrl: string | null | undefined }) {
  const { t } = useDesign()
  const online = useOnline()
  const { mutate: saveLogo, isPending } = useUpdateLogo()
  const [uploading, setUploading] = useState(false)
  const [removed, setRemoved] = useState(false)
  const busy = uploading || isPending

  const pick = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      toast.error('Photo access needed', 'Allow photo access in Settings so you can choose a logo.')
      return
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
    })
    if (result.canceled) return
    const asset = result.assets[0]
    if (!asset?.fileSize) {
      toast.error('Could not read that image', 'Try a different photo.')
      return
    }
    setUploading(true)
    setRemoved(false)
    try {
      const { publicUrl } = await uploadImage({
        uri: asset.uri,
        fileSize: asset.fileSize,
        mimeType: asset.mimeType,
        prefix: 'vendor-logos',
      })
      if (!publicUrl) throw new Error('No image URL was returned.')
      saveLogo(publicUrl)
    } catch (e) {
      toast.error('Upload failed', uploadErrorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  const remove = () => saveLogo('', { onSuccess: () => setRemoved(true) })

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.row}>
        <View
          accessibilityLabel={uploading ? 'Uploading logo' : logoUrl ? 'Store logo' : 'No store logo'}
          style={[styles.logo, { borderColor: t.line, backgroundColor: t.faint }]}
        >
          {logoUrl && !uploading ? (
            <Image source={{ uri: logoUrl }} style={StyleSheet.absoluteFill} />
          ) : (
            <Icon name={uploading ? 'refresh' : 'store'} size={30} color={t.blue} />
          )}
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Txt bold>Store logo</Txt>
          <Txt variant="caption" color="muted">
            Shown to customers on the marketplace and your store page. A square image works best.
          </Txt>
          {uploading ? <Pill label="Uploading…" tone="info" /> : null}
          {removed && !logoUrl && !busy ? <Pill label="Logo removed" tone="soft" /> : null}
        </View>
      </View>
      <View style={styles.actions}>
        <Btn
          small
          variant="secondary"
          label={logoUrl ? 'Change logo' : 'Upload logo'}
          icon="plus"
          onPress={pick}
          disabled={busy || !online}
          style={{ flex: 1 }}
        />
        {logoUrl ? (
          <Btn small variant="danger" label="Remove" onPress={remove} disabled={busy || !online} style={{ flex: 1 }} />
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  logo: { width: 78, height: 78, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  actions: { flexDirection: 'row', gap: 10 },
})
