export function serialize(doc) {
  const data = doc.data();
  return { ...data, id: doc.id, createdAt: data.createdAt?.toDate().toISOString() ?? null, updatedAt: data.updatedAt?.toDate().toISOString() ?? null };
}
