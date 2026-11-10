import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
} from "react-native";

import { AccountButton } from "@/components/AccountControls";
import Avatar from "@/components/Avatar";
import ReviewInteractions from "@/components/ReviewInteractions";
import Stars from "@/components/Stars";
import { Text, View } from "@/components/Themed";
import { REVIEW_CATEGORIES } from "@/constants/reviews";
import {
  cardShadow,
  fonts,
  radius,
  useTheme,
  type Palette,
} from "@/constants/theme";
import { accountError } from "@/contexts/AuthContext";
import {
  fetchFriendsFeed,
  type FriendsFeed,
  type ReviewSocial,
} from "@/lib/accountApi";
import type { CafeRatingCategory } from "@/lib/placesApi";

const FILTERS: { key: CafeRatingCategory; label: string }[] = [
  { key: "overall", label: "General" },
  ...REVIEW_CATEGORIES.map(({ key, label }) => ({ key, label })),
];

export default function FriendsHome() {
  const [category, setCategory] = useState<CafeRatingCategory>("overall");
  const [data, setData] = useState<FriendsFeed | null>(null);
  const [visibleCount, setVisibleCount] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const request = useRef(0);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const label =
    category === "overall"
      ? "Overall"
      : FILTERS.find((filter) => filter.key === category)!.label;

  const load = useCallback(async () => {
    const version = ++request.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchFriendsFeed();
      if (version === request.current) setData(result);
    } catch (err) {
      if (version === request.current) setError(accountError(err));
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        request.current++;
      };
    }, [load]),
  );

  const picks = useMemo(
    () =>
      [...(data?.picks ?? [])]
        .sort(
          (a, b) =>
            (b.ratingSummary[category] ?? -1) -
              (a.ratingSummary[category] ?? -1) ||
            b.friends.length - a.friends.length,
        )
        .slice(0, 10),
    [data?.picks, category],
  );
  const openPlace = (placeId: string, placeName: string) =>
    router.push({
      pathname: "/place/[id]",
      params: { id: placeId, name: placeName, reviewAudience: "friends" },
    });
  const updateSocial = (activityId: string, social: ReviewSocial) =>
    setData((current) =>
      current
        ? {
            ...current,
            activity: current.activity.map((item) =>
              item.id === activityId ? { ...item, social } : item,
            ),
          }
        : current,
    );

  return (
    <KeyboardAvoidingView
      style={s.content}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={100}
    >
      <FlatList
        data={(data?.activity ?? []).slice(0, visibleCount)}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        refreshing={loading}
        onRefresh={() => void load()}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={s.header}>
            <View style={s.heading}>
              <Text style={s.title}>Friends’ top picks and activity</Text>
              <Text style={s.caption}>
                Study spots rated by people you know.
              </Text>
            </View>
            <View
              style={s.filters}
              accessibilityRole="radiogroup"
              accessibilityLabel="Rank friends’ picks by"
            >
              {FILTERS.map(({ key, label: filterLabel }) => (
                <Pressable
                  key={key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: category === key }}
                  onPress={() => setCategory(key)}
                  hitSlop={{ top: 4, bottom: 4 }}
                  style={({ pressed }) => [
                    s.filter,
                    category === key && {
                      backgroundColor: c.tint,
                      borderColor: c.tint,
                    },
                    pressed && s.dimmed,
                  ]}
                >
                  <Text
                    style={[
                      s.filterText,
                      { color: category === key ? c.onTint : c.muted },
                    ]}
                  >
                    {filterLabel}
                  </Text>
                </Pressable>
              ))}
            </View>
            {error && (
              <View style={s.notice}>
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
                <AccountButton
                  title="Try again"
                  outline
                  busy={loading}
                  onPress={() => void load()}
                />
              </View>
            )}
            {picks.length > 0 && (
              <FlatList
                horizontal
                data={picks}
                keyExtractor={(item) => item.placeId}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.picks}
                extraData={category}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`See friends’ ratings for ${item.placeName}`}
                    onPress={() => openPlace(item.placeId, item.placeName)}
                    style={({ pressed }) => [
                      s.card,
                      s.pick,
                      pressed && s.dimmed,
                    ]}
                  >
                    <Text numberOfLines={2} style={s.placeName}>
                      {item.placeName}
                    </Text>
                    <View style={s.rating}>
                      <Text style={s.caption}>{label}</Text>
                      {item.ratingSummary[category] !== null ? (
                        <Stars
                          rating={item.ratingSummary[category]!}
                          size={14}
                          showNumber
                        />
                      ) : (
                        <Text style={s.caption}>Not rated yet</Text>
                      )}
                    </View>
                    <View style={s.people}>
                      <View
                        style={s.avatars}
                        accessibilityLabel={`Rated by ${item.friends.map((friend) => friend.displayName).join(", ")}`}
                      >
                        {item.friends.slice(0, 3).map((friend, index) => (
                          <View
                            key={friend.userId}
                            style={[s.avatar, index > 0 && { marginLeft: -8 }]}
                          >
                            <Avatar name={friend.displayName} size={30} />
                          </View>
                        ))}
                      </View>
                      <Text numberOfLines={2} style={[s.caption, { flex: 1 }]}>
                        {item.friends
                          .slice(0, 2)
                          .map((friend) => friend.displayName)
                          .join(", ")}
                        {item.friends.length > 2
                          ? ` +${item.friends.length - 2}`
                          : ""}
                      </Text>
                    </View>
                  </Pressable>
                )}
              />
            )}
            {!!data?.friendCount && (
              <Text style={s.sectionTitle}>Recent activity</Text>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const score =
            category === "overall" ? item.overall : item.ratings[category];
          const date = item.updatedAt || item.createdAt;
          return (
            <View style={s.card}>
              <View style={s.people}>
                <Avatar name={item.author.displayName} size={36} />
                <View style={s.identity}>
                  <Text style={s.authorName}>{item.author.displayName}</Text>
                  <Text style={s.caption}>
                    {item.author.username ? `@${item.author.username} · ` : ""}
                    {date
                      ? new Date(date).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })
                      : ""}
                  </Text>
                </View>
                {item.visibility === "friends" && (
                  <Text style={s.privateLabel}>Friends only</Text>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`See friends’ ratings for ${item.placeName}`}
                onPress={() => openPlace(item.placeId, item.placeName)}
                style={({ pressed }) => [s.placeLink, pressed && s.dimmed]}
              >
                <Text style={s.caption}>Rated</Text>
                <Text style={s.placeName}>{item.placeName} ›</Text>
              </Pressable>
              <View style={s.rating}>
                <Text style={s.caption}>{label}</Text>
                {score !== null ? (
                  <Stars rating={score} size={15} showNumber />
                ) : (
                  <Text style={s.caption}>Not rated yet</Text>
                )}
              </View>
              <ReviewInteractions
                placeId={item.placeId}
                reviewerId={item.author.userId}
                initialSocial={item.social}
                onSocialChange={(social) => updateSocial(item.id, social)}
              />
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={s.empty}>
            {loading && !data && (
              <ActivityIndicator
                color={c.tint}
                accessibilityLabel="Loading friends’ picks"
              />
            )}
            {!loading && !error && data && (
              <>
                <Text style={s.caption}>
                  {data.friendCount
                    ? "Your friends haven’t rated any spots yet."
                    : "Add friends to see their ratings and activity."}
                </Text>
                {!data.friendCount && (
                  <AccountButton
                    title="Find friends"
                    outline
                    onPress={() => router.push("/manage-friends")}
                  />
                )}
              </>
            )}
          </View>
        }
        ListFooterComponent={
          data && visibleCount < data.activity.length ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setVisibleCount((count) => count + 5)}
              style={s.more}
            >
              <Text style={s.moreText}>Show more activity</Text>
            </Pressable>
          ) : undefined
        }
      />
    </KeyboardAvoidingView>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    content: { flex: 1 },
    list: { gap: 12, paddingBottom: 24 },
    header: { gap: 12, backgroundColor: "transparent" },
    heading: { gap: 3, backgroundColor: "transparent" },
    title: { fontFamily: fonts.serif, fontSize: 21, lineHeight: 27 },
    sectionTitle: { fontFamily: fonts.serif, fontSize: 18 },
    caption: { fontSize: 12, lineHeight: 17, color: c.muted },
    filters: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      backgroundColor: "transparent",
    },
    filter: {
      minHeight: 36,
      paddingHorizontal: 11,
      paddingVertical: 7,
      justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 999,
    },
    filterText: { fontSize: 12, fontWeight: "600" },
    picks: { gap: 10, paddingBottom: 4 },
    card: {
      padding: 12,
      gap: 10,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: radius.md,
      backgroundColor: c.surface,
      ...cardShadow,
    },
    pick: { width: 260, justifyContent: "space-between" },
    placeName: { fontFamily: fonts.serif, fontSize: 16, lineHeight: 22 },
    rating: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: "transparent",
    },
    people: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: "transparent",
    },
    avatars: { flexDirection: "row", backgroundColor: "transparent" },
    avatar: { backgroundColor: "transparent" },
    identity: { flex: 1, gap: 2, backgroundColor: "transparent" },
    authorName: { fontFamily: fonts.serif, fontSize: 14 },
    privateLabel: {
      color: c.forest,
      backgroundColor: c.chip,
      borderRadius: radius.sm,
      padding: 5,
      fontSize: 10,
    },
    placeLink: { minHeight: 44, justifyContent: "center" },
    notice: { gap: 8, backgroundColor: "transparent" },
    error: { color: c.danger, fontSize: 13, lineHeight: 19 },
    empty: { gap: 12, paddingVertical: 20, backgroundColor: "transparent" },
    more: { minHeight: 44, justifyContent: "center", alignItems: "center" },
    moreText: { color: c.tint, fontSize: 13, fontWeight: "600" },
    dimmed: { opacity: 0.6 },
  });
