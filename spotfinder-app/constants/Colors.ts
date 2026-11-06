// Casual-academic palette: warm paper, ink, burgundy, forest green, highlighter yellow.
// Keeps the keys the Expo template expects (text, background, tint, tabIcon*) and adds a few more.

const light = {
  text: '#2B2A33', // ink
  background: '#F6F0E4', // paper
  tint: '#8C2F39', // burgundy
  tabIconDefault: '#9A9282',
  tabIconSelected: '#8C2F39',

  surface: '#FFFBF2', // index-card white
  border: '#DDD2BC',
  muted: '#7A7467',
  onTint: '#FFF8EC',
  forest: '#3F5F4A',
  gold: '#B8862B',
  chip: '#EADFC8',
  highlight: '#F2D98B',
  danger: '#B5443A',
};

const dark = {
  text: '#EDE6D6',
  background: '#1C1A17',
  tint: '#D98A8F',
  tabIconDefault: '#8A8272',
  tabIconSelected: '#D98A8F',

  surface: '#26231F',
  border: '#3A352D',
  muted: '#A39B8A',
  onTint: '#1C1A17',
  forest: '#8DB59A',
  gold: '#E0B04F',
  chip: '#33302A',
  highlight: '#5A4A1E',
  danger: '#E27A6E',
};

export default { light, dark };
