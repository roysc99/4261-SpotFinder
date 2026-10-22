import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import Avatar from '@/components/Avatar';
import { Text, View } from '@/components/Themed';

// Replace with real user data (auth session, API, Supabase, etc.)
const USER = {
  name: 'Jordan Smith',
  username: '@jordansmith',
  reviewsPublished: 12,
  placesSaved: 34,
  friends: 18,
};

type MenuItemProps = {
  emoji: string;
  label: string;
  detail?: string;
  onPress: () => void;
};

function MenuItem({ emoji, label, detail, onPress }: MenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
    >
      <Text style={styles.menuIcon}>{emoji}</Text>
      <Text style={styles.menuLabel}>{label}</Text>
      {detail ? <Text style={styles.menuDetail}>{detail}</Text> : null}
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Avatar name={USER.name} size={96} />
        <Text style={styles.name}>{USER.name}</Text>
        <Text style={styles.username}>{USER.username}</Text>
      </View>

      {/* Metrics */}
      <View style={styles.statsRow}>
        <Stat value={USER.reviewsPublished} label="Reviews" />
        <View style={styles.statDivider} />
        <Stat value={USER.placesSaved} label="Places saved" />
      </View>

      {/* Submenus */}
      <View style={styles.menu}>
        <MenuItem
          emoji="⭐"
          label="My Reviews"
          detail={String(USER.reviewsPublished)}
          onPress={() => router.push('/reviews')}
        />
        <MenuItem
          emoji="👥"
          label="Friends"
          detail={String(USER.friends)}
          onPress={() => router.push('/friends')}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    alignItems: 'stretch',
  },
  header: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  name: {
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: 12,
  },
  username: {
    fontSize: 14,
    opacity: 0.6,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: 'rgba(136,136,136,0.4)',
    borderRadius: 14,
    paddingVertical: 16,
    marginBottom: 24,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 13,
    opacity: 0.6,
    marginTop: 2,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: '#888',
  },
  menu: {
    borderWidth: 1,
    borderColor: 'rgba(136,136,136,0.4)',
    borderRadius: 14,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(136,136,136,0.4)',
  },
  menuItemPressed: {
    backgroundColor: 'rgba(47,149,220,0.12)',
  },
  menuIcon: {
    width: 32,
    fontSize: 20,
  },
  menuLabel: {
    flex: 1,
    fontSize: 16,
  },
  menuDetail: {
    fontSize: 14,
    opacity: 0.6,
    marginRight: 10,
  },
  chevron: {
    fontSize: 24,
    opacity: 0.4,
  },
});
