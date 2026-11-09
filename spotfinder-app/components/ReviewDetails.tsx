import { StyleSheet } from 'react-native';

import Stars from '@/components/Stars';
import { Text, View } from '@/components/Themed';
import { REVIEW_CATEGORIES } from '@/constants/reviews';
import { fonts, useTheme } from '@/constants/theme';
import type { Review } from '@/lib/accountApi';

export default function ReviewDetails({ review }: { review: Review }) {
  const c = useTheme();
  const ratings = review.ratings;
  const notes = review.notes ?? review.text;
  return (
    <View style={styles.content}>
      <Text style={{ color: c.muted, fontSize: 12 }}>
        {review.visibility === 'friends' ? 'Friends only' : 'Public'}
      </Text>
      {ratings ? (
        <View style={styles.ratings}>
          {REVIEW_CATEGORIES.map(({ key, label }) => (
            <View key={key} style={styles.category}>
              <Text style={{ fontSize: 13, color: c.muted }}>{label}</Text>
              <Stars rating={ratings[key]} size={14} showNumber />
            </View>
          ))}
        </View>
      ) : review.rating !== undefined ? <Stars rating={review.rating} showNumber /> : null}
      {!!notes && <Text style={styles.notes}>{notes}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 10, backgroundColor: 'transparent' },
  ratings: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, backgroundColor: 'transparent' },
  category: { width: '46%', minWidth: 110, gap: 4, backgroundColor: 'transparent' },
  notes: { fontFamily: fonts.serifRegular, fontSize: 15, lineHeight: 22 },
});
