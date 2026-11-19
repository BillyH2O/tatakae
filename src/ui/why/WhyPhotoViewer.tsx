import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import {
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { WhyPhoto } from '../../domain/types';
import { en } from '../../i18n/en';
import { withAlpha } from '../theme/color';
import { playUiEffect } from '../audio/playUiEffect';
import { useTheme } from '../theme/ThemeProvider';
import { space } from '../theme/tokens';
import { WhyPhotoArrows } from './WhyPhotoArrows';

interface Props {
  photos: readonly WhyPhoto[];
  /** Index shown first; null hides the viewer. */
  start: number | null;
  onClose: () => void;
}

/** Black full-screen viewer; swipe between photos. */
export function WhyPhotoViewer({ photos, start, onClose }: Props) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const scroller = useRef<ScrollViewInstance>(null);
  const [moved, setMoved] = useState<{ start: number; page: number } | null>(null);
  const count = photos.length;
  const page = moved && moved.start === start ? moved.page : (start ?? 0);

  const goTo = (next: number) => {
    if (start === null || count === 0) return;
    const wrapped = (next + count) % count;
    setMoved({ start, page: wrapped });
    scroller.current?.scrollTo({ x: wrapped * width, animated: true });
  };
  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (start === null || width === 0) return;
    setMoved({ start, page: Math.round(event.nativeEvent.contentOffset.x / width) });
  };

  const close = () => {
    setMoved(null);
    onClose();
  };

  return (
    <Modal visible={start !== null} transparent animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        {start !== null ? (
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onScrollEnd}
            onScrollEndDrag={onScrollEnd}
            contentOffset={{ x: start * width, y: 0 }}
          >
            {photos.map((photo) => (
              <Image key={photo.id} source={{ uri: photo.uri }} style={{ width, height }} contentFit="contain" />
            ))}
          </ScrollView>
        ) : null}
        {count > 1 ? <WhyPhotoArrows onPrev={() => goTo(page - 1)} onNext={() => goTo(page + 1)} /> : null}
        <Pressable
          onPress={() => {
            playUiEffect('back');
            close();
          }}
          hitSlop={12}
          style={[
            styles.close,
            { top: insets.top + space.md, borderColor: colors.border, backgroundColor: withAlpha(colors.nightRaised, 0.7) },
          ]}
          accessibilityRole="button"
          accessibilityLabel={en.whyPage.closeViewer}
        >
          <MaterialCommunityIcons name="close" size={22} color={colors.text} />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000' },
  close: {
    position: 'absolute',
    right: space.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
