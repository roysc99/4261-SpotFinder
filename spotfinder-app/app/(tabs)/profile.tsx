import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import Avatar from '@/components/Avatar';
import { Text, View } from '@/components/Themed';
import { cardShadow, fonts, radius, useTheme, type Palette } from '@/constants/theme';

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
  s: ReturnType<typeof makeStyles>;
  last?: boolean;
};

function MenuItem({ emoji, label, detail, onPress, s, last }: MenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.menuItem, last && s.menuItemLast, pressed && s.menuItemPressed]}
    >
      <View style={s.menuIconWrap}>
        <Text style={s.menuIcon}>{emoji}</Text>
      </View>
      <Text style={s.menuLabel}>{label}</Text>
      {detail ? <Text style={s.menuDetail}>{detail}</Text> : null}
      <Text style={s.chevron}>›</Text>
    </Pressable>
  );
}

function Stat({ value, label, s }: { value: number; label: string; s: ReturnType<typeof makeStyles> }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  return (
    <ScrollView contentContainerStyle={s.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={s.header}>
        <Avatar name={USER.name} size={96} />
        <Text style={s.name}>{USER.name}</Text>
        <Text style={s.username}>{USER.username}</Text>
      </View>

      {/* Metrics */}
      <View style={s.statsRow}>
        <Stat s={s} value={USER.reviewsPublished} label="Reviews" />
        <View style={s.statDivider} />
        <Stat s={s} value={USER.placesSaved} label="Places saved" />
      </View>

      {/* Submenus */}
      <View style={s.menu}>
        <MenuItem
          s={s}
          emoji="⭐"
          label="My Reviews"
          detail={String(USER.reviewsPublished)}
          onPress={() => router.push('/reviews')}
        />
        <MenuItem
          s={s}
          last
          emoji="👥"
          label="Friends"
          detail={String(USER.friends)}
          onPress={() => router.push('/friends')}
        />
      </View>
    </ScrollView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    container: {
      padding: 20,
      alignItems: 'stretch',
    },
    header: {
      alignItems: 'center',
      marginTop: 12,
      marginBottom: 24,
      backgroundColor: 'transparent',
    },
    name: {
      fontFamily: fonts.serif,
      fontSize: 26,
      marginTop: 14,
    },
    username: {
      fontSize: 14,
      color: c.muted,
      marginTop: 2,
    },
    statsRow: {
      flexDirection: 'row',
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      paddingVertical: 18,
      marginBottom: 20,
      ...cardShadow,
    },
    stat: {
      flex: 1,
      alignItems: 'center',
      backgroundColor: 'transparent',
    },
    statValue: {
      fontFamily: fonts.serif,
      fontSize: 30,
      color: c.tint,
    },
    statLabel: {
      fontSize: 12,
      letterSpacing: 0.5,
      textTransform: 'uppercase',
      color: c.muted,
      marginTop: 2,
    },
    statDivider: {
      width: StyleSheet.hairlineWidth,
      backgroundColor: c.border,
    },
    menu: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      paddingHorizontal: 16,
      backgroundColor: c.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.border,
    },
    menuItemLast: {
      borderBottomWidth: 0,
    },
    menuItemPressed: {
      backgroundColor: c.chip,
    },
    menuIconWrap: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: c.chip,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: 12,
    },
    menuIcon: {
      fontSize: 17,
    },
    menuLabel: {
      flex: 1,
      fontFamily: fonts.serifRegular,
      fontSize: 17,
      backgroundColor: 'transparent',
    },
    menuDetail: {
      fontSize: 14,
      color: c.muted,
      marginRight: 10,
      backgroundColor: 'transparent',
    },
    chevron: {
      fontSize: 24,
      color: c.muted,
      backgroundColor: 'transparent',
    },
  });
