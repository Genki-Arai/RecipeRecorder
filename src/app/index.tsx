import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Txt } from '@/components/ui';
import { getActiveCook, listRecipes, type ActiveCook, type RecipeListItem } from '@/lib/db';
import { formatDate } from '@/lib/format';
import { photoUri } from '@/lib/photos';
import { useAppTheme } from '@/lib/theme';

export default function RecipeListScreen() {
  const db = useSQLiteContext();
  const t = useAppTheme();
  const insets = useSafeAreaInsets();
  const [recipes, setRecipes] = useState<RecipeListItem[] | null>(null);
  const [active, setActive] = useState<ActiveCook | null>(null);

  useFocusEffect(
    useCallback(() => {
      listRecipes(db).then(setRecipes);
      getActiveCook(db).then(setActive);
    }, [db])
  );

  return (
    <View style={styles.screen}>
      <FlatList
        data={recipes ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          active ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/cook/${active.id}`)}
              style={[styles.banner, { backgroundColor: t.running }]}>
              <Txt bold size={18} color={t.onRunning}>調理中: {active.title}</Txt>
              <Txt color={t.onRunning}>タップして記録に戻る</Txt>
            </Pressable>
          ) : undefined
        }
        ListEmptyComponent={
          recipes ? (
            <View style={styles.empty}>
              <Txt bold size={20}>最初のレシピを準備しましょう</Txt>
              <Txt sub style={styles.center}>材料と分量を登録しておくと、調理中はボタンを押すだけで記録できます。</Txt>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => router.push(`/recipe/${item.id}`)}>
            <Card style={styles.row}>
              {item.photo && <Image source={photoUri(item.photo)} style={styles.thumb} contentFit="cover" />}
              <View style={styles.rowText}>
                <Txt bold size={18} numberOfLines={2}>{item.title}</Txt>
                <Txt sub size={14}>
                  {item.last_cooked_at ? `${formatDate(item.last_cooked_at)} に調理・記録${item.cook_count}回` : 'まだ調理していません'}
                </Txt>
              </View>
            </Card>
          </Pressable>
        )}
      />
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button large label="新しいレシピを準備" onPress={() => router.push('/recipe/edit')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: 16, gap: 12 },
  banner: { borderRadius: 16, padding: 16, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowText: { flex: 1, gap: 4 },
  thumb: { width: 64, height: 64, borderRadius: 12 },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 80, paddingHorizontal: 16 },
  center: { textAlign: 'center' },
  footer: { paddingHorizontal: 16, paddingTop: 12 },
});
