import {
  Syne_400Regular,
  Syne_600SemiBold,
  Syne_700Bold,
  Syne_800ExtraBold,
} from '@expo-google-fonts/syne';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';

export const fontAssets = {
  Syne_400Regular,
  Syne_600SemiBold,
  Syne_700Bold,
  Syne_800ExtraBold,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
};

/** Post-load names for fontFamily (must match useFonts keys) */
export const FONTS = {
  display: 'Syne_700Bold',
  displayBold: 'Syne_800ExtraBold',
  displayRegular: 'Syne_400Regular',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansBold: 'DMSans_700Bold',
  mono: 'DMSans_400Regular',
} as const;
