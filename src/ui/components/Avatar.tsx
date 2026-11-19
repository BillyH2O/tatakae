import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

const APP_LOGO = require('../../../assets/icon.webp');

/** Profile photo, or the app logo when none is set. */
export function Avatar({ uri, size }: { uri: string | null; size: number }) {
  return (
    <View style={[styles.frame, { width: size, height: size, borderRadius: size / 2 }]}>
      <Image source={uri ? { uri } : APP_LOGO} style={StyleSheet.absoluteFill} contentFit="cover" />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
});
