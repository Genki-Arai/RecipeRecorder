import { useColorScheme } from 'react-native';

const light = {
  background: '#FFF9F3',
  card: '#FFFFFF',
  border: '#E8DCCF',
  text: '#2B211A',
  subText: '#6F6054',
  primary: '#B93C1D',
  onPrimary: '#FFFFFF',
  selected: '#FBE3D6',
  running: '#1F6B45',
  onRunning: '#FFFFFF',
  danger: '#B3261E',
};
const dark: typeof light = {
  background: '#1A1512',
  card: '#27201B',
  border: '#463A31',
  text: '#F7EEE6',
  subText: '#BFAFA2',
  primary: '#FF9671',
  onPrimary: '#3B1206',
  selected: '#5A2F1F',
  running: '#7AD3A2',
  onRunning: '#06301B',
  danger: '#FFB4AB',
};

export type Theme = typeof light;
export const useAppTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);
