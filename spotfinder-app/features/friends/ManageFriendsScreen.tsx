import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { AccountButton } from '@/components/AccountControls';
import Avatar from '@/components/Avatar';
import SearchField from '@/components/SearchField';
import { Text, View } from '@/components/Themed';
import { fonts, radius, useTheme, type Palette } from '@/constants/theme';
import { accountError } from '@/lib/errors';
import {
  acceptFriendRequest,
  fetchFriendships,
  removeFriendConnection,
  searchFriendsByUsername,
  sendFriendRequest,
  type Friend,
  type Friendships,
} from '@/features/friends/api';

export default function ManageFriendsScreen() {
  const [data, setData] = useState<Friendships>({ friends: [], incoming: [], outgoing: [] });
  const [tab, setTab] = useState<'friends' | 'incoming'>('friends');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<{ query: string; loading: boolean; results: Friend[]; error: string | null }>({ query: '', loading: false, results: [], error: null });
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ error?: string; message?: string }>({});
  const { error, message } = feedback;
  const [busy, setBusy] = useState<string | null>(null);
  const pending = useRef(false);
  const request = useRef(0);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const username = query.trim().replace(/^@/, '').toLowerCase();
  const hasQuery = username.length > 0;
  const searching = hasQuery && (search.query !== username || search.loading);
  const results = search.query === username ? search.results : [];
  const searchError = search.query === username ? search.error : null;
  const incoming = data.incoming.filter((friend) => !hasQuery || friend.username?.startsWith(username));

  useEffect(() => {
    if (tab !== 'friends' || !username) {
      setSearch({ query: '', loading: false, results: [], error: null });
      return;
    }
    if (!/^[a-z0-9_]{1,20}$/.test(username)) {
      setSearch({ query: username, loading: false, results: [], error: 'Search usernames using letters, numbers, or underscores.' });
      return;
    }
    let cancelled = false;
    setSearch({ query: username, loading: true, results: [], error: null });
    const timer = setTimeout(async () => {
      try {
        const found = await searchFriendsByUsername(username);
        if (!cancelled) setSearch({ query: username, loading: false, results: found, error: null });
      } catch (err) {
        if (!cancelled) setSearch({ query: username, loading: false, results: [], error: accountError(err) });
      }
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [username, searchAttempt, tab]);

  const load = useCallback(async () => {
    const version = ++request.current;
    setLoading(true); setLoadError(null);
    try {
      const result = await fetchFriendships();
      if (version === request.current) setData(result);
    } catch (err) {
      if (version === request.current) setLoadError(accountError(err));
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void load();
    return () => { request.current++; };
  }, [load]));

  const updateFriend = async (key: string, action: () => Promise<unknown>, success: string) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(key); setFeedback({});
    try {
      await action();
      setFeedback({ message: success });
      await load();
    } catch (err) { setFeedback({ error: accountError(err) }); }
    finally { pending.current = false; setBusy(null); }
  };

  const renderFriend = (friend: Friend, kind: keyof Friendships | 'none') => {
    const disabled = !!busy || loading || !!loadError;
    const friendUsername = friend.username;
    return <View key={friend.userId} style={s.friend}>
      <View style={s.person}>
        <Avatar name={friend.displayName} size={34} />
        <View style={s.identity}>
          <Text style={s.name}>{friend.displayName}</Text>
          {!!friend.username && <Text style={s.caption}>@{friend.username}</Text>}
        </View>
      </View>
      <View style={s.actions}>
        {kind === 'none' ? <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Send a friend request to ${friend.displayName}`}
          disabled={disabled || !friendUsername}
          onPress={() => { if (friendUsername) void updateFriend(friend.userId, () => sendFriendRequest(friendUsername), 'Friend request sent.'); }}
          style={({ pressed }) => [s.action, s.accept, (pressed || disabled) && s.dimmed]}
        >
          {busy === friend.userId ? <ActivityIndicator color={c.onTint} /> : <Text style={s.acceptText}>Add friend</Text>}
        </Pressable> : <>
          {kind === 'incoming' && <Pressable accessibilityRole="button" accessibilityLabel={`Accept ${friend.displayName}'s friend request`} disabled={disabled} onPress={() => void updateFriend(friend.userId, () => acceptFriendRequest(friend.userId), 'Friend request accepted.')} style={({ pressed }) => [s.action, s.accept, (pressed || disabled) && s.dimmed]}>
            <Text style={s.acceptText}>Accept</Text>
          </Pressable>}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${kind === 'incoming' ? 'Decline request from' : kind === 'outgoing' ? 'Cancel request to' : 'Remove friend'} ${friend.displayName}`}
            disabled={disabled}
            onPress={() => void updateFriend(friend.userId, () => removeFriendConnection(friend.userId), kind === 'friends' ? 'Friend removed.' : kind === 'incoming' ? 'Request declined.' : 'Request canceled.')}
            style={({ pressed }) => [s.action, (pressed || disabled) && s.dimmed]}
          >
            {busy === friend.userId ? <ActivityIndicator color={c.tint} /> : <Text style={s.actionText}>{kind === 'incoming' ? 'Decline' : kind === 'outgoing' ? 'Cancel request' : 'Remove'}</Text>}
          </Pressable>
        </>}
      </View>
    </View>;
  };

  return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
    <Stack.Screen options={{ title: 'Friends', headerBackTitle: 'Profile' }} />
    <View style={s.searchBar}>
      <SearchField
        accessibilityLabel="Search for friends"
        placeholder="Search for friends"
        value={query}
        onChangeText={(value) => { setQuery(value); setFeedback({}); }}
        onSubmitEditing={() => setSearchAttempt((attempt) => attempt + 1)}
        maxLength={21}
        style={{ marginBottom: 0 }}
      />
      <View style={s.tabs} accessibilityRole="tablist">
        {([
          { key: 'friends', label: 'Friends list' },
          { key: 'incoming', label: `Incoming requests (${data.incoming.length})` },
        ] as const).map(({ key, label }) => <Pressable
          key={key}
          accessibilityRole="tab"
          accessibilityState={{ selected: tab === key }}
          onPress={() => { setTab(key); setQuery(''); setFeedback({}); }}
          style={[s.tab, { borderBottomColor: tab === key ? c.tint : 'transparent' }]}
        >
          <Text style={[s.tabText, { color: tab === key ? c.tint : c.muted }]}>{label}</Text>
        </Pressable>)}
      </View>
    </View>
    <ScrollView
      contentContainerStyle={s.container}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => { void load(); setSearchAttempt((attempt) => attempt + 1); }} tintColor={c.tint} />}
    >
      {message && <Text accessibilityLiveRegion="polite" style={s.caption}>{message}</Text>}
      {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      {loadError && <View style={s.card}>
        <Text accessibilityRole="alert" style={s.error}>{loadError}</Text>
        <AccountButton title="Try again" outline onPress={() => void load()} />
      </View>}
      {tab === 'incoming' ? <View style={s.card}>
        <Text style={s.title}>Incoming requests ({incoming.length})</Text>
        {loading && data.incoming.length === 0 && <ActivityIndicator color={c.tint} accessibilityLabel="Loading incoming requests" />}
        {!loading && !loadError && incoming.length === 0 && <Text style={s.caption}>{hasQuery ? 'No requests match this username.' : 'No incoming requests yet.'}</Text>}
        {incoming.map((friend) => renderFriend(friend, 'incoming'))}
      </View> : hasQuery ? <View style={s.card}>
        <Text style={s.title}>Search results</Text>
        {searching && <ActivityIndicator color={c.tint} accessibilityLabel="Searching usernames" />}
        {!searching && searchError && <>
          <Text accessibilityRole="alert" style={s.error}>{searchError}</Text>
          <AccountButton title="Try again" outline onPress={() => setSearchAttempt((attempt) => attempt + 1)} />
        </>}
        {!searching && !searchError && results.length === 0 && <Text style={s.caption}>No usernames found.</Text>}
        {results.map((friend) => renderFriend(friend, data.friends.some((item) => item.userId === friend.userId) ? 'friends'
          : data.incoming.some((item) => item.userId === friend.userId) ? 'incoming'
            : data.outgoing.some((item) => item.userId === friend.userId) ? 'outgoing' : 'none'))}
      </View> : <View style={s.card}>
        <Text style={s.title}>Your friends ({data.friends.length})</Text>
        {loading && data.friends.length === 0 && <ActivityIndicator color={c.tint} accessibilityLabel="Loading friends" />}
        {!loading && !loadError && data.friends.length === 0 && <Text style={s.caption}>Search by username to add your first friend.</Text>}
        {data.friends.map((friend) => renderFriend(friend, 'friends'))}
      </View>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const makeStyles = (c: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.background },
  searchBar: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, backgroundColor: 'transparent' },
  tabs: { flexDirection: 'row', marginTop: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border, backgroundColor: 'transparent' },
  tab: { flex: 1, minHeight: 44, paddingVertical: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2 },
  tabText: { fontFamily: fonts.serif, fontSize: 14, textAlign: 'center' },
  container: { padding: 16, gap: 12, paddingBottom: 24 },
  card: { padding: 12, gap: 10, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.md },
  title: { fontFamily: fonts.serif, fontSize: 18 },
  caption: { color: c.muted, fontSize: 12, lineHeight: 18 },
  error: { color: c.danger, fontSize: 13, lineHeight: 19 },
  friend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, backgroundColor: 'transparent' },
  person: { flexGrow: 1, flexBasis: 140, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'transparent' },
  identity: { flex: 1, gap: 2, backgroundColor: 'transparent' },
  name: { fontFamily: fonts.serif, fontSize: 15 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 6, backgroundColor: 'transparent' },
  action: { minHeight: 44, minWidth: 68, paddingHorizontal: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: c.border, borderRadius: radius.sm },
  actionText: { color: c.tint, fontSize: 13, fontWeight: '600' },
  accept: { backgroundColor: c.tint, borderColor: c.tint },
  acceptText: { color: c.onTint, fontSize: 13, fontWeight: '600' },
  dimmed: { opacity: 0.6 },
});
