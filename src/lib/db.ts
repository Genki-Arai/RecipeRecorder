import type { SQLiteDatabase } from 'expo-sqlite';

import { deletePhotoFile } from '@/lib/photos';

export type IngredientKind = 'food' | 'seasoning';
export type Ingredient = { id: number; kind: IngredientKind; name: string; amount: string };
export type IngredientDraft = Omit<Ingredient, 'id'>;
export type Recipe = { id: number; title: string; servings: string; created_at: number };
export type RecipeListItem = Recipe & {
  photo: string | null;
  cook_count: number;
  last_cooked_at: number | null;
};
export type Cook = { id: number; recipe_id: number; started_at: number; ended_at: number | null };
export type ActiveCook = Cook & { title: string };
export type UsedIngredient = { name: string; amount: string };
export type Step = {
  id: number;
  cook_id: number;
  action: string;
  note: string;
  photo: string | null;
  started_at: number;
  ended_at: number | null;
  /** 記録時点の材料。後でレシピの材料を編集しても過去の記録は変わらない */
  ingredients: UsedIngredient[];
};
type StepRow = Omit<Step, 'ingredients'> & { ingredients: string };

const toStep = (row: StepRow): Step => ({ ...row, ingredients: JSON.parse(row.ingredients) });

export async function migrate(db: SQLiteDatabase) {
  // foreign_keys は接続ごとの設定なので毎回有効にする
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) >= 1) return;
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      CREATE TABLE recipes (
        id INTEGER PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        servings TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL
      );
      CREATE TABLE ingredients (
        id INTEGER PRIMARY KEY NOT NULL,
        recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK (kind IN ('food', 'seasoning')),
        name TEXT NOT NULL,
        amount TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL
      );
      CREATE INDEX ingredients_recipe ON ingredients(recipe_id);
      CREATE TABLE cooks (
        id INTEGER PRIMARY KEY NOT NULL,
        recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
        started_at INTEGER NOT NULL,
        ended_at INTEGER
      );
      CREATE INDEX cooks_recipe ON cooks(recipe_id);
      CREATE TABLE steps (
        id INTEGER PRIMARY KEY NOT NULL,
        cook_id INTEGER NOT NULL REFERENCES cooks(id) ON DELETE CASCADE,
        action TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        photo TEXT,
        ingredients TEXT NOT NULL DEFAULT '[]',
        started_at INTEGER NOT NULL,
        ended_at INTEGER
      );
      CREATE INDEX steps_cook ON steps(cook_id);
      PRAGMA user_version = 1;
    `);
  });
}

// ---- レシピ ----

export function listRecipes(db: SQLiteDatabase) {
  return db.getAllAsync<RecipeListItem>(`
    SELECT r.*,
      (SELECT s.photo FROM steps s JOIN cooks c ON c.id = s.cook_id
        WHERE c.recipe_id = r.id AND s.photo IS NOT NULL
        ORDER BY s.started_at DESC, s.id DESC LIMIT 1) AS photo,
      (SELECT COUNT(*) FROM cooks c WHERE c.recipe_id = r.id AND c.ended_at IS NOT NULL) AS cook_count,
      (SELECT MAX(c.started_at) FROM cooks c WHERE c.recipe_id = r.id AND c.ended_at IS NOT NULL) AS last_cooked_at
    FROM recipes r
    ORDER BY COALESCE(last_cooked_at, r.created_at) DESC, r.id DESC`);
}

export function getRecipe(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Recipe>('SELECT * FROM recipes WHERE id = ?', id);
}

export function listIngredients(db: SQLiteDatabase, recipeId: number) {
  return db.getAllAsync<Ingredient>(
    'SELECT id, kind, name, amount FROM ingredients WHERE recipe_id = ? ORDER BY position',
    recipeId
  );
}

export async function saveRecipe(
  db: SQLiteDatabase,
  id: number | null,
  data: { title: string; servings: string; ingredients: IngredientDraft[] }
): Promise<number> {
  let recipeId = id ?? 0;
  await db.withTransactionAsync(async () => {
    if (id === null) {
      const result = await db.runAsync(
        'INSERT INTO recipes (title, servings, created_at) VALUES (?, ?, ?)',
        data.title, data.servings, Date.now()
      );
      recipeId = result.lastInsertRowId;
    } else {
      await db.runAsync('UPDATE recipes SET title = ?, servings = ? WHERE id = ?', data.title, data.servings, id);
      await db.runAsync('DELETE FROM ingredients WHERE recipe_id = ?', id);
    }
    for (const [position, item] of data.ingredients.entries()) {
      await db.runAsync(
        'INSERT INTO ingredients (recipe_id, kind, name, amount, position) VALUES (?, ?, ?, ?, ?)',
        recipeId, item.kind, item.name, item.amount, position
      );
    }
  });
  return recipeId;
}

export async function deleteRecipe(db: SQLiteDatabase, id: number) {
  const photos = await db.getAllAsync<{ photo: string }>(
    `SELECT s.photo FROM steps s JOIN cooks c ON c.id = s.cook_id
     WHERE c.recipe_id = ? AND s.photo IS NOT NULL`, id);
  await db.runAsync('DELETE FROM recipes WHERE id = ?', id);
  photos.forEach((p) => deletePhotoFile(p.photo));
}

// ---- 調理記録 ----

export function getActiveCook(db: SQLiteDatabase) {
  return db.getFirstAsync<ActiveCook>(
    `SELECT c.*, r.title FROM cooks c JOIN recipes r ON r.id = c.recipe_id
     WHERE c.ended_at IS NULL ORDER BY c.started_at DESC LIMIT 1`);
}

export function getCook(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<ActiveCook>(
    'SELECT c.*, r.title FROM cooks c JOIN recipes r ON r.id = c.recipe_id WHERE c.id = ?', id);
}

export function listFinishedCooks(db: SQLiteDatabase, recipeId: number) {
  return db.getAllAsync<Cook>(
    'SELECT * FROM cooks WHERE recipe_id = ? AND ended_at IS NOT NULL ORDER BY started_at DESC', recipeId);
}

export async function startCook(db: SQLiteDatabase, recipeId: number): Promise<number> {
  const result = await db.runAsync('INSERT INTO cooks (recipe_id, started_at) VALUES (?, ?)', recipeId, Date.now());
  return result.lastInsertRowId;
}

/** 計測中の工程も同じ時刻で終了させる */
export async function finishCook(db: SQLiteDatabase, cookId: number) {
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE steps SET ended_at = ? WHERE cook_id = ? AND ended_at IS NULL', now, cookId);
    await db.runAsync('UPDATE cooks SET ended_at = ? WHERE id = ? AND ended_at IS NULL', now, cookId);
  });
}

export async function deleteCook(db: SQLiteDatabase, cookId: number) {
  const steps = await listSteps(db, cookId);
  await db.runAsync('DELETE FROM cooks WHERE id = ?', cookId);
  steps.forEach((s) => s.photo && deletePhotoFile(s.photo));
}

// ---- 工程 ----

export async function listSteps(db: SQLiteDatabase, cookId: number): Promise<Step[]> {
  const rows = await db.getAllAsync<StepRow>('SELECT * FROM steps WHERE cook_id = ? ORDER BY started_at, id', cookId);
  return rows.map(toStep);
}

export async function getStep(db: SQLiteDatabase, id: number): Promise<Step | null> {
  const row = await db.getFirstAsync<StepRow>('SELECT * FROM steps WHERE id = ?', id);
  return row && toStep(row);
}

export async function startStep(db: SQLiteDatabase, cookId: number, action: string, ingredients: UsedIngredient[]) {
  await db.runAsync(
    'INSERT INTO steps (cook_id, action, ingredients, started_at) VALUES (?, ?, ?, ?)',
    cookId, action, JSON.stringify(ingredients.map(({ name, amount }) => ({ name, amount }))), Date.now()
  );
}

export async function endStep(db: SQLiteDatabase, id: number) {
  await db.runAsync('UPDATE steps SET ended_at = ? WHERE id = ? AND ended_at IS NULL', Date.now(), id);
}

export async function reopenStep(db: SQLiteDatabase, id: number) {
  await db.runAsync('UPDATE steps SET ended_at = NULL WHERE id = ?', id);
}

export async function updateStep(
  db: SQLiteDatabase,
  id: number,
  data: Pick<Step, 'action' | 'note' | 'photo' | 'ended_at'>
) {
  await db.runAsync(
    'UPDATE steps SET action = ?, note = ?, photo = ?, ended_at = ? WHERE id = ?',
    data.action, data.note, data.photo, data.ended_at, id
  );
}

export async function deleteStep(db: SQLiteDatabase, step: Step) {
  await db.runAsync('DELETE FROM steps WHERE id = ?', step.id);
  if (step.photo) deletePhotoFile(step.photo);
}
