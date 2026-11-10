import { useState } from 'react';
import { StyleSheet } from 'react-native';

import FriendsHome from '@/components/FriendsHome';
import Segmented from '@/components/Segmented';
import TopRatedCafes from '@/components/TopRatedCafes';
import { View } from '@/components/Themed';

type Visibility = 'public' | 'friends';
const TABS: { key: Visibility; label: string }[] = [
  { key: 'public', label: 'Public' },
  { key: 'friends', label: 'Friends' },
];

export default function HomeScreen() {
  const [tab, setTab] = useState<Visibility>('public');
  return <View style={s.container}>
    <Segmented options={TABS} value={tab} onChange={setTab} fullWidth />
    {tab === 'public' ? <TopRatedCafes /> : <FriendsHome />}
  </View>;
}

const s = StyleSheet.create({
  container: { flex: 1, paddingTop: 8, paddingHorizontal: 20 },
});
