import { Image } from 'expo-image';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Chip, Section, Txt } from '@/components/ui';
import {
  deleteCook, deleteRecipe, getActiveCook, getRecipe, listFinishedCooks, listIngredients, listSteps, startCook,
  type ActiveCook, type Cook, type Ingredient, type Recipe, type Step,
} from '@/lib/db';
import { formatClock, formatDate, formatDuration } from '@/lib/format';
import { photoUri } from '@/lib/photos';

type Data = { recipe: Recipe; ingredients: Ingredient[]; cooks: Cook[]; cook: Cook | null; steps: Step[]; active: ActiveCook | null };

export default function RecipeScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [data, setData] = useState<Data | null>(null);

  const load = useCallback(async () => {
    const [recipe, ingredients, cooks, active] = await Promise.all([
      getRecipe(db, id), listIngredients(db, id), listFinishedCooks(db, id), getActiveCook(db),
    ]);
    if (!recipe) return;
    const cook = cooks.find((c) => c.id === selectedId) ?? cooks[0] ?? null;
    const steps = cook ? await listSteps(db, cook.id) : [];
    setData({ recipe, ingredients, cooks, cook, steps, active });
  }, [db, id, selectedId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!data) return null;
  const { recipe, ingredients, cooks, cook, steps, active } = data;

  const start = async () => {
    // 二重に開始しないよう、押した時点の状態を確認する
    const current = await getActiveCook(db);
    if (current && current.recipe_id !== id) {
      return Alert.alert('別の料理を調理中です', `「${current.title}」の記録を終えてから始めてください。`, [
        { text: '閉じる', style: 'cancel' },
        { text: '調理中の記録を開く', onPress: () => router.push(`/cook/${current.id}`) },
      ]);
    }
    setSelectedId(null);
    router.push(`/cook/${current?.id ?? (await startCook(db, id))}`);
  };
  const confirmDeleteRecipe = () =>
    Alert.alert('レシピを削除しますか?', `「${recipe.title}」の材料、調理記録、写真がすべて削除されます。`, [
      { text: 'キャンセル', style: 'cancel' },
      { text: '削除', style: 'destructive', onPress: async () => { await deleteRecipe(db, id); router.back(); } },
    ]);
  const confirmDeleteCook = (target: Cook) =>
    Alert.alert('この調理記録を削除しますか?', `${formatDate(target.started_at)} の工程と写真が削除されます。`, [
      { text: 'キャンセル', style: 'cancel' },
      { text: '削除', style: 'destructive', onPress: async () => { await deleteCook(db, target.id); await load(); } },
    ]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: recipe.title }} />
      <ScrollView contentContainerStyle={styles.content}>
        <Section title={recipe.servings ? `材料(${recipe.servings})` : '材料'}>
          <Card>
            {ingredients.length === 0 && <Txt sub>材料が登録されていません。</Txt>}
            {(['food', 'seasoning'] as const).map((kind) => {
              const items = ingredients.filter((i) => i.kind === kind);
              return items.length > 0 && (
                <View key={kind} style={styles.group}>
                  <Txt sub size={14}>{kind === 'food' ? '具材' : '調味料'}</Txt>
                  {items.map((i) => (
                    <View key={i.id} style={styles.between}>
                      <Txt style={styles.flex}>{i.name}</Txt>
                      <Txt bold>{i.amount}</Txt>
                    </View>
                  ))}
                </View>
              );
            })}
          </Card>
          <Button variant="outline" label="材料を編集" onPress={() => router.push(`/recipe/edit?id=${id}`)} />
        </Section>

        <Section title="作り方の記録">
          {cooks.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {cooks.map((c, index) => (
                <Chip key={c.id} label={`${cooks.length - index}回目 ${formatDate(c.started_at)}`} selected={c.id === cook?.id} onPress={() => setSelectedId(c.id)} />
              ))}
            </ScrollView>
          )}
          {!cook && <Txt sub>「調理を始める」を押すと、工程と時間を記録できます。</Txt>}
          {cook && (
            <>
              <Txt sub>{formatDate(cook.started_at)}・全体 {formatDuration((cook.ended_at ?? cook.started_at) - cook.started_at)}</Txt>
              <Txt sub size={14}>工程をタップすると、写真やメモの追加、時間の修正ができます。</Txt>
              {steps.map((step, index) => (
                <Pressable key={step.id} accessibilityRole="button" onPress={() => router.push(`/step/${step.id}`)}>
                  <Card>
                    <View style={styles.between}>
                      <Txt bold size={18} style={styles.flex}>{index + 1}. {step.action}</Txt>
                      <Txt bold size={18}>{formatDuration((step.ended_at ?? step.started_at) - step.started_at)}</Txt>
                    </View>
                    {step.ingredients.length > 0 && <Txt>{step.ingredients.map((i) => `${i.name} ${i.amount}`.trim()).join('、')}</Txt>}
                    {step.note !== '' && <Txt>{step.note}</Txt>}
                    {step.photo && <Image source={photoUri(step.photo)} style={styles.photo} contentFit="cover" accessibilityLabel={`${step.action}の写真`} />}
                    <Txt sub size={14}>調理開始から {formatClock(step.started_at - cook.started_at)} に開始</Txt>
                  </Card>
                </Pressable>
              ))}
              <Button variant="danger" label="この調理記録を削除" onPress={() => confirmDeleteCook(cook)} />
            </>
          )}
        </Section>
        <Button variant="danger" label="レシピを削除" onPress={confirmDeleteRecipe} />
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button large label={active?.recipe_id === id ? '調理の記録に戻る' : '調理を始める'} onPress={start} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 28 },
  group: { gap: 8, paddingBottom: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  chips: { gap: 8 },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12 },
  footer: { paddingHorizontal: 16, paddingTop: 12 },
});
