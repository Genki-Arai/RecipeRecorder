# レシピレコーダー

料理を作りながら、ボタン操作だけで工程と時間を記録するアプリ(iOS / Android)。

1. **準備**: 具材・調味料と分量を登録する
2. **調理中**: 使う材料を選び、「切る」「煮る」などを押して計測開始、「終了」で停止(並行作業も可)
3. **調理後**: 工程に写真・メモを追加し、必要なら時間を修正する

データは端末内(SQLite と写真ファイル)にのみ保存する。

## 開発

```bash
npm install
npx expo start      # 端末の Expo Go で QR コードを読み取る
npm test            # 単体テスト
npm run typecheck
npm run lint
```

## 構成

- `src/app/`: 画面(一覧、準備、詳細、調理中、工程の編集)
- `src/lib/db.ts`: テーブル定義とデータ操作
- `src/lib/photos.ts`: 写真ファイルの保存と削除
- `src/lib/format.ts`: 時間・分量の整形(`tests/` にテスト)
