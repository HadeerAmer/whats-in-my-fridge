// Loads shared lists (categories, units, difficulties, staples) from /api/meta once.
import { useEffect, useState } from 'react';
import api from '../services/api';

const FALLBACK = {
  categories: ['Breakfast', 'Chicken', 'Beef', 'Seafood', 'Vegetarian', 'Pasta', 'Soup', 'Salad', 'Dessert'],
  units: ['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'piece', 'clove', 'slice', 'can', 'pinch', 'bunch', 'pack'],
  difficulties: ['Easy', 'Medium', 'Hard'],
  staples: ['salt', 'black pepper', 'olive oil', 'vegetable oil', 'sugar'],
};

let cache = null;

export default function useMeta() {
  const [meta, setMeta] = useState(cache || FALLBACK);
  useEffect(() => {
    if (cache) return;
    api.get('/meta').then((res) => { cache = res.data; setMeta(res.data); }).catch(() => {});
  }, []);
  return meta;
}

// "black pepper" -> "Black pepper"
export const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
