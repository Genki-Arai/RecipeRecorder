import { router, useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, Field, Section, Txt } from '@/components/ui';
import { getRecipe, listIngredients, saveRecipe, type IngredientKind } from '@/lib/db';
import { applyUnit, UNITS } from '@/lib/format';

type Row = { key: number; kind: IngredientKind; name: string; amount: string };
const KINDS: { kind: IngredientKind; title: string; add: string; example: string }[] = [
  { kind: 'food', title: '具材', add: '具材を追加', example: '例: 玉ねぎ' },
  { kind: 'seasoning', title: '調味料', add: '調味料を追加', example: '例: 醤油' },
];

export default function RecipeEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? Number(params.id) : null;
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const nextKey = useRef(2);
  const [title, setTitle] = useState('');
  const [servings, setServings] = useState('');
  const [rows, setRows] = useState<Row[]>([
    { key: 0, kind: 'food', name: '', amount: '' },
    { key: 1, kind: 'seasoning', name: '', amount: '' },
  ]);
  const [ready, setReady] = useState(id === null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [focusedAmount, setFocusedAmount] = useState<number | null>(null);

  useEffect(() => {
    if (id === null) return;
    Promise.all([getRecipe(db, id), listIngredients(db, id)]).then(([recipe, items]) => {
      if (!recipe) return router.back();
      setTitle(recipe.title);
      setServings(recipe.servings);
      setRows(items.map((item) => ({ key: nextKey.current++, kind: item.kind, name: item.name, amount: item.amount })));
      setReady(true);
    });
  }, [db, id]);

  usePreventRemove(dirty && savedId === null, ({ repeat }) => {
    Alert.alert('保存せずに戻りますか?', '入力した内容は失われます。', [
      { text: '編集を続ける', style: 'cancel' },
      { text: '破棄する', style: 'destructive', onPress: () => { setDirty(false); repeat(); } },
    ]);
  });

  // 離脱防止が解除された後に遷移する
  useEffect(() => {
    if (savedId === null) return;
    if (id === null) router.replace(`/recipe/${savedId}`);
    else router.back();
  }, [savedId, id]);

  const update = (key: number, patch: Partial<Row>) => {
    setDirty(true);
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };
  const add = (kind: IngredientKind) => {
    const key = nextKey.current++;
    setRows((current) => [...current, { key, kind, name: '', amount: '' }]);
  };
  const remove = (key: number) => {
    setDirty(true);
    setRows((current) => current.filter((row) => row.key !== key));
  };

  const save = async () => {
    if (!title.trim()) return Alert.alert('料理名を入力してください');
    if (rows.some((row) => !row.name.trim() && row.amount.trim())) {
      return Alert.alert('材料名が空の行があります', '分量だけが入力されています。材料名を入力してください。');
    }
    setSaving(true);
    try {
      const ingredients = KINDS.flatMap(({ kind }) => rows.filter((row) => row.kind === kind && row.name.trim())).map(
        (row) => ({ kind: row.kind, name: row.name.trim(), amount: row.amount.trim() })
      );
      setSavedId(await saveRecipe(db, id, { title: title.trim(), servings: servings.trim(), ingredients }));
    } catch (error) {
      console.error(error);
      setSaving(false);
      Alert.alert('保存できませんでした', 'もう一度お試しください。');
    }
  };

  if (!ready) return null;
  return (
    <View style={styles.screen}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}>
        <Section title="料理名">
          <Field accessibilityLabel="料理名" placeholder="例: 肉じゃが" value={title} onChangeText={(v) => { setDirty(true); setTitle(v); }} />
        </Section>
        <Section title="何人分">
          <Field accessibilityLabel="何人分" placeholder="例: 2人分" value={servings} onChangeText={(v) => { setDirty(true); setServings(v); }} />
        </Section>
        {KINDS.map(({ kind, title: heading, add: addLabel, example }) => (
          <Section key={kind} title={heading}>
            {rows.filter((row) => row.kind === kind).map((row) => (
              <View key={row.key} style={styles.item}>
                <View style={styles.row}>
                  <Field style={styles.name} accessibilityLabel={`${heading}の名前`} placeholder={example} value={row.name} onChangeText={(name) => update(row.key, { name })} />
                  <Field
                    style={styles.amount}
                    accessibilityLabel={`${row.name || heading}の分量`}
                    placeholder="分量"
                    value={row.amount}
                    onFocus={() => setFocusedAmount(row.key)}
                    onChangeText={(amount) => update(row.key, { amount })}
                  />
                  <Pressable accessibilityRole="button" accessibilityLabel={`${row.name || '空の行'}を削除`} onPress={() => remove(row.key)} style={styles.remove}>
                    <Txt sub size={22}>×</Txt>
                  </Pressable>
                </View>
                {focusedAmount === row.key && (
                  <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.units}>
                    {UNITS.map((unit) => (
                      <Chip key={unit} label={unit} onPress={() => update(row.key, { amount: applyUnit(row.amount, unit) })} />
                    ))}
                  </ScrollView>
                )}
              </View>
            ))}
            <Button variant="outline" label={addLabel} onPress={() => add(kind)} />
          </Section>
        ))}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Button large label="保存する" disabled={saving} onPress={save} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 24 },
  item: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  name: { flex: 3 },
  amount: { flex: 2 },
  remove: { width: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  units: { gap: 8 },
  footer: { paddingHorizontal: 16, paddingTop: 12 },
});
