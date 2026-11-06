import { Link, Stack } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Text, View } from '@/components/Themed';
import { fonts, useTheme } from '@/constants/theme';

export default function NotFoundScreen() {
  const c = useTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View style={styles.container}>
        <Text style={styles.title}>This page isn't in the stacks.</Text>
        <Text style={[styles.body, { color: c.muted }]}>
          We couldn't find what you were looking for.
        </Text>

        <Link href="/" style={styles.link}>
          <Text style={[styles.linkText, { color: c.tint }]}>Back to the front desk</Text>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 22,
    textAlign: 'center',
  },
  body: {
    marginTop: 8,
    fontSize: 15,
  },
  link: {
    marginTop: 18,
    paddingVertical: 12,
  },
  linkText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
