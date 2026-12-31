import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Field, Section, Txt } from '@/components/ui';
import { deleteStep, getStep, updateStep, type Step } from '@/lib/db';
import { parseCount } from '@/lib/format';
import { deletePhotoFile, photoUri, savePhoto } from '@/lib/photos';

export default function StepEditScreen() {
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState<Step | null>(null);
  const [action, setAction] = useState('');
  const [note, setNote] = useState('');
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('');
  const [timeChanged, setTimeChanged] = useState(false);
  const [keepPhoto, setKeepPhoto] = useState(true);
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getStep(db, id).then((found) => {
      if (!found) return router.back();
      const total = Math.floor(((found.ended_at ?? found.started_at) - found.started_at) / 1000);
      setAction(found.action);
      setNote(found.note);
      setMinutes(String(Math.floor(total / 60)));
      setSeconds(String(total % 60));
      setStep(found);
    });
  }, [db, id]);

  if (!step) return null;
  const shownPhoto = pickedUri ?? (keepPhoto && step.photo ? photoUri(step.photo) : null);

  const pick = async (source: 'camera' | 'library') => {
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) return Alert.alert('カメラを使用できません', '端末の設定で、このアプリにカメラの使用を許可してください。');
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7 };
      const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) setPickedUri(result.assets[0].uri);
    } catch (error) {
      console.error(error);
      Alert.alert('写真を取得できませんでした');
    }
  };

  const save = async () => {
    const m = parseCount(minutes);
    const s = parseCount(seconds);
    if (!action.trim()) return Alert.alert('工程名を入力してください');
    if (m === null || s === null) return Alert.alert('時間は数字で入力してください');
    setSaving(true);
    let newPhoto: string | null = null;
    try {
      if (pickedUri) newPhoto = await savePhoto(pickedUri);
      const photo = newPhoto ?? (keepPhoto ? step.photo : null);
      const ended_at = timeChanged ? step.started_at + (m * 60 + s) * 1000 : step.ended_at;
      await updateStep(db, id, { action: action.trim(), note: note.trim(), photo, ended_at });
      if (step.photo && step.photo !== photo) deletePhotoFile(step.photo);
      router.back();
    } catch (error) {
      console.error(error);
      if (newPhoto) deletePhotoFile(newPhoto);
      setSaving(false);
      Alert.alert('保存できませんでした', 'もう一度お試しください。');
    }
  };
  const confirmDelete = () =>
    Alert.alert('この工程を削除しますか?', undefined, [
      { text: 'キャンセル', style: 'cancel' },
      { text: '削除', style: 'destructive', onPress: async () => { await deleteStep(db, step); router.back(); } },
    ]);

  return (
    <View style={styles.screen}>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Section title="工程名">
          <Field accessibilityLabel="工程名" value={action} onChangeText={setAction} />
        </Section>
        <Section title="かかった時間">
          <View style={styles.row}>
            <Field style={styles.number} accessibilityLabel="分" keyboardType="number-pad" selectTextOnFocus value={minutes} onChangeText={(v) => { setTimeChanged(true); setMinutes(v); }} />
            <Txt>分</Txt>
            <Field style={styles.number} accessibilityLabel="秒" keyboardType="number-pad" selectTextOnFocus value={seconds} onChangeText={(v) => { setTimeChanged(true); setSeconds(v); }} />
            <Txt>秒</Txt>
          </View>
        </Section>
        <Section title="メモ">
          <Field style={styles.note} accessibilityLabel="メモ" placeholder="例: 中火で、玉ねぎが透き通るまで" multiline value={note} onChangeText={setNote} />
        </Section>
        <Section title="写真">
          {shownPhoto && <Image source={shownPhoto} style={styles.photo} contentFit="cover" accessibilityLabel="工程の写真" />}
          <Button variant="outline" label="写真を選ぶ" onPress={() => pick('library')} />
          <Button variant="outline" label="カメラで撮る" onPress={() => pick('camera')} />
          {shownPhoto && <Button variant="danger" label="写真を外す" onPress={() => { setPickedUri(null); setKeepPhoto(false); }} />}
        </Section>
        <Button variant="danger" label="この工程を削除" onPress={confirmDelete} />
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  number: { width: 88, textAlign: 'right' },
  note: { minHeight: 96, textAlignVertical: 'top' },
  photo: { width: '100%', aspectRatio: 4 / 3, borderRadius: 12 },
  footer: { paddingHorizontal: 16, paddingTop: 12 },
});
