import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Chip, Section, Txt } from '@/components/ui';
import {
  deleteCook, deleteStep, endStep, finishCook, getCook, listIngredients, listSteps, reopenStep, startStep,
  type ActiveCook, type Ingredient, type Step,
} from '@/lib/db';
import { formatClock, formatDuration } from '@/lib/format';
import { useAppTheme } from '@/lib/theme';
import { useNow } from '@/lib/use-now';

const ACTIONS = ['切る', '炒める', '焼く', '煮る', '茹でる', '揚げる', '蒸す', '混ぜる', '加える', 'レンジ', '寝かせる', 'その他'];

export default function CookScreen() {
  useKeepAwake();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const db = useSQLiteContext();
  const t = useAppTheme();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const busy = useRef(false);
  const [cook, setCook] = useState<ActiveCook | null>(null);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [selected, setSelected] = useState<number[]>([]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const found = await getCook(db, id);
        if (!found) return;
        setIngredients(await listIngredients(db, found.recipe_id));
        setSteps(await listSteps(db, id));
        setCook(found);
      })();
    }, [db, id])
  );

  if (!cook) return null;
  const running = steps.filter((s) => s.ended_at === null);
  const done = steps.filter((s) => s.ended_at !== null).reverse();

  /** 連打による二重記録を防ぎ、記録できたら振動で知らせる */
  const record = async (task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await task();
      setSteps(await listSteps(db, id));
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } catch (error) {
      console.error(error);
      Alert.alert('記録できませんでした', 'もう一度押してください。');
    } finally {
      busy.current = false;
    }
  };
  const begin = (action: string) =>
    record(async () => {
      await startStep(db, id, action, ingredients.filter((i) => selected.includes(i.id)));
      setSelected([]);
    });
  const toggle = (ingredientId: number) =>
    setSelected((current) => current.includes(ingredientId) ? current.filter((i) => i !== ingredientId) : [...current, ingredientId]);
  const confirmDelete = (step: Step) =>
    Alert.alert(`「${step.action}」の記録を取り消しますか?`, undefined, [
      { text: 'キャンセル', style: 'cancel' },
      { text: '取り消す', style: 'destructive', onPress: () => record(() => deleteStep(db, step)) },
    ]);
  const leave = () => router.dismissTo(`/recipe/${cook.recipe_id}`);
  const finish = () => {
    if (steps.length === 0) {
      return Alert.alert('まだ工程が記録されていません', '記録を残さずに終了しますか?', [
        { text: '調理を続ける', style: 'cancel' },
        { text: '終了する', style: 'destructive', onPress: async () => { await deleteCook(db, id); leave(); } },
      ]);
    }
    Alert.alert('調理を終了しますか?', running.length > 0 ? '計測中の工程も終了します。' : undefined, [
      { text: '調理を続ける', style: 'cancel' },
      { text: '終了する', onPress: async () => { await finishCook(db, id); leave(); } },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.between}>
          <Txt bold size={20} style={styles.flex} numberOfLines={2}>{cook.title}</Txt>
          <Txt sub size={18} style={styles.clock}>全体 {formatClock(now - cook.started_at)}</Txt>
        </View>

        {running.map((step) => (
          <View key={step.id} style={[styles.running, { backgroundColor: t.running }]}>
            <View style={styles.flex}>
              <Txt bold size={20} color={t.onRunning}>{step.action}</Txt>
              <Txt bold size={40} color={t.onRunning} style={styles.clock}>{formatClock(now - step.started_at)}</Txt>
              {step.ingredients.length > 0 && <Txt color={t.onRunning}>{step.ingredients.map((i) => i.name).join('、')}</Txt>}
            </View>
            <View style={styles.runningButtons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${step.action}を終了`}
                onPress={() => record(() => endStep(db, step.id))}
                style={({ pressed }) => [styles.stop, { backgroundColor: t.onRunning, opacity: pressed ? 0.7 : 1 }]}>
                <Txt bold size={24} color={t.running}>終了</Txt>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={`${step.action}を取り消す`} onPress={() => confirmDelete(step)} style={styles.cancel}>
                <Txt color={t.onRunning}>取り消す</Txt>
              </Pressable>
            </View>
          </View>
        ))}

        {ingredients.length > 0 && (
          <Section title="次の工程で使う材料">
            <View style={styles.wrap}>
              {ingredients.map((i) => (
                <Chip key={i.id} label={`${i.name} ${i.amount}`.trim()} selected={selected.includes(i.id)} onPress={() => toggle(i.id)} />
              ))}
            </View>
          </Section>
        )}

        <Section title="押すと計測開始">
          <View style={styles.wrap}>
            {ACTIONS.map((action) => (
              <Pressable
                key={action}
                accessibilityRole="button"
                accessibilityLabel={`${action}を開始`}
                onPress={() => begin(action)}
                style={({ pressed }) => [styles.action, { backgroundColor: pressed ? t.selected : t.card, borderColor: t.primary }]}>
                <Txt bold size={20} numberOfLines={1} adjustsFontSizeToFit>{action}</Txt>
              </Pressable>
            ))}
          </View>
        </Section>

        {done.length > 0 && (
          <Section title="記録した工程">
            {done.map((step) => (
              <Card key={step.id}>
                <View style={styles.between}>
                  <Txt bold style={styles.flex}>{step.action}</Txt>
                  <Txt bold>{formatDuration(step.ended_at! - step.started_at)}</Txt>
                </View>
                {step.ingredients.length > 0 && <Txt sub>{step.ingredients.map((i) => i.name).join('、')}</Txt>}
                <View style={styles.wrap}>
                  <Button variant="outline" label="計測を再開" onPress={() => record(() => reopenStep(db, step.id))} />
                  <Button variant="danger" label="取り消す" onPress={() => confirmDelete(step)} />
                </View>
              </Card>
            ))}
          </Section>
        )}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button large label="調理を終える" onPress={finish} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: 16, gap: 20 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  clock: { fontVariant: ['tabular-nums'] },
  running: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, padding: 16, gap: 12 },
  runningButtons: { alignItems: 'stretch', gap: 4 },
  stop: { width: 120, minHeight: 84, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  cancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexBasis: '30%', flexGrow: 1, minHeight: 72, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', padding: 4 },
  footer: { paddingHorizontal: 16, paddingTop: 12 },
});
