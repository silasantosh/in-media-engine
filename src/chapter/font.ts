import {loadFont as loadPoppins} from '@remotion/google-fonts/Poppins';
import {loadFont as loadNoto} from '@remotion/google-fonts/NotoSans';

// Poppins is the video typeface: free and open source, pulled from Google Fonts
// at build time by @remotion/google-fonts, so nothing is installed by hand.
const poppins = loadPoppins('normal', {
  weights: ['400', '500', '600', '700'],
  subsets: ['latin'],
});

// Noto Sans stays loaded for any Devanagari glyph that Poppins does not cover.
loadNoto('normal', {weights: ['400', '700'], subsets: ['devanagari']});

export const fontFamily = `${poppins.fontFamily}, 'Noto Sans', sans-serif`;
