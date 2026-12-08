import { useState } from 'react';
import { StyleSheet } from 'react-native';
import FriendsFeed from '@/features/home/components/FriendsFeed';
import Segmented from '@/components/Segmented';
import TopRatedCafes from '@/features/home/components/TopRatedCafes';
import { View } from '@/components/Themed';

export default function HomeScreen() {
  const [tab,setTab]=useState<'public'|'friends'>('public');
  const tabs=[
    { key: 'public' as const,label: 'Public' },
    { key: 'friends' as const,label: 'Friends' },
  ];
  return <View style={s.container}>
    <Segmented options={tabs} value={tab} onChange={setTab} fullWidth />
    {tab==='public'? <TopRatedCafes />:<FriendsFeed />}
  </View>;
}

const s=StyleSheet.create({
  container: { flex: 1,paddingTop: 8,paddingHorizontal: 20 },
});
