import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput } from 'react-native';

import Avatar from '@/components/Avatar';
import { Text, View } from '@/components/Themed';
import { radius, useTheme, type Palette } from '@/constants/theme';
import { accountError } from '@/contexts/AuthContext';
import { addReviewComment, deleteReviewComment, fetchReviewComments, fetchReviewSocial, setReviewLike, type ReviewComment, type ReviewSocial } from '@/lib/accountApi';

type Props = { placeId: string; reviewerId: string; initialSocial?: ReviewSocial; onSocialChange?: (social: ReviewSocial) => void };

export default function ReviewInteractions({ placeId, reviewerId, initialSocial, onSocialChange }: Props) {
  const [social, setSocial] = useState<ReviewSocial | null>(initialSocial ?? null);
  const [expanded, setExpanded] = useState(false);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef(false);
  const alive = useRef(true);
  const c = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function run<T>(key: string, action: () => Promise<T>, success: (result: T) => void) {
    if (pending.current) return;
    pending.current = true;
    setBusy(key); setError(null);
    try {
      const result = await action();
      if (alive.current) success(result);
    } catch (err) { if (alive.current) setError(accountError(err)); }
    finally { pending.current = false; if (alive.current) setBusy(null); }
  }

  const updateSocial = (value: ReviewSocial) => { setSocial(value); onSocialChange?.(value); };

  useEffect(() => {
    if (initialSocial) setSocial(initialSocial);
    else void run('stats', () => fetchReviewSocial(placeId, reviewerId), setSocial);
  }, [placeId, reviewerId, initialSocial]);

  const loadComments = (reset: boolean) => run('comments', () => fetchReviewComments(placeId, reviewerId, reset ? undefined : cursor ?? undefined), (page) => {
    setComments((current) => reset ? page.comments : [...current, ...page.comments.filter((comment) => !current.some((item) => item.id === comment.id))]);
    setCursor(page.nextCursor);
    updateSocial(page.social);
  });
  const postComment = () => {
    const text = draft.trim();
    if (!text) return;
    void run('post', () => addReviewComment(placeId, reviewerId, text), (result) => {
      setComments((current) => [result.comment, ...current]); setDraft(''); updateSocial(result.social);
    });
  };

  return <View style={s.content}>
    <View style={s.actions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${social?.likedByMe ? 'Unlike' : 'Like'} review`}
        accessibilityState={{ selected: social?.likedByMe ?? false, disabled: !!busy || !social, busy: busy === 'like' }}
        disabled={!!busy || !social}
        onPress={() => { if (social) void run('like', () => setReviewLike(placeId, reviewerId, !social.likedByMe), updateSocial); }}
        style={({ pressed }) => [s.action, (pressed || !!busy) && s.dimmed]}
      >
        {busy === 'like' ? <ActivityIndicator color={c.tint} /> : <Text style={[s.actionText, social?.likedByMe && { color: c.danger }]}>{social?.likedByMe ? '♥ Liked' : '♡ Like'}{social ? ` (${social.likeCount})` : ''}</Text>}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded, disabled: !!busy }}
        disabled={!!busy}
        onPress={() => { setExpanded(!expanded); if (!expanded) void loadComments(true); }}
        style={({ pressed }) => [s.action, (pressed || !!busy) && s.dimmed]}
      >
        <Text style={s.actionText}>Comments{social ? ` (${social.commentCount})` : ''}</Text>
      </Pressable>
    </View>
    {error && <View style={s.notice}>
      <Text accessibilityRole="alert" style={s.error}>{error}</Text>
      <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => { if (expanded) void loadComments(true); else void run('stats', () => fetchReviewSocial(placeId, reviewerId), updateSocial); }} style={s.action}>
        <Text style={s.actionText}>Try again</Text>
      </Pressable>
    </View>}
    {expanded && <View style={s.thread}>
      {busy === 'comments' && <ActivityIndicator color={c.tint} accessibilityLabel="Loading comments" />}
      {!busy && !error && comments.length === 0 && <Text style={s.caption}>Start the conversation.</Text>}
      {comments.map((comment) => <View key={comment.id} style={s.comment}>
        <Avatar name={comment.author.displayName} size={26} />
        <View style={s.commentBody}>
          <Text style={s.commentAuthor}>{comment.author.displayName}{comment.author.username ? ` · @${comment.author.username}` : ''}</Text>
          <Text style={s.commentText}>{comment.text}</Text>
        </View>
        {comment.canDelete && <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Delete comment by ${comment.author.displayName}`}
          disabled={!!busy}
          onPress={() => void run(`delete:${comment.id}`, async () => {
            await deleteReviewComment(placeId, reviewerId, comment.id);
            return fetchReviewComments(placeId, reviewerId);
          }, (page) => { setComments(page.comments); setCursor(page.nextCursor); updateSocial(page.social); })}
          style={({ pressed }) => [s.deleteButton, (pressed || !!busy) && s.dimmed]}
        >
          {busy === `delete:${comment.id}` ? <ActivityIndicator color={c.tint} /> : <Text style={s.caption}>Delete</Text>}
        </Pressable>}
      </View>)}
      {cursor && <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => void loadComments(false)} style={s.action}>
        <Text style={s.actionText}>Show more comments</Text>
      </Pressable>}
      <View style={s.composer}>
        <TextInput accessibilityLabel="Add a comment" placeholder="Add a comment…" placeholderTextColor={c.muted} value={draft} onChangeText={setDraft} multiline maxLength={500} editable={!busy} style={s.input} />
        <Pressable accessibilityRole="button" accessibilityLabel="Post comment" disabled={!!busy || !draft.trim()} onPress={postComment} style={({ pressed }) => [s.send, (pressed || !!busy || !draft.trim()) && s.dimmed]}>
          {busy === 'post' ? <ActivityIndicator color={c.onTint} /> : <Text style={s.sendText}>Send</Text>}
        </Pressable>
      </View>
    </View>}
  </View>;
}

const makeStyles = (c: Palette) => StyleSheet.create({
  content: { gap: 6, backgroundColor: 'transparent' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, backgroundColor: 'transparent' },
  action: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  actionText: { color: c.tint, fontSize: 13, fontWeight: '600' },
  caption: { color: c.muted, fontSize: 11, lineHeight: 16 },
  thread: { gap: 10, backgroundColor: 'transparent' },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: 7, backgroundColor: 'transparent' },
  commentBody: { flex: 1, gap: 3, backgroundColor: 'transparent' },
  commentAuthor: { fontSize: 11, fontWeight: '600' },
  commentText: { fontSize: 13, lineHeight: 19 },
  deleteButton: { minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, backgroundColor: 'transparent' },
  input: { flex: 1, minHeight: 44, maxHeight: 110, borderWidth: 1, borderColor: c.border, borderRadius: radius.sm, padding: 10, fontSize: 13, color: c.text, backgroundColor: c.background },
  send: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', borderRadius: radius.sm, backgroundColor: c.tint },
  sendText: { color: c.onTint, fontSize: 13, fontWeight: '600' },
  notice: { gap: 2, backgroundColor: 'transparent' },
  error: { color: c.danger, fontSize: 12, lineHeight: 18 },
  dimmed: { opacity: 0.5 },
});
