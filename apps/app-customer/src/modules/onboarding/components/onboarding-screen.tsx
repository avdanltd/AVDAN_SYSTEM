import { useState } from 'react'
import { Animated, Image, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ActionBar, AvdanStackedLogo, Btn, Gradient, LinkBtn, Txt, useDesign } from '@avdan/mobile'

const EDGE = 18

const SLIDES = [
  {
    art: require('../../../../assets/design/categories/electronics.webp'),
    title: 'Local stores, all in one place.',
    text: 'Explore stores near you and save products you love.',
  },
  {
    art: require('../../../../assets/design/categories/groceries.webp'),
    title: 'One cart. One payment.',
    text: 'Shop across stores and review each delivery fee before you pay.',
  },
  {
    art: require('../../../../assets/design/categories/fashion.webp'),
    title: 'Follow every delivery.',
    text: 'See each store order separately, from preparation to your doorstep.',
  },
] as const

/**
 * First-launch intro (three steps, skippable). Shown once per install before the first Home;
 * "Start shopping" and "Skip" both hand over to the app. No permission prompt here: location and
 * notifications are asked for in context later.
 */
export function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const [index, setIndex] = useState(0)
  const [fade] = useState(() => new Animated.Value(1))
  const slide = SLIDES[index]
  const last = index === SLIDES.length - 1

  const next = () => {
    if (last) return onDone()
    Animated.timing(fade, { toValue: 0, duration: 120, useNativeDriver: true }).start(() => {
      setIndex((i) => i + 1)
      Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }).start()
    })
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={[styles.mast, { paddingTop: insets.top + 4 }]}>
        <AvdanStackedLogo placement="header" />
        <LinkBtn label="Skip" onPress={onDone} />
      </View>
      <Animated.View style={{ flex: 1, opacity: fade, paddingHorizontal: EDGE }}>
        <View style={[styles.panel, { height: Math.min(370, height * 0.44) }]}>
          <Gradient angle={152} stops={[{ offset: 0.2, color: '#356ffc', opacity: 0 }, { offset: 0.5, color: '#356ffc', opacity: 0.67 }, { offset: 0.7, color: '#356ffc', opacity: 0 }]} />
          <Image source={slide.art} accessible={false} resizeMode="contain" style={styles.art} />
        </View>
        <View style={{ paddingHorizontal: 6, gap: 8, marginTop: 14 }}>
          <Txt variant="hero" accessibilityRole="header" style={{ fontSize: 31, lineHeight: 34 }}>{slide.title}</Txt>
          <Txt color="muted">{slide.text}</Txt>
        </View>
        <View accessible accessibilityLabel={`Step ${index + 1} of ${SLIDES.length}`} style={styles.pips}>
          {SLIDES.map((_, i) => (
            <View key={i} style={{ height: 5, width: i === index ? 17 : 5, borderRadius: 10, backgroundColor: i === index ? t.primary : t.line }} />
          ))}
        </View>
      </Animated.View>
      <ActionBar>
        <Btn label={last ? 'Start shopping' : 'Continue'} iconRight="arrow" onPress={next} />
      </ActionBar>
    </View>
  )
}

const styles = StyleSheet.create({
  mast: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 4 },
  panel: { marginTop: 8, borderRadius: 28, backgroundColor: '#142b73', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  art: { width: '84%', height: '84%' },
  pips: { flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', height: 20, marginTop: 10 },
})
